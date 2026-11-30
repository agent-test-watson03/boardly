import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ONBOARDING_STEPS,
  getOnboardingDestination,
  onboardingActionSchema,
  transitionOnboardingProgress,
} from '../src/lib/onboarding.ts';

const startedAt = '2026-11-05T12:00:00.000Z';
const incomplete = {
  currentStep: 0,
  status: 'NOT_STARTED',
  completedAt: null,
};

test('onboarding config defines the five guided Boardly tutorial steps', () => {
  assert.deepEqual(
    ONBOARDING_STEPS.map((step) => step.id),
    ['welcome', 'inbox', 'organize', 'move', 'celebration']
  );
  assert.ok(ONBOARDING_STEPS.every((step) => step.title && step.description));
  assert.equal(ONBOARDING_STEPS[0].title, 'Welcome to Boardly');
  assert.equal(ONBOARDING_STEPS[4].title, "You're on your way to better productivity!");
});

test('next saves progress and previous moves back without completing', () => {
  const advanced = transitionOnboardingProgress(
    incomplete,
    'next',
    ONBOARDING_STEPS.length,
    startedAt
  );
  const returned = transitionOnboardingProgress(
    advanced,
    'previous',
    ONBOARDING_STEPS.length,
    startedAt
  );

  assert.deepEqual(advanced, {
    currentStep: 1,
    status: 'IN_PROGRESS',
    completedAt: null,
  });
  assert.equal(returned.currentStep, 0);
  assert.equal(returned.status, 'IN_PROGRESS');
});

test('previous cannot move before the first configured step', () => {
  assert.deepEqual(
    transitionOnboardingProgress(incomplete, 'previous', ONBOARDING_STEPS.length, startedAt),
    incomplete
  );
});

test('advancing past the final step completes onboarding with a timestamp', () => {
  const finalStep = {
    currentStep: ONBOARDING_STEPS.length - 1,
    status: 'IN_PROGRESS',
    completedAt: null,
  };

  assert.deepEqual(
    transitionOnboardingProgress(finalStep, 'next', ONBOARDING_STEPS.length, startedAt),
    {
      currentStep: ONBOARDING_STEPS.length - 1,
      status: 'COMPLETED',
      completedAt: startedAt,
    }
  );
});

test('skipping is recorded separately from completion', () => {
  assert.deepEqual(
    transitionOnboardingProgress(incomplete, 'skip', ONBOARDING_STEPS.length, startedAt),
    {
      currentStep: 0,
      status: 'SKIPPED',
      completedAt: null,
    }
  );
});

test('terminal users route to the dashboard and cannot be mutated by transitions', () => {
  const complete = {
    currentStep: ONBOARDING_STEPS.length - 1,
    status: 'COMPLETED',
    completedAt: startedAt,
  };

  assert.equal(getOnboardingDestination('COMPLETED'), '/dashboard');
  assert.equal(getOnboardingDestination('SKIPPED'), '/dashboard');
  assert.deepEqual(
    transitionOnboardingProgress(complete, 'previous', ONBOARDING_STEPS.length, startedAt),
    complete
  );
});

test('invalid actions and empty step lists are rejected', () => {
  assert.equal(onboardingActionSchema.safeParse({ action: 'finish' }).success, false);
  assert.throws(
    () => transitionOnboardingProgress(incomplete, 'next', 0, startedAt),
    /at least one configured step/u
  );
});
