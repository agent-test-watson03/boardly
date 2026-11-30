export interface PasswordRecoveryErrors {
  password?: string;
  confirmPassword?: string;
}

export function validatePasswordRecovery(
  password: string,
  confirmPassword: string
): PasswordRecoveryErrors {
  const errors: PasswordRecoveryErrors = {};
  const passwordBytes = new TextEncoder().encode(password).length;

  if (!password) {
    errors.password = 'Enter a new password.';
  } else if (password.length > 1024 || passwordBytes > 72) {
    errors.password = 'Use a password of 72 bytes or fewer.';
  } else if (password.length < 12) {
    errors.password = 'Use at least 12 characters.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your new password.';
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
