import { readFile } from 'node:fs/promises';
import pg from 'pg';

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

for (const file of ['db/schema.sql', 'db/seed.sql']) {
  await client.query(await readFile(file, 'utf8'));
}

await client.end();
console.log('Database ready');