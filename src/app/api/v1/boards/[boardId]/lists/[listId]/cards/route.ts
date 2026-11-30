import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { cardListQuerySchema, createCardSchema } from '@/lib/list-validation';
import { prisma } from '@/lib/prisma';
import { createOwnedListCard, listOwnedListCards } from '@/services/cards';

type BoardListCardsRouteContext = {
  params: Promise<{ boardId: string; listId: string }>;
};

export async function GET(
  request: Request,
  { params }: BoardListCardsRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId } = await params;
    const query = cardListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries())
    );
    const page = await listOwnedListCards(
      prisma,
      user.id,
      boardId,
      listId,
      query.limit,
      query.cursor
    );

    if (page === null) {
      throw listOrBoardNotFoundError();
    }

    if (page === false) {
      throw new ApiError(
        'The card cursor is invalid or no longer available.',
        'INVALID_CARD_CURSOR',
        400
      );
    }

    return apiSuccess({ cards: page.cards, nextCursor: page.nextCursor });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  { params }: BoardListCardsRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId } = await params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = createCardSchema.parse(body);
    const card = await createOwnedListCard(prisma, user.id, boardId, listId, {
      ...input,
      dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
    });

    if (!card) {
      throw listOrBoardNotFoundError();
    }

    return apiSuccess({ card }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function listOrBoardNotFoundError(): ApiError {
  return new ApiError('The board or list could not be found.', 'LIST_NOT_FOUND', 404);
}
