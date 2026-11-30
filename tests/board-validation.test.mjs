import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boardListQuerySchema,
  createBoardSchema,
  updateBoardSchema,
} from '../src/lib/board-validation.ts';

test('board creation trims and validates names and descriptions', () => {
  const result = createBoardSchema.parse({
    name: '  Website Development  ',
    description: '  Track the launch work.  ',
  });

  assert.deepEqual(result, {
    name: 'Website Development',
    description: 'Track the launch work.',
  });
  assert.equal(createBoardSchema.safeParse({ name: '   ' }).success, false);
  assert.equal(createBoardSchema.safeParse({ name: 'x'.repeat(101) }).success, false);
  assert.equal(
    createBoardSchema.safeParse({ name: 'Valid', description: 'x'.repeat(501) }).success,
    false
  );
});

test('board creation defaults optional fields and ignores client ownership fields', () => {
  const result = createBoardSchema.parse({ name: 'Personal Goals', ownerId: 'attacker-id' });

  assert.deepEqual(result, { name: 'Personal Goals' });
  assert.equal('ownerId' in result, false);
});

test('board updates require at least one valid field', () => {
  assert.equal(updateBoardSchema.safeParse({}).success, false);
  assert.deepEqual(updateBoardSchema.parse({ description: null }), { description: null });
  assert.equal(updateBoardSchema.safeParse({ name: '' }).success, false);
});

test('board list pagination bounds result size and validates cursors', () => {
  assert.deepEqual(boardListQuerySchema.parse({}), { limit: 50 });
  assert.deepEqual(boardListQuerySchema.parse({ limit: '100', cursor: 'board-cursor' }), {
    limit: 100,
    cursor: 'board-cursor',
  });
  assert.equal(boardListQuerySchema.safeParse({ limit: '101' }).success, false);
  assert.equal(boardListQuerySchema.safeParse({ limit: '0' }).success, false);
  assert.equal(boardListQuerySchema.safeParse({ cursor: '' }).success, false);
});
