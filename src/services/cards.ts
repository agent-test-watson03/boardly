import type { CardPriority, PrismaClient } from '@/generated/prisma/client';

export type CardDatabase = Pick<PrismaClient, 'board' | 'list' | 'card' | '$transaction'>;
type CardTransactionDatabase = Omit<CardDatabase, '$transaction'>;

export interface CardInput {
  title: string;
  description?: string | null;
  priority?: CardPriority | null;
  dueDate?: Date | null;
}

async function ownedListExists(
  database: Pick<CardDatabase, 'board' | 'list'>,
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

  const list = await database.list.findFirst({
    where: { id: listId, boardId },
    select: { id: true },
  });

  return Boolean(list);
}

export async function listOwnedListCards(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  limit: number,
  cursor?: string
) {
  if (!(await ownedListExists(database, ownerId, boardId, listId))) {
    return null;
  }

  if (cursor) {
    const cursorCard = await database.card.findFirst({
      where: { id: cursor, listId },
      select: { id: true },
    });

    if (!cursorCard) {
      return false;
    }
  }

  const page = await database.card.findMany({
    where: { listId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    take: limit + 1,
  });
  const hasMore = page.length > limit;
  const cards = hasMore ? page.slice(0, limit) : page;

  return {
    cards,
    nextCursor: hasMore ? (cards.at(-1)?.id ?? null) : null,
  };
}

export async function createCardInOwnedList(
  database: CardTransactionDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  input: CardInput
) {
  if (!(await ownedListExists(database, ownerId, boardId, listId))) {
    return null;
  }

  const lastCard = await database.card.findFirst({
    where: { listId },
    orderBy: { position: 'asc' },
    select: { position: true },
  });

  return database.card.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      listId,
      position: (lastCard?.position ?? -1) + 1,
      priority: input.priority ?? null,
      dueDate: input.dueDate ?? null,
    },
  });
}

export async function createOwnedListCard(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  input: CardInput
) {
  return database.$transaction((transaction) =>
    createCardInOwnedList(transaction, ownerId, boardId, listId, input)
  );
}

export async function getOwnedListCard(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  cardId: string
) {
  if (!(await ownedListExists(database, ownerId, boardId, listId))) {
    return null;
  }

  return database.card.findFirst({
    where: { id: cardId, listId },
  });
}

export async function updateOwnedListCard(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  cardId: string,
  input: Partial<CardInput>
) {
  if (!(await ownedListExists(database, ownerId, boardId, listId))) {
    return null;
  }

  const result = await database.card.updateMany({
    where: { id: cardId, listId },
    data: input,
  });

  if (result.count === 0) {
    return null;
  }

  return database.card.findFirst({
    where: { id: cardId, listId },
  });
}

export async function moveOwnedListCard(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  sourceListId: string,
  cardId: string,
  input: {
    targetListId: string;
    position: number;
    expectedPosition: number;
    expectedSourceCardIds: string[];
    expectedSourcePositions: number[];
    expectedTargetCardIds: string[];
    expectedTargetPositions: number[];
  }
) {
  try {
    return await database.$transaction(
      async (transaction) => {
        if (!(await ownedListExists(transaction, ownerId, boardId, sourceListId))) {
          return null;
        }

        const targetList = await transaction.list.findFirst({
          where: { id: input.targetListId, boardId },
          select: { id: true },
        });

        if (!targetList) {
          return null;
        }

        const card = await transaction.card.findFirst({
          where: { id: cardId, listId: sourceListId },
        });

        if (!card) {
          return null;
        }

        const originalCardPosition = card.position;
        if (originalCardPosition !== input.expectedPosition) {
          return false;
        }

        const sourceOrder = await transaction.card.findMany({
          where: { listId: sourceListId },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
          select: { id: true, position: true },
          take: input.expectedSourceCardIds.length,
        });
        const sourceOrderMatches = input.expectedSourceCardIds.every(
          (expectedId, index) =>
            sourceOrder[index]?.id === expectedId &&
            sourceOrder[index]?.position === input.expectedSourcePositions[index]
        );

        if (
          !sourceOrderMatches ||
          sourceOrder.length !== input.expectedSourceCardIds.length ||
          !input.expectedSourceCardIds.includes(cardId)
        ) {
          return false;
        }

        const isSameList = sourceListId === input.targetListId;
        let targetOrder = sourceOrder;

        if (!isSameList) {
          targetOrder = await transaction.card.findMany({
            where: { listId: input.targetListId },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            select: { id: true, position: true },
            take: input.expectedTargetCardIds.length,
          });
          const targetOrderMatches = input.expectedTargetCardIds.every(
            (expectedId, index) =>
              targetOrder[index]?.id === expectedId &&
              targetOrder[index]?.position === input.expectedTargetPositions[index]
          );

          if (
            !targetOrderMatches ||
            targetOrder.length !== input.expectedTargetCardIds.length ||
            input.expectedTargetCardIds.includes(cardId)
          ) {
            return false;
          }
        } else if (
          input.expectedSourceCardIds.length !== input.expectedTargetCardIds.length ||
          input.expectedSourceCardIds.some(
            (expectedId, index) =>
              input.expectedTargetCardIds[index] !== expectedId ||
              input.expectedTargetPositions[index] !== input.expectedSourcePositions[index]
          )
        ) {
          return false;
        }

        const destinationOrder = isSameList
          ? sourceOrder.filter((item) => item.id !== cardId)
          : targetOrder;
        const validPosition = isSameList
          ? input.position < input.expectedSourceCardIds.length
          : input.position <= input.expectedTargetCardIds.length;

        if (!validPosition) {
          return false;
        }

        const originalIndex = input.expectedSourceCardIds.indexOf(cardId);
        if (isSameList && input.position === originalIndex) {
          return card;
        }

        const anchor = destinationOrder[input.position];
        const lastCard = destinationOrder.at(-1);
        const movedCard = await transaction.card.updateMany({
          where: { id: cardId, listId: sourceListId, position: input.expectedPosition },
          data: { listId: input.targetListId, position: -1 },
        });

        if (movedCard.count === 0) {
          return false;
        }

        await transaction.card.updateMany({
          where: { listId: sourceListId, position: { gt: originalCardPosition } },
          data: { position: { decrement: 1 } },
        });

        let position = 0;

        if (anchor) {
          const anchorPosition =
            anchor.position - (isSameList && anchor.position > originalCardPosition ? 1 : 0);
          position = anchorPosition;
          await transaction.card.updateMany({
            where: { listId: input.targetListId, position: { gte: position } },
            data: { position: { increment: 1 } },
          });
        } else if (lastCard) {
          const lastPosition =
            lastCard.position - (isSameList && lastCard.position > originalCardPosition ? 1 : 0);
          position = lastPosition + 1;
          await transaction.card.updateMany({
            where: { listId: input.targetListId, position: { gt: lastPosition } },
            data: { position: { increment: 1 } },
          });
        }

        await transaction.card.updateMany({
          where: { id: cardId, listId: input.targetListId, position: -1 },
          data: { position },
        });

        return transaction.card.findFirst({
          where: { id: cardId, listId: input.targetListId },
        });
      },
      { isolationLevel: 'Serializable' }
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2034') {
      return false;
    }

    throw error;
  }
}

export async function deleteOwnedListCard(
  database: CardDatabase,
  ownerId: string,
  boardId: string,
  listId: string,
  cardId: string
): Promise<boolean> {
  if (!(await ownedListExists(database, ownerId, boardId, listId))) {
    return false;
  }

  const result = await database.card.deleteMany({
    where: { id: cardId, listId },
  });

  return result.count > 0;
}
