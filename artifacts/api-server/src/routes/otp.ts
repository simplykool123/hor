// WhatsApp-OTP login endpoints.
//
// POST /api/auth/otp/send                 { phone }            → { ok: true, resend_after_sec }
// POST /api/auth/otp/verify               { phone, code }      → { ok: true, token_hash, email }
// POST /api/auth/otp/change-phone/send    { phone }            → { ok: true, resend_after_sec }
//   (Authorization: Bearer <supabase-access-token>)
// POST /api/auth/otp/change-phone/verify  { phone, code }      → { ok: true, phone }
//   (Authorization: Bearer <supabase-access-token>)
//
// The browser then calls supabase.auth.verifyOtp({ token_hash, type: "magiclink" })
// with the returned token_hash to mint a real Supabase session.
//
// Security notes
//   • OTPs are 6 digits, valid 5 minutes, single-use, max 5 verify attempts.
//   • Max 5 sends per phone per rolling hour (DB-counted).
//   • Codes are stored as sha256(code + OTP_PEPPER) — never plaintext.
//   • System-User WhatsApp token never leaves the server.
//   • The OTP table has RLS on with no policies — clients can't touch it.

import crypto from "node:crypto";
import {
  Router,
  type IRouter,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { z } from "zod";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "../lib/supabase-admin";
import { isWhatsAppConfigured, sendWhatsAppAuthOtp } from "../lib/whatsapp";

const router: IRouter = Router();

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_VERIFY_ATTEMPTS = 5;
const SYNTHETIC_EMAIL_DOMAIN = "otp.heer.local";

function getPepper(): string {
  // Falls back to the Supabase service-role key so we never accidentally
  // hash with an empty pepper. Operators can override with OTP_PEPPER for
  // independent rotation.
  return (
    process.env["OTP_PEPPER"] ??
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??
    ""
  );
}

function hashCode(code: string): string {
  return crypto
    .createHash("sha256")
    .update(`${code}::${getPepper()}`)
    .digest("hex");
}

/**
 * Normalize a phone number to E.164 for India (+91...). Accepts:
 *   "9876543210", "09876543210", "+91 9876543210", "91-98765-43210", etc.
 * Returns null if it isn't a recognisable 10-digit Indian mobile.
 */
function normaliseIndianMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("91") && local.length === 12) local = local.slice(2);
  else if (local.startsWith("0") && local.length === 11) local = local.slice(1);
  if (local.length !== 10) return null;
  // Indian mobile numbers always begin 6/7/8/9.
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}

