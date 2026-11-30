import { z } from 'zod';

export const ONBOARDING_STEPS = [
  {
    id: 'welcome',
    eyebrow: 'A thoughtful start',
    title: 'Welcome to Boardly',
    description: 'A friendly place to capture ideas, organize tasks, and get things done.',
  },
  {
    id: 'inbox',
    eyebrow: 'Catch every thought',
    title: 'Meet your Inbox',
    description: 'Add tasks here as they come to mind. Decide which board they belong to later.',
  },
  {
    id: 'organize',
    eyebrow: 'Make a little structure',
    title: 'Organize your work',
    description:
      'Boards bring related work together. Lists show what’s next, what’s underway, and what’s done.',
  },
  {
    id: 'move',
    eyebrow: 'Progress you can see',
    title: 'Move your tasks',
    description: 'Move a card from To Do to In Progress to make progress easy to follow.',
  },
  {
    id: 'celebration',
    eyebrow: 'Look how far you’ve come',
    title: "You're on your way to better productivity!",
    description: 'Your ideas have a home, your work has a flow, and you’re ready to get started.',
  },
] as const;

export type OnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';
export type OnboardingAction = 'previous' | 'next' | 'skip';

export type OnboardingProgress = {
  currentStep: number;
  status: OnboardingStatus;
  completedAt: string | null;
};

export const onboardingActionSchema = z.object({
  action: z.enum(['previous', 'next', 'skip']),
});

export function isOnboardingTerminalStatus(status: OnboardingStatus): boolean {
  return status === 'COMPLETED' || status === 'SKIPPED';
}

export function getOnboardingDestination(status: OnboardingStatus): '/onboarding' | '/dashboard' {
  return isOnboardingTerminalStatus(status) ? '/dashboard' : '/onboarding';
}

export function transitionOnboardingProgress(
  progress: OnboardingProgress,
  action: OnboardingAction,
  stepCount: number,
  completedAt: string
): OnboardingProgress {
  if (!Number.isInteger(stepCount) || stepCount < 1) {
    throw new RangeError('Onboarding must have at least one configured step.');
  }

  if (isOnboardingTerminalStatus(progress.status)) {
    return progress;
  }

  const currentStep = Math.min(Math.max(progress.currentStep, 0), stepCount - 1);

  if (action === 'skip') {
    return {
      currentStep,
      status: 'SKIPPED',
      completedAt: null,
    };
  }

  if (action === 'previous') {
    return {
      ...progress,
      currentStep: Math.max(0, currentStep - 1),
    };
  }

  if (currentStep === stepCount - 1) {
    return {
      currentStep,
      status: 'COMPLETED',
      completedAt,
    };
  }

  return {
    currentStep: currentStep + 1,
    status: 'IN_PROGRESS',
    completedAt: null,
  };
}
