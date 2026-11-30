import { z } from 'zod';

const taskTitleSchema = z.string().trim().min(1).max(200);
const taskDescriptionSchema = z.string().trim().max(5000).nullable();
const taskIdSchema = z.string().trim().min(1).max(100);

export const inboxListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: taskIdSchema.optional(),
});

export const createInboxTaskSchema = z
  .object({
    title: taskTitleSchema,
    description: taskDescriptionSchema.optional(),
  })
  .strict();

export const updateInboxTaskSchema = z
  .object({
    title: taskTitleSchema.optional(),
    description: taskDescriptionSchema.optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one task field must be provided.',
  });

export const moveInboxTaskSchema = z
  .object({
    boardId: taskIdSchema,
    listId: taskIdSchema,
  })
  .strict();
