import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { createListSchema } from '@/lib/list-validation';
import { prisma } from '@/lib/prisma';
import { createOwnedBoardList, listOwnedBoardLists } from '@/services/lists';

type BoardListsRouteContext = {
  params: Promise<{ boardId: string }>;
};

export async function GET(
  _request: Request,
  { params }: BoardListsRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { boardId } = await params;
    const lists = await listOwnedBoardLists(prisma, user.id, boardId);

    if (!lists) {
      throw boardNotFoundError();
    }

    return apiSuccess({ lists });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  { params }: BoardListsRouteContext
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

    const input = createListSchema.parse(body);
    const list = await createOwnedBoardList(prisma, user.id, boardId, input.name);

    if (!list) {
      throw boardNotFoundError();
    }

    return apiSuccess({ list }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function boardNotFoundError(): ApiError {
  return new ApiError('The board could not be found.', 'BOARD_NOT_FOUND', 404);
}
