/**
 * Send an SMS message using Twilio's REST API via Node's built-in fetch().
 * Uses TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER from .env.
 */
async function sendTwilioSms(toMobile, bodyText) {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const fromNumber = (process.env.TWILIO_PHONE_NUMBER || "").trim();
  const countryCode = (process.env.TWILIO_COUNTRY_CODE || "+91").trim();

  if (!accountSid || !authToken || !fromNumber) {
    const configError = new Error(
      "Twilio is not configured in backend/.env (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER)."
    );
    configError.statusCode = 503;
    throw configError;
  }

  const trimmed = String(toMobile).trim();
  const toNumber = trimmed.startsWith("+") ? trimmed : `${countryCode}${trimmed}`;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

  const formBody = new URLSearchParams({
    To: toNumber,
    From: fromNumber,
    Body: process.env.TWILIO_TEMPLATE_BODY
      ? process.env.TWILIO_TEMPLATE_BODY.trim()
      : bodyText,
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formBody.toString(),
  });

  const data = await response.json();
  if (!response.ok) {
    const smsError = new Error(data.message || "Failed to send SMS via Twilio.");
    smsError.statusCode = 502;
    throw smsError;
  }

  return data;
}

module.exports = { sendTwilioSms };
