import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resetPasswordSchema,
  requestPasswordResetSchema,
  validatePasswordResetTokenSchema,
} from '../src/lib/auth-validation.ts';
import { generateSessionToken } from '../src/lib/session-token.ts';
import { isPasswordResetTokenValid } from '../src/lib/password-reset-token.ts';
import { validatePasswordRecovery } from '../src/lib/password-recovery-validation.ts';
import { consumePasswordResetToken } from '../src/lib/password-reset-transaction.ts';

const now = new Date('2026-11-05T12:00:00.000Z');

test('reset tokens are valid only before their expiry time', () => {
  assert.equal(isPasswordResetTokenValid(new Date(now.getTime() + 1), now), true);
  assert.equal(isPasswordResetTokenValid(now, now), false);
  assert.equal(isPasswordResetTokenValid(new Date(now.getTime() - 1), now), false);
  assert.equal(isPasswordResetTokenValid(null, now), false);
});

test('password reset requests normalize valid email addresses', () => {
  assert.deepEqual(requestPasswordResetSchema.parse({ email: ' ADA@example.com ' }), {
    email: 'ada@example.com',
  });
  assert.equal(requestPasswordResetSchema.safeParse({ email: 'not-an-email' }).success, false);
});

test('reset endpoints accept only generated opaque tokens and strong passwords', () => {
  const token = generateSessionToken();

  assert.deepEqual(validatePasswordResetTokenSchema.parse({ token }), { token });
  assert.deepEqual(resetPasswordSchema.parse({ token, password: 'a secure new password' }), {
    token,
    password: 'a secure new password',
  });
  assert.equal(validatePasswordResetTokenSchema.safeParse({ token: 'short' }).success, false);
  assert.equal(resetPasswordSchema.safeParse({ token, password: 'too short' }).success, false);
  assert.equal(resetPasswordSchema.safeParse({ token, password: 'a'.repeat(73) }).success, false);
});

test('reset form validation rejects weak, truncated, and mismatched passwords', () => {
  assert.equal(validatePasswordRecovery('short', 'short').password, 'Use at least 12 characters.');
  assert.equal(
    validatePasswordRecovery('a'.repeat(73), 'a'.repeat(73)).password,
    'Use a password of 72 bytes or fewer.'
  );
  assert.equal(
    validatePasswordRecovery('a secure new password', 'different password').confirmPassword,
    'Passwords do not match.'
  );
  assert.deepEqual(validatePasswordRecovery('a secure new password', 'a secure new password'), {});
});

function createResetTransaction(expiresAt, consumeCount = 1) {
  let tokenAvailable = expiresAt !== null;
  const operations = [];

  return {
    operations,
    passwordResetToken: {
      findUnique: async () =>
        tokenAvailable ? { id: 'reset-1', userId: 'user-1', expiresAt } : null,
      deleteMany: async ({ where }) => {
        if (where.id) {
          if (!tokenAvailable || consumeCount !== 1) {
            return { count: consumeCount };
          }

          tokenAvailable = false;
          operations.push('consume-token');
          return { count: 1 };
        }

        operations.push('delete-user-reset-tokens');
        return { count: 0 };
      },
    },
    user: {
      update: async ({ where, data }) => {
        operations.push({ type: 'update-user', userId: where.id, passwordHash: data.passwordHash });
      },
    },
    session: {
      deleteMany: async ({ where }) => {
        operations.push({ type: 'delete-sessions', userId: where.userId });
        return { count: 1 };
      },
    },
  };
}

test('password reset consumes the token, updates the password, and removes sessions once', async () => {
  const transaction = createResetTransaction(new Date(now.getTime() + 60_000));

  assert.equal(await consumePasswordResetToken(transaction, 'hash', 'new-hash', now), true);
  assert.deepEqual(transaction.operations, [
    'consume-token',
    { type: 'update-user', userId: 'user-1', passwordHash: 'new-hash' },
    { type: 'delete-sessions', userId: 'user-1' },
    'delete-user-reset-tokens',
  ]);
  assert.equal(await consumePasswordResetToken(transaction, 'hash', 'other-hash', now), false);
  assert.equal(transaction.operations.length, 4);
});

test('expired or concurrently consumed reset tokens cannot change the password', async () => {
  const expired = createResetTransaction(new Date(now.getTime() - 1));
  const alreadyConsumed = createResetTransaction(new Date(now.getTime() + 60_000), 0);

  assert.equal(await consumePasswordResetToken(expired, 'hash', 'new-hash', now), false);
  assert.deepEqual(expired.operations, []);
  assert.equal(await consumePasswordResetToken(alreadyConsumed, 'hash', 'new-hash', now), false);
  assert.deepEqual(alreadyConsumed.operations, []);
});
