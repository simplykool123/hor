# WhatsApp OTP Login — One-Time Setup

The "Mobile + WhatsApp OTP" login tab on the website calls two API
endpoints (`POST /api/auth/otp/send` and `/api/auth/otp/verify`) that
send a 6-digit code over the Meta WhatsApp Cloud API and verify it
against a Supabase-stored hash. The whole flow is direct-to-Meta —
there is no Twilio, no monthly fee, ~₹0.115 per OTP.

Before the feature works in production you must complete **two** steps:

---

## 1. Create the `otp_codes` table in Supabase

Open the Supabase project (`gtyxjbpbsvzdqfiamnvh`) → **SQL Editor** → paste
the contents of `otp_codes.sql` from this folder → Run. It creates a
RLS-locked `public.otp_codes` table that only the service-role key can read.

You only need to run this once per environment (dev + prod).

The same script also installs a **pg_cron job** (`otp_codes_cleanup_daily`)
that runs every day at 03:17 UTC and deletes rows where `consumed_at IS
NOT NULL` or `expires_at < now() - interval '7 days'`. This keeps the
per-phone lookup indexes fast as the site scales — without it the table
grows by one row per OTP request forever. The script is idempotent, so
re-running `otp_codes.sql` after edits will simply replace the cleanup
function and reschedule the job.

> ℹ️ `pg_cron` is preinstalled on Supabase but the schedule lives in the
> `cron` schema, which only the `postgres` role can manage. Running the
> SQL file from the Supabase SQL Editor (which uses `postgres`) works;
> running it via the service-role API key will fail on the
> `cron.schedule(...)` line.

## 2. Provision Meta WhatsApp Cloud API

1. Finish Meta Business Verification for HEER on
   <https://business.facebook.com>. (One-time; takes 1–3 business days.)
2. Create a **WhatsApp Business Account (WABA)** under the verified business.
3. **Add a phone number** to the WABA and complete the OTP verification on
   that number. (Use a brand-new number — once added it can no longer be used
   in the personal WhatsApp app.)
4. Create an **Authentication template** named e.g. `heer_otp` with:
   - Category: **Authentication**
   - Body: `Your HEER verification code is {{1}}. Do not share it with anyone.`
   - Button: **Copy code** (one-tap autofill)
   - Submit for review — Meta usually approves authentication templates in
     under an hour.
5. Create a **System User** in Business Settings → Users → System Users:
   - Role: **Admin** on the HEER business
   - Generate a token with the `whatsapp_business_messaging` and
     `whatsapp_business_management` permissions
   - **Set "Token expiration: Never"** so it doesn't rotate behind your back
6. From the WABA dashboard copy the **Phone Number ID** (a long numeric ID
   shown next to the registered number).

Then add four secrets via Replit's Secrets tab (or `setEnvVars` in the
shell). Both **shared** (so dev + prod use them):

| Key                            | Where to find it                                 |
|--------------------------------|--------------------------------------------------|
| `WHATSAPP_PHONE_NUMBER_ID`     | WABA dashboard → "Phone numbers" → ID column     |
| `WHATSAPP_ACCESS_TOKEN`        | System User token from step 5                    |
| `WHATSAPP_AUTH_TEMPLATE_NAME`  | The template name you registered (e.g. `heer_otp`) |
| `WHATSAPP_TEMPLATE_LANGUAGE`   | BCP-47 code matching the template (default `en_US`) |

> ℹ️ The WABA ID itself is not needed at runtime — Meta keys messages off
> the Phone Number ID. Keep it filed away in case you ever need to manage
> templates programmatically.

---

## Rotating the access token

Even "Never expire" tokens get revoked when a System User is reset or
demoted. To rotate:

1. Generate a new token in Business Settings → System Users → "Generate token"
2. Open the Replit Secrets tab and **edit** `WHATSAPP_ACCESS_TOKEN` in
   place — no redeploy needed, the API server reads `process.env` on every
   request via `lib/whatsapp.ts`.

If `/api/auth/otp/send` starts returning `whatsapp_send_failed` and the
error log says "OAuthException: invalid_token", that's the rotation signal.

---

## Cost & limits

- Authentication templates cost ~₹0.115 per delivered message in India
  (Meta's "authentication-marketing" rate, May 2025).
- Per-phone limits enforced in `routes/otp.ts`:
  - 5 sends per phone per rolling hour
  - 30 second cooldown between sends
  - 5 verify attempts per code, then the code is burned
- Codes expire after 5 minutes and are single-use.

## Customer linking

When a user signs in via OTP:

1. Phone is normalised to E.164 (`+91XXXXXXXXXX`).
2. We look up `public.customers` by `phone`. If a row exists we reuse it —
   no duplicates.
3. If no row exists we insert one with `signup_source = 'website'` and
   `category = 'B2C'`, matching the email-signup path's defaults so the
   ERP treats the customer identically.
4. The Supabase auth user gets a synthetic email `phone-{e164}@otp.heer.local`
   plus `user_metadata.phone = +91XXXXXXXXXX`. Checkout's auth middleware
   (`razorpay.ts → requireSupabaseAuth`) looks up the customer by
   `user_metadata.phone` first, so the linkage works regardless of email.
