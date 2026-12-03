const EmailTemplate = require("../models/emailTemplate.js");
const { sendMail } = require("./send-mail.js");
const { formatHtmlForEmail } = require("./invitationHtml.js");

const LMS_TEMPLATE_KEYS = {
  DIY: "lms-access-diy",
  DWY: "lms-access-dwy",
};

const DEFAULT_SUBJECTS = {
  DIY: "Your DIY Learning Center Access",
  DWY: "Your DWY Learning Center Access",
};

const DEFAULT_HTML = {
  DIY: `<p>Hi {{firstName}},</p>
<p>Thank you for choosing the <strong>DIY</strong> support option ({{planName}}).</p>
<p>Here is how to access your Learning Center resources for the DIY path. Replace this message in Admin → LMS Access with your final DIY instructions.</p>
<p>— Capturing Story Gems</p>`,
  DWY: `<p>Hi {{firstName}},</p>
<p>Thank you for choosing the <strong>DWY</strong> support option ({{planName}}).</p>
<p>Here is how to access your Learning Center resources for the DWY path. Replace this message in Admin → LMS Access with your final DWY instructions.</p>
<p>— Capturing Story Gems</p>`,
};

function interpolate(html, data) {
  let out = String(html || "");
  for (const [key, value] of Object.entries(data)) {
    const safeValue = String(value ?? "");
    out = out.replace(new RegExp(`{{\\s*${key}\\s*}}`, "g"), safeValue);
  }
  return out;
}

function resolveFirstName(email, fullName) {
  if (fullName && String(fullName).trim()) {
    return String(fullName).trim().split(/\s+/).filter(Boolean)[0] || "there";
  }
  const local = String(email || "").split("@")[0] || "there";
  return local;
}

/**
 * Send the admin-editable LMS Access email for DIY or DWY plan purchases.
 * No-op (returns skipped) for other plan types.
 */
async function sendLmsAccessEmail({
  planType,
  planName,
  toEmail,
  fullName,
} = {}) {
  const type = String(planType || "").toUpperCase();
  const key = LMS_TEMPLATE_KEYS[type];
  if (!key) {
    return { sent: false, skipped: true, reason: `Not an LMS plan type: ${type}` };
  }

  const email = String(toEmail || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { sent: false, skipped: false, reason: "Missing recipient email" };
  }

  const templateDoc = await EmailTemplate.findOne({ key }).lean();
  const subject =
    String(templateDoc?.subject || "").trim() || DEFAULT_SUBJECTS[type];
  const rawHtml =
    String(templateDoc?.html || "").trim() || DEFAULT_HTML[type];

  const firstName = resolveFirstName(email, fullName);
  const html = interpolate(rawHtml, {
    firstName,
    email,
    planName: planName || type,
    planType: type,
    fullName: fullName || firstName,
  });

  const formattedHtml = formatHtmlForEmail(html);
  const emailBody = `
<div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; font-size: 14px; line-height: 1.5; color: #4b5563; max-width: 600px; margin: 0 auto; padding: 20px;">
  ${formattedHtml}
</div>
  `.trim();

  await sendMail(emailBody, { subject, to_email: email });
  return { sent: true, skipped: false, key, subject };
}

module.exports = {
  LMS_TEMPLATE_KEYS,
  DEFAULT_SUBJECTS,
  DEFAULT_HTML,
  sendLmsAccessEmail,
};
