import { z } from 'zod';

const boardNameSchema = z.string().trim().min(1).max(100);
const boardDescriptionSchema = z.string().trim().max(500).nullable();
const boardBackgroundSchema = z.string().max(2048);

export const createBoardSchema = z.object({
  name: boardNameSchema,
  description: boardDescriptionSchema.optional(),
  background: boardBackgroundSchema.optional(),
});

export const updateBoardSchema = z
  .object({
    name: boardNameSchema.optional(),
    description: boardDescriptionSchema.optional(),
    background: boardBackgroundSchema.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one board field must be provided.',
  });

export const boardListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().trim().min(1).max(100).optional(),
});
