import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { moveInboxTaskSchema } from '@/lib/inbox-validation';
import { prisma } from '@/lib/prisma';
import { moveOwnedInboxTask } from '@/services/inbox';

type MoveInboxTaskRouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function POST(
  request: Request,
  { params }: MoveInboxTaskRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { taskId } = await params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = moveInboxTaskSchema.parse(body);
    const card = await moveOwnedInboxTask(prisma, user.id, taskId, input.boardId, input.listId);

    if (!card) {
      throw new ApiError(
        'The Inbox task, board, or list could not be found.',
        'INBOX_MOVE_NOT_FOUND',
        404
      );
    }

    return apiSuccess({ card });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
