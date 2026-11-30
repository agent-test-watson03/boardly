'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BoardlyMark } from '@/components/boardly-mark';
import { OnboardingTutorialPreview } from '@/components/onboarding-tutorial-preview';
import { ONBOARDING_STEPS, type OnboardingAction, type OnboardingProgress } from '@/lib/onboarding';
import type { ApiResponse } from '@/types/api';

export function OnboardingWizard({
  initialProgress,
  fullName,
}: {
  initialProgress: OnboardingProgress;
  fullName: string;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState(initialProgress);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const currentStepIndex = Math.min(Math.max(progress.currentStep, 0), ONBOARDING_STEPS.length - 1);
  const currentStep = ONBOARDING_STEPS[currentStepIndex]!;
  const isComplete = progress.status === 'COMPLETED';
  const progressValue = isComplete ? ONBOARDING_STEPS.length : currentStepIndex + 1;

  async function move(action: OnboardingAction) {
    if (isSaving) {
      return;
    }

    setErrorMessage('');
    setIsSaving(true);

    try {
      const response = await fetch('/api/v1/onboarding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json()) as ApiResponse<OnboardingProgress>;

      if (!response.ok || !payload.success) {
        setErrorMessage(
          payload.success
            ? 'We could not save your progress. Please try again.'
            : payload.error.message
        );
        return;
      }

      setProgress(payload.data);

      if (payload.data.status === 'SKIPPED') {
        router.replace('/dashboard');
      }
    } catch {
      setErrorMessage(
        'We could not confirm whether your progress was saved. Refresh the page to check, then continue.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="onboarding-page">
      <header className="onboarding-topbar">
        <Link aria-label="Boardly home" className="onboarding-brand" href="/">
          <BoardlyMark />
          <span>boardly</span>
        </Link>
        <p className="onboarding-topbar-note">A little more room to think</p>
      </header>

      <main className="onboarding-main">
        <section aria-labelledby="onboarding-title" className="onboarding-card">
          <div className="onboarding-content">
            <div className="onboarding-progress">
              <div className="onboarding-progress-copy">
                <span>Getting started</span>
                <strong>
                  {isComplete
                    ? 'Complete'
                    : `Step ${currentStepIndex + 1} of ${ONBOARDING_STEPS.length}`}
                </strong>
              </div>
              <div
                aria-label="Onboarding progress"
                aria-valuemax={ONBOARDING_STEPS.length}
                aria-valuemin={0}
                aria-valuenow={progressValue}
                className="onboarding-progress-track"
                role="progressbar"
              >
                {ONBOARDING_STEPS.map((step, index) => (
                  <span
                    aria-hidden="true"
                    className="onboarding-progress-segment"
                    data-active={index < progressValue}
                    key={step.id}
                  />
                ))}
              </div>
            </div>

            {isComplete ? (
              <div aria-live="polite" className="onboarding-heading">
                <p className="ui-eyebrow">Nice work, {firstName(fullName)}</p>
                <span aria-hidden="true" className="onboarding-complete-mark">
                  ✓
                </span>
                <h1 id="onboarding-title">You&apos;re on your way to better productivity!</h1>
                <p className="onboarding-description">
                  Your ideas have a home, your work has a flow, and you’re ready to get started.
                </p>
                <div className="onboarding-navigation">
                  <Link className="ui-button ui-button--primary" href="/dashboard">
                    Get Started
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div aria-atomic="true" aria-live="polite" className="onboarding-heading">
                  <p className="ui-eyebrow">{currentStep.eyebrow}</p>
                  <h1 id="onboarding-title">{currentStep.title}</h1>
                  <p className="onboarding-description">{currentStep.description}</p>
                </div>

                {errorMessage ? (
                  <p className="onboarding-error" role="alert">
                    {errorMessage}
                  </p>
                ) : null}

                <p aria-live="polite" className="onboarding-save-status">
                  {isSaving ? 'Saving your progress…' : ''}
                </p>

                <div className="onboarding-navigation">
                  <button
                    className="ui-button ui-button--text"
                    disabled={isSaving}
                    onClick={() => void move('skip')}
                    type="button"
                  >
                    Skip for now
                  </button>
                  <div className="onboarding-navigation-actions">
                    <button
                      className="ui-button ui-button--outline"
                      disabled={isSaving || currentStepIndex === 0}
                      onClick={() => void move('previous')}
                      type="button"
                    >
                      Previous
                    </button>
                    <button
                      className="ui-button ui-button--primary"
                      disabled={isSaving}
                      onClick={() => void move('next')}
                      type="button"
                    >
                      {isSaving
                        ? 'Saving…'
                        : currentStepIndex === 0
                          ? 'Get Started'
                          : currentStepIndex === ONBOARDING_STEPS.length - 1
                            ? 'Finish tutorial'
                            : 'Next'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <OnboardingTutorialPreview completed={isComplete} stepId={currentStep.id} />
        </section>
      </main>
    </div>
  );
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/u)[0] || 'there';
}
