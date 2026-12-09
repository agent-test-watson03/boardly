import { randomUUID } from 'node:crypto';
import { test as base, expect, request as playwrightRequest } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3100';
export const unique = (prefix) => `${prefix}-${randomUUID().slice(0, 12)}`;

async function createAccount() {
  const api = await playwrightRequest.newContext({ baseURL });
  const email = `${unique('boardly-qa')}@example.com`;
  const password = `Boardly-QA-${randomUUID()}`;
  try {
    const registration = await api.post('/api/v1/auth/register', {
      data: { fullName: 'Boardly QA', email, password, termsAccepted: true },
    });
    expect(registration.status(), 'test user registration').toBe(201);
    expect(await registration.json()).toMatchObject({ success: true, data: { user: { email } } });
    const onboarding = await api.patch('/api/v1/onboarding', { data: { action: 'skip' } });
    expect(onboarding.status(), 'test user onboarding').toBe(200);
    const state = await api.storageState();
    return {
      api, email, password, state,
      async close() {
        try {
          // New account owns only this test's boards. Deleting boards cascades to its lists/cards.
          for (;;) {
            const response = await api.get('/api/v1/boards?limit=100');
            if (response.status() !== 200) throw new Error(`board cleanup list returned ${response.status()}`);
            const { data } = await response.json();
            if (data.boards.length === 0) break;
            for (const board of data.boards) {
              const deletion = await api.delete(`/api/v1/boards/${board.id}`);
              if (deletion.status() !== 200) throw new Error(`board cleanup delete returned ${deletion.status()}`);
            }
          }
        } catch (error) {
          console.warn('Test board cleanup failed:', error);
        } finally {
          try {
            const logout = await api.post('/api/v1/auth/logout');
            if (logout.status() !== 200) console.warn(`Test session cleanup returned ${logout.status()}`);
          } catch (error) {
            console.warn('Test session cleanup failed:', error);
          }
          await api.dispose();
        }
      },
    };
  } catch (error) {
    await api.dispose();
    throw error;
  }
}

export const test = base.extend({
  account: async ({}, runFixture) => {
    const account = await createAccount();
    try { await runFixture(account); } finally { await account.close(); }
  },
  otherAccount: async ({}, runFixture) => {
    const account = await createAccount();
    try { await runFixture(account); } finally { await account.close(); }
  },
});

export { expect };

export async function makeBoard(account, name = unique('Board')) {
  const response = await account.api.post('/api/v1/boards', { data: { name } });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body).toMatchObject({ success: true, data: { board: { name, ownerId: expect.any(String) } } });
  return body.data.board;
}

export async function makeList(account, boardId, name = unique('List')) {
  const response = await account.api.post(`/api/v1/boards/${boardId}/lists`, { data: { name } });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body).toMatchObject({ success: true, data: { list: { name, boardId } } });
  return body.data.list;
}

export async function makeCard(account, boardId, listId, title = unique('Card')) {
  const response = await account.api.post(`/api/v1/boards/${boardId}/lists/${listId}/cards`, { data: { title } });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body).toMatchObject({ success: true, data: { card: { title, listId } } });
  return body.data.card;
}

export async function expectError(response, status, code) {
  expect(response.status()).toBe(status);
  expect(await response.json()).toMatchObject({ success: false, error: { code, message: expect.any(String) } });
}
