import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { prisma } from '@/lib/prisma';
import { updateBoardSchema } from '@/lib/board-validation';
import { deleteOwnedBoard, findOwnedBoard, updateOwnedBoard } from '@/services/boards';

type BoardRouteContext = {
  params: Promise<{ boardId: string }>;
};

export async function GET(_request: Request, { params }: BoardRouteContext): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId } = await params;
    const board = await findOwnedBoard(prisma, user.id, boardId);

    if (!board) {
      throw boardNotFoundError();
    }

    return apiSuccess({ board });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: BoardRouteContext): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId } = await params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = updateBoardSchema.parse(body);
    const board = await updateOwnedBoard(prisma, user.id, boardId, input);

    if (!board) {
      throw boardNotFoundError();
    }

    return apiSuccess({ board });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: BoardRouteContext): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId } = await params;
    const deleted = await deleteOwnedBoard(prisma, user.id, boardId);

    if (!deleted) {
      throw boardNotFoundError();
    }

    return apiSuccess({ boardId, deleted: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function boardNotFoundError(): ApiError {
  return new ApiError('The board could not be found.', 'BOARD_NOT_FOUND', 404);
}