function syntheticEmailFor(e164: string): string {
  const slug = e164.replace(/\D/g, "");
  return `phone-${slug}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

const PhoneSchema = z.object({
  phone: z.string().min(4).max(40),
});

const VerifySchema = z.object({
  phone: z.string().min(4).max(40),
  code: z.string().regex(/^\d{6}$/, "Code must be 6 digits"),
});

type SendResult =
  | { ok: true; resend_after_sec: number; expires_in_sec: number }
  | { ok: false; status: number; body: Record<string, unknown> };

/**
 * Generate, persist, and deliver a fresh OTP to the given E.164 phone.
 * Enforces per-phone rate limits. Returns either a success payload or a
 * structured error the caller can ship straight back to the client.
 */
async function issueAndSendOtp(phoneE164: string, log: Request["log"]): Promise<SendResult> {
  const sb = getSupabaseAdmin();
  const now = Date.now();

  // ── Rate limit: cooldown + per-hour cap ────────────────────────────────
  const hourAgoIso = new Date(now - 60 * 60 * 1000).toISOString();
  const { data: recent, error: recentErr } = await sb
    .from("otp_codes")
    .select("created_at")
    .eq("phone", phoneE164)
    .gte("created_at", hourAgoIso)
    .order("created_at", { ascending: false });

  if (recentErr) {
    log.error({ err: recentErr }, "Failed to read otp_codes");
    return { ok: false, status: 500, body: { error: "otp_lookup_failed" } };
  }

  if ((recent ?? []).length >= MAX_SENDS_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      body: {
        error: "too_many_sends",
        message: "You've requested too many codes. Please try again in an hour.",
      },
    };
  }

  const lastIso = recent?.[0]?.created_at as string | undefined;
  if (lastIso) {
    const elapsed = now - new Date(lastIso).getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      return {
        ok: false,
        status: 429,
        body: {
          error: "cooldown",
          message: "Please wait before requesting another code.",
          retry_after_sec: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000),
        },
      };
    }
  }

  // ── Generate + persist ───────────────────────────────────────────────
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashCode(code);
  const expiresAt = new Date(now + OTP_TTL_MS).toISOString();

  const { error: insertErr } = await sb.from("otp_codes").insert({
    phone: phoneE164,
    code_hash: codeHash,
    expires_at: expiresAt,
  });

  if (insertErr) {
    log.error({ err: insertErr }, "Failed to insert otp_codes");
    return { ok: false, status: 500, body: { error: "otp_persist_failed" } };
  }

  // ── Deliver via WhatsApp ─────────────────────────────────────────────
  try {
    await sendWhatsAppAuthOtp({ toE164: phoneE164, code });
  } catch (err) {
    log.error({ err }, "WhatsApp delivery failed");
    return {
      ok: false,
      status: 502,
      body: {
        error: "whatsapp_send_failed",
        message:
          "Could not send the WhatsApp code right now. Please try again in a minute.",
      },
    };
  }

  return {
    ok: true,
    resend_after_sec: Math.ceil(RESEND_COOLDOWN_MS / 1000),
    expires_in_sec: Math.ceil(OTP_TTL_MS / 1000),
  };
}

type VerifyResult =
  | { ok: true }
  | { ok: false; status: number; body: Record<string, unknown> };

/**
 * Verify a submitted OTP for the given E.164 phone. On success, the code is
 * burned. On failure, the attempt counter is incremented (and the code burned
 * once too many wrong attempts have been made).
 */
async function consumeOtp(
  phoneE164: string,
  submittedCode: string,
  log: Request["log"],
): Promise<VerifyResult> {
  const sb = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  const { data: row, error: lookupErr } = await sb
    .from("otp_codes")
    .select("id, code_hash, attempts, expires_at, consumed_at")
    .eq("phone", phoneE164)
    .is("consumed_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupErr) {
    log.error({ err: lookupErr }, "Failed to read otp_codes for verify");
    return { ok: false, status: 500, body: { error: "otp_lookup_failed" } };
  }

  if (!row) {
    return {
      ok: false,
      status: 400,
      body: {
        error: "no_active_code",
        message: "Code expired or not found. Please request a new one.",
      },
    };
  }

  const otpRow = row as {
    id: string;
    code_hash: string;
    attempts: number;
    expires_at: string;
    consumed_at: string | null;
  };

  if (otpRow.attempts >= MAX_VERIFY_ATTEMPTS) {
    await sb.from("otp_codes").update({ consumed_at: nowIso }).eq("id", otpRow.id);
    return {
      ok: false,
      status: 429,
      body: {
        error: "too_many_attempts",
        message: "Too many wrong attempts. Please request a new code.",
      },
    };
  }

  const submittedHash = hashCode(submittedCode);
  const a = Buffer.from(submittedHash, "hex");
  const b = Buffer.from(otpRow.code_hash, "hex");
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!match) {
    await sb
      .from("otp_codes")
      .update({ attempts: otpRow.attempts + 1 })
      .eq("id", otpRow.id);
    return {
      ok: false,
      status: 400,
      body: {
        error: "wrong_code",
        message: "That code isn't right. Please try again.",
        attempts_remaining: Math.max(0, MAX_VERIFY_ATTEMPTS - otpRow.attempts - 1),
      },
    };
  }

  await sb.from("otp_codes").update({ consumed_at: nowIso }).eq("id", otpRow.id);
  return { ok: true };
}

interface AuthedReq extends Request {
  authUser: {
    id: string;
    email: string | null;
    user_metadata: Record<string, unknown>;
  };
}

/**
 * Require a valid Supabase access token (Authorization: Bearer ...).
 * Mirrors the helper in routes/razorpay.ts but doesn't auto-create a
 * customers row — change-phone is only meaningful for users who already
 * have a profile.
 */
async function requireSupabaseAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!isSupabaseAdminConfigured()) {
    res.status(503).json({ error: "supabase_not_configured" });
    return;
  }

  const header = req.header("authorization") ?? req.header("Authorization");
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: "missing_token" });
    return;
  }
  const token = match[1]!.trim();

  const sb = getSupabaseAdmin();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    req.log.warn({ err: error }, "Invalid Supabase token");
    res.status(401).json({ error: "invalid_token" });
    return;
  }

  (req as AuthedReq).authUser = {
    id: data.user.id,
    email: data.user.email ?? null,
    user_metadata: (data.user.user_metadata ?? {}) as Record<string, unknown>,
  };
  next();
}

router.post("/auth/otp/send", async (req, res) => {
  if (!isSupabaseAdminConfigured()) {
    res.status(503).json({ error: "supabase_not_configured" });
    return;
  }
  if (!isWhatsAppConfigured()) {
    res.status(503).json({
      error: "whatsapp_not_configured",
      message:
        "WhatsApp Cloud API is not configured on the server. Set WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN and WHATSAPP_AUTH_TEMPLATE_NAME.",
    });
    return;
  }

  const parsed = PhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const phone = normaliseIndianMobile(parsed.data.phone);
  if (!phone) {
    res.status(400).json({
      error: "invalid_phone",
      message: "Please enter a valid 10-digit Indian mobile number.",
    });
    return;
  }

  const result = await issueAndSendOtp(phone, req.log);
  if (!result.ok) {
    res.status(result.status).json(result.body);
    return;
  }
  res.json({
    ok: true,
    resend_after_sec: result.resend_after_sec,
    expires_in_sec: result.expires_in_sec,
  });
});

router.post("/auth/otp/verify", async (req, res) => {
  if (!isSupabaseAdminConfigured()) {
    res.status(503).json({ error: "supabase_not_configured" });
    return;
  }

  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const phone = normaliseIndianMobile(parsed.data.phone);
  if (!phone) {
    res.status(400).json({ error: "invalid_phone" });
    return;
  }

  const sb = getSupabaseAdmin();

  const verifyResult = await consumeOtp(phone, parsed.data.code, req.log);
  if (!verifyResult.ok) {
    res.status(verifyResult.status).json(verifyResult.body);
    return;
  }

  // ── Find or create the auth user keyed on synthetic email ─────────────
  const email = syntheticEmailFor(phone);

  const { data: created, error: createErr } = await sb.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: {
      name: phone,
      phone,
      signup_source: "website",
    },
  });

  if (createErr) {
    // Likely "User already registered" — find them and refresh metadata.
    const { data: list, error: listErr } = await sb.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    const users = (list?.users ?? []) as Array<{
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown> | null;
    }>;
    const found = users.find((u) => u.email?.toLowerCase() === email);
    if (listErr || !found?.id) {
      req.log.error(
        { err: createErr, listErr },
        "Failed to create or find auth user for OTP",
      );
      res.status(500).json({ error: "auth_user_create_failed" });
      return;
    }
    await sb.auth.admin.updateUserById(found.id, {
      user_metadata: {
        ...(found.user_metadata ?? {}),
        phone,
        signup_source: "website",
      },
    });
  } else if (!created?.user?.id) {
    req.log.error({}, "createUser returned no user");
    res.status(500).json({ error: "auth_user_create_failed" });
    return;
  }

  // ── Link / create the customers row by phone ───────────────────────────
  const { data: existingCustomer } = await sb
    .from("customers")
    .select("id, email, phone, name")
    .eq("phone", phone)
    .limit(1)
    .maybeSingle();

  if (!existingCustomer) {
    const { error: insertCustErr } = await sb.from("customers").insert({
      name: phone,
      phone,
      email,
      category: "B2C",
      is_active: true,
      signup_source: "website",
    } as Record<string, unknown>);
    if (insertCustErr) {
      const { error: retryErr } = await sb.from("customers").insert({
        name: phone,
        phone,
        email,
        category: "B2C",
        is_active: true,
      });
      if (retryErr) {
        req.log.error(
          { err: retryErr, firstErr: insertCustErr },
          "Failed to insert customer for OTP signup",
        );
      }
    }
  }

  // ── Mint a session via magic-link generation ───────────────────────────
  const { data: link, error: linkErr } = await sb.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (linkErr || !link?.properties?.hashed_token) {
    req.log.error({ err: linkErr }, "generateLink failed for OTP user");
    res.status(500).json({ error: "session_mint_failed" });
    return;
  }

  res.json({
    ok: true,
    token_hash: link.properties.hashed_token,
    email,
  });
});

// ── Change phone (authenticated) ────────────────────────────────────────
//
// Two-step flow that lets a signed-in customer move their account onto a
// new mobile number. Step 1 sends an OTP to the new phone. Step 2 verifies
// the OTP, then atomically updates:
//   • the customers row's phone (looked up by the auth user's current phone
//     metadata, falling back to email)
//   • auth user's user_metadata.phone
//   • auth user's email to syntheticEmailFor(newPhone) — which is what
//     guarantees the OLD phone can no longer log into this account (an OTP
//     login on the old number would land on a different synthetic email
//     and therefore a different auth user).

router.post("/auth/otp/change-phone/send", requireSupabaseAuth, async (req, res) => {
  if (!isWhatsAppConfigured()) {
    res.status(503).json({
      error: "whatsapp_not_configured",
      message:
        "WhatsApp Cloud API is not configured on the server. Set WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN and WHATSAPP_AUTH_TEMPLATE_NAME.",
    });
    return;
  }

  const parsed = PhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const newPhone = normaliseIndianMobile(parsed.data.phone);
  if (!newPhone) {
    res.status(400).json({
      error: "invalid_phone",
      message: "Please enter a valid 10-digit Indian mobile number.",
    });
    return;
  }

  const authedReq = req as AuthedReq;
  const currentPhone =
    typeof authedReq.authUser.user_metadata["phone"] === "string"
      ? (authedReq.authUser.user_metadata["phone"] as string).trim()
      : "";

  if (currentPhone && currentPhone === newPhone) {
    res.status(400).json({
      error: "same_phone",
      message: "This is already the phone number on your account.",
    });
    return;
  }

  // Refuse if another customer/auth user already owns the new number — it
  // would otherwise leave us with two accounts pointing at the same phone.
  const sb = getSupabaseAdmin();
  const { data: clash } = await sb
    .from("customers")
    .select("id")
    .eq("phone", newPhone)
    .limit(1)
    .maybeSingle();
  if (clash?.id) {
    res.status(409).json({
      error: "phone_in_use",
      message: "That phone number is already linked to another account.",
    });
    return;
  }

  const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
  const newSyntheticEmail = syntheticEmailFor(newPhone);
  const allUsers = (list?.users ?? []) as Array<{ id: string; email?: string | null }>;
  const existingAuthUser = allUsers.find(
    (u) => (u.email ?? "").toLowerCase() === newSyntheticEmail,
  );
  if (existingAuthUser && existingAuthUser.id !== authedReq.authUser.id) {
    res.status(409).json({
      error: "phone_in_use",
      message: "That phone number is already linked to another account.",
    });
    return;
  }

  const result = await issueAndSendOtp(newPhone, req.log);
  if (!result.ok) {
    res.status(result.status).json(result.body);
    return;
  }
  res.json({
    ok: true,
    resend_after_sec: result.resend_after_sec,
    expires_in_sec: result.expires_in_sec,
  });
});

router.post("/auth/otp/change-phone/verify", requireSupabaseAuth, async (req, res) => {
  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const newPhone = normaliseIndianMobile(parsed.data.phone);
  if (!newPhone) {
    res.status(400).json({ error: "invalid_phone" });
    return;
  }

  const authedReq = req as AuthedReq;
  const sb = getSupabaseAdmin();

  // Re-check uniqueness right before commit (the slot could have been
  // claimed by a concurrent signup between send and verify).
  const { data: clash } = await sb
    .from("customers")
    .select("id")
    .eq("phone", newPhone)
    .limit(1)
    .maybeSingle();
  if (clash?.id) {
    res.status(409).json({
      error: "phone_in_use",
      message: "That phone number is already linked to another account.",
    });
    return;
  }

  const newSyntheticEmail = syntheticEmailFor(newPhone);
  const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
  const allUsers = (list?.users ?? []) as Array<{ id: string; email?: string | null }>;
  const collidingAuthUser = allUsers.find(
    (u) => (u.email ?? "").toLowerCase() === newSyntheticEmail,
  );
  if (collidingAuthUser && collidingAuthUser.id !== authedReq.authUser.id) {
    res.status(409).json({
      error: "phone_in_use",
      message: "That phone number is already linked to another account.",
    });
    return;
  }

  const verifyResult = await consumeOtp(newPhone, parsed.data.code, req.log);
  if (!verifyResult.ok) {
    res.status(verifyResult.status).json(verifyResult.body);
    return;
  }

  // ── Locate the customer row tied to this auth user ────────────────────
  // Prefer phone match (mirrors how routes/razorpay.ts looks customers up),
  // then fall back to email. The customers row found here is the one we'll
  // re-point at the new number.
  const currentPhone =
    typeof authedReq.authUser.user_metadata["phone"] === "string"
      ? (authedReq.authUser.user_metadata["phone"] as string).trim()
      : "";
  const currentEmail = authedReq.authUser.email?.trim().toLowerCase() ?? "";

  type CustomerSnapshot = { id: string; phone: string | null; email: string | null };
  let customerSnapshot: CustomerSnapshot | null = null;
  if (currentPhone) {
    const { data: byPhone } = await sb
      .from("customers")
      .select("id, phone, email")
      .eq("phone", currentPhone)
      .limit(1)
      .maybeSingle();
    customerSnapshot = (byPhone as CustomerSnapshot | null) ?? null;
  }
  if (!customerSnapshot && currentEmail) {
    const { data: byEmail } = await sb
      .from("customers")
      .select("id, phone, email")
      .ilike("email", currentEmail)
      .limit(1)
      .maybeSingle();
    customerSnapshot = (byEmail as CustomerSnapshot | null) ?? null;
  }

  // ── Apply the change atomically across customers + auth.users ────────
  // We can't run a true cross-schema transaction from supabase-js, so we
  // simulate atomicity with snapshot + rollback:
  //
  //   1. Update customers.phone/email first (cheaper to undo).
  //   2. Update the auth user.
  //   3. If (2) fails, restore the customers row from the snapshot taken
  //      in (1). The OTP code is already burned, but no observable state
  //      has shifted: the user keeps their old phone-as-login.
  //
  // The customers update is performed first specifically so that an auth
  // failure (the riskier call) leaves us with both rollbacks possible.
  const isOtpAccount = (currentEmail || "").endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`);

  if (!customerSnapshot) {
    // No customers row to keep in sync — refuse rather than letting auth
    // and the profile drift apart. Users without a profile should add one
    // via Edit Profile first (or contact support).
    req.log.warn(
      { userId: authedReq.authUser.id, currentPhone, currentEmail },
      "change-phone verify: no customers row found for auth user",
    );
    res.status(409).json({
      error: "no_customer_profile",
      message:
        "We couldn't find a profile linked to your account. Please add your details under Edit Profile and try again.",
    });
    return;
  }

  {
    const customerPatch: Record<string, unknown> = { phone: newPhone };
    // Keep customers.email aligned with the synthetic email for OTP users
    // so future lookups by email still resolve to this row.
    if (isOtpAccount) customerPatch["email"] = newSyntheticEmail;

    const { error: custErr } = await sb
      .from("customers")
      .update(customerPatch)
      .eq("id", customerSnapshot.id);
    if (custErr) {
      req.log.error(
        { err: custErr, customerId: customerSnapshot.id },
        "Failed to update customers row for change-phone",
      );
      res.status(500).json({
        error: "customer_update_failed",
        message: "Could not update your profile. Please try again.",
      });
      return;
    }
  }

  const updatePayload: {
    user_metadata: Record<string, unknown>;
    email?: string;
  } = {
    user_metadata: {
      ...authedReq.authUser.user_metadata,
      phone: newPhone,
    },
  };
  if (isOtpAccount) {
    updatePayload.email = newSyntheticEmail;
  }

  const { error: authUpdateErr } = await sb.auth.admin.updateUserById(
    authedReq.authUser.id,
    updatePayload,
  );
  if (authUpdateErr) {
    // Roll the customers row back to its snapshot so the two stores stay
    // consistent. If even the rollback fails we have to surface that
    // loudly — operators must reconcile manually.
    if (customerSnapshot) {
      const { error: rollbackErr } = await sb
        .from("customers")
        .update({
          phone: customerSnapshot.phone,
          ...(isOtpAccount ? { email: customerSnapshot.email } : {}),
        })
        .eq("id", customerSnapshot.id);
      if (rollbackErr) {
        req.log.error(
          {
            err: rollbackErr,
            authErr: authUpdateErr,
            customerId: customerSnapshot.id,
          },
          "Auth update failed AND customers rollback failed — manual reconciliation required",
        );
        res.status(500).json({
          error: "change_phone_inconsistent",
          message:
            "We couldn't complete the update and couldn't fully undo it either. Please contact support.",
        });
        return;
      }
    }

    req.log.error(
      { err: authUpdateErr, userId: authedReq.authUser.id },
      "Failed to update auth user for change-phone — customers row rolled back",
    );
    res.status(500).json({
      error: "auth_update_failed",
      message: "Could not update your account. Please try again.",
    });
    return;
  }

  res.json({ ok: true, phone: newPhone });
});

export default router;
