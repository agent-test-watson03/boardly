export type AuthFormMode = 'login' | 'register';

export type AuthFormField = 'fullName' | 'email' | 'password' | 'confirmPassword' | 'termsAccepted';

export interface AuthFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  termsAccepted: boolean;
}

export type AuthFormErrors = Partial<Record<AuthFormField, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder = new TextEncoder();

export function validateAuthForm(mode: AuthFormMode, values: AuthFormValues): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const email = values.email.trim();

  if (mode === 'register') {
    const fullName = values.fullName.trim();

    if (!fullName) {
      errors.fullName = 'Enter your full name.';
    } else if (fullName.length > 100) {
      errors.fullName = 'Your name must be 100 characters or fewer.';
    }
  }

  if (!email) {
    errors.email = 'Enter your email address.';
  } else if (email.length > 254 || !emailPattern.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Enter your password.';
  } else if (values.password.length > 1024 || encoder.encode(values.password).length > 72) {
    errors.password = 'Use a password of 72 bytes or fewer.';
  } else if (mode === 'register' && values.password.length < 12) {
    errors.password = 'Use at least 12 characters.';
  }

  if (mode === 'register') {
    if (!values.confirmPassword) {
      errors.confirmPassword = 'Confirm your password.';
    } else if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (!values.termsAccepted) {
      errors.termsAccepted = 'Accept the terms and conditions to create an account.';
    }
  }

  return errors;
}
