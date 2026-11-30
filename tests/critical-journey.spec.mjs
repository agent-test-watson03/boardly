import { expect, test } from '@playwright/test';
import { cleanupTestUsers, createTestEmail, hasCardWithTitle } from './playwright-test-support.mjs';

const password = 'Correct Horse Battery Staple 47!';

async function addCard(page, listName, title) {
  const list = page.getByRole('region', { name: listName });
  await list.getByRole('button', { name: 'Add card' }).click();
  await list.getByRole('textbox', { name: 'Task title' }).fill(title);
  await list.getByRole('button', { name: 'Save card' }).click();
  await expect(list.getByRole('button', { name: `Open card: ${title}` })).toBeVisible();
}

async function addList(page, name) {
  await page.getByRole('button', { name: 'Add list', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a list' });
  await dialog.getByRole('textbox', { name: 'List name' }).fill(name);
  await dialog.getByRole('button', { name: 'Add list', exact: true }).click();
  await expect(page.getByRole('region', { name })).toBeVisible();
}

test.afterEach(async () => {
  await cleanupTestUsers();
});

test('a new user can organize, refresh, return, and manage persisted work', async ({ page }) => {
  const email = createTestEmail();
  const taskTitle = `WF15 task ${Date.now()}`;
  const originalBoardName = `WF15 board ${Date.now()}`;
  const updatedBoardName = `${originalBoardName} updated`;
  const browserErrors = [];
  const failedRequests = [];

  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    if (request.url().startsWith('http://127.0.0.1:3100')) {
      failedRequests.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`);
    }
  });

  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await expect(page.getByText('Enter your email address.')).toBeVisible();

  await page.getByLabel('Full name').fill('Ada Lovelace');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('checkbox', { name: /terms and conditions/i }).check();
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Welcome to Boardly' })).toBeVisible();
  await page.getByRole('button', { name: 'Get Started' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish tutorial' }).click();
  await expect(
    page.getByRole('heading', { name: "You're on your way to better productivity!" })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Get Started' }).click();
  await expect(page.getByRole('button', { name: 'Create board' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A clear space to begin' })).toBeVisible();

  await page.getByRole('link', { name: 'Inbox' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing in your Inbox yet' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Task title' }).fill(taskTitle);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByText(taskTitle, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(taskTitle, { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(mobileWidth.documentWidth).toBeLessThanOrEqual(mobileWidth.viewportWidth);
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByRole('link', { name: 'Boards' }).click();
  await page.getByRole('button', { name: 'Create board' }).click();
  const createBoardDialog = page.getByRole('dialog', { name: 'Create a board' });
  await createBoardDialog.getByRole('button', { name: 'Create board' }).click();
  await expect(createBoardDialog.getByText('Enter a board name.')).toBeVisible();
  await createBoardDialog.getByRole('textbox', { name: 'Board name' }).fill(originalBoardName);
  await createBoardDialog.getByRole('radio', { name: 'Mint' }).check();
  await createBoardDialog.getByRole('button', { name: 'Create board' }).click();
  await page.getByRole('link', { name: `Open board: ${originalBoardName}` }).click();
  await expect(page.getByRole('heading', { name: originalBoardName })).toBeVisible();

  const boardId = new URL(page.url()).pathname.split('/').at(-1);
  expect(boardId).toBeTruthy();
  await addList(page, 'Planned');
  await addList(page, 'In Progress');
  await addList(page, 'Archive');
  await addCard(page, 'Planned', 'Prepare launch package');
  await addCard(page, 'Planned', 'Write release notes');
  await addCard(page, 'In Progress', 'Ship weekly update');
  await addCard(page, 'Archive', taskTitle);

  const plannedList = page.getByRole('region', { name: 'Planned' });
  await plannedList.getByRole('button', { name: 'Open card: Prepare launch package' }).click();
  const cardDialog = page.getByRole('dialog', { name: 'Card details' });
  await cardDialog
    .getByRole('textbox', { name: 'Task title' })
    .fill('Prepare final launch package');
  await cardDialog
    .getByRole('textbox', { name: 'Description' })
    .fill('Confirm the release checklist and owners.');
  await cardDialog.getByLabel('Priority').selectOption('HIGH');
  await cardDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    plannedList.getByRole('button', { name: 'Open card: Prepare final launch package' })
  ).toBeVisible();

  const movingCard = page.getByRole('button', { name: 'Drag card Write release notes' });
  const destination = page
    .getByRole('region', { name: 'In Progress' })
    .getByRole('list', { name: 'Cards in this list' });
  await movingCard.dragTo(destination, { targetPosition: { x: 100, y: 60 } });
  await expect(
    page.getByRole('region', { name: 'In Progress' }).getByRole('button', {
      name: 'Open card: Write release notes',
    })
  ).toBeVisible();

  await page.reload();
  const persistedPlanned = page.getByRole('region', { name: 'Planned' });
  const persistedInProgress = page.getByRole('region', { name: 'In Progress' });
  await expect(
    persistedPlanned.getByRole('button', { name: 'Open card: Prepare final launch package' })
  ).toBeVisible();
  await expect(persistedPlanned).toContainText('Confirm the release checklist and owners.');
  await expect(
    persistedInProgress.getByRole('button', { name: 'Open card: Write release notes' })
  ).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/u);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/u);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Create board' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome to Boardly' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: `Open board: ${originalBoardName}` })).toBeVisible();

  await page.getByRole('link', { name: `Open board: ${originalBoardName}` }).click();
  await page.getByRole('button', { name: 'Board actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit board details' }).click();
  const editBoardDialog = page.getByRole('dialog', { name: 'Edit board' });
  await editBoardDialog.getByRole('textbox', { name: 'Board name' }).fill(updatedBoardName);
  await editBoardDialog.getByRole('radio', { name: 'Sky' }).check();
  await editBoardDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: updatedBoardName })).toBeVisible();
  await expect(page.locator('.board-detail-hero')).toHaveClass(/board-surface--sky/u);
  await page.reload();
  await expect(page.getByRole('heading', { name: updatedBoardName })).toBeVisible();
  await expect(page.locator('.board-detail-hero')).toHaveClass(/board-surface--sky/u);

  await addCard(page, 'Planned', 'Temporary card');
  await page
    .getByRole('region', { name: 'Planned' })
    .getByRole('button', { name: 'Open card: Temporary card' })
    .click();
  await page
    .getByRole('dialog', { name: 'Card details' })
    .getByRole('button', { name: 'Delete card' })
    .click();
  const deleteCardDialog = page.getByRole('dialog', { name: 'Delete this card?' });
  await expect(deleteCardDialog).toContainText('permanently deleted');
  await deleteCardDialog.getByRole('button', { name: 'Delete card' }).click();
  await expect(
    page.getByRole('region', { name: 'Planned' }).getByRole('button', {
      name: 'Open card: Temporary card',
    })
  ).toHaveCount(0);

  const archiveList = page.getByRole('region', { name: 'Archive' });
  await archiveList.getByRole('button', { name: 'List actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete list' }).click();
  const deleteListDialog = page.getByRole('dialog', { name: 'Delete this list?' });
  await expect(deleteListDialog).toContainText('all cards in this list');
  await deleteListDialog.getByRole('button', { name: 'Delete list' }).click();
  await expect(page.getByRole('region', { name: 'Archive' })).toHaveCount(0);
  expect(await hasCardWithTitle(taskTitle)).toBe(false);

  await page.getByRole('button', { name: 'Board actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete board' }).click();
  const deleteBoardDialog = page.getByRole('dialog', { name: 'Delete this board?' });
  await expect(deleteBoardDialog).toContainText('permanently deleted');
  await deleteBoardDialog.getByRole('button', { name: 'Delete board' }).click();
  await expect(page.getByRole('button', { name: 'Create board' })).toBeVisible();

  const deletedBoard = await page.request.get(`/api/v1/boards/${encodeURIComponent(boardId)}`);
  expect(deletedBoard.status()).toBe(404);
  expect(browserErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
