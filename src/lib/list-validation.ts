import { z } from 'zod';

const listNameSchema = z.string().trim().min(1).max(100);

export const createListSchema = z.object({
  name: listNameSchema,
});

export const updateListSchema = z
  .object({
    name: listNameSchema,
  })
  .strict();

const orderedListIdsSchema = z
  .array(z.string().trim().min(1).max(100))
  .min(1)
  .refine((listIds) => new Set(listIds).size === listIds.length, {
    message: 'List IDs must be unique.',
  });

export const reorderListsSchema = z
  .object({
    listIds: orderedListIdsSchema,
    expectedListIds: orderedListIdsSchema.optional(),
  })
  .strict()
  .refine(
    (input) => !input.expectedListIds || input.expectedListIds.length === input.listIds.length,
    { message: 'Expected and new list orders must contain the same number of lists.' }
  );

export const cardListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().trim().min(1).max(100).optional(),
});

const cardTitleSchema = z.string().trim().min(1).max(200);
const cardDescriptionSchema = z.string().trim().max(5000).nullable();
const cardPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']).nullable();
const cardDueDateSchema = z.iso.date().nullable();

export const createCardSchema = z
  .object({
    title: cardTitleSchema,
    description: cardDescriptionSchema.optional(),
    priority: cardPrioritySchema.optional(),
    dueDate: cardDueDateSchema.optional(),
  })
  .strict();

export const updateCardSchema = z
  .object({
    title: cardTitleSchema.optional(),
    description: cardDescriptionSchema.optional(),
    priority: cardPrioritySchema.optional(),
    dueDate: cardDueDateSchema.optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one card field must be provided.',
  });

const cardIdsSchema = z
  .array(z.string().trim().min(1).max(100))
  .max(1000)
  .refine((cardIds) => new Set(cardIds).size === cardIds.length, {
    message: 'Card IDs must be unique.',
  });

const cardPositionsSchema = z.array(z.number().int().min(0)).max(1000);

export const moveCardSchema = z
  .object({
    targetListId: z.string().trim().min(1).max(100),
    position: z.number().int().min(0),
    expectedPosition: z.number().int().min(0),
    expectedSourceCardIds: cardIdsSchema.min(1),
    expectedSourcePositions: cardPositionsSchema,
    expectedTargetCardIds: cardIdsSchema,
    expectedTargetPositions: cardPositionsSchema,
  })
  .strict()
  .refine((input) => input.expectedSourceCardIds.length === input.expectedSourcePositions.length, {
    message: 'Source card IDs and positions must have matching lengths.',
  })
  .refine((input) => input.expectedTargetCardIds.length === input.expectedTargetPositions.length, {
    message: 'Target card IDs and positions must have matching lengths.',
  });

export type MoveCardInput = z.infer<typeof moveCardSchema>;

export function isCardMoveInput(input: unknown): input is MoveCardInput {
  return (
    typeof input === 'object' &&
    input !== null &&
    ('targetListId' in input ||
      'expectedPosition' in input ||
      'expectedSourceCardIds' in input ||
      'expectedTargetCardIds' in input)
  );
}
