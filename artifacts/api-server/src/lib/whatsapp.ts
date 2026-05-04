// Meta WhatsApp Cloud API client.
//
// Sends authentication-template messages (HSM) for OTP delivery. Only the
// API server may call this — the System User access token is a long-lived
// secret and must never reach the browser.
//
// Required environment variables (all four come from Meta Business Manager):
//   WHATSAPP_PHONE_NUMBER_ID    – numeric ID of the WABA-registered phone.
//   WHATSAPP_ACCESS_TOKEN       – System User token with whatsapp_business_messaging
//                                 permission. Long-lived (no expiry by default).
//   WHATSAPP_AUTH_TEMPLATE_NAME – name of the approved authentication template
//                                 (e.g. "heer_otp"). Must use the standard
//                                 authentication category with one BODY {{1}}
//                                 placeholder for the code and a copy-code button.
//   WHATSAPP_TEMPLATE_LANGUAGE  – BCP-47 code matching the template language
//                                 (default "en_US" if unset).

import { logger } from "./logger";

const META_GRAPH_VERSION = "v21.0";

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env["WHATSAPP_PHONE_NUMBER_ID"] &&
      process.env["WHATSAPP_ACCESS_TOKEN"] &&
      process.env["WHATSAPP_AUTH_TEMPLATE_NAME"],
  );
}

/**
 * Send an authentication-template OTP message via WhatsApp Cloud API.
 * Throws on any non-2xx Meta response.
 */
export async function sendWhatsAppAuthOtp(args: {
  toE164: string;
  code: string;
}): Promise<void> {
  const phoneId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
  const token = process.env["WHATSAPP_ACCESS_TOKEN"];
  const templateName = process.env["WHATSAPP_AUTH_TEMPLATE_NAME"];
  const language = process.env["WHATSAPP_TEMPLATE_LANGUAGE"] ?? "en_US";

  if (!phoneId || !token || !templateName) {
    throw new Error(
      "WhatsApp Cloud API is not configured. Set WHATSAPP_PHONE_NUMBER_ID, " +
        "WHATSAPP_ACCESS_TOKEN and WHATSAPP_AUTH_TEMPLATE_NAME.",
    );
  }

  // Meta requires the recipient WITHOUT a leading "+".
  const to = args.toE164.replace(/^\+/, "");

  const body = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: language },
      components: [
        {
          type: "body",
          parameters: [{ type: "text", text: args.code }],
        },
        // Authentication templates also require the OTP button parameter so
        // the WhatsApp client renders the "Copy code" call-to-action.
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: args.code }],
        },
      ],
    },
  };

  const url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${phoneId}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    logger.error(
      { status: res.status, body: text.slice(0, 600) },
      "WhatsApp send failed",
    );
    throw new Error(
      `WhatsApp send failed (${res.status}): ${text.slice(0, 200) || "unknown error"}`,
    );
  }
}
