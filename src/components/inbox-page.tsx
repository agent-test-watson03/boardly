'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ConfirmDialog, DropdownMenu, Modal, useToasts } from '@/components/boardly-interactions';
import { WorkspaceTopbar } from '@/components/workspace-topbar';
import {
  Button,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  TextInput,
  Textarea,
} from '@/components/boardly-ui';
import type { ApiResponse } from '@/types/api';

type InboxTask = {
  id: string;
  title: string;
  description: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
};

type TaskPage = {
  tasks: InboxTask[];
  nextCursor: string | null;
};

type BoardRecord = {
  id: string;
  name: string;
};

type ListRecord = {
  id: string;
  name: string;
};

type CardRecord = {
  id: string;
  title: string;
  description: string | null;
};

type TaskResponse = { task: InboxTask };
type DeleteResponse = { taskId: string; deleted: true };
type BoardPage = { boards: BoardRecord[]; nextCursor: string | null };
type ListsResponse = { lists: ListRecord[] };
type MoveResponse = { card: CardRecord };

const PAGE_SIZE = 50;

async function requestApi<T>(
  url: string,
  init?: RequestInit
): Promise<{ response: Response; payload: ApiResponse<T> }> {
  const response = await fetch(url, {
    ...init,
    credentials: 'same-origin',
  });
  const payload = (await response.json()) as ApiResponse<T>;
  return { response, payload };
}

function apiFailureMessage<T>(payload: ApiResponse<T>, fallback: string): string {
  return payload.success ? fallback : payload.error.message;
}

function redirectForExpiredSession(
  response: Response,
  router: ReturnType<typeof useRouter>
): boolean {
  if (response.status !== 401) return false;
  router.replace('/login');
  return true;
}

function formattedDate(date: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
}

