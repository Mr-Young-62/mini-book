# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-03] Never leak server secrets into client env or release bundles**
   Do instead: keep only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY` fallback) in frontend `.env`, and reject `sb_secret_` or `service_role` JWTs in `src/lib/supabase.ts`.

2. **[2026-12-03] Prevent Supabase host bypass when build env URL is empty**
   Do instead: enforce the `validateSupabaseConfigInput` allowlist (`https://*.supabase.co`, `buildHost`, `localhost`/`127.0.0.1`) even when `VITE_SUPABASE_URL` at build time is unset.

3. **[2026-12-03] Keep login email check anti-enumeration and rate-limited**
   Do instead: keep `public.check_email_registered` locked to `service_role`, enforce 6 req/min/IP in `supabase/functions/check-login-email/`, and fall back silently to `AuthPage` `credentials` mode when rate-limited or undeployed.

4. **[2026-12-03] Guard Web Push and local JSON backup inputs against injection and SSRF**
   Do instead: filter `push_subscriptions` endpoints through `isAllowedPushEndpoint` (HTTPS official push hosts only), and validate JSON backups in `src/lib/localBackup.ts` (max 10 MB, `schemaVersion: 1`, strip `owner_id`/tokens, allow `https://` or base64 image data URIs only).

5. **[2026-12-03] Keep CSP synchronized across Web, Vercel, and Tauri**
   Do instead: update `index.html`, `vercel.json`, and `src-tauri/tauri.conf.json` together (`script-src 'self'`, `object-src 'none'`, official `connect-src` domains only).

6. **[2026-12-03] Follow ponytail discipline before adding helpers or dependencies**
   Do instead: reuse existing `src/lib/` utilities and Warm Paper components first, avoid unnecessary wrappers, and keep `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, and `@capacitor/cli` in `devDependencies` aligned with `package-lock.json`.

## Shell & Command Reliability
1. **[2026-12-03] Vitest v5 fails with worker config error when run via npm --prefix on Windows**
   Do instead: run Vitest commands from the repository root (`cd` or `Push-Location` / `Pop-Location`).

2. **[2026-12-03] Windows sandbox hits transient EPERM mkdir errors during npm ci**
   Do instead: rerun the exact same `npm ci` command once or twice before treating it as a real permission issue.

3. **[2026-12-03] Test live scanner camera on physical Android without building an APK**
   Do instead: run `npm run dev` and `adb reverse tcp:3000 tcp:3000`, then open `http://localhost:3000` in Chrome on the USB-debugging device (treated as a secure context).

## Domain Behavior Guardrails
1. **[2026-12-03] Missing GitHub Actions secrets silently drop release builds into Local Mode**
   Do instead: verify `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured in repository Actions secrets before cutting APK, OTA, Tauri, or Vercel Cloud releases.

2. **[2026-12-03] Android WebView ignores blob: downloads on anchor tags**
   Do instead: export JSON on Android via `navigator.share` with a `.json` `File` first, fall back to clipboard copy, and use `<a download>` only as final fallback.

3. **[2026-12-03] OTA bundle rollback and Ed25519 key rotation constraints**
   Do instead: keep the public key in `src/services/updateService.ts` matched to `UPDATER_SIGNING_PRIVATE_KEY`; note `MainActivity.java` auto-rolls back after more than 2 boot failures and old-key devices need a full APK update before OTA resumes.

4. **[2026-12-03] Never use OS-native form controls or blocking browser dialogs**
   Do instead: replace `<select>`, `<input type="date">`, and `window.confirm`/`alert`/`prompt` with Warm Paper `DatePicker`, `CategorySelect`, `RoleSelect`, and inline popovers; keep `capacitor.config.ts` splash `#FAF7F0` aligned with `--color-surface`.

5. **[2026-12-03] Portaled popovers inside useDialogA11y modals lose Tab focus**
   Do instead: intercept `Tab` in the capture phase (`stopPropagation()`) inside `document.body` portals such as `DatePicker` and `RoleSelect`.

6. **[2026-12-03] Mobile sticky bars misalign below status bar and header insets**
   Do instead: measure actual `.main-header` + sticky bar heights dynamically before `window.scrollTo` (as in `SettingsPage.tsx`) and use `overflow: clip` instead of `overflow: hidden` on `.app-shell`.

7. **[2026-12-03] External library catalog covers without CORS headers trigger console errors**
   Do instead: skip canvas pixel extraction in `src/lib/bookColor.ts` (`canUseDirectCors`) for non-CORS hosts such as `perpustakaan.jakarta.go.id`.

## User Directives
1. **[2026-12-03] Communication style in Bahasa Indonesia without em dashes**
   Do instead: respond concisely in Bahasa Indonesia, use clickable `file:///` forward-slash links, and never use em dashes.

2. **[2026-12-03] Git mutation boundary**
   Do instead: never run `git commit` or `git push` unless explicitly instructed by the user.
