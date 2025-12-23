import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

async function run() {
  await connectDB();
  const db = mongoose.connection.db;
  const col = db.collection('users');

  const idx = await col.indexes();
  const emailIdx = idx.filter(i => JSON.stringify(i.key) === JSON.stringify({ email: 1 }));
  if (emailIdx.length <= 1) {
    console.log('✅ No duplicate email index to remove.');
    process.exit(0);
  }

  const nonUnique = emailIdx.find(i => !i.unique);
  if (nonUnique) {
    console.log('🧹 Dropping non-unique email index:', nonUnique.name);
    await col.dropIndex(nonUnique.name);
    console.log('✅ Dropped non-unique email index.');
  } else {
    const toDrop = emailIdx.slice(1);
    for (const i of toDrop) {
      console.log('🧹 Dropping extra email index:', i.name);
      await col.dropIndex(i.name);
    }
    console.log('✅ Cleaned duplicate unique indexes.');
  }

  process.exit(0);
}

run().catch(err => { console.error('❌ fixIndexes error:', err); process.exit(1); });