export function InboxPage({ fullName }: { fullName: string }) {
  const router = useRouter();
  const { notify } = useToasts();
  const [tasks, setTasks] = useState<InboxTask[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [moreError, setMoreError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [titleError, setTitleError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<InboxTask | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<InboxTask | null>(null);
  const [taskToMove, setTaskToMove] = useState<InboxTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const addInProgress = useRef(false);
  const deleteInProgress = useRef(false);

  const loadFirstPage = useCallback(async () => {
    try {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
      const { response, payload } = await requestApi<TaskPage>(`/api/v1/inbox?${query}`);

      if (redirectForExpiredSession(response, router)) return;

      if (!response.ok || !payload.success) {
        setLoadError(apiFailureMessage(payload, 'We could not load your Inbox.'));
        return;
      }

      setTasks(payload.data.tasks);
      setNextCursor(payload.data.nextCursor);
    } catch {
      setLoadError('We could not connect to your workspace. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) void loadFirstPage();
    });
    return () => {
      isActive = false;
    };
  }, [loadFirstPage]);

  function retryLoad() {
    setIsLoading(true);
    setLoadError('');
    void loadFirstPage();
  }

  async function loadMore() {
    if (!nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    setMoreError('');

    try {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE), cursor: nextCursor });
      const { response, payload } = await requestApi<TaskPage>(`/api/v1/inbox?${query}`);

      if (redirectForExpiredSession(response, router)) return;

      if (!response.ok || !payload.success) {
        setMoreError(apiFailureMessage(payload, 'We could not load more tasks.'));
        return;
      }

      setTasks((current) => [...current, ...payload.data.tasks]);
      setNextCursor(payload.data.nextCursor);
    } catch {
      setMoreError('We could not connect. Try loading more tasks again.');
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError('Enter a task title.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setTitleError('Task titles must be 200 characters or fewer.');
      return;
    }
    if (description.trim().length > 5000 || addInProgress.current) return;

    addInProgress.current = true;
    setIsAdding(true);
    setTitleError('');

    try {
      const { response, payload } = await requestApi<TaskResponse>('/api/v1/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim() || null,
        }),
      });

      if (redirectForExpiredSession(response, router)) return;

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not save this task. Try again.'));
        return;
      }

      setTasks((current) => [payload.data.task, ...current]);
      setTitle('');
      setDescription('');
      notify('success', 'Task added to your Inbox.');
    } catch {
      notify('error', 'We could not confirm that your task was saved. Your text is still here.');
    } finally {
      addInProgress.current = false;
      setIsAdding(false);
    }
  }

  function removeTaskFromCurrentPage(taskId: string) {
    setTasks((current) => current.filter((task) => task.id !== taskId));

    if (nextCursor === taskId) {
      setIsLoading(true);
      setLoadError('');
      setMoreError('');
      void loadFirstPage();
    }
  }

  function handleTaskSaved(updatedTask: InboxTask) {
    setTasks((current) => current.map((task) => (task.id === updatedTask.id ? updatedTask : task)));
    setTaskToEdit(null);
    notify('success', 'Task updated.');
  }

  async function deleteTask() {
    if (!taskToDelete || deleteInProgress.current) return;

    const taskId = taskToDelete.id;
    deleteInProgress.current = true;
    setIsDeleting(true);

    try {
      const { response, payload } = await requestApi<DeleteResponse>(
        `/api/v1/inbox/${encodeURIComponent(taskId)}`,
        { method: 'DELETE' }
      );

      if (redirectForExpiredSession(response, router)) return;

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not delete this task.'));
        return;
      }

      removeTaskFromCurrentPage(payload.data.taskId);
      setTaskToDelete(null);
      notify('success', 'Task deleted.');
    } catch {
      notify('error', 'We could not connect. Try deleting this task again.');
    } finally {
      deleteInProgress.current = false;
      setIsDeleting(false);
    }
  }

  function handleTaskMoved(taskId: string) {
    removeTaskFromCurrentPage(taskId);
    setTaskToMove(null);
    notify('success', 'Task moved to your board.');
  }

  return (
    <div className="dashboard-page">
      <WorkspaceTopbar activePage="inbox" fullName={fullName} />
      <main className="inbox-main">
        <header className="inbox-heading">
          <div>
            <p className="ui-eyebrow">A place for later</p>
            <h1>Inbox</h1>
            <p className="inbox-intro">
              Capture it now. Decide where it belongs when you’re ready.
            </p>
          </div>
          <span
            aria-label={`${tasks.length}${nextCursor ? ' or more' : ''} tasks`}
            className="inbox-count"
          >
            {tasks.length}
            {nextCursor ? '+' : ''} {tasks.length === 1 && !nextCursor ? 'task' : 'tasks'}
          </span>
        </header>

        <form className="inbox-composer" noValidate onSubmit={addTask}>
          <div className="inbox-composer-mark" aria-hidden="true">
            ＋
          </div>
          <div className="inbox-composer-fields">
            <TextInput
              autoComplete="off"
              autoFocus
              error={titleError}
              label="Task title"
              maxLength={200}
              name="title"
              onChange={(event) => {
                setTitle(event.target.value);
                if (titleError) setTitleError('');
              }}
              placeholder="What do you need to remember?"
              required
              value={title}
            />
            <Textarea
              label="Description (optional)"
              maxLength={5000}
              name="description"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add a detail or two…"
              value={description}
            />
            <div className="inbox-composer-footer">
              <span className="ui-hint">Your task stays private until you move it to a board.</span>
              <Button loading={isAdding} type="submit">
                {isAdding ? 'Adding…' : 'Add task'}
              </Button>
            </div>
          </div>
        </form>

        <section aria-labelledby="inbox-tasks-heading" className="inbox-list-section">
          <div className="inbox-list-heading">
            <div>
              <h2 id="inbox-tasks-heading">Captured tasks</h2>
              <p>Sort through these when you have a moment.</p>
            </div>
          </div>

          {isLoading ? (
            <div aria-label="Loading Inbox tasks" className="inbox-task-skeletons" role="status">
              {[0, 1, 2].map((item) => (
                <div className="inbox-task-skeleton" key={item}>
                  <Skeleton className="inbox-skeleton-title" />
                  <Skeleton className="inbox-skeleton-copy" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <ErrorState description={loadError} onRetry={retryLoad} />
          ) : tasks.length === 0 ? (
            <EmptyState
              description="Add a task above and it’ll be here until you’re ready to give it a home."
              title="Nothing in your Inbox yet"
            />
          ) : (
            <>
              <ol aria-label="Inbox tasks" className="inbox-task-list">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <article className="inbox-task-row">
                      <div className="inbox-task-copy">
                        <h3>{task.title}</h3>
                        {task.description ? <p>{task.description}</p> : null}
                        <time dateTime={task.createdAt}>Added {formattedDate(task.createdAt)}</time>
                      </div>
                      <DropdownMenu
                        align="end"
                        items={[
                          { label: 'Edit task', onSelect: () => setTaskToEdit(task) },
                          { label: 'Move to board', onSelect: () => setTaskToMove(task) },
                          {
                            destructive: true,
                            label: 'Delete task',
                            onSelect: () => setTaskToDelete(task),
                          },
                        ]}
                        label={`Actions for ${task.title}`}
                      />
                    </article>
                  </li>
                ))}
              </ol>
              {moreError ? (
                <div className="inbox-load-more-error" role="alert">
                  <p>{moreError}</p>
                  <Button onClick={() => void loadMore()} variant="outline">
                    Try again
                  </Button>
                </div>
              ) : null}
              {nextCursor ? (
                <div className="inbox-load-more">
                  <Button loading={isLoadingMore} onClick={() => void loadMore()} variant="outline">
                    {isLoadingMore ? 'Loading tasks…' : 'Load more tasks'}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </main>

      {taskToEdit ? (
        <EditInboxTaskDialog
          onOpenChange={(open) => {
            if (!open) setTaskToEdit(null);
          }}
          onSaved={handleTaskSaved}
          task={taskToEdit}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel={isDeleting ? 'Deleting…' : 'Delete task'}
        description={taskToDelete ? `“${taskToDelete.title}” will be permanently deleted.` : ''}
        onConfirm={() => void deleteTask()}
        onOpenChange={(open) => {
          if (!open && !deleteInProgress.current) setTaskToDelete(null);
        }}
        open={Boolean(taskToDelete)}
        title="Delete this task?"
      />
      {taskToMove ? (
        <MoveInboxTaskDialog
          onMoved={() => handleTaskMoved(taskToMove.id)}
          onOpenChange={(open) => {
            if (!open) setTaskToMove(null);
          }}
          task={taskToMove}
        />
      ) : null}
    </div>
  );
}

function EditInboxTaskDialog({
  onOpenChange,
  onSaved,
  task,
}: {
  onOpenChange: (open: boolean) => void;
  onSaved: (task: InboxTask) => void;
  task: InboxTask;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [titleError, setTitleError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Enter a task title.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setTitleError('Task titles must be 200 characters or fewer.');
      return;
    }
    if (description.trim().length > 5000 || savingRef.current) return;

    savingRef.current = true;
    setIsSaving(true);
    setRequestError('');

    try {
      const { response, payload } = await requestApi<TaskResponse>(
        `/api/v1/inbox/${encodeURIComponent(task.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmedTitle,
            description: description.trim() || null,
          }),
        }
      );

      if (redirectForExpiredSession(response, router)) return;
      if (!response.ok || !payload.success) {
        setRequestError(apiFailureMessage(payload, 'We could not save this task. Try again.'));
        return;
      }
      onSaved(payload.data.task);
    } catch {
      setRequestError('We could not confirm that your changes were saved. Try again.');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <Modal
      onOpenChange={(open) => {
        if (!savingRef.current) onOpenChange(open);
      }}
      open
      title="Edit task"
    >
      <form className="inbox-task-form" noValidate onSubmit={saveTask}>
        <TextInput
          autoFocus
          error={titleError}
          label="Task title"
          maxLength={200}
          onChange={(event) => {
            setTitle(event.target.value);
            if (titleError) setTitleError('');
          }}
          required
          value={title}
        />
        <Textarea
          label="Description (optional)"
          maxLength={5000}
          onChange={(event) => setDescription(event.target.value)}
          value={description}
        />
        {requestError ? (
          <p className="inbox-form-error" role="alert">
            {requestError}
          </p>
        ) : null}
        <div className="board-editor-actions">
          <Button disabled={isSaving} onClick={() => onOpenChange(false)} variant="outline">
            Cancel
          </Button>
          <Button loading={isSaving} type="submit">
            {isSaving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MoveInboxTaskDialog({
  onMoved,
  onOpenChange,
  task,
}: {
  onMoved: () => void;
  onOpenChange: (open: boolean) => void;
  task: InboxTask;
}) {
  const router = useRouter();
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [boardsCursor, setBoardsCursor] = useState<string | null>(null);
  const [boardId, setBoardId] = useState('');
  const [lists, setLists] = useState<ListRecord[]>([]);
  const [listId, setListId] = useState('');
  const [isLoadingBoards, setIsLoadingBoards] = useState(true);
  const [isLoadingMoreBoards, setIsLoadingMoreBoards] = useState(false);
  const [isLoadingLists, setIsLoadingLists] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [listsError, setListsError] = useState('');
  const [requestError, setRequestError] = useState('');
  const movingRef = useRef(false);

  const loadBoards = useCallback(
    async (cursor?: string) => {
      const setLoading = cursor ? setIsLoadingMoreBoards : setIsLoadingBoards;
      setLoading(true);
      setBoardError('');
      try {
        const query = new URLSearchParams({ limit: '100' });
        if (cursor) query.set('cursor', cursor);
        const { response, payload } = await requestApi<BoardPage>(`/api/v1/boards?${query}`);
        if (redirectForExpiredSession(response, router)) return;
        if (!response.ok || !payload.success) {
          setBoardError(apiFailureMessage(payload, 'We could not load your boards.'));
          return;
        }
        setBoards((current) =>
          cursor ? [...current, ...payload.data.boards] : payload.data.boards
        );
        setBoardsCursor(payload.data.nextCursor);
      } catch {
        setBoardError('We could not connect. Try loading your boards again.');
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) void loadBoards();
    });
    return () => {
      isActive = false;
    };
  }, [loadBoards]);

  useEffect(() => {
    if (!boardId) return;

    let isActive = true;
    void requestApi<ListsResponse>(`/api/v1/boards/${encodeURIComponent(boardId)}/lists`)
      .then(({ response, payload }) => {
        if (redirectForExpiredSession(response, router)) return;
        if (!response.ok || !payload.success) {
          if (isActive)
            setListsError(apiFailureMessage(payload, 'We could not load this board’s lists.'));
          return;
        }
        if (isActive) setLists(payload.data.lists);
      })
      .catch(() => {
        if (isActive) setListsError('We could not connect. Try loading this board’s lists again.');
      })
      .finally(() => {
        if (isActive) setIsLoadingLists(false);
      });

    return () => {
      isActive = false;
    };
  }, [boardId, router]);

  function changeBoard(boardId: string) {
    setBoardId(boardId);
    setLists([]);
    setListId('');
    setListsError('');
    setIsLoadingLists(Boolean(boardId));
  }

  async function moveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!boardId || !listId || movingRef.current) return;

    movingRef.current = true;
    setIsMoving(true);
    setRequestError('');
    try {
      const { response, payload } = await requestApi<MoveResponse>(
        `/api/v1/inbox/${encodeURIComponent(task.id)}/move`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ boardId, listId }),
        }
      );
      if (redirectForExpiredSession(response, router)) return;
      if (!response.ok || !payload.success) {
        setRequestError(apiFailureMessage(payload, 'We could not move this task. Try again.'));
        return;
      }
      onMoved();
    } catch {
      setRequestError('We could not confirm that the task moved. It is still in your Inbox.');
    } finally {
      movingRef.current = false;
      setIsMoving(false);
    }
  }

  return (
    <Modal
      onOpenChange={(open) => {
        if (!movingRef.current) onOpenChange(open);
      }}
      open
      title="Move to a board"
    >
      <form className="inbox-task-form" noValidate onSubmit={moveTask}>
        <p className="ui-dialog-description">
          Choose where “{task.title}” should live. Its title and description will be kept.
        </p>
        {isLoadingBoards ? (
          <div aria-label="Loading boards" className="inbox-move-loading" role="status">
            <Skeleton className="inbox-skeleton-title" />
            <Skeleton className="inbox-skeleton-copy" />
          </div>
        ) : boardError && boards.length === 0 ? (
          <div className="inbox-move-error" role="alert">
            <p>{boardError}</p>
            <Button onClick={() => void loadBoards()} variant="outline">
              Try again
            </Button>
          </div>
        ) : boards.length === 0 ? (
          <div className="inbox-no-boards">
            <p>You don’t have a board yet. Create one before moving this task.</p>
            <Link className="ui-button ui-button--outline" href="/dashboard">
              Go to boards
            </Link>
          </div>
        ) : (
          <>
            <Select
              label="Board"
              onChange={(event) => changeBoard(event.target.value)}
              options={boards.map((board) => ({ label: board.name, value: board.id }))}
              placeholder="Choose a board"
              value={boardId}
            />
            {boardsCursor ? (
              <Button
                loading={isLoadingMoreBoards}
                onClick={() => void loadBoards(boardsCursor)}
                type="button"
                variant="text"
              >
                Load more boards
              </Button>
            ) : null}
            {boardError && boards.length > 0 ? (
              <div className="inbox-move-error" role="alert">
                <p>{boardError}</p>
                <Button
                  onClick={() => void loadBoards(boardsCursor ?? undefined)}
                  variant="outline"
                >
                  Try again
                </Button>
              </div>
            ) : null}
            {boardId && isLoadingLists ? (
              <div aria-label="Loading lists" className="inbox-move-loading" role="status">
                <Skeleton className="inbox-skeleton-title" />
              </div>
            ) : null}
            {boardId && !isLoadingLists && !listsError && lists.length ? (
              <Select
                label="List"
                onChange={(event) => setListId(event.target.value)}
                options={lists.map((list) => ({ label: list.name, value: list.id }))}
                placeholder="Choose a list"
                value={listId}
              />
            ) : null}
            {boardId && !isLoadingLists && !listsError && !lists.length ? (
              <p className="ui-hint">
                This board has no lists yet. Add one on the board, then try again.
              </p>
            ) : null}
            {listsError ? (
              <div className="inbox-move-error" role="alert">
                <p>{listsError}</p>
                <Button onClick={() => changeBoard('')} variant="outline">
                  Choose another board
                </Button>
              </div>
            ) : null}
          </>
        )}
        {requestError ? (
          <p className="inbox-form-error" role="alert">
            {requestError}
          </p>
        ) : null}
        <div className="board-editor-actions">
          <Button disabled={isMoving} onClick={() => onOpenChange(false)} variant="outline">
            Cancel
          </Button>
          <Button disabled={!boardId || !listId || isLoadingLists} loading={isMoving} type="submit">
            {isMoving ? 'Moving…' : 'Move task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
