import { expect, test } from '@playwright/test';
import { cleanupTestUsers, createTestEmail } from './playwright-test-support.mjs';

const password = 'Correct Horse Battery Staple 47!';
const baseURL = 'http://127.0.0.1:3100';

async function registerUser(context, email, fullName = 'Ada Lovelace') {
  return context.post('/api/v1/auth/register', {
    data: {
      fullName,
      email,
      password,
      termsAccepted: true,
    },
  });
}

test.afterEach(async () => {
  await cleanupTestUsers();
});

test('protected API routes reject requests without a session', async ({ request }) => {
  const responses = await Promise.all([
    request.get('/api/v1/auth/me'),
    request.get('/api/v1/onboarding'),
    request.get('/api/v1/boards'),
    request.get('/api/v1/inbox'),
  ]);

  for (const response of responses) {
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: 'UNAUTHENTICATED' },
    });
  }
});

test('registration, onboarding, login, logout, and revoked-session rejection work over HTTP', async ({
  request,
}) => {
  const email = createTestEmail();
  const registration = await registerUser(request, email);

  expect(registration.status()).toBe(201);
  expect(await registration.json()).toMatchObject({
    success: true,
    data: { user: { email, onboardingStatus: 'NOT_STARTED' } },
  });

  const initialProgress = await request.get('/api/v1/onboarding');
  expect(initialProgress.status()).toBe(200);
  expect(await initialProgress.json()).toMatchObject({
    success: true,
    data: { status: 'NOT_STARTED', currentStep: 0 },
  });

  for (let step = 0; step < 5; step += 1) {
    const response = await request.patch('/api/v1/onboarding', {
      data: { action: 'next' },
    });
    expect(response.status()).toBe(200);
  }

  const completedProgress = await request.get('/api/v1/onboarding');
  expect(await completedProgress.json()).toMatchObject({
    success: true,
    data: { status: 'COMPLETED', currentStep: 4 },
  });

  const previousSession = (await request.storageState()).cookies.find(
    (cookie) => cookie.name === 'boardly_session'
  );
  expect(previousSession?.value).toBeTruthy();

  const logout = await request.post('/api/v1/auth/logout');
  expect(logout.status()).toBe(200);
  expect(await logout.json()).toMatchObject({ success: true, data: { loggedOut: true } });

  const reusedSession = await request.get('/api/v1/auth/me', {
    headers: { Cookie: `boardly_session=${previousSession.value}` },
  });
  expect(reusedSession.status()).toBe(401);

  const login = await request.post('/api/v1/auth/login', {
    data: { email, password },
  });
  expect(login.status()).toBe(200);
  expect(await login.json()).toMatchObject({
    success: true,
    data: { user: { email, onboardingStatus: 'COMPLETED' } },
  });
});

test('a user cannot read another user’s board', async ({ playwright }) => {
  const ownerEmail = createTestEmail();
  const otherEmail = createTestEmail();
  const owner = await playwright.request.newContext({ baseURL });
  const otherUser = await playwright.request.newContext({ baseURL });

  try {
    expect((await registerUser(owner, ownerEmail, 'Ada Lovelace')).status()).toBe(201);
    expect((await registerUser(otherUser, otherEmail, 'Grace Hopper')).status()).toBe(201);

    const createdBoard = await owner.post('/api/v1/boards', {
      data: { name: 'Private planning board' },
    });
    expect(createdBoard.status()).toBe(201);

    const { data } = await createdBoard.json();
    const foreignBoardResponse = await otherUser.get(`/api/v1/boards/${data.board.id}`);

    expect(foreignBoardResponse.status()).toBe(404);
    expect(await foreignBoardResponse.json()).toMatchObject({
      success: false,
      error: { code: 'BOARD_NOT_FOUND' },
    });
  } finally {
    await owner.dispose();
    await otherUser.dispose();
  }
});
