import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOwnedBoard,
  deleteOwnedBoard,
  findOwnedBoard,
  listOwnedBoards,
  updateOwnedBoard,
} from '../src/services/boards.ts';

const ownerId = 'owner-ada';
const boardId = 'board-website';

function fakeDatabase(board) {
  return { board };
}

test('board listing scopes results to the owner and returns a bounded next cursor', async () => {
  let query;
  const database = fakeDatabase({
    findMany: async (input) => {
      query = input;
      return [{ id: 'newest' }, { id: 'next' }, { id: 'extra' }];
    },
  });

  const result = await listOwnedBoards(database, ownerId, 2, 'starting-cursor');

  assert.deepEqual(result, {
    boards: [{ id: 'newest' }, { id: 'next' }],
    nextCursor: 'next',
  });
  assert.deepEqual(query.where, { ownerId });
  assert.equal(query.take, 3);
  assert.deepEqual(query.cursor, { id: 'starting-cursor' });
  assert.equal(query.skip, 1);
});

test('board creation derives ownership and defaults optional fields', async () => {
  let query;
  const created = { id: boardId, name: 'Website Development', ownerId };
  const database = fakeDatabase({
    create: async (input) => {
      query = input;
      return created;
    },
  });

  const result = await createOwnedBoard(database, ownerId, { name: 'Website Development' });

  assert.equal(result, created);
  assert.deepEqual(query.data, {
    name: 'Website Development',
    description: null,
    background: '',
    ownerId,
  });
});

test('board retrieval scopes its lookup to both board and owner', async () => {
  let query;
  const board = { id: boardId, ownerId };
  const database = fakeDatabase({
    findFirst: async (input) => {
      query = input;
      return board;
    },
  });

  assert.equal(await findOwnedBoard(database, ownerId, boardId), board);
  assert.deepEqual(query.where, { id: boardId, ownerId });
});

test('board updates scope the mutation and return no board for a missing or foreign ID', async () => {
  let updateQuery;
  let readQuery;
  const updated = { id: boardId, name: 'Updated board', ownerId };
  const database = fakeDatabase({
    updateMany: async (input) => {
      updateQuery = input;
      return { count: 1 };
    },
    findFirst: async (input) => {
      readQuery = input;
      return updated;
    },
  });

  assert.equal(
    await updateOwnedBoard(database, ownerId, boardId, { name: 'Updated board' }),
    updated
  );
  assert.deepEqual(updateQuery.where, { id: boardId, ownerId });
  assert.deepEqual(updateQuery.data, { name: 'Updated board' });
  assert.deepEqual(readQuery.where, { id: boardId, ownerId });

  const noMatch = fakeDatabase({ updateMany: async () => ({ count: 0 }) });
  assert.equal(await updateOwnedBoard(noMatch, ownerId, boardId, { name: 'Updated board' }), null);
});

test('board deletion scopes the destructive operation to the owner', async () => {
  let query;
  const database = fakeDatabase({
    deleteMany: async (input) => {
      query = input;
      return { count: 1 };
    },
  });

  assert.equal(await deleteOwnedBoard(database, ownerId, boardId), true);
  assert.deepEqual(query.where, { id: boardId, ownerId });

  const noMatch = fakeDatabase({ deleteMany: async () => ({ count: 0 }) });
  assert.equal(await deleteOwnedBoard(noMatch, ownerId, boardId), false);
});
