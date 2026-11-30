import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { prisma } from '@/lib/prisma';
import { boardListQuerySchema, createBoardSchema } from '@/lib/board-validation';
import { createOwnedBoard, listOwnedBoards } from '@/services/boards';

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const url = new URL(request.url);
    const { limit, cursor } = boardListQuerySchema.parse({
      limit: url.searchParams.get('limit') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
    });

    if (cursor) {
      const cursorBoard = await prisma.board.findFirst({
        where: { id: cursor, ownerId: user.id },
        select: { id: true },
      });

      if (!cursorBoard) {
        throw new ApiError('The cursor is invalid.', 'INVALID_CURSOR', 400);
      }
    }

    const data = await listOwnedBoards(prisma, user.id, limit, cursor);
    return apiSuccess(data);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = createBoardSchema.parse(body);
    const board = await createOwnedBoard(prisma, user.id, input);

    return apiSuccess({ board }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
