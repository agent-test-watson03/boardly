import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { updateInboxTaskSchema } from '@/lib/inbox-validation';
import { prisma } from '@/lib/prisma';
import { deleteOwnedInboxTask, updateOwnedInboxTask } from '@/services/inbox';

type InboxTaskRouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function PATCH(
  request: Request,
  { params }: InboxTaskRouteContext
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

    const input = updateInboxTaskSchema.parse(body);
    const task = await updateOwnedInboxTask(prisma, user.id, taskId, input);

    if (!task) {
      throw taskNotFoundError();
    }

    return apiSuccess({ task });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: InboxTaskRouteContext
): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const { taskId } = await params;
    const deleted = await deleteOwnedInboxTask(prisma, user.id, taskId);

    if (!deleted) {
      throw taskNotFoundError();
    }

    return apiSuccess({ taskId, deleted: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function taskNotFoundError(): ApiError {
  return new ApiError('The Inbox task could not be found.', 'INBOX_TASK_NOT_FOUND', 404);
}
