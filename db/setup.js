import { readFile } from 'node:fs/promises';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

for (const file of ['db/schema.sql', 'db/seed.sql']) {
  await client.query(await readFile(file, 'utf8'));
}

await client.query('UPDATE users SET password_hash = $1', [
  await bcrypt.hash(process.env.SEED_PASSWORD || 'password123', 10),
]);

await client.end();
console.log('Database ready');