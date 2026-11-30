import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { isCardMoveInput, moveCardSchema, updateCardSchema } from '@/lib/list-validation';
import { prisma } from '@/lib/prisma';
import {
  deleteOwnedListCard,
  getOwnedListCard,
  moveOwnedListCard,
  updateOwnedListCard,
} from '@/services/cards';

type BoardListCardRouteContext = {
  params: Promise<{ boardId: string; listId: string; cardId: string }>;
};

export async function GET(
  _request: Request,
  { params }: BoardListCardRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId, cardId } = await params;
    const card = await getOwnedListCard(prisma, user.id, boardId, listId, cardId);

    if (!card) {
      throw cardNotFoundError();
    }

    return apiSuccess({ card });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: BoardListCardRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId, cardId } = await params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    if (isCardMoveInput(body)) {
      const input = moveCardSchema.parse(body);
      const card = await moveOwnedListCard(prisma, user.id, boardId, listId, cardId, input);

      if (card === null) {
        throw cardNotFoundError();
      }

      if (card === false) {
        throw new ApiError(
          'The card order changed. Reload the board and try moving it again.',
          'STALE_CARD_ORDER',
          409
        );
      }

      return apiSuccess({ card });
    }

    const input = updateCardSchema.parse(body);
    const { dueDate, ...cardFields } = input;
    const card = await updateOwnedListCard(prisma, user.id, boardId, listId, cardId, {
      ...cardFields,
      ...(dueDate !== undefined
        ? { dueDate: dueDate ? new Date(`${dueDate}T00:00:00`) : null }
        : {}),
    });

    if (!card) {
      throw cardNotFoundError();
    }

    return apiSuccess({ card });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: BoardListCardRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId, cardId } = await params;
    const deleted = await deleteOwnedListCard(prisma, user.id, boardId, listId, cardId);

    if (!deleted) {
      throw cardNotFoundError();
    }

    return apiSuccess({ cardId, deleted: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function cardNotFoundError(): ApiError {
  return new ApiError('The board, list, or card could not be found.', 'CARD_NOT_FOUND', 404);
}
