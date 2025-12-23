import nodemailer from 'nodemailer';

const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true';
const port = Number(process.env.SMTP_PORT || (secure ? 465 : 587));

const transporter = nodemailer.createTransport({
  // default to Gmail's SMTP host (previously was 'smtp.mail.gmail.com' which does not resolve)
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port,
  secure, // true for 465, false for 587
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  tls: { rejectUnauthorized: String(process.env.SMTP_IGNORE_TLS_ERRORS || '').toLowerCase() !== 'true' ? true : false }
});

export async function sendMail(to, subject, html, attachments) {
  if (process.env.NODE_ENV !== 'production') {
    console.log('📧 [DEV] Email preview');
    console.log('→ To:', to);
    console.log('→ Subject:', subject);
    console.log('→ HTML length:', (html || '').length);
    if (attachments && attachments.length) console.log('→ Attachments:', attachments.map(a=>a.filename || a.cid));
  }
  try {
    const msg = {
      from: process.env.FROM_EMAIL || process.env.SMTP_USER || 'no-reply@campusconnect3',
      to,
      subject,
      html
    };
    if (attachments && attachments.length) msg.attachments = attachments;
    await transporter.sendMail(msg);
  } catch (err) {
    console.log('📧 Email send error:', err.message);
    if (process.env.NODE_ENV === 'production') throw err;
  }
}

export const sendEmail = sendMail;

export async function sendWarningEmail(user, comment) {
  const html = `
    <h2>⚠️ Warning: Your Comment Was Removed</h2>
    <p>Hello ${user.firstName || 'User'},</p>
    <p>An administrator has removed one of your comments on the event.</p>
    <p><strong>Your Comment:</strong> "${comment.text}"</p>
    <p><strong>Reason:</strong> Inappropriate content</p>
    <p>If you believe this was a mistake, please contact support.</p>
    <p>Regards,<br/>CampusConnect Team</p>
  `;
  
  return sendMail(user.email, '[EXTERNAL EMAIL] - Warning: Comment removed by admin', html);
}
