import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOwnedInboxTask,
  deleteOwnedInboxTask,
  listOwnedInboxTasks,
  moveOwnedInboxTask,
  updateOwnedInboxTask,
} from '../src/services/inbox.ts';

const ownerId = 'user-ada';
const boardId = 'board-project';
const listId = 'list-backlog';

function makeDatabase({
  tasks = [],
  boards = [],
  lists = [],
  cards = [],
  failCardCreate = false,
} = {}) {
  const state = { tasks, boards, lists, cards };

  function adapter(data) {
    return {
      inboxTask: {
        findFirst: async ({ where }) =>
          data.tasks.find(
            (task) => task.id === where.id && (!where.userId || task.userId === where.userId)
          ) ?? null,
        findMany: async ({ where, cursor, take }) => {
          const ordered = data.tasks
            .filter((task) => task.userId === where.userId)
            .sort(
              (left, right) =>
                right.createdAt.getTime() - left.createdAt.getTime() ||
                right.id.localeCompare(left.id)
            );
          const start = cursor ? ordered.findIndex((task) => task.id === cursor.id) + 1 : 0;
          return ordered.slice(start, start + take);
        },
        create: async ({ data: input }) => {
          const now = new Date('2026-11-05T12:00:00.000Z');
          const task = {
            id: `task-${data.tasks.length + 1}`,
            ...input,
            createdAt: now,
            updatedAt: now,
          };
          data.tasks.push(task);
          return task;
        },
        updateMany: async ({ where, data: input }) => {
          const task = data.tasks.find(
            (record) => record.id === where.id && record.userId === where.userId
          );
          if (!task) return { count: 0 };
          Object.assign(task, input, { updatedAt: new Date('2026-11-05T12:01:00.000Z') });
          return { count: 1 };
        },
        deleteMany: async ({ where }) => {
          const index = data.tasks.findIndex(
            (task) => task.id === where.id && task.userId === where.userId
          );
          if (index === -1) return { count: 0 };
          data.tasks.splice(index, 1);
          return { count: 1 };
        },
      },
      board: {
        findFirst: async ({ where }) =>
          data.boards.find((board) => board.id === where.id && board.ownerId === where.ownerId) ??
          null,
      },
      list: {
        findFirst: async ({ where }) =>
          data.lists.find((list) => list.id === where.id && list.boardId === where.boardId) ?? null,
      },
      card: {
        findFirst: async ({ where, orderBy }) => {
          const matching = data.cards.filter((card) => card.listId === where.listId);
          if (!orderBy) return matching.find((card) => card.id === where.id) ?? null;
          return [...matching].sort((left, right) => right.position - left.position)[0] ?? null;
        },
        create: async ({ data: input }) => {
          if (failCardCreate) throw new Error('Simulated card storage failure.');
          const card = { id: `card-${data.cards.length + 1}`, ...input };
          data.cards.push(card);
          return card;
        },
      },
      $transaction: async (callback) => {
        const draft = structuredClone(data);
        const result = await callback(adapter(draft));
        Object.assign(data, draft);
        return result;
      },
    };
  }

  return { database: adapter(state), state };
}

const ownedTask = (id, date, title = id) => ({
  id,
  title,
  description: null,
  userId: ownerId,
  createdAt: new Date(date),
  updatedAt: new Date(date),
});

const ownedBoard = { id: boardId, ownerId };
const ownedList = { id: listId, boardId };

test('Inbox listing is owner-scoped, ordered, and paginated with a bounded query', async () => {
  const { database } = makeDatabase({
    tasks: [
      ownedTask('task-old', '2026-11-03T12:00:00.000Z'),
      ownedTask('task-new', '2026-11-05T12:00:00.000Z'),
      { ...ownedTask('foreign-task', '2026-11-04T12:00:00.000Z'), userId: 'user-grace' },
    ],
  });

  const firstPage = await listOwnedInboxTasks(database, ownerId, 1);
  assert.deepEqual(firstPage, {
    tasks: [ownedTask('task-new', '2026-11-05T12:00:00.000Z')],
    nextCursor: 'task-new',
  });
  assert.equal(
    (await listOwnedInboxTasks(database, ownerId, 1, firstPage.nextCursor)).tasks[0].id,
    'task-old'
  );
  assert.equal(await listOwnedInboxTasks(database, ownerId, 1, 'foreign-task'), false);
});

