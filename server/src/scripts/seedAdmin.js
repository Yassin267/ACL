import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import { User, Roles } from '../models/User.js';

async function main() {
  await connectDB();
  const email = 'admin@guc.edu.eg';
  const existing = await User.findOne({ email });
  if (existing) {
    console.log('✅ Admin already present');
    console.log('📧 Email:', email);
    return process.exit(0);
  }
  const hashed = await bcrypt.hash('123456', 10);
  await User.create({
    role: Roles.ADMIN,
    name: 'admin',
    email,
    password: hashed,
    verified: true,
    mustVerifyMail: false,
    blocked: false
  });
  console.log('✅ Admin created');
  console.log('📧 Email:', email);
  console.log('🔐 Password: 123456');
  process.exit(0);
}

main().catch(e => { console.error('❌ Seed error', e); process.exit(1); });
