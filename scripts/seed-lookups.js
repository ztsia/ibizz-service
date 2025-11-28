const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const LookupTable = require('../src/models/LookupTable');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function main() {
  const args = process.argv.slice(2);
  const fileArgIndex = args.findIndex((a) => a === '--file');
  const filePath = fileArgIndex !== -1 ? args[fileArgIndex + 1] : null;
  if (!filePath) {
    console.error('Missing --file <path-to-json>');
    process.exit(1);
  }
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
  const raw = fs.readFileSync(abs, 'utf-8');
  const docs = JSON.parse(raw);
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'iblizztax' });
  let created = 0;
  let updated = 0;
  for (const d of docs) {
    const payload = { ...d };
    if (!Array.isArray(payload.rows)) payload.rows = [];
    payload.rows = payload.rows.map((r) => ({ ...r, id: r.id ?? require('crypto').randomUUID() }));
    const res = await LookupTable.findOneAndUpdate(
      { slug: payload.slug },
      { $set: payload },
      { upsert: true, new: true },
    ).lean();
    if (res && res.createdAt && res.updatedAt && res.createdAt.getTime() === res.updatedAt.getTime()) created++;
    else updated++;
  }
  console.log(JSON.stringify({ total: docs.length, created, updated }));
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e.message || String(e));
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
