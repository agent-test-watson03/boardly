import { test, expect, unique, makeBoard, makeList, makeCard, expectError } from './support/boardly.mjs';

test('AC-1 AC-5 TC-API-001 anonymous board requests are denied', async ({ request }) => {
  await expectError(await request.get('/api/v1/boards'), 401, 'UNAUTHENTICATED');
  await expectError(await request.post('/api/v1/boards', { data: { name: 'No session' } }), 401, 'UNAUTHENTICATED');
});

test('AC-2 TC-API-002 board create, update and read preserve valid data; invalid names and empty updates are rejected', async ({ account }) => {
  for (const name of ['', ' ', 'x'.repeat(101)]) {
    await expectError(await account.api.post('/api/v1/boards', { data: { name } }), 400, 'VALIDATION_ERROR');
  }
  const name = 'x'.repeat(100);
  const board = await makeBoard(account, name);
  await expectError(await account.api.patch(`/api/v1/boards/${board.id}`, { data: {} }), 400, 'VALIDATION_ERROR');
  const updatedName = unique('Renamed');
  const update = await account.api.patch(`/api/v1/boards/${board.id}`, { data: { name: updatedName } });
  expect(update.status()).toBe(200);
  expect(await update.json()).toMatchObject({ success: true, data: { board: { id: board.id, name: updatedName } } });
  const read = await account.api.get(`/api/v1/boards/${board.id}`);
  expect(read.status()).toBe(200);
  expect(await read.json()).toMatchObject({ success: true, data: { board: { id: board.id, name: updatedName } } });
  const listing = await account.api.get('/api/v1/boards');
  expect(listing.status()).toBe(200);
  expect((await listing.json()).data.boards.map((item) => item.id)).toContain(board.id);
});

test('AC-3 AC-4 TC-API-003 invalid list and card titles are rejected without creating records', async ({ account }) => {
  const board = await makeBoard(account);
  const listsUrl = `/api/v1/boards/${board.id}/lists`;
  for (const name of ['', ' ', 'x'.repeat(101)]) {
    await expectError(await account.api.post(listsUrl, { data: { name } }), 400, 'VALIDATION_ERROR');
  }
  const list = await makeList(account, board.id, 'x'.repeat(100));
  const cardsUrl = `${listsUrl}/${list.id}/cards`;
  for (const title of ['', ' ', 'x'.repeat(201)]) {
    await expectError(await account.api.post(cardsUrl, { data: { title } }), 400, 'VALIDATION_ERROR');
  }
  await makeCard(account, board.id, list.id, 'x'.repeat(200));
  const lists = await account.api.get(listsUrl);
  expect(lists.status()).toBe(200);
  expect((await lists.json()).data.lists).toHaveLength(1);
  const cards = await account.api.get(cardsUrl);
  expect(cards.status()).toBe(200);
  expect((await cards.json()).data.cards).toHaveLength(1);
});

test('AC-5 TC-API-004 foreign board, lists and cards cannot be read or changed', async ({ account, otherAccount }) => {
  const board = await makeBoard(account);
  const list = await makeList(account, board.id);
  const card = await makeCard(account, board.id, list.id);
  const boardUrl = `/api/v1/boards/${board.id}`;
  const listUrl = `${boardUrl}/lists/${list.id}`;
  const cardUrl = `${listUrl}/cards/${card.id}`;
  const foreignBoards = await otherAccount.api.get('/api/v1/boards');
  expect(foreignBoards.status()).toBe(200);
  expect((await foreignBoards.json()).data.boards.map((item) => item.id)).not.toContain(board.id);
  await expectError(await otherAccount.api.get(boardUrl), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.patch(boardUrl, { data: { name: 'Stolen board' } }), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.delete(boardUrl), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.get(`${boardUrl}/lists`), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.post(`${boardUrl}/lists`, { data: { name: 'Foreign list' } }), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.patch(listUrl, { data: { name: 'Stolen list' } }), 404, 'LIST_NOT_FOUND');
  await expectError(await otherAccount.api.delete(listUrl), 404, 'LIST_NOT_FOUND');
  await expectError(await otherAccount.api.patch(`${boardUrl}/lists/order`, { data: { listIds: [list.id] } }), 404, 'BOARD_NOT_FOUND');
  await expectError(await otherAccount.api.get(`${listUrl}/cards`), 404, 'LIST_NOT_FOUND');
  await expectError(await otherAccount.api.post(`${listUrl}/cards`, { data: { title: 'Foreign card' } }), 404, 'LIST_NOT_FOUND');
  await expectError(await otherAccount.api.get(cardUrl), 404, 'CARD_NOT_FOUND');
  await expectError(await otherAccount.api.patch(cardUrl, { data: { title: 'Stolen card' } }), 404, 'CARD_NOT_FOUND');
  await expectError(await otherAccount.api.delete(cardUrl), 404, 'CARD_NOT_FOUND');
  const ownBoard = await account.api.get(boardUrl);
  expect((await ownBoard.json()).data.board.name).toBe(board.name);
  const ownList = await account.api.get(`${boardUrl}/lists`);
  expect((await ownList.json()).data.lists).toMatchObject([{ id: list.id, name: list.name }]);
  const ownCard = await account.api.get(cardUrl);
  expect((await ownCard.json()).data.card).toMatchObject({ id: card.id, title: card.title });
});

test('AC-4 AC-5 TC-API-006 stale or foreign-destination card moves are rejected without changing the card', async ({ account, otherAccount }) => {
  const board = await makeBoard(account);
  const list = await makeList(account, board.id);
  const card = await makeCard(account, board.id, list.id);
  const foreignBoard = await makeBoard(otherAccount);
  const foreignList = await makeList(otherAccount, foreignBoard.id);
  const cardUrl = `/api/v1/boards/${board.id}/lists/${list.id}/cards/${card.id}`;
  const move = {
    targetListId: list.id,
    position: 0,
    expectedPosition: card.position,
    expectedSourceCardIds: [card.id],
    expectedSourcePositions: [card.position],
    expectedTargetCardIds: [card.id],
    expectedTargetPositions: [card.position],
  };
  await expectError(await account.api.patch(cardUrl, { data: { ...move, expectedPosition: card.position + 1 } }), 409, 'STALE_CARD_ORDER');
  await expectError(await account.api.patch(cardUrl, { data: { ...move, targetListId: foreignList.id, expectedTargetCardIds: [], expectedTargetPositions: [] } }), 404, 'CARD_NOT_FOUND');
  const read = await account.api.get(cardUrl);
  expect(read.status()).toBe(200);
  expect((await read.json()).data.card).toMatchObject({ id: card.id, listId: list.id, position: card.position });
});

test('AC-5 TC-API-005 an owned board ID paired with a foreign list ID cannot rename that list', async ({ account, otherAccount }) => {
  const ownBoard = await makeBoard(otherAccount);
  const foreignBoard = await makeBoard(account);
  const foreignList = await makeList(account, foreignBoard.id);
  const attemptedName = unique('Unauthorized-rename');
  const mismatched = `/api/v1/boards/${ownBoard.id}/lists/${foreignList.id}`;
  await expectError(await otherAccount.api.patch(mismatched, { data: { name: attemptedName } }), 404, 'LIST_NOT_FOUND');
  const read = await account.api.get(`/api/v1/boards/${foreignBoard.id}/lists`);
  expect(read.status()).toBe(200);
  expect((await read.json()).data.lists).toMatchObject([{ id: foreignList.id, name: foreignList.name }]);
});
