import { Router } from "express";
import Joi from "joi";
import { sendEmail } from "../services/mailer.js";

const r = Router();

const faqSchema = Joi.object({
  email: Joi.string().email().required(),
  message: Joi.string().min(5).max(2000).required(),
});

r.post("/contact", async (req, res) => {
  const { value, error } = faqSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.message });

  const to = process.env.SMTP_USER || process.env.FROM_EMAIL || "admin@localhost";
  const subject = `Contact from ${value.email}`;
  const html = `
    <div style="font-family:system-ui,Segoe UI,Arial">
      <p><b>From:</b> ${value.email}</p>
      <p><b>Message:</b></p>
      <pre style="white-space:pre-wrap;font:inherit">${value.message}</pre>
    </div>
  `;
  try {
    await sendEmail(to, subject, html);
    res.json({ ok: true, delivered: true });
  } catch {
    res.json({ ok: true, delivered: false, note: "Delivered via SMTP or console log." });
  }
});

export default r;
