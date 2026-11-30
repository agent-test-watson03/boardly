import type { PrismaClient } from '@/generated/prisma/client';

export type ListDatabase = Pick<PrismaClient, 'board' | 'list' | '$transaction'>;

export async function listOwnedBoardLists(
  database: ListDatabase,
  ownerId: string,
  boardId: string
) {
  const board = await database.board.findFirst({
    where: { id: boardId, ownerId },
    select: { id: true },
  });

  if (!board) {
    return null;
  }

  return database.list.findMany({
    where: { boardId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  });
}

export async function createOwnedBoardList(
  database: ListDatabase,
  ownerId: string,
  boardId: string,
  name: string
) {
  return database.$transaction(async (transaction) => {
    const board = await transaction.board.findFirst({
      where: { id: boardId, ownerId },
      select: { id: true },
    });

    if (!board) {
      return null;
    }

    const lastList = await transaction.list.findFirst({
      where: { boardId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    return transaction.list.create({
      data: {
        name,
        boardId,
        position: (lastList?.position ?? -1) + 1,
      },
    });
  });
}

export async function renameOwnedBoardList(
  database: ListDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  name: string
) {
  const board = await database.board.findFirst({
    where: { id: boardId, ownerId },
    select: { id: true },
  });

  if (!board) {
    return null;
  }

  const result = await database.list.updateMany({
    where: { id: listId },
    data: { name },
  });

  if (result.count === 0) {
    return null;
  }

  return database.list.findFirst({
    where: { id: listId, boardId },
  });
}

export async function deleteOwnedBoardList(
  database: ListDatabase,
  ownerId: string,
  boardId: string,
  listId: string
): Promise<boolean> {
  const board = await database.board.findFirst({
    where: { id: boardId, ownerId },
    select: { id: true },
  });

  if (!board) {
    return false;
  }

  const result = await database.list.deleteMany({
    where: { id: listId, boardId },
  });

  return result.count > 0;
}

export async function reorderOwnedBoardLists(
  database: ListDatabase,
  ownerId: string,
  boardId: string,
  listIds: string[],
  expectedListIds?: string[]
) {
  return database
    .$transaction(
      async (transaction) => {
        const board = await transaction.board.findFirst({
          where: { id: boardId, ownerId },
          select: { id: true },
        });

        if (!board) {
          return null;
        }

        const existingLists = await transaction.list.findMany({
          where: { boardId },
          select: { id: true, position: true },
        });
        const currentListIds = [...existingLists]
          .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id))
          .map((list) => list.id);

        if (
          expectedListIds &&
          (expectedListIds.length !== currentListIds.length ||
            expectedListIds.some((listId, index) => listId !== currentListIds[index]))
        ) {
          return 'stale';
        }

        const existingIds = new Set(existingLists.map((list) => list.id));

        if (
          existingLists.length !== listIds.length ||
          listIds.some((listId) => !existingIds.has(listId))
        ) {
          return false;
        }

        if (existingLists.length > 0) {
          const maxPosition = existingLists.reduce(
            (maximum, list) => Math.max(maximum, list.position),
            0
          );
          const shift = maxPosition + 1;

          await transaction.list.updateMany({
            where: { boardId },
            data: { position: { decrement: shift } },
          });

          for (const [position, listId] of listIds.entries()) {
            await transaction.list.updateMany({
              where: { id: listId, boardId },
              data: { position },
            });
          }
        }

        return transaction.list.findMany({
          where: { boardId },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
        });
      },
      { isolationLevel: 'Serializable' }
    )
    .catch((error: unknown) => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        return 'stale';
      }

      throw error;
    });
}
