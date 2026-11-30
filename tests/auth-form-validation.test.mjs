import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAuthForm } from '../src/lib/auth-form-validation.ts';

const validRegistration = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct horse battery staple',
  confirmPassword: 'correct horse battery staple',
  termsAccepted: true,
};

test('registration accepts complete valid details', () => {
  assert.deepEqual(validateAuthForm('register', validRegistration), {});
});

test('registration reports missing, malformed, mismatched, and unaccepted fields', () => {
  const errors = validateAuthForm('register', {
    ...validRegistration,
    fullName: ' ',
    email: 'not-an-email',
    password: 'short',
    confirmPassword: 'different',
    termsAccepted: false,
  });

  assert.equal(errors.fullName, 'Enter your full name.');
  assert.equal(errors.email, 'Enter a valid email address.');
  assert.equal(errors.password, 'Use at least 12 characters.');
  assert.equal(errors.confirmPassword, 'Passwords do not match.');
  assert.equal(errors.termsAccepted, 'Accept the terms and conditions to create an account.');
});

test('registration rejects passwords that bcrypt would truncate', () => {
  const errors = validateAuthForm('register', {
    ...validRegistration,
    password: 'a'.repeat(73),
    confirmPassword: 'a'.repeat(73),
  });

  assert.equal(errors.password, 'Use a password of 72 bytes or fewer.');
});

test('login validates only the email and password fields', () => {
  assert.deepEqual(
    validateAuthForm('login', {
      ...validRegistration,
      fullName: '',
      confirmPassword: '',
      termsAccepted: false,
    }),
    {}
  );

  const errors = validateAuthForm('login', {
    ...validRegistration,
    email: '',
    password: '',
  });

  assert.equal(errors.email, 'Enter your email address.');
  assert.equal(errors.password, 'Enter your password.');
});
