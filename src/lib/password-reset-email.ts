import 'server-only';

import nodemailer from 'nodemailer';
import { ApiError } from '@/lib/api-error';

const RESET_LINK_TTL_MINUTES = 60;

function getRequiredEnvironmentValue(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new ApiError(
      'Password recovery email is temporarily unavailable.',
      'EMAIL_UNAVAILABLE',
      503
    );
  }

  return value;
}

export function createPasswordResetMailer(): (email: string, token: string) => Promise<void> {
  const host = getRequiredEnvironmentValue('SMTP_HOST');
  const sender = getRequiredEnvironmentValue('SMTP_FROM');
  const appBaseUrl = getRequiredEnvironmentValue('APP_BASE_URL');
  const port = Number(getRequiredEnvironmentValue('SMTP_PORT'));
  const username = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    Boolean(username) !== Boolean(password)
  ) {
    throw new ApiError(
      'Password recovery email is temporarily unavailable.',
      'EMAIL_UNAVAILABLE',
      503
    );
  }

  let baseUrl: URL;

  try {
    baseUrl = new URL(appBaseUrl);
  } catch {
    throw new ApiError(
      'Password recovery email is temporarily unavailable.',
      'EMAIL_UNAVAILABLE',
      503
    );
  }

  if (
    !['http:', 'https:'].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.search ||
    baseUrl.hash ||
    (process.env.NODE_ENV === 'production' && baseUrl.protocol !== 'https:')
  ) {
    throw new ApiError(
      'Password recovery email is temporarily unavailable.',
      'EMAIL_UNAVAILABLE',
      503
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: username && password ? { user: username, pass: password } : undefined,
  });

  return async (email, token) => {
    const resetUrl = new URL('/reset-password', baseUrl);
    resetUrl.searchParams.set('token', token);

    await transporter.sendMail({
      from: sender,
      to: email,
      subject: 'Reset your Boardly password',
      text: [
        'A password reset was requested for your Boardly account.',
        '',
        `Use this single-use link within ${RESET_LINK_TTL_MINUTES} minutes:`,
        resetUrl.toString(),
        '',
        'If you did not request this, you can ignore this email.',
      ].join('\n'),
    });
  };
}
