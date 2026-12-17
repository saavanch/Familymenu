# Family Menu

A weekly family menu for Indian home cooking: Monday to Saturday menus, a balance check, one merged shopping list and a Sunday prep checklist. Several people in a family share the same data live, with Admin and User roles. Any household can sign up for its own private family.

Built to the Family Menu PRD v1.0 (16 Dec 2026), MVP scope.

## What is already set up

**Supabase project `family-menu`** (Mumbai, ap-south-1, free plan), ref `nlyjqpiqghfnivvkgaur`:

- Schema for every PRD table, with row-level security on all of them (`supabase/migrations`).
- The 122 starter dishes, 8 fruits and 6 drinks loaded as the global catalogue (`starter-v1`).
- Functions for families, invites, roles, the week version guard, export and delete.
- Live updates (Realtime) switched on for the family tables.
- Four Edge Functions deployed: `invite`, `delete-account`, `saturday-reminder`, `recipe-fill`.
- Isolation tests in `supabase/tests/rls_isolation.sql`. They passed against the live database: a second family cannot read or write the first family's data, and a User cannot save a week, change settings or invite people. Invite links work once only, the primary admin cannot be demoted, and a stale write is rejected with `version_conflict`.

## Repository layout

```
packages/planner    Planner engine (pure TypeScript) + Vitest tests for PRD section 13
packages/catalogue  Starter cuisine pack (versioned JSON)
packages/art        Glossy 3D-style SVG illustrations for every dish, fruit, drink and ingredient, and the loading animation
apps/web            React + Vite PWA (installable, offline reading, push)
supabase/           Migrations, Edge Functions, tests, reminder cron SQL
```

## Run it locally

```bash
npm install
npm test            # planner acceptance tests
npm run dev         # http://localhost:5173
```

`apps/web/.env` already points at the `family-menu` project (the URL and publishable key are public by design).

## Before families use it (about 20 minutes)

1. **Deploy the web app.** On Vercel or Netlify, import the repo, set the root to `apps/web`, build command `npm run build`, output `dist`. Add the two `VITE_SUPABASE_*` variables from `apps/web/.env.example`. For single-page routing, add a rewrite of `/*` to `/index.html` (Netlify: `_redirects`; Vercel: `vercel.json` rewrites).
2. **Supabase Auth → URL configuration.** Set Site URL to your app's address and add it to Redirect URLs, so magic links and Google sign-in come back to the app.
3. **Email.** Supabase's built-in email is rate-limited and only good for testing. For real use, add SMTP under Auth → SMTP settings (Resend works well), and set these Edge Function secrets: `RESEND_API_KEY`, `INVITE_FROM` (for example `Family Menu <menu@yourdomain>`) and `APP_URL`. Without them, invites still work: the admin gets a link to copy and share.
4. **Google sign-in (optional).** Auth → Providers → Google, with a client ID and secret from Google Cloud.
5. **Saturday reminder (optional).**
   - Run `npx web-push generate-vapid-keys`.
   - Set the function secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:you@…`) and `CRON_SECRET`.
   - Put the public key in `VITE_VAPID_PUBLIC_KEY`.
   - Run `supabase/reminder_cron.sql` once, with your `CRON_SECRET` in place.
   - On iPhone, people need to add the app to the Home Screen before push works. Everyone else gets the Saturday banner anyway.
6. **Recipe fill (optional).** Set `ANTHROPIC_API_KEY`, which comes from the Claude Console and is separate from a Claude subscription. Then turn it on with:
   `update feature_flags set value = 'true' where key = 'recipe_llm_fill' and scope = 'platform';`

## How roles map to the PRD

| PRD action | Where it is enforced |
| --- | --- |
| Save a week | Row-level security on `weeks` (only admins may write `status = 'saved'`) |
| Change settings, diners, rotation | Row-level security on `family_settings`, `diners`, `dish_state` |
| Invite, change roles, remove, transfer, delete family | Security-definer functions that check the caller's role |
| Edit or delete a recipe | Admins: any family recipe. Users: only ones they created |
| Ticks, locks, swaps, suggest again | Any member; ticks are one row per item (last write wins) |

## Notes and open items

- Nutrition figures, quantities and the methods for the starter dishes are estimates written for this build. 16 dishes are marked "Check ingredients" for the family to confirm.
- With only 3 paneer roti dishes for 2 fixed paneer days, a paneer dish can repeat from the previous week. That is allowed by acceptance test 8 ("unless the library is too small").
- Community features (v2) have their tables, `events` log, `popular_dishes()` (5-family threshold) and feature flag in place, but no screens yet.
- Open questions from PRD section 14 are unchanged. This build follows the PRD as written: only Admins save weeks, a person can be in several families, and the operator has no routine access to family data.
