import dotenv from 'dotenv';
dotenv.config({ path: './.env' });
import mongoose from 'mongoose';
import { Registration } from '../models/Registration.js';
import User from '../models/User.js';

async function main() {
  const argv = process.argv.slice(2);
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const val = argv[i+1] && !argv[i+1].startsWith('--') ? argv[i+1] : true;
      args[key] = val;
    }
  }

  const { eventId, userId, userEmail } = args;
  if (!eventId || (!userId && !userEmail)) {
    console.error('Usage: node src/scripts/markAttended.js --eventId <eventId> (--userId <userId> | --userEmail <email>)');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI || process.env.MONGO_URI_FALLBACK;
  if (!uri) {
    console.error('MONGO_URI not set in .env');
    process.exit(1);
  }

  await mongoose.connect(uri, { });
  console.log('Connected to MongoDB');

  let uid = userId;
  if (!uid && userEmail) {
    const u = await User.findOne({ email: userEmail.toLowerCase().trim() }).select('_id').lean();
    if (!u) {
      console.error('User not found for email', userEmail);
      process.exit(1);
    }
    uid = u._id;
  }

  const reg = await Registration.findOne({ event: eventId, user: uid });
  if (!reg) {
    console.error('Registration not found for event/user');
    process.exit(1);
  }

  reg.attended = true;
  await reg.save();
  console.log('Marked attended for registration', reg._id.toString());
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
