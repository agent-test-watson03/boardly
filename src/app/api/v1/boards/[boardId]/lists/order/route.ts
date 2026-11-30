import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { reorderListsSchema } from '@/lib/list-validation';
import { prisma } from '@/lib/prisma';
import { reorderOwnedBoardLists } from '@/services/lists';

type BoardListOrderRouteContext = {
  params: Promise<{ boardId: string }>;
};

export async function PATCH(
  request: Request,
  { params }: BoardListOrderRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId } = await params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = reorderListsSchema.parse(body);
    const lists = await reorderOwnedBoardLists(
      prisma,
      user.id,
      boardId,
      input.listIds,
      input.expectedListIds
    );

    if (lists === null) {
      throw new ApiError('The board could not be found.', 'BOARD_NOT_FOUND', 404);
    }

    if (lists === 'stale') {
      throw new ApiError(
        'The list order changed. Reload the board and try moving the list again.',
        'STALE_LIST_ORDER',
        409
      );
    }

    if (lists === false) {
      throw new ApiError(
        'The list order must include every list on this board exactly once.',
        'INVALID_LIST_ORDER',
        400
      );
    }

    return apiSuccess({ lists });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
