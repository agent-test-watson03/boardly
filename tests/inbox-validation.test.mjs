import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInboxTaskSchema,
  inboxListQuerySchema,
  moveInboxTaskSchema,
  updateInboxTaskSchema,
} from '../src/lib/inbox-validation.ts';

test('Inbox pagination is bounded and validates cursor values', () => {
  assert.deepEqual(inboxListQuerySchema.parse({}), { limit: 50 });
  assert.deepEqual(inboxListQuerySchema.parse({ limit: '20', cursor: 'task-1' }), {
    limit: 20,
    cursor: 'task-1',
  });
  assert.equal(inboxListQuerySchema.safeParse({ limit: '0' }).success, false);
  assert.equal(inboxListQuerySchema.safeParse({ limit: '101' }).success, false);
  assert.equal(inboxListQuerySchema.safeParse({ cursor: '  ' }).success, false);
});

test('Inbox task creation trims title and optional description', () => {
  assert.deepEqual(
    createInboxTaskSchema.parse({
      title: '  Send the release notes  ',
      description: '  Draft the email.  ',
    }),
    { title: 'Send the release notes', description: 'Draft the email.' }
  );
  assert.deepEqual(createInboxTaskSchema.parse({ title: 'Remember the review' }), {
    title: 'Remember the review',
  });
});

test('Inbox task creation rejects missing, blank, oversized, and unknown fields', () => {
  assert.equal(createInboxTaskSchema.safeParse({}).success, false);
  assert.equal(createInboxTaskSchema.safeParse({ title: '   ' }).success, false);
  assert.equal(createInboxTaskSchema.safeParse({ title: 'x'.repeat(201) }).success, false);
  assert.equal(
    createInboxTaskSchema.safeParse({ title: 'Valid', ownerId: 'other' }).success,
    false
  );
  assert.equal(
    createInboxTaskSchema.safeParse({ title: 'Valid', description: 'x'.repeat(5001) }).success,
    false
  );
});

test('Inbox task updates require valid fields and reject unexpected fields', () => {
  assert.deepEqual(updateInboxTaskSchema.parse({ description: null }), { description: null });
  assert.equal(updateInboxTaskSchema.safeParse({}).success, false);
  assert.equal(updateInboxTaskSchema.safeParse({ title: '  ' }).success, false);
  assert.equal(updateInboxTaskSchema.safeParse({ title: 'Valid', userId: 'other' }).success, false);
});

test('move request requires a board and list identifier', () => {
  assert.deepEqual(moveInboxTaskSchema.parse({ boardId: 'board-1', listId: 'list-1' }), {
    boardId: 'board-1',
    listId: 'list-1',
  });
  assert.equal(moveInboxTaskSchema.safeParse({ boardId: 'board-1' }).success, false);
  assert.equal(
    moveInboxTaskSchema.safeParse({ boardId: 'board-1', listId: 'list-1', userId: 'owner' })
      .success,
    false
  );
});
