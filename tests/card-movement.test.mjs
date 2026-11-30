import assert from 'node:assert/strict';
import test from 'node:test';
import { moveCardSchema } from '../src/lib/list-validation.ts';
import { moveOwnedListCard } from '../src/services/cards.ts';

const ownerId = 'owner-ada';
const boardId = 'board-website';
const sourceListId = 'list-backlog';
const targetListId = 'list-progress';

function createDatabase({ owned = true, lists = [], cards = [] } = {}) {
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
        return (
          lists.find(
            (list) => list.id === query.where.id && list.boardId === query.where.boardId
          ) ?? null
        );
      },
    },
    card: {
      findFirst: async (query) => {
        queries.push(['card.findFirst', query]);
        return (
          cards.find((card) => card.id === query.where.id && card.listId === query.where.listId) ??
          null
        );
      },
      findMany: async (query) => {
        queries.push(['card.findMany', query]);
        return cards
          .filter((card) => card.listId === query.where.listId)
          .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id))
          .slice(0, query.take)
          .map(({ id, position }) => ({ id, position }));
      },
      updateMany: async (query) => {
        queries.push(['card.updateMany', query]);
        const positionFilter = query.where.position;
        const matches = cards.filter((card) => {
          if (query.where.id && card.id !== query.where.id) return false;
          if (query.where.listId && card.listId !== query.where.listId) return false;
          if (typeof positionFilter === 'number' && card.position !== positionFilter) return false;
          if (positionFilter?.gte !== undefined && card.position < positionFilter.gte) return false;
          if (positionFilter?.gt !== undefined && card.position <= positionFilter.gt) return false;
          if (positionFilter?.lt !== undefined && card.position >= positionFilter.lt) return false;
          if (positionFilter?.lte !== undefined && card.position > positionFilter.lte) return false;
          return true;
        });

        for (const card of matches) {
          if (query.data.listId) card.listId = query.data.listId;
          if (typeof query.data.position === 'number') {
            card.position = query.data.position;
          } else if (query.data.position?.increment !== undefined) {
            card.position += query.data.position.increment;
          } else if (query.data.position?.decrement !== undefined) {
            card.position -= query.data.position.decrement;
          }
        }

        return { count: matches.length };
      },
    },
    $transaction: async (callback) => callback(database),
  };

  return { database, queries, cards };
}

function card(id, listId, position) {
  return { id, listId, position, title: id };
}

function moveInput({
  targetListId: destinationId,
  position,
  expectedPosition,
  sourceIds,
  targetIds,
  sourcePositions = sourceIds.map((_, index) => index),
  targetPositions = targetIds.map((_, index) => index),
}) {
  return {
    targetListId: destinationId,
    position,
    expectedPosition,
    expectedSourceCardIds: sourceIds,
    expectedSourcePositions: sourcePositions,
    expectedTargetCardIds: targetIds,
    expectedTargetPositions: targetPositions,
  };
}

test('card move input validates bounded ordered ID snapshots and destination position', () => {
  const input = moveInput({
    targetListId,
    position: 1,
    expectedPosition: 0,
    sourceIds: ['card-a'],
    targetIds: ['card-b'],
  });

  assert.deepEqual(moveCardSchema.parse(input), input);
  assert.equal(moveCardSchema.safeParse({ ...input, position: -1 }).success, false);
  assert.equal(
    moveCardSchema.safeParse({ ...input, expectedSourceCardIds: ['card-a', 'card-a'] }).success,
    false
  );
  assert.equal(moveCardSchema.safeParse({ ...input, extra: true }).success, false);
});

test('card reordering updates contiguous positions within an owned list', async () => {
  const { database, cards } = createDatabase({
    lists: [{ id: sourceListId, boardId }],
    cards: [
      card('card-a', sourceListId, 0),
      card('card-b', sourceListId, 1),
      card('card-c', sourceListId, 2),
    ],
  });

  const moved = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-a',
    moveInput({
      targetListId: sourceListId,
      position: 2,
      expectedPosition: 0,
      sourceIds: ['card-a', 'card-b', 'card-c'],
      targetIds: ['card-a', 'card-b', 'card-c'],
    })
  );

  assert.deepEqual(moved, { ...card('card-a', sourceListId, 2) });
  assert.deepEqual(
    cards
      .sort((left, right) => left.position - right.position)
      .map(({ id, position }) => [id, position]),
    [
      ['card-b', 0],
      ['card-c', 1],
      ['card-a', 2],
    ]
  );
});

