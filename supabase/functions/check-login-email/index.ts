// Supabase Edge Function: check-login-email
// Distinguishes "email not registered" vs "wrong password" after a failed login,
// strictly rate-limited per IP and backed by a service_role-only RPC.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createIpRateLimiter, getClientIpKey, normalizeLoginEmail } from "./emailCheck.ts";

const checkRateLimit = createIpRateLimiter({ windowMs: 60_000, max: 6 });

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "method_not_allowed" });
  }

  const limit = checkRateLimit(getClientIpKey(req.headers));
  if (!limit.allowed) {
    return jsonResponse(
      429,
      { error: "rate_limited" },
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let body: { email?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: "invalid_json" });
  }

  const email = normalizeLoginEmail(body?.email);
  if (!email) {
    return jsonResponse(400, { error: "invalid_email" });
  }

  // Anti-enumeration default: do not reveal whether an email is registered
  // unless an operator explicitly opts in for a closed/private deployment.
  if (Deno.env.get("ALLOW_LOGIN_EMAIL_ENUMERATION") !== "true") {
    return jsonResponse(200, { exists: null });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse(500, { error: "missing_server_configuration" });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);
  const { data, error } = await adminClient.rpc("check_email_registered", {
    p_email: email,
  });
  if (error) {
    console.error("check_email_registered RPC failed:", error.message);
    return jsonResponse(500, { error: "lookup_failed" });
  }

  return jsonResponse(200, { exists: Boolean(data) });
});
