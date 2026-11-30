'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Button, PasswordInput, TextInput } from '@/components/boardly-ui';
import { validatePasswordRecovery } from '@/lib/password-recovery-validation';
import type { ApiResponse } from '@/types/api';

const resetUnavailableMessage = 'We could not connect. Please try again.';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json()) as ApiResponse<{ message: string }>;

      if (!response.ok || !payload.success) {
        setFormError(payload.success ? resetUnavailableMessage : payload.error.message);
        return;
      }

      setHasSubmitted(true);
    } catch {
      setFormError(resetUnavailableMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (hasSubmitted) {
    return (
      <div className="auth-recovery-state">
        <p className="auth-recovery-message" role="status">
          If an account exists for this email address, we will send a password reset link.
        </p>
        <p>
          Check your inbox, then use the link in the email to choose a new password.{' '}
          <Link href="/login">Return to log in</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <TextInput
        autoComplete="email"
        label="Email address"
        maxLength={254}
        name="email"
        onChange={(event) => {
          setEmail(event.target.value);
          setFormError('');
        }}
        required
        type="email"
        value={email}
      />

      {formError ? (
        <p className="auth-form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <Button className="auth-submit" loading={isSubmitting} type="submit">
        {isSubmitting ? 'Sending link…' : 'Send reset link'}
      </Button>

      <p className="auth-form-switch">
        Remembered your password? <Link href="/login">Return to log in</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [tokenStatus, setTokenStatus] = useState<
    'checking' | 'ready' | 'invalid' | 'unavailable' | 'complete'
  >('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showValidation, setShowValidation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const errors = validatePasswordRecovery(password, confirmPassword);

  useEffect(() => {
    let isCurrent = true;

    async function validateToken() {
      try {
        const query = new URLSearchParams({ token });
        const response = await fetch(`/api/v1/auth/reset-password?${query}`, {
          credentials: 'same-origin',
        });

        if (!isCurrent) {
          return;
        }

        if (response.ok) {
          const payload = (await response.json()) as ApiResponse<{ valid: boolean }>;
          setTokenStatus(payload.success && payload.data.valid ? 'ready' : 'invalid');
        } else if (response.status === 400) {
          setTokenStatus('invalid');
        } else {
          setTokenStatus('unavailable');
        }
      } catch {
        if (isCurrent) {
          setTokenStatus('unavailable');
        }
      }
    }

    void validateToken();

    return () => {
      isCurrent = false;
    };
  }, [token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowValidation(true);
    setFormError('');

    if (Object.keys(errors).length > 0 || isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ token, password }),
      });
      const payload = (await response.json()) as ApiResponse<{ passwordReset: boolean }>;

      if (!response.ok || !payload.success) {
        if (!payload.success && payload.error.code === 'INVALID_RESET_TOKEN') {
          setTokenStatus('invalid');
        } else {
          setFormError(payload.success ? resetUnavailableMessage : payload.error.message);
        }
        return;
      }

      setTokenStatus('complete');
    } catch {
      setFormError(resetUnavailableMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (tokenStatus === 'checking') {
    return (
      <div className="auth-loading" role="status">
        <span aria-hidden="true" className="ui-spinner" />
        <span>Checking your reset link…</span>
      </div>
    );
  }

  if (tokenStatus === 'invalid') {
    return (
      <div className="auth-recovery-state">
        <p className="auth-form-error" role="alert">
          This password reset link is invalid or has expired.
        </p>
        <p>
          <Link href="/forgot-password">Request a new reset link</Link>
        </p>
      </div>
    );
  }

  if (tokenStatus === 'unavailable') {
    return (
      <div className="auth-recovery-state">
        <p className="auth-form-error" role="alert">
          We could not check this reset link. Please try again or request a new one.
        </p>
        <p>
          <Link href="/forgot-password">Request a new reset link</Link>
        </p>
      </div>
    );
  }

  if (tokenStatus === 'complete') {
    return (
      <div className="auth-recovery-state">
        <p className="auth-recovery-message" role="status">
          Your password has been updated, and your other sessions have been signed out.
        </p>
        <p>
          <Link href="/login">Log in with your new password</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      <PasswordInput
        autoComplete="new-password"
        error={showValidation ? errors.password : undefined}
        hint="Use at least 12 characters."
        label="New password"
        maxLength={1024}
        name="password"
        onChange={(event) => {
          setPassword(event.target.value);
          setFormError('');
        }}
        required
        value={password}
      />

      <PasswordInput
        autoComplete="new-password"
        error={showValidation ? errors.confirmPassword : undefined}
        label="Confirm new password"
        maxLength={1024}
        name="confirmPassword"
        onChange={(event) => {
          setConfirmPassword(event.target.value);
          setFormError('');
        }}
        required
        value={confirmPassword}
      />

      {formError ? (
        <p className="auth-form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <Button className="auth-submit" loading={isSubmitting} type="submit">
        {isSubmitting ? 'Updating password…' : 'Update password'}
      </Button>
    </form>
  );
}
