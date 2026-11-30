import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import { createInboxTaskSchema, inboxListQuerySchema } from '@/lib/inbox-validation';
import { prisma } from '@/lib/prisma';
import { createOwnedInboxTask, listOwnedInboxTasks } from '@/services/inbox';

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const url = new URL(request.url);
    const query = inboxListQuerySchema.parse({
      limit: url.searchParams.get('limit') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
    });
    const page = await listOwnedInboxTasks(prisma, user.id, query.limit, query.cursor);

    if (page === false) {
      throw new ApiError('The Inbox task cursor is invalid.', 'INVALID_INBOX_CURSOR', 400);
    }

    return apiSuccess(page);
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

    const input = createInboxTaskSchema.parse(body);
    const task = await createOwnedInboxTask(prisma, user.id, input);

    return apiSuccess({ task }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
