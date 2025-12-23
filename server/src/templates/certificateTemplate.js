export function generateCertificateHtml({ fullName, eventTitle, eventDate, eventLocation, eventLink }){
  const dateStr = new Date(eventDate).toLocaleString();
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #222;">
      <div style="max-width:700px;margin:0 auto;padding:24px;border:1px solid #eee;border-radius:8px;">
        <h2 style="text-align:center;color:#0b5;">Certificate of Attendance</h2>
        <p>Dear <strong>${fullName}</strong>,</p>
        <p>Thank you for attending the workshop <strong>${eventTitle}</strong>.</p>
        <p>
          Event details:<br/>
          <strong>Date:</strong> ${dateStr}<br/>
          <strong>Location:</strong> ${eventLocation || '—'}
        </p>
        <p>
          We appreciate your participation. You can go to the event page to leave feedback, rate the workshop, or read more details:
        </p>
        <p style="text-align:center;margin:18px 0;">
          <a href="${eventLink}" style="display:inline-block;padding:10px 14px;background:#0366d6;color:#fff;border-radius:6px;text-decoration:none;">View event and rate</a>
        </p>
        <p>Best regards,<br/>CampusConnect3 Team</p>
        <hr/>
        <small style="color:#666">This is an automated message — do not reply to this email.</small>
      </div>
    </div>
  `;
}