test('Inbox task create, update, and delete are scoped to their owner', async () => {
  const { database, state } = makeDatabase();
  const created = await createOwnedInboxTask(database, ownerId, {
    title: 'Review release notes',
    description: 'Check links.',
  });
  assert.deepEqual(created, {
    id: 'task-1',
    title: 'Review release notes',
    description: 'Check links.',
    userId: ownerId,
    createdAt: new Date('2026-11-05T12:00:00.000Z'),
    updatedAt: new Date('2026-11-05T12:00:00.000Z'),
  });

  const updated = await updateOwnedInboxTask(database, ownerId, created.id, {
    title: 'Review final release notes',
    description: null,
  });
  assert.equal(updated.title, 'Review final release notes');
  assert.equal(updated.description, null);
  assert.equal(
    await updateOwnedInboxTask(database, 'user-grace', created.id, { title: 'No access' }),
    null
  );
  assert.equal(await deleteOwnedInboxTask(database, 'user-grace', created.id), false);
  assert.equal(await deleteOwnedInboxTask(database, ownerId, created.id), true);
  assert.equal(state.tasks.length, 0);
});

test('moving a task creates an equivalent card and removes the Inbox task atomically', async () => {
  const task = {
    ...ownedTask('task-1', '2026-11-05T12:00:00.000Z', 'Prepare demo'),
    description: 'Book the room.',
  };
  const { database, state } = makeDatabase({
    tasks: [task],
    boards: [ownedBoard],
    lists: [ownedList],
    cards: [{ id: 'card-existing', listId, position: 4, title: 'Earlier card' }],
  });

  const card = await moveOwnedInboxTask(database, ownerId, task.id, boardId, listId);
  assert.deepEqual(card, {
    id: 'card-2',
    title: task.title,
    description: task.description,
    listId,
    position: 5,
    priority: null,
    dueDate: null,
  });
  assert.equal(state.tasks.length, 0);
  assert.equal(state.cards.length, 2);

  assert.equal(await moveOwnedInboxTask(database, ownerId, task.id, boardId, listId), null);
  assert.equal(state.cards.length, 2);
});

test('moving rejects foreign boards, lists outside the selected board, and foreign Inbox tasks', async () => {
  const task = ownedTask('task-1', '2026-11-05T12:00:00.000Z');
  const { database, state } = makeDatabase({
    tasks: [
      task,
      { ...ownedTask('task-foreign', '2026-11-04T12:00:00.000Z'), userId: 'user-grace' },
    ],
    boards: [ownedBoard, { id: 'board-foreign', ownerId: 'user-grace' }],
    lists: [ownedList, { id: 'list-other-board', boardId: 'board-foreign' }],
  });

  assert.equal(
    await moveOwnedInboxTask(database, ownerId, task.id, 'board-foreign', 'list-other-board'),
    null
  );
  assert.equal(
    await moveOwnedInboxTask(database, ownerId, task.id, boardId, 'list-other-board'),
    null
  );
  assert.equal(await moveOwnedInboxTask(database, ownerId, 'task-foreign', boardId, listId), null);
  assert.equal(state.tasks.length, 2);
  assert.equal(state.cards.length, 0);
});

test('a failed card insert rolls back removal of the Inbox task', async () => {
  const task = ownedTask('task-1', '2026-11-05T12:00:00.000Z');
  const { database, state } = makeDatabase({
    tasks: [task],
    boards: [ownedBoard],
    lists: [ownedList],
    failCardCreate: true,
  });

  await assert.rejects(
    moveOwnedInboxTask(database, ownerId, task.id, boardId, listId),
    /Simulated card storage failure/
  );
  assert.deepEqual(state.tasks, [task]);
  assert.equal(state.cards.length, 0);
});
