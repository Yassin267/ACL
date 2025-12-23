import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { handleWebhook } from './controllers/paymentController.js';

import { connectDB } from './config/db.js';
import buildCors from './config/cors.js';
import router from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';
import { devLogger } from './middleware/devLogger.js';
import { startCertificateJob } from './services/certificateJob.js';
import { startEventReminderJobs } from './services/eventReminders.js';
import { startDataRetentionJob } from './services/dataRetention.js';
import path from 'path';

const app = express();

// DB
connectDB();

// Middleware
app.use(cors(buildCors()));
// Stripe webhook needs the raw body to validate signature — mount webhook before json parser
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleWebhook);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(morgan('dev'));
if (process.env.NODE_ENV !== 'production') {
  app.use(devLogger());
}

// Health
app.get('/api/health', (req, res) => {
  res.json({ ok: true, ts: new Date().toISOString(), env: process.env.NODE_ENV || 'dev' });
});

// API
app.use('/api', router);

// Serve uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// 404 + error
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => {
  console.log(`🚀 Server listening on http://localhost:${PORT}`);
  // start background jobs
  try { startCertificateJob(); } catch(e) { console.warn('Failed to start certificate job', e && e.message); }
  try { startEventReminderJobs(); } catch(e) { console.warn('Failed to start event reminder jobs', e && e.message); }
  try { startDataRetentionJob(); } catch(e) { console.warn('Failed to start data retention job', e && e.message); }
});
