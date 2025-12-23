import cron from 'node-cron';
import dayjs from 'dayjs';
import { Registration } from '../models/Registration.js';

const DEFAULT_MONTHS = Number(process.env.RETENTION_MONTHS || 6);
const BATCH_LIMIT = Number(process.env.RETENTION_BATCH_LIMIT || 200);

function buildAnonymizedEmail(reg) {
  // stable but non-identifying; helps differentiate rows if needed
  return `anon-${String(reg._id)}@example.invalid`;
}

async function sweepOnce() {
  const months = DEFAULT_MONTHS > 0 ? DEFAULT_MONTHS : 6;
  const cutoff = dayjs().subtract(months, 'month').toDate();

  const toProcess = await Registration.find({
    createdAt: { $lte: cutoff },
    anonymizedAt: { $exists: false }
  }).limit(BATCH_LIMIT);

  if (!toProcess.length) return;

  for (const reg of toProcess) {
    try {
      reg.user = undefined; // drop user reference to avoid PII/linkage
      reg.name = '[redacted]';
      reg.email = buildAnonymizedEmail(reg);
      reg.idNumber = undefined;
      reg.visitorPhone = undefined;
      reg.visitorIdNumber = undefined;
      reg.stripePaymentIntentId = undefined;
      reg.paymentMethod = reg.paymentMethod === 'card' ? 'card' : reg.paymentMethod || 'none';
      reg.anonymizedAt = new Date();
      await reg.save();
    } catch (e) {
      console.log('[dataRetention] failed to anonymize', reg._id, e.message);
    }
  }

  console.log(`[dataRetention] anonymized ${toProcess.length} registrations (cutoff ${cutoff.toISOString()})`);
}

let started = false;
export function startDataRetentionJob() {
  if (started) return;
  started = true;

  // run daily at 03:00 server time
  cron.schedule('0 3 * * *', () => {
    sweepOnce().catch(err => console.error('[dataRetention] sweep error', err));
  });

  // also run once on boot (non-blocking)
  sweepOnce().catch(err => console.error('[dataRetention] initial sweep error', err));

  console.log(`[dataRetention] scheduled with cutoff ${DEFAULT_MONTHS} months, batch ${BATCH_LIMIT}`);
}
