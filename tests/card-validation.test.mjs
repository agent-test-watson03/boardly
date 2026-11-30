import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cardListQuerySchema,
  createCardSchema,
  updateCardSchema,
} from '../src/lib/list-validation.ts';

test('card list queries provide bounded default paging and validate cursors', () => {
  assert.deepEqual(cardListQuerySchema.parse({}), { limit: 50 });
  assert.deepEqual(cardListQuerySchema.parse({ limit: '25', cursor: 'card-123' }), {
    limit: 25,
    cursor: 'card-123',
  });
  assert.equal(cardListQuerySchema.safeParse({ limit: '0' }).success, false);
  assert.equal(cardListQuerySchema.safeParse({ limit: '101' }).success, false);
  assert.equal(cardListQuerySchema.safeParse({ cursor: '  ' }).success, false);
});

test('card creation trims a required title and accepts optional task details', () => {
  assert.deepEqual(
    createCardSchema.parse({
      title: '  Create login page  ',
      description: '  Add the responsive form.  ',
      priority: 'HIGH',
      dueDate: '2026-12-15',
    }),
    {
      title: 'Create login page',
      description: 'Add the responsive form.',
      priority: 'HIGH',
      dueDate: '2026-12-15',
    }
  );
  assert.deepEqual(createCardSchema.parse({ title: 'Fix validation' }), {
    title: 'Fix validation',
  });
});

test('card creation rejects blank titles, invalid priorities, invalid dates, and unknown fields', () => {
  assert.equal(createCardSchema.safeParse({ title: '   ' }).success, false);
  assert.equal(createCardSchema.safeParse({ title: 'Valid', priority: 'URGENT' }).success, false);
  assert.equal(
    createCardSchema.safeParse({ title: 'Valid', dueDate: '2026-02-30' }).success,
    false
  );
  assert.equal(createCardSchema.safeParse({ title: 'Valid', listId: 'other-list' }).success, false);
  assert.equal(createCardSchema.safeParse({ title: 'x'.repeat(201) }).success, false);
});

test('card updates require at least one valid field and reject unexpected fields', () => {
  assert.deepEqual(updateCardSchema.parse({ priority: null, dueDate: null }), {
    priority: null,
    dueDate: null,
  });
  assert.equal(updateCardSchema.safeParse({}).success, false);
  assert.equal(updateCardSchema.safeParse({ title: '  ' }).success, false);
  assert.equal(updateCardSchema.safeParse({ title: 'Valid', position: 0 }).success, false);
});
