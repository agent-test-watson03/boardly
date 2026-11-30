'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { getOnboardingDestination, type OnboardingStatus } from '@/lib/onboarding';
import type { ApiResponse } from '@/types/api';
import {
  validateAuthForm,
  type AuthFormField,
  type AuthFormMode,
  type AuthFormValues,
} from '@/lib/auth-form-validation';
import { Button, Checkbox, PasswordInput, TextInput } from '@/components/boardly-ui';

const initialValues: AuthFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  termsAccepted: false,
};

export function AuthForm({ mode }: { mode: AuthFormMode }) {
  const router = useRouter();
  const isRegistration = mode === 'register';
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState<Partial<Record<AuthFormField, boolean>>>({});
  const [formError, setFormError] = useState('');
  const [emailServerError, setEmailServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fieldErrors = validateAuthForm(mode, values);

  function updateValue(field: AuthFormField, value: string | boolean) {
    setValues((current) => ({ ...current, [field]: value }));
    setFormError('');

    if (field === 'email') {
      setEmailServerError('');
    }
  }

  function markTouched(field: AuthFormField) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
      termsAccepted: true,
    });

    if (Object.keys(fieldErrors).length > 0) {
      return;
    }

    setFormError('');
    setEmailServerError('');
    setIsSubmitting(true);

    try {
      const body = isRegistration
        ? {
            fullName: values.fullName,
            email: values.email,
            password: values.password,
            termsAccepted: values.termsAccepted,
          }
        : { email: values.email, password: values.password };
      const response = await fetch(`/api/v1/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as ApiResponse<{
        user: { onboardingStatus: OnboardingStatus };
      }>;

      if (!response.ok || !payload.success) {
        if (!payload.success && payload.error.code === 'EMAIL_ALREADY_EXISTS') {
          setEmailServerError(payload.error.message);
        } else {
          setFormError(
            payload.success
              ? 'We could not complete your request. Please try again.'
              : payload.error.message
          );
        }
        return;
      }

      router.replace(getOnboardingDestination(payload.data.user.onboardingStatus));
    } catch {
      setFormError('We could not connect. Check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      {isRegistration ? (
        <TextInput
          autoComplete="name"
          error={touched.fullName ? fieldErrors.fullName : undefined}
          label="Full name"
          maxLength={100}
          name="fullName"
          onBlur={() => markTouched('fullName')}
          onChange={(event) => updateValue('fullName', event.target.value)}
          required
          value={values.fullName}
        />
      ) : null}

      <TextInput
        autoComplete="email"
        error={emailServerError || (touched.email ? fieldErrors.email : undefined)}
        label="Email address"
        maxLength={254}
        name="email"
        onBlur={() => markTouched('email')}
        onChange={(event) => updateValue('email', event.target.value)}
        required
        type="email"
        value={values.email}
      />

      <PasswordInput
        autoComplete={isRegistration ? 'new-password' : 'current-password'}
        error={touched.password ? fieldErrors.password : undefined}
        hint={isRegistration ? 'Use at least 12 characters.' : undefined}
        label="Password"
        maxLength={1024}
        name="password"
        onBlur={() => markTouched('password')}
        onChange={(event) => updateValue('password', event.target.value)}
        required
        value={values.password}
      />

      {!isRegistration ? (
        <p className="auth-forgot-password">
          <Link href="/forgot-password">Forgot password?</Link>
        </p>
      ) : null}

      {isRegistration ? (
        <>
          <PasswordInput
            autoComplete="new-password"
            error={touched.confirmPassword ? fieldErrors.confirmPassword : undefined}
            label="Confirm password"
            maxLength={1024}
            name="confirmPassword"
            onBlur={() => markTouched('confirmPassword')}
            onChange={(event) => updateValue('confirmPassword', event.target.value)}
            required
            value={values.confirmPassword}
          />

          <Checkbox
            checked={values.termsAccepted}
            error={touched.termsAccepted ? fieldErrors.termsAccepted : undefined}
            label="I agree to the terms and conditions."
            name="termsAccepted"
            onBlur={() => markTouched('termsAccepted')}
            onChange={(event) => updateValue('termsAccepted', event.target.checked)}
            required
          />
        </>
      ) : null}

      {formError ? (
        <p className="auth-form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <Button className="auth-submit" loading={isSubmitting} type="submit">
        {isSubmitting
          ? isRegistration
            ? 'Creating account…'
            : 'Logging in…'
          : isRegistration
            ? 'Create account'
            : 'Log in'}
      </Button>

      <p className="auth-form-switch">
        {isRegistration ? 'Already have an account?' : 'New to Boardly?'}{' '}
        <Link href={isRegistration ? '/login' : '/register'}>
          {isRegistration ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </form>
  );
}
