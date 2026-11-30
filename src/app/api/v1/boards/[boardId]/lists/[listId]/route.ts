import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { updateListSchema } from '@/lib/list-validation';
import { prisma } from '@/lib/prisma';
import { deleteOwnedBoardList, renameOwnedBoardList } from '@/services/lists';

type BoardListRouteContext = {
  params: Promise<{ boardId: string; listId: string }>;
};

export async function PATCH(
  request: Request,
  { params }: BoardListRouteContext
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

    const input = updateListSchema.parse(body);
    const list = await renameOwnedBoardList(prisma, user.id, boardId, listId, input.name);

    if (!list) {
      throw listNotFoundError();
    }

    return apiSuccess({ list });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: BoardListRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId, listId } = await params;
    const deleted = await deleteOwnedBoardList(prisma, user.id, boardId, listId);

    if (!deleted) {
      throw listNotFoundError();
    }

    return apiSuccess({ listId, deleted: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function listNotFoundError(): ApiError {
  return new ApiError('The board or list could not be found.', 'LIST_NOT_FOUND', 404);
}
