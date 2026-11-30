import type { PrismaClient } from '@/generated/prisma/client';

export type BoardDatabase = Pick<PrismaClient, 'board'>;

type BoardUpdate = {
  name?: string;
  description?: string | null;
  background?: string;
};

export async function listOwnedBoards(
  database: BoardDatabase,
  ownerId: string,
  limit: number,
  cursor?: string
) {
  const results = await database.board.findMany({
    where: { ownerId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = results.length > limit;
  const boards = results.slice(0, limit);

  return {
    boards,
    nextCursor: hasMore ? (boards.at(-1)?.id ?? null) : null,
  };
}

export function findOwnedBoard(database: BoardDatabase, ownerId: string, boardId: string) {
  return database.board.findFirst({
    where: { id: boardId, ownerId },
  });
}

export function createOwnedBoard(
  database: BoardDatabase,
  ownerId: string,
  input: { name: string; description?: string | null; background?: string }
) {
  return database.board.create({
    data: {
      name: input.name,
      description: input.description ?? null,
      background: input.background ?? '',
      ownerId,
    },
  });
}

export async function updateOwnedBoard(
  database: BoardDatabase,
  ownerId: string,
  boardId: string,
  input: BoardUpdate
) {
  const result = await database.board.updateMany({
    where: { id: boardId, ownerId },
    data: input,
  });

  if (result.count === 0) {
    return null;
  }

  return findOwnedBoard(database, ownerId, boardId);
}

export async function deleteOwnedBoard(
  database: BoardDatabase,
  ownerId: string,
  boardId: string
): Promise<boolean> {
  const result = await database.board.deleteMany({
    where: { id: boardId, ownerId },
  });

  return result.count > 0;
}
