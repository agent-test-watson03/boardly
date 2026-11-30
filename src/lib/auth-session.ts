import 'server-only';

import { cookies } from 'next/headers';
import type { User } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { ApiError } from '@/lib/api-error';
import { generateSessionToken, hashSessionToken } from '@/lib/session-token';

export const SESSION_COOKIE_NAME = 'boardly_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export const publicUserSelect = {
  id: true,
  fullName: true,
  email: true,
  profileImageUrl: true,
  onboardingStatus: true,
  onboardingCurrentStep: true,
  onboardingCompletedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type AuthenticatedUser = Omit<User, 'passwordHash'>;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, cookieOptions());
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    ...cookieOptions(),
    maxAge: 0,
  });
}

export async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken();

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS),
    },
  });

  return token;
}

export async function invalidateSession(token: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { tokenHash: hashSessionToken(token) },
  });
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: {
      id: true,
      expiresAt: true,
      user: { select: publicUserSelect },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return session.user;
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();

  if (!user) {
    throw new ApiError('Authentication is required.', 'UNAUTHENTICATED', 401);
  }

  return user;
}
