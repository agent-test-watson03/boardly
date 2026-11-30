import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOwnedListCard,
  deleteOwnedListCard,
  getOwnedListCard,
  listOwnedListCards,
  updateOwnedListCard,
} from '../src/services/cards.ts';

const ownerId = 'owner-ada';
const boardId = 'board-website';
const listId = 'list-backlog';

function createDatabase({ owned = true, hasList = true, records = [] } = {}) {
  const queries = [];
  const database = {
    board: {
      findFirst: async (query) => {
        queries.push(['board.findFirst', query]);
        return owned ? { id: boardId } : null;
      },
    },
    list: {
      findFirst: async (query) => {
        queries.push(['list.findFirst', query]);
        return hasList ? { id: listId } : null;
      },
    },
    card: {
      findMany: async (query) => {
        queries.push(['card.findMany', query]);
        const matching = records
          .filter((record) => record.listId === query.where.listId)
          .sort((left, right) => left.position - right.position);
        const startIndex = query.cursor
          ? matching.findIndex((record) => record.id === query.cursor.id) + 1
          : 0;
        return matching.slice(startIndex, startIndex + query.take);
      },
      findFirst: async (query) => {
        queries.push(['card.findFirst', query]);
        const matching = records.filter((record) => record.listId === query.where.listId);
        if (query.orderBy) {
          return [...matching].sort((left, right) => right.position - left.position)[0] ?? null;
        }
        return matching.find((record) => record.id === query.where.id) ?? null;
      },
      create: async (query) => {
        queries.push(['card.create', query]);
        const created = {
          id: `card-${records.length + 1}`,
          ...query.data,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        };
        records.push(created);
        return created;
      },
      updateMany: async (query) => {
        queries.push(['card.updateMany', query]);
        const card = records.find(
          (record) => record.id === query.where.id && record.listId === query.where.listId
        );
        if (!card) return { count: 0 };
        Object.assign(card, query.data);
        return { count: 1 };
      },
      deleteMany: async (query) => {
        queries.push(['card.deleteMany', query]);
        const index = records.findIndex(
          (record) => record.id === query.where.id && record.listId === query.where.listId
        );
        if (index === -1) return { count: 0 };
        records.splice(index, 1);
        return { count: 1 };
      },
    },
    $transaction: async (callback) => callback(database),
  };

  return { database, queries, records };
}

test('card retrieval checks ownership and returns bounded pages in persisted position order', async () => {
  const { database, queries } = createDatabase({
    records: [
      { id: 'card-b', listId, position: 1, title: 'Deploy application' },
      { id: 'card-a', listId, position: 0, title: 'Create login page' },
    ],
  });

  const firstPage = await listOwnedListCards(database, ownerId, boardId, listId, 1);

  assert.deepEqual(firstPage, {
    cards: [{ id: 'card-a', listId, position: 0, title: 'Create login page' }],
    nextCursor: 'card-a',
  });
  assert.deepEqual(queries[0], [
    'board.findFirst',
    { where: { id: boardId, ownerId }, select: { id: true } },
  ]);
  assert.deepEqual(queries[1], [
    'list.findFirst',
    { where: { id: listId, boardId }, select: { id: true } },
  ]);
  assert.deepEqual(queries[2][1], {
    where: { listId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    take: 2,
  });

  const secondPage = await listOwnedListCards(
    database,
    ownerId,
    boardId,
    listId,
    1,
    firstPage.nextCursor
  );
  assert.deepEqual(secondPage, {
    cards: [{ id: 'card-b', listId, position: 1, title: 'Deploy application' }],
    nextCursor: null,
  });
  assert.deepEqual(queries[6][1], {
    where: { listId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    cursor: { id: 'card-a' },
    skip: 1,
    take: 2,
  });
  assert.equal(await listOwnedListCards(database, ownerId, boardId, listId, 1, 'missing'), false);
});

test('card creation appends within its list and rejects foreign boards and missing lists', async () => {
  const { database, queries } = createDatabase({
    records: [{ id: 'card-a', listId, position: 2, title: 'Outline rollout' }],
  });
  const created = await createOwnedListCard(database, ownerId, boardId, listId, {
    title: 'Deploy application',
    priority: 'MEDIUM',
    dueDate: new Date('2026-12-15T00:00:00.000Z'),
  });

  assert.equal(created.title, 'Deploy application');
  assert.equal(created.position, 3);
  assert.equal(created.priority, 'MEDIUM');
  assert.deepEqual(queries.at(-1), [
    'card.create',
    {
      data: {
        title: 'Deploy application',
        description: null,
        listId,
        position: 3,
        priority: 'MEDIUM',
        dueDate: new Date('2026-12-15T00:00:00.000Z'),
      },
    },
  ]);

  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await createOwnedListCard(foreignBoard.database, ownerId, boardId, listId, {
      title: 'Unauthorized',
    }),
    null
  );
  const missingList = createDatabase({ hasList: false });
  assert.equal(
    await createOwnedListCard(missingList.database, ownerId, boardId, listId, {
      title: 'No list',
    }),
    null
  );
});

test('card details are scoped to the requested board and list', async () => {
  const { database } = createDatabase({
    records: [{ id: 'card-a', listId, position: 0, title: 'Create login page' }],
  });

  assert.equal(
    (await getOwnedListCard(database, ownerId, boardId, listId, 'card-a')).title,
    'Create login page'
  );
  assert.equal(await getOwnedListCard(database, ownerId, boardId, listId, 'card-missing'), null);
  assert.equal(await getOwnedListCard(database, ownerId, boardId, 'foreign-list', 'card-a'), null);
  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await getOwnedListCard(foreignBoard.database, ownerId, boardId, listId, 'card-a'),
    null
  );
});

test('card updates and deletion affect only the requested card in an owned list', async () => {
  const { database, queries, records } = createDatabase({
    records: [{ id: 'card-a', listId, position: 0, title: 'Create login page' }],
  });

  const updated = await updateOwnedListCard(database, ownerId, boardId, listId, 'card-a', {
    title: 'Build login page',
    description: 'Include responsive layout.',
  });
  assert.equal(updated.title, 'Build login page');
  assert.deepEqual(queries.find(([name]) => name === 'card.updateMany')[1].where, {
    id: 'card-a',
    listId,
  });
  assert.equal(
    await updateOwnedListCard(database, ownerId, boardId, listId, 'missing', {
      title: 'Not found',
    }),
    null
  );
  assert.equal(await deleteOwnedListCard(database, ownerId, boardId, listId, 'card-a'), true);
  assert.equal(records.length, 0);
  assert.deepEqual(queries.find(([name]) => name === 'card.deleteMany')[1].where, {
    id: 'card-a',
    listId,
  });

  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await updateOwnedListCard(foreignBoard.database, ownerId, boardId, listId, 'card-a', {
      title: 'No access',
    }),
    null
  );
  assert.equal(
    await deleteOwnedListCard(foreignBoard.database, ownerId, boardId, listId, 'card-a'),
    false
  );
});
