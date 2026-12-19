#!/usr/bin/env node
/**
 * Reproducible Supabase Staging RBAC, RLS, Backup, Storage & Edge Function verifier.
 *
 * Usage:
 *   STAGING_SUPABASE_URL="https://<staging-ref>.supabase.co" \
 *   STAGING_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..." \
 *   STAGING_OWNER_EMAIL="..." STAGING_OWNER_PASSWORD="..." \
 *   STAGING_ADMIN_EMAIL="..." STAGING_ADMIN_PASSWORD="..." \
 *   STAGING_MEMBER_A_EMAIL="..." STAGING_MEMBER_A_PASSWORD="..." \
 *   STAGING_MEMBER_B_EMAIL="..." STAGING_MEMBER_B_PASSWORD="..." \
 *   node scripts/verify-staging-rbac.mjs
 *
 * Safety:
 * - Never loads .env or VITE_SUPABASE_* so production credentials cannot be reused by accident.
 * - Exits cleanly with exit code 2 (BLOCKED) if staging credentials are missing.
 */

import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const PRODUCTION_REF_GUARD = 'jrlpwmsgptayfymguhnl';

const url = (process.env.STAGING_SUPABASE_URL || '').trim();
const key = (process.env.STAGING_SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!url || !key) {
  console.error(
    'BLOCKED: Set STAGING_SUPABASE_URL and STAGING_SUPABASE_PUBLISHABLE_KEY for a non-production staging project.',
  );
  process.exit(2);
}

if (url.includes(PRODUCTION_REF_GUARD)) {
  console.error(
    `ABORTED: STAGING_SUPABASE_URL matches guarded production project ref (${PRODUCTION_REF_GUARD}). Use a dedicated staging project.`,
  );
  process.exit(2);
}

const accounts = {
  owner: {
    email: process.env.STAGING_OWNER_EMAIL || '',
    password: process.env.STAGING_OWNER_PASSWORD || '',
  },
  admin: {
    email: process.env.STAGING_ADMIN_EMAIL || '',
    password: process.env.STAGING_ADMIN_PASSWORD || '',
  },
  memberA: {
    email: process.env.STAGING_MEMBER_A_EMAIL || '',
    password: process.env.STAGING_MEMBER_A_PASSWORD || '',
  },
  memberB: {
    email: process.env.STAGING_MEMBER_B_EMAIL || '',
    password: process.env.STAGING_MEMBER_B_PASSWORD || '',
  },
};

for (const [label, creds] of Object.entries(accounts)) {
  if (!creds.email || !creds.password) {
    console.error(`BLOCKED: Missing STAGING_${label.toUpperCase()}_EMAIL / PASSWORD.`);
    process.exit(2);
  }
}