test('card moves between lists and compacts both persisted orders', async () => {
  const { database, cards } = createDatabase({
    lists: [
      { id: sourceListId, boardId },
      { id: targetListId, boardId },
    ],
    cards: [
      card('source-a', sourceListId, 0),
      card('moving-card', sourceListId, 1),
      card('source-c', sourceListId, 2),
      card('target-a', targetListId, 0),
      card('target-b', targetListId, 1),
    ],
  });

  const moved = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'moving-card',
    moveInput({
      targetListId,
      position: 1,
      expectedPosition: 1,
      sourceIds: ['source-a', 'moving-card', 'source-c'],
      targetIds: ['target-a', 'target-b'],
    })
  );

  assert.deepEqual(moved, { ...card('moving-card', targetListId, 1) });
  assert.deepEqual(
    cards
      .filter((item) => item.listId === sourceListId)
      .sort((left, right) => left.position - right.position)
      .map(({ id, position }) => [id, position]),
    [
      ['source-a', 0],
      ['source-c', 1],
    ]
  );
  assert.deepEqual(
    cards
      .filter((item) => item.listId === targetListId)
      .sort((left, right) => left.position - right.position)
      .map(({ id, position }) => [id, position]),
    [
      ['target-a', 0],
      ['moving-card', 1],
      ['target-b', 2],
    ]
  );
});

test('card move rejects stale order snapshots and unauthorized or missing lists', async () => {
  const records = [card('card-a', sourceListId, 0), card('card-b', sourceListId, 1)];
  const { database, cards } = createDatabase({
    lists: [
      { id: sourceListId, boardId },
      { id: targetListId, boardId },
    ],
    cards: [
      ...records.map((record) => ({ ...record })),
      card('target-a', targetListId, 0),
      card('target-b', targetListId, 1),
    ],
  });
  const originalCards = cards.map((record) => ({ ...record }));

  const stalePosition = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-a',
    moveInput({
      targetListId,
      position: 0,
      expectedPosition: 1,
      sourceIds: ['card-a', 'card-b'],
      targetIds: [],
    })
  );
  assert.equal(stalePosition, false);

  const staleOrder = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-a',
    moveInput({
      targetListId,
      position: 0,
      expectedPosition: 0,
      sourceIds: ['card-b', 'card-a'],
      targetIds: [],
    })
  );
  assert.equal(staleOrder, false);

  const staleTargetPositions = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-a',
    moveInput({
      targetListId,
      position: 1,
      expectedPosition: 0,
      sourceIds: ['card-a', 'card-b'],
      targetIds: ['target-a', 'target-b'],
      targetPositions: [0, 2],
    })
  );
  assert.equal(staleTargetPositions, false);
  assert.deepEqual(cards, originalCards);

  const foreignBoard = createDatabase({ owned: false });
  assert.equal(
    await moveOwnedListCard(
      foreignBoard.database,
      ownerId,
      boardId,
      sourceListId,
      'card-a',
      moveInput({
        targetListId,
        position: 0,
        expectedPosition: 0,
        sourceIds: ['card-a'],
        targetIds: [],
      })
    ),
    null
  );
});

test('card moves cannot target lists from another board', async () => {
  const originalCards = [card('card-a', sourceListId, 0)];
  const { database, cards } = createDatabase({
    lists: [
      { id: sourceListId, boardId },
      { id: targetListId, boardId: 'another-board' },
    ],
    cards: originalCards.map((record) => ({ ...record })),
  });

  const result = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-a',
    moveInput({
      targetListId,
      position: 0,
      expectedPosition: 0,
      sourceIds: ['card-a'],
      targetIds: [],
    })
  );

  assert.equal(result, null);
  assert.deepEqual(cards, originalCards);
});

test('card reordering preserves the visible order when stored positions have gaps', async () => {
  const { database, cards } = createDatabase({
    lists: [{ id: sourceListId, boardId }],
    cards: [
      card('card-a', sourceListId, 0),
      card('card-b', sourceListId, 2),
      card('card-c', sourceListId, 3),
    ],
  });

  const moved = await moveOwnedListCard(
    database,
    ownerId,
    boardId,
    sourceListId,
    'card-b',
    moveInput({
      targetListId: sourceListId,
      position: 2,
      expectedPosition: 2,
      sourceIds: ['card-a', 'card-b', 'card-c'],
      sourcePositions: [0, 2, 3],
      targetIds: ['card-a', 'card-b', 'card-c'],
      targetPositions: [0, 2, 3],
    })
  );

  assert.equal(moved.position, 3);
  assert.deepEqual(
    cards
      .sort((left, right) => left.position - right.position)
      .map(({ id, position }) => [id, position]),
    [
      ['card-a', 0],
      ['card-c', 2],
      ['card-b', 3],
    ]
  );
});
