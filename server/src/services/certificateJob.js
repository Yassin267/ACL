import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { sendMail } from './mailer.js';
import { generateCertificateHtml } from '../templates/certificateTemplate.js';

const CHECK_INTERVAL_MS = Number(process.env.CERT_CHECK_INTERVAL_MS || 60_000); // default: 1 minute
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

async function processEndedWorkshops() {
  try {
    const now = new Date();
    // find workshops that ended in the past (we'll process registrations individually and avoid double-sends by flag)
    const events = await Event.find({ type: 'workshop', endAt: { $lte: now } }).lean();
    if (!events || events.length === 0) return;

    for (const ev of events) {
      try {
        // load registrations for this event that haven't been sent a certificate yet
        const regs = await Registration.find({ event: ev._id, certificateSent: { $ne: true }, status: 'registered' }).populate('user', 'firstName lastName email').exec();
        if (!regs || regs.length === 0) continue;

        for (const r of regs) {
          try {
            // mark attended and send certificate
            r.attended = true;
            const fullName = r.name || (r.user ? `${r.user.firstName || ''} ${r.user.lastName || ''}`.trim() : r.email);
            const eventLink = `${CLIENT_URL}/events/${String(ev._id)}`;
            const html = generateCertificateHtml({ fullName, eventTitle: ev.title, eventDate: ev.endAt || ev.startAt, eventLocation: ev.location, eventLink });

            // send email
            await sendMail(r.email, `Certificate of attendance — ${ev.title}`, html);

            // flag as sent
            r.certificateSent = true;
            r.certificateSentAt = new Date();
            await r.save();
            console.log('[certificateJob] sent certificate to', r.email, 'for event', ev._id);
          } catch (inner) {
            console.error('[certificateJob] failed to send for reg', r._id, inner && inner.message);
          }
        }
      } catch (e) {
        console.error('[certificateJob] failed processing event', ev._id, e && e.message);
      }
    }
  } catch (e) {
    console.error('[certificateJob] global failure', e && e.message);
  }
}

let intervalHandle = null;
export function startCertificateJob() {
  if (intervalHandle) return;
  console.log('[certificateJob] starting, interval ms=', CHECK_INTERVAL_MS);
  // run immediately then schedule
  processEndedWorkshops().catch(e => console.error(e));
  intervalHandle = setInterval(processEndedWorkshops, CHECK_INTERVAL_MS);
}

export function stopCertificateJob() {
  if (!intervalHandle) return;
  clearInterval(intervalHandle);
  intervalHandle = null;
}
