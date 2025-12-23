import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

dotenv.config({ path: './.env' });

import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';

async function main() {
  const argv = process.argv.slice(2);
  const params = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) params[argv[i].slice(2)] = argv[i+1];
  }

  const { userEmail, eventId, score = '5', comment = 'Great event!' } = params;
  if (!userEmail && !eventId) {
    console.error('Usage: node src/scripts/testRatingFlow.js --userEmail <email> --eventId <id> [--score 5] [--comment "text"]');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI || process.env.MONGO_URI_FALLBACK;
  if (!uri) throw new Error('MONGO_URI not set');
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  const user = userEmail ? await User.findOne({ email: userEmail.toLowerCase().trim() }) : await User.findOne({});
  if (!user) {
    console.error('User not found for', userEmail);
    process.exit(1);
  }

  const ev = eventId ? await Event.findById(eventId) : await Event.findOne({});
  if (!ev) {
    console.error('Event not found for', eventId);
    process.exit(1);
  }

  let reg = await Registration.findOne({ event: ev._id, user: user._id });
  if (!reg) {
    reg = await Registration.create({ event: ev._id, user: user._id, name: user.firstName || user.email, email: user.email, attended: true, paid: false });
    console.log('Created registration', reg._id.toString());
  } else {
    reg.attended = true;
    await reg.save();
    console.log('Marked existing registration attended');
  }

  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET || 'nosecret', { expiresIn: '7d' });

  // Use global fetch (Node 18+) to call endpoints
  const base = process.env.SERVER_PUBLIC_URL || 'http://localhost:5002';

  console.log('Posting rating...');
  try {
    const r = await fetch(`${base}/api/events/${ev._id}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ score: Number(score) })
    });
    console.log('Rating status', r.status);
    console.log('Rating response:', await r.text());
  } catch (e) { console.error('Rating request failed', e); }

  console.log('Posting comment...');
  try {
    const r2 = await fetch(`${base}/api/events/${ev._id}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ text: comment })
    });
    console.log('Comment status', r2.status);
    console.log('Comment response:', await r2.text());
  } catch (e) { console.error('Comment request failed', e); }

  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
