import { test, expect, unique, makeBoard } from './support/boardly.mjs';

async function signedIn(page, account) {
  await page.context().addCookies(account.state.cookies);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Your boards' })).toBeVisible();
}

// The list <section aria-labelledby=heading> is a named region; scope repeated card controls there.
function listRegion(page, name) {
  return page.getByRole('region', { name });
}

test('AC-1 TC-LOGIN-001 login rejects blank fields and wrong password, then accepts correct credentials', async ({ page, account }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Enter your email address.')).toBeVisible();
  await expect(page.getByText('Enter your password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByLabel('Password').fill('incorrect-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password').fill('incorrect-password');
  const rejected = page.waitForResponse((response) => response.url().endsWith('/api/v1/auth/login') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Log in' }).click();
  expect((await rejected).status()).toBe(401);
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Your boards' })).toBeVisible();
});

test('AC-2 AC-3 AC-4 TC-WORKFLOW-001 create board, lists and card; move card and retain it after reload', async ({ page, account }) => {
  await signedIn(page, account);
  const boardName = unique('Board');
  const todo = unique('Todo');
  const done = unique('Done');
  const title = unique('Task');

  await page.getByRole('button', { name: 'Create board', exact: true }).click();
  const boardDialog = page.getByRole('dialog', { name: 'Create a board' });
  await boardDialog.getByLabel('Board name').fill(boardName);
  await boardDialog.getByRole('button', { name: 'Create board' }).click();
  await expect(page).toHaveURL(/\/boards\/[^/]+$/);
  await expect(page.getByRole('heading', { name: boardName })).toBeVisible();
  const boardId = new URL(page.url()).pathname.split('/').at(-1);

  for (const name of [todo, done]) {
    await page.getByRole('button', { name: 'Add list', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a list' });
    await dialog.getByLabel('List name').fill(name);
    await dialog.getByRole('button', { name: 'Add list' }).click();
    await expect(listRegion(page, name)).toBeVisible();
  }

  await listRegion(page, todo).getByRole('button', { name: 'Add card' }).click();
  await listRegion(page, todo).getByLabel('Task title').fill(title);
  await listRegion(page, todo).getByRole('button', { name: 'Save card' }).click();
  await expect(listRegion(page, todo).getByRole('button', { name: `Open card: ${title}` })).toBeVisible();

  await listRegion(page, todo).getByRole('button', { name: 'Move', exact: true }).click();
  const moved = page.waitForResponse((response) => response.url().includes(`/api/v1/boards/${boardId}/lists/`) && response.request().method() === 'PATCH' && response.url().includes('/cards/'));
  await listRegion(page, todo).getByRole('menuitem', { name: `Move to ${done}` }).click();
  expect((await moved).status()).toBe(200);
  await expect(listRegion(page, done).getByRole('button', { name: `Open card: ${title}` })).toBeVisible();
  await expect(listRegion(page, todo).getByRole('button', { name: `Open card: ${title}` })).toHaveCount(0);

  await page.reload();
  await expect(listRegion(page, done).getByRole('button', { name: `Open card: ${title}` })).toBeVisible();
  await expect(listRegion(page, todo).getByRole('button', { name: `Open card: ${title}` })).toHaveCount(0);
});

test('AC-2 AC-3 AC-4 TC-INPUT-001 blank board, list and card names do not create records', async ({ page, account }) => {
  await signedIn(page, account);
  await page.getByRole('button', { name: 'Create board', exact: true }).click();
  const boardDialog = page.getByRole('dialog', { name: 'Create a board' });
  await boardDialog.getByRole('button', { name: 'Create board' }).click();
  await expect(boardDialog.getByText('Enter a board name.')).toBeVisible();
  const rejectedBoards = await account.api.get('/api/v1/boards');
  expect(rejectedBoards.status()).toBe(200);
  expect((await rejectedBoards.json()).data.boards).toHaveLength(0);
  await boardDialog.getByLabel('Board name').fill(unique('Board'));
  await boardDialog.getByRole('button', { name: 'Create board' }).click();
  await expect(page).toHaveURL(/\/boards\/[^/]+$/);
  const boardId = new URL(page.url()).pathname.split('/').at(-1);

  await page.getByRole('button', { name: 'Add list', exact: true }).click();
  const listDialog = page.getByRole('dialog', { name: 'Add a list' });
  await listDialog.getByRole('button', { name: 'Add list' }).click();
  await expect(listDialog.getByText('Enter a list name.')).toBeVisible();
  const rejectedLists = await account.api.get(`/api/v1/boards/${boardId}/lists`);
  expect(rejectedLists.status()).toBe(200);
  expect((await rejectedLists.json()).data.lists).toHaveLength(0);
  const name = unique('Todo');
  await listDialog.getByLabel('List name').fill(name);
  await listDialog.getByRole('button', { name: 'Add list' }).click();
  await expect(listRegion(page, name)).toBeVisible();

  await listRegion(page, name).getByRole('button', { name: 'Add card' }).click();
  await listRegion(page, name).getByRole('button', { name: 'Save card' }).click();
  await expect(listRegion(page, name).getByText('Enter a task title.')).toBeVisible();
  await expect(listRegion(page, name).getByRole('list', { name: 'Cards in this list' }).getByRole('button', { name: /^Open card:/ })).toHaveCount(0);
});

test('AC-5 TC-ISOLATION-001 another user cannot see a board in dashboard or direct URL', async ({ page, account, otherAccount }) => {
  const board = await makeBoard(account);
  await signedIn(page, otherAccount);
  await expect(page.getByRole('link', { name: `Open board: ${board.name}` })).toHaveCount(0);
  await page.goto(`/boards/${board.id}`);
  await expect(page.getByText('Board not found', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: board.name })).toHaveCount(0);
});
