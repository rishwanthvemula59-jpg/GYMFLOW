const nodemailer = require("nodemailer");

/**
 * Send an email using Gmail SMTP via Nodemailer.
 * Requires EMAIL_USER and EMAIL_PASS (Gmail App Password) in .env.
 */
async function sendEmail({ to, subject, text }) {
  const emailUser = (process.env.EMAIL_USER || "").trim();
  const emailPass = (process.env.EMAIL_PASS || "").trim();

  if (!emailUser || !emailPass) {
    const configError = new Error(
      "Email OTP is not configured. Set EMAIL_USER and EMAIL_PASS in backend/.env."
    );
    configError.statusCode = 503;
    throw configError;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });

  await transporter.sendMail({
    from: `"GymFlow" <${emailUser}>`,
    to,
    subject,
    text,
  });
}

module.exports = { sendEmail };
