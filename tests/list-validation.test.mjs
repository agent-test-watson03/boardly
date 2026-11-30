import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createListSchema,
  reorderListsSchema,
  updateListSchema,
} from '../src/lib/list-validation.ts';

test('list creation trims a required name and rejects empty, whitespace-only, and long names', () => {
  assert.deepEqual(createListSchema.parse({ name: '  In Progress  ' }), {
    name: 'In Progress',
  });
  assert.equal(createListSchema.safeParse({}).success, false);
  assert.equal(createListSchema.safeParse({ name: '   ' }).success, false);
  assert.equal(createListSchema.safeParse({ name: 'x'.repeat(101) }).success, false);
});

test('list renaming requires a valid name and rejects unexpected fields', () => {
  assert.deepEqual(updateListSchema.parse({ name: '  Done  ' }), { name: 'Done' });
  assert.equal(updateListSchema.safeParse({ name: '' }).success, false);
  assert.equal(
    updateListSchema.safeParse({ name: 'Valid', boardId: 'foreign-board' }).success,
    false
  );
});

test('list reordering validates new and expected list orders', () => {
  assert.deepEqual(reorderListsSchema.parse({ listIds: ['list-a', 'list-b'] }), {
    listIds: ['list-a', 'list-b'],
  });
  assert.deepEqual(
    reorderListsSchema.parse({
      listIds: ['list-b', 'list-a'],
      expectedListIds: ['list-a', 'list-b'],
    }),
    {
      listIds: ['list-b', 'list-a'],
      expectedListIds: ['list-a', 'list-b'],
    }
  );
  assert.equal(reorderListsSchema.safeParse({ listIds: [] }).success, false);
  assert.equal(reorderListsSchema.safeParse({ listIds: ['list-a', 'list-a'] }).success, false);
  assert.equal(reorderListsSchema.safeParse({ listIds: ['   '] }).success, false);
  assert.equal(
    reorderListsSchema.safeParse({ listIds: ['list-a', 'list-b'], expectedListIds: ['list-a'] })
      .success,
    false
  );
});
