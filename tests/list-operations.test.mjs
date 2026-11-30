import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOwnedBoardList,
  deleteOwnedBoardList,
  listOwnedBoardLists,
  renameOwnedBoardList,
  reorderOwnedBoardLists,
} from '../src/services/lists.ts';

const ownerId = 'owner-ada';
const boardId = 'board-website';

function createDatabase({ owned = true, records = [] } = {}) {
  const queries = [];
  const database = {
    board: {
      findFirst: async (query) => {
        queries.push(['board.findFirst', query]);
        return owned ? { id: boardId } : null;
      },
    },
    list: {
      findMany: async (query) => {
        queries.push(['list.findMany', query]);
        const matches = records.filter((record) => record.boardId === query.where.boardId);
        if (query.select) {
          return matches.map(({ id, position }) => ({ id, position }));
        }
        return [...matches].sort((left, right) => left.position - right.position);
      },
      findFirst: async (query) => {
        queries.push(['list.findFirst', query]);
        const matching = records.filter((record) => record.boardId === query.where.boardId);
        if (query.orderBy) {
          return [...matching].sort((left, right) => right.position - left.position)[0] ?? null;
        }
        return matching.find((record) => record.id === query.where.id) ?? null;
      },
      create: async (query) => {
        queries.push(['list.create', query]);
        const created = { id: `list-${records.length + 1}`, ...query.data };
        records.push(created);
        return created;
      },
      updateMany: async (query) => {
        queries.push(['list.updateMany', query]);
        const matching = records.filter(
          (record) =>
            record.boardId === query.where.boardId &&
            (!query.where.id || record.id === query.where.id)
        );
        for (const record of matching) {
          if (typeof query.data.position === 'number') {
            record.position = query.data.position;
          } else if (query.data.position?.decrement) {
            record.position -= query.data.position.decrement;
          }
          if (query.data.name) record.name = query.data.name;
        }
        return { count: matching.length };
      },
      deleteMany: async (query) => {
        queries.push(['list.deleteMany', query]);
        const before = records.length;
        for (let index = records.length - 1; index >= 0; index -= 1) {
          if (
            records[index].boardId === query.where.boardId &&
            records[index].id === query.where.id
          ) {
            records.splice(index, 1);
          }
        }
        return { count: before - records.length };
      },
    },
    $transaction: async (callback) => callback(database),
  };

  return { database, queries, records };
}

test('list retrieval checks board ownership and returns lists in persisted order', async () => {
  const { database, queries } = createDatabase({
    records: [
      { id: 'list-b', boardId, position: 1, name: 'In Progress' },
      { id: 'list-a', boardId, position: 0, name: 'To Do' },
    ],
  });

  const lists = await listOwnedBoardLists(database, ownerId, boardId);

  assert.deepEqual(
    lists.map((list) => list.id),
    ['list-a', 'list-b']
  );
  assert.deepEqual(queries[0], [
    'board.findFirst',
    { where: { id: boardId, ownerId }, select: { id: true } },
  ]);
  assert.deepEqual(queries[1][1], {
    where: { boardId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  });
});

test('list creation appends to the owned board and rejects foreign boards', async () => {
  const { database, queries } = createDatabase({
    records: [{ id: 'list-a', boardId, position: 2, name: 'To Do' }],
  });

  const created = await createOwnedBoardList(database, ownerId, boardId, 'Done');

  assert.deepEqual(created, {
    id: 'list-2',
    name: 'Done',
    boardId,
    position: 3,
  });
  assert.deepEqual(queries.at(-1), [
    'list.create',
    { data: { name: 'Done', boardId, position: 3 } },
  ]);

  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await createOwnedBoardList(foreignBoard.database, ownerId, boardId, 'No access'),
    null
  );
  assert.equal(
    foreignBoard.queries.some(([name]) => name === 'list.create'),
    false
  );
});

test('list rename and deletion scope the operation to the owned board', async () => {
  const { database, queries, records } = createDatabase({
    records: [{ id: 'list-a', boardId, position: 0, name: 'To Do' }],
  });

  const renamed = await renameOwnedBoardList(database, ownerId, boardId, 'list-a', 'Backlog');
  assert.equal(renamed.name, 'Backlog');
  assert.deepEqual(queries.find(([name]) => name === 'list.updateMany')[1].where, {
    id: 'list-a',
    boardId,
  });

  assert.equal(await deleteOwnedBoardList(database, ownerId, boardId, 'list-a'), true);
  assert.equal(records.length, 0);
  assert.deepEqual(queries.find(([name]) => name === 'list.deleteMany')[1].where, {
    id: 'list-a',
    boardId,
  });

  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await renameOwnedBoardList(foreignBoard.database, ownerId, boardId, 'list-a', 'No access'),
    null
  );
  assert.equal(
    await deleteOwnedBoardList(foreignBoard.database, ownerId, boardId, 'list-a'),
    false
  );
});

test('list reordering verifies the complete board list and persists contiguous positions', async () => {
  const { database, records } = createDatabase({
    records: [
      { id: 'list-a', boardId, position: 0, name: 'To Do' },
      { id: 'list-b', boardId, position: 3, name: 'In Progress' },
      { id: 'list-c', boardId, position: 5, name: 'Done' },
    ],
  });

  const reordered = await reorderOwnedBoardLists(database, ownerId, boardId, [
    'list-c',
    'list-a',
    'list-b',
  ]);

  assert.deepEqual(
    reordered.map((list) => [list.id, list.position]),
    [
      ['list-c', 0],
      ['list-a', 1],
      ['list-b', 2],
    ]
  );
  assert.deepEqual(
    [...records].sort((left, right) => left.position - right.position).map((list) => list.id),
    ['list-c', 'list-a', 'list-b']
  );

  assert.equal(
    await reorderOwnedBoardLists(database, ownerId, boardId, ['list-c', 'missing', 'list-b']),
    false
  );
  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await reorderOwnedBoardLists(foreignBoard.database, ownerId, boardId, ['list-a']),
    null
  );
});

test('list reordering rejects a stale expected order without changing stored positions', async () => {
  const { database, records } = createDatabase({
    records: [
      { id: 'list-a', boardId, position: 0, name: 'To Do' },
      { id: 'list-b', boardId, position: 1, name: 'Done' },
    ],
  });
  const previousRecords = records.map((record) => ({ ...record }));

  const result = await reorderOwnedBoardLists(
    database,
    ownerId,
    boardId,
    ['list-b', 'list-a'],
    ['list-b', 'list-a']
  );

  assert.equal(result, 'stale');
  assert.deepEqual(records, previousRecords);
});
