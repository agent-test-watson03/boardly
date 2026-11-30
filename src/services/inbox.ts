import type { PrismaClient } from '@/generated/prisma/client';
import { createCardInOwnedList, type CardInput } from './cards.ts';

export type InboxDatabase = Pick<
  PrismaClient,
  'inboxTask' | 'board' | 'list' | 'card' | '$transaction'
>;

type InboxTaskInput = Pick<CardInput, 'title' | 'description'>;

export async function listOwnedInboxTasks(
  database: InboxDatabase,
  userId: string,
  limit: number,
  cursor?: string
) {
  if (cursor) {
    const cursorTask = await database.inboxTask.findFirst({
      where: { id: cursor, userId },
      select: { id: true },
    });

    if (!cursorTask) {
      return false;
    }
  }

  const page = await database.inboxTask.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'asc' }, { id: 'desc' }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    take: limit + 1,
  });
  const hasMore = page.length > limit;
  const tasks = hasMore ? page.slice(0, limit) : page;

  return {
    tasks,
    nextCursor: hasMore ? (tasks.at(-1)?.id ?? null) : null,
  };
}

export async function createOwnedInboxTask(
  database: InboxDatabase,
  userId: string,
  input: InboxTaskInput
) {
  return database.inboxTask.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      userId,
    },
  });
}

export async function updateOwnedInboxTask(
  database: InboxDatabase,
  userId: string,
  taskId: string,
  input: Partial<InboxTaskInput>
) {
  const result = await database.inboxTask.updateMany({
    where: { id: taskId, userId },
    data: input,
  });

  if (result.count === 0) {
    return null;
  }

  return database.inboxTask.findFirst({
    where: { id: taskId, userId },
  });
}

export async function deleteOwnedInboxTask(
  database: InboxDatabase,
  userId: string,
  taskId: string
): Promise<boolean> {
  const result = await database.inboxTask.deleteMany({
    where: { id: taskId, userId },
  });

  return result.count > 0;
}

export async function moveOwnedInboxTask(
  database: InboxDatabase,
  userId: string,
  taskId: string,
  boardId: string,
  listId: string
) {
  return database.$transaction(async (transaction) => {
    const task = await transaction.inboxTask.findFirst({
      where: { id: taskId, userId },
    });

    if (!task) {
      return null;
    }

    const board = await transaction.board.findFirst({
      where: { id: boardId, ownerId: userId },
      select: { id: true },
    });
    const list = board
      ? await transaction.list.findFirst({
          where: { id: listId, boardId },
          select: { id: true },
        })
      : null;

    if (!board || !list) {
      return null;
    }

    const removed = await transaction.inboxTask.deleteMany({
      where: { id: taskId, userId },
    });

    if (removed.count === 0) {
      return null;
    }

    const card = await createCardInOwnedList(transaction, userId, boardId, listId, {
      title: task.title,
    });

    if (!card) {
      throw new Error('The destination list changed during the Inbox move.');
    }

    return card;
  });
}