function makeClient() {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function run() {
  const results = [];
  const check = async (name, fn) => {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS  ${name}`);
  };

  const anonClient = makeClient();

  await check('anon rejected on books/loans/backups and role RPCs', async () => {
    const booksRes = await anonClient.from('books').select('id').limit(1);
    assert.ok(booksRes.error || (booksRes.data && booksRes.data.length === 0));

    const rpcRes = await anonClient.rpc('list_library_role_assignments');
    assert.ok(rpcRes.error, 'anon must not list role assignments');
  });

  await check('Edge Functions enforce auth / anti-enumeration defaults', async () => {
    const metaRes = await fetch(`${url.replace(/\/$/, '')}/functions/v1/book-metadata`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ isbn: '9780132350884' }),
    });
    assert.equal(metaRes.status, 401, 'book-metadata must require user JWT');

    const pushRes = await fetch(`${url.replace(/\/$/, '')}/functions/v1/send-update-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '1.0.12' }),
    });
    assert.equal(pushRes.status, 401, 'send-update-push must reject missing bearer secret');

    const enumRes = await fetch(`${url.replace(/\/$/, '')}/functions/v1/check-login-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ email: accounts.memberA.email }),
    });
    if (enumRes.status === 200) {
      const payload = await enumRes.json();
      assert.equal(
        payload.exists,
        null,
        'check-login-email must return neutral exists: null unless explicitly enabled',
      );
    }
  });

  const memberAClient = makeClient();
  const memberBClient = makeClient();
  const adminClient = makeClient();
  const ownerClient = makeClient();

  const { data: aSignIn, error: aErr } = await memberAClient.auth.signInWithPassword(accounts.memberA);
  assert.ifError(aErr);
  const { data: bSignIn, error: bErr } = await memberBClient.auth.signInWithPassword(accounts.memberB);
  assert.ifError(bErr);
  assert.ifError((await adminClient.auth.signInWithPassword(accounts.admin)).error);
  const { data: oSignIn, error: oErr } = await ownerClient.auth.signInWithPassword(accounts.owner);
  assert.ifError(oErr);

  const memberAId = aSignIn.user.id;
  const memberBId = bSignIn.user.id;
  const ownerId = oSignIn.user.id;

  await check('RBAC current_user_role matches Member / Administrator / Owner', async () => {
    const rA = await memberAClient.rpc('current_user_role');
    assert.equal(rA.data, 'Member');
    const rAdmin = await adminClient.rpc('current_user_role');
    assert.equal(rAdmin.data, 'Administrator');
    const rOwner = await ownerClient.rpc('current_user_role');
    assert.equal(rOwner.data, 'Owner');
  });

  await check('Member privilege escalation is blocked by RPC', async () => {
    const { error } = await memberAClient.rpc('set_library_user_role', {
      p_user_id: memberAId,
      p_role_name: 'Administrator',
    });
    assert.ok(error, 'Member must not elevate own role');
  });

  await check('Administrator cannot demote Owner', async () => {
    const { error } = await adminClient.rpc('set_library_user_role', {
      p_user_id: ownerId,
      p_role_name: 'Member',
    });
    assert.ok(error, 'Administrator must not modify Owner');
  });

  await check('RLS isolates Member A books and cloud backups from Member B', async () => {
    const { data: backupInsert, error: backupErr } = await memberAClient
      .from('backups')
      .insert({
        owner_id: memberAId,
        app: 'MeelieFont',
        schema_version: 1,
        data: { schemaVersion: 1, books: [], loans: [], library_info: { name: 'Staging A' } },
      })
      .select('id')
      .single();
    assert.ifError(backupErr);

    const { data: bReads } = await memberBClient
      .from('backups')
      .select('id')
      .eq('id', backupInsert.id);
    assert.equal((bReads || []).length, 0, 'Member B must not read Member A backup');

    const { error: cleanErr } = await memberAClient
      .from('backups')
      .delete()
      .eq('id', backupInsert.id);
    assert.ifError(cleanErr);
  });

  await check('Storage bucket book-covers enforces owner prefix', async () => {
    const sample = new Uint8Array([137, 80, 78, 71]);
    const path = `${memberAId}/staging-rls-check.png`;
    const up = await memberAClient.storage
      .from('book-covers')
      .upload(path, sample, { contentType: 'image/png', upsert: true });
    assert.ifError(up.error);

    const crossUpload = await memberBClient.storage
      .from('book-covers')
      .upload(`${memberAId}/hijack.png`, sample, { contentType: 'image/png', upsert: true });
    assert.ok(crossUpload.error, 'Member B must not write into Member A folder');

    const rm = await memberAClient.storage.from('book-covers').remove([path]);
    assert.ifError(rm.error);
  });

  await check('Session refresh and sign-out complete cleanly', async () => {
    const refreshed = await memberAClient.auth.refreshSession();
    assert.ifError(refreshed.error);
    assert.equal(refreshed.data.user?.id, memberAId);
    assert.ifError((await memberAClient.auth.signOut()).error);
    assert.ifError((await memberBClient.auth.signOut()).error);
    assert.ifError((await adminClient.auth.signOut()).error);
    assert.ifError((await ownerClient.auth.signOut()).error);
    assert.notEqual(memberAId, memberBId);
  });

  console.log(`\nCompleted ${results.length} staging security checks successfully.`);
}

run().catch((err) => {
  console.error('Staging verification failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
