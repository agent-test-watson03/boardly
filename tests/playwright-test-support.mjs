import { createHash, randomUUID } from 'node:crypto';
import { Client } from 'pg';

const trackedEmails = new Set();

function createAuthAttemptHash(action, email) {
  return createHash('sha256').update(`${action}:${email.trim().toLowerCase()}`).digest('hex');
}

function createTestDatabaseClient() {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL is required for E2E database checks.');
  }

  return new Client({ connectionString: databaseUrl, ssl: false });
}

export function createTestEmail() {
  const email = `wf15-${randomUUID()}@example.test`;
  trackedEmails.add(email);
  return email;
}

export async function cleanupTestUsers() {
  if (trackedEmails.size === 0) return;

  const emails = [...trackedEmails];
  const authAttemptHashes = emails.flatMap((email) =>
    ['login', 'register'].map((action) => createAuthAttemptHash(action, email))
  );
  const client = createTestDatabaseClient();
  let connected = false;

  try {
    await client.connect();
    connected = true;
    await client.query('DELETE FROM "AuthAttempt" WHERE "identityHash" = ANY($1::text[])', [
      authAttemptHashes,
    ]);
    await client.query('DELETE FROM "User" WHERE email = ANY($1::text[])', [emails]);
    for (const email of emails) trackedEmails.delete(email);
  } finally {
    if (connected) await client.end();
  }
}

export async function hasCardWithTitle(title) {
  const client = createTestDatabaseClient();
  let connected = false;

  try {
    await client.connect();
    connected = true;
    const result = await client.query('SELECT 1 FROM "Card" WHERE title = $1 LIMIT 1', [title]);
    return (result.rowCount ?? 0) > 0;
  } finally {
    if (connected) await client.end();
  }
}
