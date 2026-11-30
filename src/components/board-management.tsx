'use client';

import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/react';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { WorkspaceTopbar } from '@/components/workspace-topbar';
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  TextInput,
  Textarea,
} from '@/components/boardly-ui';
import { ConfirmDialog, DropdownMenu, Modal, useToasts } from '@/components/boardly-interactions';
import { ListCards } from '@/components/board-cards';
import type { CardListController, CardRecord } from '@/components/board-cards';
import type { ApiResponse } from '@/types/api';

type BoardRecord = {
  id: string;
  name: string;
  description: string | null;
  background: string;
  createdAt: string;
  updatedAt: string;
};

type BoardListResponse = {
  boards: BoardRecord[];
  nextCursor: string | null;
};

type BoardResponse = { board: BoardRecord };
type DeleteBoardResponse = { boardId: string; deleted: true };

type ListRecord = {
  id: string;
  name: string;
  boardId: string;
  position: number;
  createdAt: string;
  updatedAt: string;
};

type ListsResponse = { lists: ListRecord[] };
type ListResponse = { list: ListRecord };
type DeleteListResponse = { listId: string; deleted: true };

type BoardDragData = {
  kind: 'card' | 'card-list' | 'list';
  listId?: string;
  cardId?: string;
  title?: string;
};

type ActiveDragPreview = {
  kind: 'card' | 'list';
  title: string;
} | null;

type BoardBackground = {
  id: string;
  label: string;
  className: string;
};

const BOARD_BACKGROUNDS: BoardBackground[] = [
  { id: 'lavender', label: 'Lavender', className: 'board-surface--lavender' },
  { id: 'sky', label: 'Sky', className: 'board-surface--sky' },
  { id: 'mint', label: 'Mint', className: 'board-surface--mint' },
  { id: 'peach', label: 'Peach', className: 'board-surface--peach' },
  { id: 'citrus', label: 'Citrus', className: 'board-surface--citrus' },
  { id: 'sunrise', label: 'Sunrise gradient', className: 'board-surface--sunrise' },
  { id: 'tide', label: 'Tide gradient', className: 'board-surface--tide' },
  { id: 'twilight', label: 'Twilight gradient', className: 'board-surface--twilight' },
];

const BACKGROUND_CLASS_BY_ID = new Map(
  BOARD_BACKGROUNDS.map((background) => [background.id, background.className])
);

const BOARD_NAME_MAX_LENGTH = 100;
const BOARD_DESCRIPTION_MAX_LENGTH = 500;
const BOARD_PAGE_SIZE = 50;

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

function boardBackgroundClass(background: string): string {
  return BACKGROUND_CLASS_BY_ID.get(background) ?? 'board-surface--lavender';
}

function formattedDate(date: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date));
}

function apiFailureMessage<T>(payload: ApiResponse<T>, fallback: string): string {
  return payload.success ? fallback : payload.error.message;
}

function redirectForExpiredSession(
  response: Response,
  router: ReturnType<typeof useRouter>
): boolean {
  if (response.status !== 401) {
    return false;
  }

  router.replace('/login');
  return true;
}

export function BoardDashboard({ fullName }: { fullName: string }) {
  const router = useRouter();
  const { notify } = useToasts();
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [moreError, setMoreError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [boardToEdit, setBoardToEdit] = useState<BoardRecord | null>(null);
  const [boardToDelete, setBoardToDelete] = useState<BoardRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const deletionInProgress = useRef(false);

  const loadFirstPage = useCallback(async () => {
    try {
      const { response, payload } = await requestApi<BoardListResponse>(
        `/api/v1/boards?limit=${BOARD_PAGE_SIZE}`
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        setLoadError(apiFailureMessage(payload, 'We could not load your boards.'));
        return;
      }

      setBoards(payload.data.boards);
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

  function retryBoardList() {
    setIsLoading(true);
    setLoadError('');
    void loadFirstPage();
  }

  async function loadMoreBoards() {
    if (!nextCursor || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setMoreError('');

    try {
      const query = new URLSearchParams({ limit: String(BOARD_PAGE_SIZE), cursor: nextCursor });
      const { response, payload } = await requestApi<BoardListResponse>(
        `/api/v1/boards?${query.toString()}`
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        setMoreError(apiFailureMessage(payload, 'We could not load more boards.'));
        return;
      }

      setBoards((current) => [...current, ...payload.data.boards]);
      setNextCursor(payload.data.nextCursor);
    } catch {
      setMoreError('We could not connect. Try loading more boards again.');
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleBoardSaved(board: BoardRecord, isNew: boolean) {
    if (isNew) {
      router.push(`/boards/${encodeURIComponent(board.id)}`);
      return;
    }

    setBoards((current) => current.map((item) => (item.id === board.id ? board : item)));
    setBoardToEdit(null);
    notify('success', 'Board details saved.');
  }

  async function deleteBoard() {
    if (!boardToDelete || deletionInProgress.current) {
      return;
    }

    deletionInProgress.current = true;
    setIsDeleting(true);

    try {
      const { response, payload } = await requestApi<DeleteBoardResponse>(
        `/api/v1/boards/${encodeURIComponent(boardToDelete.id)}`,
        { method: 'DELETE' }
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not delete this board.'));
        return;
      }

      const remainingBoards = boards.filter((board) => board.id !== payload.data.boardId);
      setBoards(remainingBoards);

      if (payload.data.boardId === nextCursor) {
        setNextCursor(remainingBoards.at(-1)?.id ?? null);
      }

      setBoardToDelete(null);
      notify('success', 'Board deleted.');
    } catch {
      notify('error', 'We could not connect. Try deleting the board again.');
    } finally {
      deletionInProgress.current = false;
      setIsDeleting(false);
    }
  }

  const greetingName = fullName.trim().split(/\s+/u)[0] || 'there';

  return (
    <>
      <div className="dashboard-page">
        <WorkspaceTopbar fullName={fullName} />
        <main className="dashboard-main board-dashboard-main">
          <div className="board-dashboard-heading">
            <div className="dashboard-welcome">
              <p className="ui-eyebrow">Your workspace</p>
              <h1>Welcome, {greetingName}.</h1>
              <p>Make a little room for every kind of work.</p>
            </div>
            <Button onClick={() => setIsCreateOpen(true)}>
              <span aria-hidden="true">＋</span>
              Create board
            </Button>
          </div>

          <section aria-label="Your boards" className="board-list-section">
            <PageHeader
              headingLevel={2}
              title="Your boards"
              description={
                boards.length
                  ? `${nextCursor ? 'Showing ' : ''}${boards.length}${nextCursor ? '+' : ''} board${boards.length === 1 ? '' : 's'} in your workspace`
                  : undefined
              }
            />

            {isLoading ? (
              <div aria-label="Loading boards" className="board-grid" role="status">
                {[0, 1, 2].map((item) => (
                  <div className="board-skeleton" key={item}>
                    <Skeleton className="board-skeleton-cover" shape="block" />
                    <Skeleton className="board-skeleton-title" />
                    <Skeleton className="board-skeleton-copy" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <ErrorState description={loadError} onRetry={retryBoardList} />
            ) : boards.length === 0 ? (
              <EmptyState
                action={
                  <Button onClick={() => setIsCreateOpen(true)}>
                    <span aria-hidden="true">＋</span>
                    Create your first board
                  </Button>
                }
                description="Give a project, plan, or personal goal a space of its own."
                title="A clear space to begin"
              />
            ) : (
              <>
                <div className="board-grid">
                  {boards.map((board) => (
                    <BoardCard
                      board={board}
                      key={board.id}
                      onDelete={() => setBoardToDelete(board)}
                      onEdit={() => setBoardToEdit(board)}
                    />
                  ))}
                </div>
                {moreError ? (
                  <div className="board-more-error" role="alert">
                    <p>{moreError}</p>
                    <Button onClick={() => void loadMoreBoards()} variant="outline">
                      Try again
                    </Button>
                  </div>
                ) : null}
                {nextCursor ? (
                  <div className="board-load-more">
                    <Button
                      loading={isLoadingMore}
                      onClick={() => void loadMoreBoards()}
                      variant="outline"
                    >
                      {isLoadingMore ? 'Loading boards…' : 'Load more boards'}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </main>
      </div>

      <BoardEditorDialog
        isOpen={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSaved={(board) => handleBoardSaved(board, true)}
      />
      {boardToEdit ? (
        <BoardEditorDialog
          board={boardToEdit}
          isOpen
          onOpenChange={(open) => {
            if (!open) setBoardToEdit(null);
          }}
          onSaved={(board) => handleBoardSaved(board, false)}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel={isDeleting ? 'Deleting…' : 'Delete board'}
        description={
          boardToDelete
            ? `“${boardToDelete.name}” will be permanently deleted. This action cannot be undone.`
            : ''
        }
        onConfirm={() => void deleteBoard()}
        onOpenChange={(open) => {
          if (!open && !deletionInProgress.current) setBoardToDelete(null);
        }}
        open={Boolean(boardToDelete)}
        title="Delete this board?"
      />
    </>
  );
}

function BoardCard({
  board,
  onDelete,
  onEdit,
}: {
  board: BoardRecord;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <article aria-label={`Board: ${board.name}`} className="board-card">
      <Link
        aria-label={`Open board: ${board.name}`}
        className={`board-card-link ${boardBackgroundClass(board.background)}`}
        href={`/boards/${encodeURIComponent(board.id)}`}
      >
        <span aria-hidden="true" className="board-card-mark">
          <span />
          <span />
          <span />
        </span>
        <span className="board-card-open">
          Open board <span aria-hidden="true">↗</span>
        </span>
      </Link>
      <div className="board-card-details">
        <div className="board-card-copy">
          <h3 className="board-card-heading">
            <Link className="board-card-title" href={`/boards/${encodeURIComponent(board.id)}`}>
              {board.name}
            </Link>
          </h3>
          <p>{board.description || 'A space for your next good idea.'}</p>
          <span className="board-card-updated">Updated {formattedDate(board.updatedAt)}</span>
        </div>
        <DropdownMenu
          align="end"
          items={[
            { label: 'Edit details', onSelect: onEdit },
            { destructive: true, label: 'Delete board', onSelect: onDelete },
          ]}
          label="Board actions"
        />
      </div>
    </article>
  );
}

function SortableBoardList({
  activeDropListId,
  allLists,
  boardId,
  list,
  index,
  listCount,
  disabled,
  cardDragDisabled,
  registerCardList,
  onMoveCard,
  onRename,
  onDelete,
  onMove,
}: {
  activeDropListId: string | null;
  allLists: ListRecord[];
  boardId: string;
  list: ListRecord;
  index: number;
  listCount: number;
  disabled: boolean;
  cardDragDisabled: boolean;
  registerCardList: (listId: string, controller: CardListController | null) => void;
  onMoveCard: (
    cardId: string,
    sourceListId: string,
    targetListId: string,
    position: number
  ) => Promise<void>;
  onRename: () => void;
  onDelete: () => void;
  onMove: (index: number, offset: -1 | 1) => void | Promise<void>;
}) {
  const { ref, handleRef, isDragSource, isDropTarget } = useSortable({
    id: `list:${list.id}`,
    index,
    group: 'board-lists',
    type: 'list',
    accept: 'list',
    disabled,
    data: { kind: 'list', listId: list.id, title: list.name },
  });

  return (
    <li
      className={`board-list-column ${isDragSource ? 'is-dragging' : ''} ${isDropTarget ? 'is-drop-target' : ''} ${activeDropListId === list.id ? 'is-card-drop-target' : ''}`.trim()}
      ref={ref}
    >
      <section aria-labelledby={`board-list-${list.id}`}>
        <header className="board-list-column-heading">
          <div className="board-list-heading-copy">
            <button
              aria-label={`Drag list ${list.name}`}
              className="board-list-drag-handle"
              ref={handleRef}
              type="button"
            >
              <span aria-hidden="true">⠿</span>
            </button>
            <h3 id={`board-list-${list.id}`}>{list.name}</h3>
          </div>
          <DropdownMenu
            align="end"
            items={[
              { disabled, label: 'Rename list', onSelect: onRename },
              {
                disabled: disabled || index === 0,
                label: 'Move list left',
                onSelect: () => void onMove(index, -1),
              },
              {
                disabled: disabled || index === listCount - 1,
                label: 'Move list right',
                onSelect: () => void onMove(index, 1),
              },
              { destructive: true, disabled, label: 'Delete list', onSelect: onDelete },
            ]}
            label="List actions"
          />
        </header>
        <ListCards
          availableLists={allLists}
          boardId={boardId}
          isDragDisabled={cardDragDisabled}
          listId={list.id}
          onMoveCard={onMoveCard}
          registerCardList={registerCardList}
        />
      </section>
    </li>
  );
}

export function BoardDetail({ boardId, fullName }: { boardId: string; fullName: string }) {
  const router = useRouter();
  const { notify } = useToasts();
  const [board, setBoard] = useState<BoardRecord | null>(null);
  const [lists, setLists] = useState<ListRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingLists, setIsLoadingLists] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingList, setIsSavingList] = useState(false);
  const [isDeletingList, setIsDeletingList] = useState(false);
  const [isReorderingLists, setIsReorderingLists] = useState(false);
  const [isMovingCard, setIsMovingCard] = useState(false);
  const [activeDragPreview, setActiveDragPreview] = useState<ActiveDragPreview>(null);
  const [activeDropListId, setActiveDropListId] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isListEditorOpen, setIsListEditorOpen] = useState(false);
  const [listToEdit, setListToEdit] = useState<ListRecord | null>(null);
  const [listToDelete, setListToDelete] = useState<ListRecord | null>(null);
  const [listName, setListName] = useState('');
  const [listNameError, setListNameError] = useState('');
  const [listRequestError, setListRequestError] = useState('');
  const [listsError, setListsError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isMissing, setIsMissing] = useState(false);
  const deletionInProgress = useRef(false);
  const listMutationInProgress = useRef(false);
  const cardMoveInProgress = useRef(false);
  const cardLists = useRef(new Map<string, CardListController>());
  const registerCardList = useCallback((listId: string, controller: CardListController | null) => {
    if (controller) cardLists.current.set(listId, controller);
    else cardLists.current.delete(listId);
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const { response, payload } = await requestApi<BoardResponse>(
        `/api/v1/boards/${encodeURIComponent(boardId)}`
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (response.status === 404) {
        setIsMissing(true);
        return;
      }

      if (!response.ok || !payload.success) {
        setLoadError(apiFailureMessage(payload, 'We could not open this board.'));
        return;
      }

      setBoard(payload.data.board);
    } catch {
      setLoadError('We could not connect to this board. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, [boardId, router]);

  const loadLists = useCallback(async () => {
    try {
      const { response, payload } = await requestApi<ListsResponse>(
        `/api/v1/boards/${encodeURIComponent(boardId)}/lists`
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        setListsError(apiFailureMessage(payload, 'We could not load the lists for this board.'));
        return;
      }

      setLists(payload.data.lists);
    } catch {
      setListsError('We could not connect. Check your connection and try loading the lists again.');
    } finally {
      setIsLoadingLists(false);
    }
  }, [boardId, router]);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (isActive) void loadBoard();
    });

    return () => {
      isActive = false;
    };
  }, [loadBoard]);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (isActive) void loadLists();
    });

    return () => {
      isActive = false;
    };
  }, [loadLists]);

  function retryLoadBoard() {
    setIsLoading(true);
    setLoadError('');
    setIsMissing(false);
    void loadBoard();
  }

  function retryLoadLists() {
    setIsLoadingLists(true);
    setListsError('');
    void loadLists();
  }

  function openListEditor(list?: ListRecord) {
    setListToEdit(list ?? null);
    setListName(list?.name ?? '');
    setListNameError('');
    setListRequestError('');
    setIsListEditorOpen(true);
  }

  function closeListEditor(open: boolean) {
    if (open || listMutationInProgress.current) {
      return;
    }

    setIsListEditorOpen(false);
    setListToEdit(null);
    setListNameError('');
    setListRequestError('');
  }

  async function saveList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = listName.trim();

    if (!trimmedName) {
      setListNameError('Enter a list name.');
      return;
    }

    if (trimmedName.length > 100) {
      setListNameError('List names must be 100 characters or fewer.');
      return;
    }

    if (listMutationInProgress.current) {
      return;
    }

    listMutationInProgress.current = true;
    setIsSavingList(true);
    setListRequestError('');

    try {
      const isEditing = Boolean(listToEdit);
      const url = isEditing
        ? `/api/v1/boards/${encodeURIComponent(boardId)}/lists/${encodeURIComponent(listToEdit!.id)}`
        : `/api/v1/boards/${encodeURIComponent(boardId)}/lists`;
      const { response, payload } = await requestApi<ListResponse>(url, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName }),
      });

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        setListRequestError(apiFailureMessage(payload, 'We could not save this list. Try again.'));
        return;
      }

      const savedList = payload.data.list;
      setLists((current) => {
        const nextLists = isEditing
          ? current.map((list) => (list.id === savedList.id ? savedList : list))
          : [...current, savedList];
        return nextLists.sort((left, right) => left.position - right.position);
      });
      setIsListEditorOpen(false);
      setListToEdit(null);
      notify('success', isEditing ? 'List renamed.' : 'List added.');
    } catch {
      setListRequestError(
        'We could not confirm that your changes were saved. Check your connection and try again.'
      );
    } finally {
      listMutationInProgress.current = false;
      setIsSavingList(false);
    }
  }

  async function deleteList() {
    if (!listToDelete || listMutationInProgress.current) {
      return;
    }

    const listId = listToDelete.id;
    listMutationInProgress.current = true;
    setListToDelete(null);
    setIsDeletingList(true);

    try {
      const { response, payload } = await requestApi<DeleteListResponse>(
        `/api/v1/boards/${encodeURIComponent(boardId)}/lists/${encodeURIComponent(listId)}`,
        { method: 'DELETE' }
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not delete this list.'));
        return;
      }

      setLists((current) => current.filter((list) => list.id !== payload.data.listId));
      notify('success', 'List deleted.');
    } catch {
      notify('error', 'We could not connect. Try deleting the list again.');
    } finally {
      listMutationInProgress.current = false;
      setIsDeletingList(false);
    }
  }

  async function moveList(listIndex: number, offset: -1 | 1) {
    if (listMutationInProgress.current || cardMoveInProgress.current) {
      return;
    }

    const destinationIndex = listIndex + offset;
    if (destinationIndex < 0 || destinationIndex >= lists.length) {
      return;
    }

    const previousLists = [...lists];
    const nextLists = [...lists];
    const [movingList] = nextLists.splice(listIndex, 1);
    if (!movingList) {
      return;
    }
    nextLists.splice(destinationIndex, 0, movingList);

    listMutationInProgress.current = true;
    setIsReorderingLists(true);

    try {
      const { response, payload } = await requestApi<ListsResponse>(
        `/api/v1/boards/${encodeURIComponent(boardId)}/lists/order`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            listIds: nextLists.map((list) => list.id),
            expectedListIds: previousLists.map((list) => list.id),
          }),
        }
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not reorder these lists.'));
        return;
      }

      setLists(payload.data.lists);
      notify('success', 'List order saved.');
    } catch {
      notify('error', 'We could not connect. Try moving the list again.');
    } finally {
      listMutationInProgress.current = false;
      setIsReorderingLists(false);
    }
  }

  async function saveDraggedListOrder(nextLists: ListRecord[], previousLists: ListRecord[]) {
    if (listMutationInProgress.current || cardMoveInProgress.current) return;

    listMutationInProgress.current = true;
    setIsReorderingLists(true);
    setLists(nextLists);

    try {
      const { response, payload } = await requestApi<ListsResponse>(
        `/api/v1/boards/${encodeURIComponent(boardId)}/lists/order`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            listIds: nextLists.map((list) => list.id),
            expectedListIds: previousLists.map((list) => list.id),
          }),
        }
      );

      if (redirectForExpiredSession(response, router)) {
        setLists(previousLists);
        return;
      }

      if (!response.ok || !payload.success) {
        setLists(previousLists);
        notify('error', apiFailureMessage(payload, 'We could not reorder these lists.'));
        return;
      }

      setLists(payload.data.lists);
      notify('success', 'List order saved.');
    } catch {
      setLists(previousLists);
      notify('error', 'We could not connect. Try moving the list again.');
    } finally {
      listMutationInProgress.current = false;
      setIsReorderingLists(false);
    }
  }

  async function saveCardMove(
    cardId: string,
    sourceListId: string,
    targetListId: string,
    position: number
  ) {
    if (cardMoveInProgress.current || listMutationInProgress.current) return;

    const sourceController = cardLists.current.get(sourceListId);
    const targetController = cardLists.current.get(targetListId);
    if (!sourceController || !targetController) {
      notify('error', 'This card list is still loading. Try moving the card again.');
      return;
    }

    const sourceSnapshot = [...sourceController.getCards()];
    const movingCard = sourceSnapshot.find((card) => card.id === cardId);
    if (!movingCard) {
      notify('error', 'This card is no longer in the list. Reload the board and try again.');
      return;
    }

    const isSameList = sourceListId === targetListId;
    const targetSnapshot = isSameList ? sourceSnapshot : [...targetController.getCards()];
    const finalIndex = Math.max(
      0,
      Math.min(position, isSameList ? sourceSnapshot.length - 1 : targetSnapshot.length)
    );
    const sourceNext = sourceSnapshot.filter((card) => card.id !== cardId);
    const targetNext = isSameList ? sourceNext : [...targetSnapshot];
    targetNext.splice(finalIndex, 0, { ...movingCard, listId: targetListId });

    cardMoveInProgress.current = true;
    setIsMovingCard(true);
    sourceController.setCards(
      (isSameList ? targetNext : sourceNext).map((card, index) => ({ ...card, position: index }))
    );
    if (!isSameList) {
      targetController.setCards(targetNext.map((card, index) => ({ ...card, position: index })));
    }

    try {
      const { response, payload } = await requestApi<{ card: CardRecord }>(
        `/api/v1/boards/${encodeURIComponent(boardId)}/lists/${encodeURIComponent(sourceListId)}/cards/${encodeURIComponent(cardId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetListId,
            position: finalIndex,
            expectedPosition: movingCard.position,
            expectedSourceCardIds: sourceSnapshot.map((card) => card.id),
            expectedSourcePositions: sourceSnapshot.map((card) => card.position),
            expectedTargetCardIds: targetSnapshot.map((card) => card.id),
            expectedTargetPositions: targetSnapshot.map((card) => card.position),
          }),
        }
      );

      if (redirectForExpiredSession(response, router)) {
        sourceController.setCards(sourceSnapshot);
        if (!isSameList) targetController.setCards(targetSnapshot);
        return;
      }

      if (!response.ok || !payload.success) {
        sourceController.setCards(sourceSnapshot);
        if (!isSameList) targetController.setCards(targetSnapshot);
        notify('error', apiFailureMessage(payload, 'We could not move this card.'));
        return;
      }

      await Promise.all([
        sourceController.reload(isSameList ? sourceSnapshot.length : sourceSnapshot.length - 1),
        ...(isSameList ? [] : [targetController.reload(targetSnapshot.length + 1)]),
      ]);
      notify('success', isSameList ? 'Card order saved.' : 'Card moved to another list.');
    } catch {
      sourceController.setCards(sourceSnapshot);
      if (!isSameList) targetController.setCards(targetSnapshot);
      notify('error', 'We could not connect. The card was returned to its previous position.');
    } finally {
      cardMoveInProgress.current = false;
      setIsMovingCard(false);
    }
  }

  function handleBoardDragOver(event: DragOverEvent) {
    const { source, target } = event.operation;
    if (!source || !target) {
      setActiveDropListId(null);
      return;
    }

    const sourceData = source.data as BoardDragData;
    if (sourceData.kind !== 'card') {
      setActiveDropListId(null);
      return;
    }

    const targetData = target.data as BoardDragData;
    const targetListId =
      targetData.kind === 'card' || targetData.kind === 'card-list'
        ? targetData.listId
        : isSortable(source) && typeof source.group === 'string'
          ? source.group
          : sourceData.listId;
    setActiveDropListId(targetListId ?? null);
  }

  function handleBoardDragStart(event: DragStartEvent) {
    setActiveDropListId(null);
    const source = event.operation.source;
    if (!source) return;

    const data = source.data as BoardDragData;
    if (data.kind === 'card' || data.kind === 'list') {
      setActiveDragPreview({ kind: data.kind, title: data.title ?? 'Untitled' });
    }
  }

  async function handleBoardDragEnd(event: DragEndEvent) {
    setActiveDragPreview(null);
    setActiveDropListId(null);
    if (event.canceled) return;

    const { source, target } = event.operation;
    if (!source || !target || !isSortable(source)) return;

    const sourceData = source.data as BoardDragData;
    const targetData = target.data as BoardDragData;

    if (sourceData.kind === 'list') {
      const sourceIndex = lists.findIndex((list) => list.id === sourceData.listId);
      const targetIndex = source.index;
      if (sourceIndex < 0 || sourceIndex === targetIndex) return;

      const nextLists = [...lists];
      const [movingList] = nextLists.splice(sourceIndex, 1);
      if (!movingList) return;
      nextLists.splice(targetIndex, 0, movingList);
      await saveDraggedListOrder(nextLists, lists);
      return;
    }

    if (sourceData.kind !== 'card' || !sourceData.cardId || !sourceData.listId) return;

    const targetListId =
      targetData.kind === 'card' || targetData.kind === 'card-list'
        ? targetData.listId
        : typeof source.group === 'string'
          ? source.group
          : undefined;
    if (!targetListId) return;

    const destinationController = cardLists.current.get(targetListId);
    if (!destinationController) return;

    const isSameList = sourceData.listId === targetListId;
    const remainingCount = destinationController.getCards().length - (isSameList ? 1 : 0);
    const targetIndex = targetData.kind === 'card-list' ? remainingCount : source.index;
    await saveCardMove(sourceData.cardId, sourceData.listId, targetListId, targetIndex);
  }

  async function deleteBoard() {
    if (!board || deletionInProgress.current) {
      return;
    }

    deletionInProgress.current = true;
    setIsDeleting(true);

    try {
      const { response, payload } = await requestApi<DeleteBoardResponse>(
        `/api/v1/boards/${encodeURIComponent(board.id)}`,
        { method: 'DELETE' }
      );

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        notify('error', apiFailureMessage(payload, 'We could not delete this board.'));
        return;
      }

      router.replace('/dashboard');
    } catch {
      notify('error', 'We could not connect. Try deleting the board again.');
    } finally {
      deletionInProgress.current = false;
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="dashboard-page">
        <WorkspaceTopbar fullName={fullName} />
        <main aria-label="Loading board" className="board-detail-main" role="status">
          <Skeleton className="board-detail-skeleton" shape="block" />
          <Skeleton className="board-skeleton-title" />
          <Skeleton className="board-skeleton-copy" />
        </main>
      </div>
    );
  }

  if (isMissing) {
    return (
      <div className="dashboard-page">
        <WorkspaceTopbar fullName={fullName} />
        <main className="board-detail-main">
          <ErrorState
            description="This board may have been deleted or you may not have access to it."
            title="Board not found"
          />
          <Link className="ui-button ui-button--outline board-return-link" href="/dashboard">
            Back to dashboard
          </Link>
        </main>
      </div>
    );
  }

  if (loadError || !board) {
    return (
      <div className="dashboard-page">
        <WorkspaceTopbar fullName={fullName} />
        <main className="board-detail-main">
          <ErrorState
            description={loadError || 'We could not find this board.'}
            onRetry={retryLoadBoard}
          />
          <Link className="ui-button ui-button--outline board-return-link" href="/dashboard">
            Back to dashboard
          </Link>
        </main>
      </div>
    );
  }

  const isListMutationActive = isSavingList || isDeletingList || isReorderingLists || isMovingCard;

  return (
    <>
      <div className="dashboard-page">
        <WorkspaceTopbar fullName={fullName} />
        <main className="board-detail-main">
          <Link className="board-back-link" href="/dashboard">
            <span aria-hidden="true">←</span> All boards
          </Link>
          <section
            aria-labelledby="board-detail-title"
            className={`board-detail-hero ${boardBackgroundClass(board.background)}`}
          >
            <div className="board-detail-hero-copy">
              <p className="ui-eyebrow">Your board</p>
              <h1 id="board-detail-title">{board.name}</h1>
              {board.description ? <p>{board.description}</p> : null}
            </div>
            <div className="board-detail-actions">
              <DropdownMenu
                align="end"
                items={[
                  {
                    disabled: isDeleting,
                    label: 'Edit board details',
                    onSelect: () => setIsEditOpen(true),
                  },
                  {
                    destructive: true,
                    disabled: isDeleting,
                    label: 'Delete board',
                    onSelect: () => setIsConfirmOpen(true),
                  },
                ]}
                label="Board actions"
              />
            </div>
          </section>

          <section aria-label="Board lists" className="board-detail-content">
            <div className="board-lists-heading">
              <div>
                <h2>Lists</h2>
                <p>Group work by stage, team, or purpose.</p>
              </div>
              <Button disabled={isListMutationActive} onClick={() => openListEditor()}>
                <span aria-hidden="true">＋</span>
                Add list
              </Button>
            </div>

            {isLoadingLists ? (
              <div aria-label="Loading lists" className="board-lists-viewport" role="status">
                <div className="board-list-columns">
                  {[0, 1, 2].map((item) => (
                    <div className="board-list-skeleton" key={item}>
                      <Skeleton className="board-list-skeleton-line" />
                      <Skeleton className="board-list-skeleton-card" shape="block" />
                    </div>
                  ))}
                </div>
              </div>
            ) : listsError ? (
              <ErrorState description={listsError} onRetry={retryLoadLists} />
            ) : lists.length === 0 ? (
              <EmptyState
                description="Create a list such as To Do, In Progress, or Done to give this board its workflow."
                title="No lists yet"
              />
            ) : (
              <>
                <p className="board-lists-scroll-hint">Scroll horizontally to see every list.</p>
                <DragDropProvider
                  onDragEnd={(event) => void handleBoardDragEnd(event)}
                  onDragOver={handleBoardDragOver}
                  onDragStart={handleBoardDragStart}
                >
                  <div className="board-lists-viewport">
                    <ol aria-label="Lists on this board" className="board-list-columns">
                      {lists.map((list, index) => (
                        <SortableBoardList
                          activeDropListId={activeDropListId}
                          allLists={lists}
                          boardId={boardId}
                          cardDragDisabled={isMovingCard || isListMutationActive}
                          disabled={isMovingCard || isListMutationActive}
                          index={index}
                          key={list.id}
                          list={list}
                          listCount={lists.length}
                          onDelete={() => setListToDelete(list)}
                          onMove={moveList}
                          onMoveCard={saveCardMove}
                          onRename={() => openListEditor(list)}
                          registerCardList={registerCardList}
                        />
                      ))}
                      <li className="board-list-add-column">
                        <Button
                          disabled={isListMutationActive || isMovingCard}
                          onClick={() => openListEditor()}
                          variant="outline"
                        >
                          <span aria-hidden="true">＋</span>
                          Add another list
                        </Button>
                      </li>
                    </ol>
                  </div>
                  <DragOverlay className="board-drag-overlay">
                    {activeDragPreview ? (
                      <div aria-hidden="true" className="board-drag-preview">
                        <span>
                          {activeDragPreview.kind === 'card' ? 'Moving card' : 'Moving list'}
                        </span>
                        <strong>{activeDragPreview.title}</strong>
                      </div>
                    ) : null}
                  </DragOverlay>
                </DragDropProvider>
              </>
            )}
          </section>
        </main>
      </div>

      <BoardEditorDialog
        board={board}
        isOpen={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSaved={(updatedBoard) => {
          setBoard(updatedBoard);
          setIsEditOpen(false);
          notify('success', 'Board details saved.');
        }}
      />
      <Modal
        onOpenChange={closeListEditor}
        open={isListEditorOpen}
        title={listToEdit ? 'Rename list' : 'Add a list'}
      >
        {isListEditorOpen ? (
          <form className="board-list-editor" noValidate onSubmit={saveList}>
            <TextInput
              autoComplete="off"
              autoFocus
              error={listNameError}
              label="List name"
              maxLength={100}
              name="name"
              onChange={(event) => {
                setListName(event.target.value);
                if (listNameError) setListNameError('');
              }}
              placeholder="e.g. In Progress"
              required
              value={listName}
            />
            {listRequestError ? (
              <p className="board-form-error" role="alert">
                {listRequestError}
              </p>
            ) : null}
            <div className="board-editor-actions">
              <Button
                disabled={isSavingList}
                onClick={() => closeListEditor(false)}
                variant="outline"
              >
                Cancel
              </Button>
              <Button loading={isSavingList} type="submit">
                {isSavingList ? 'Saving…' : listToEdit ? 'Save name' : 'Add list'}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
      <ConfirmDialog
        confirmLabel={isDeletingList ? 'Deleting…' : 'Delete list'}
        description={
          listToDelete
            ? `“${listToDelete.name}” and all cards in this list will be permanently deleted. This action cannot be undone.`
            : ''
        }
        onConfirm={() => void deleteList()}
        onOpenChange={(open) => {
          if (!open && !listMutationInProgress.current) setListToDelete(null);
        }}
        open={Boolean(listToDelete)}
        title="Delete this list?"
      />
      <ConfirmDialog
        confirmLabel={isDeleting ? 'Deleting…' : 'Delete board'}
        description={`“${board.name}” will be permanently deleted. This action cannot be undone.`}
        onConfirm={() => void deleteBoard()}
        onOpenChange={(open) => {
          if (!open && !deletionInProgress.current) setIsConfirmOpen(false);
        }}
        open={isConfirmOpen}
        title="Delete this board?"
      />
    </>
  );
}

function BoardEditorDialog({
  board,
  isOpen,
  onOpenChange,
  onSaved,
}: {
  board?: BoardRecord;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (board: BoardRecord) => void;
}) {
  const isEditing = Boolean(board);
  const savingRef = useRef(false);

  return (
    <Modal
      onOpenChange={(open) => {
        if (!savingRef.current) onOpenChange(open);
      }}
      open={isOpen}
      title={isEditing ? 'Edit board' : 'Create a board'}
    >
      {isOpen ? (
        <BoardEditorForm
          board={board}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
          savingRef={savingRef}
        />
      ) : null}
    </Modal>
  );
}

function BoardEditorForm({
  board,
  onOpenChange,
  onSaved,
  savingRef,
}: {
  board?: BoardRecord;
  onOpenChange: (open: boolean) => void;
  onSaved: (board: BoardRecord) => void;
  savingRef: { current: boolean };
}) {
  const router = useRouter();
  const [name, setName] = useState(board?.name ?? '');
  const [description, setDescription] = useState(board?.description ?? '');
  const [background, setBackground] = useState(() => {
    const savedBackground = board?.background ?? '';
    return BACKGROUND_CLASS_BY_ID.has(savedBackground) ? savedBackground : BOARD_BACKGROUNDS[0]!.id;
  });
  const [nameError, setNameError] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = Boolean(board);

  function validate(): boolean {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const nextNameError = !trimmedName
      ? 'Enter a board name.'
      : trimmedName.length > BOARD_NAME_MAX_LENGTH
        ? `Board names must be ${BOARD_NAME_MAX_LENGTH} characters or fewer.`
        : '';
    const nextDescriptionError =
      trimmedDescription.length > BOARD_DESCRIPTION_MAX_LENGTH
        ? `Descriptions must be ${BOARD_DESCRIPTION_MAX_LENGTH} characters or fewer.`
        : '';

    setNameError(nextNameError);
    setDescriptionError(nextDescriptionError);
    return !nextNameError && !nextDescriptionError;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (savingRef.current || !validate()) {
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    setRequestError('');

    try {
      const input = {
        name: name.trim(),
        description: description.trim() || null,
        background,
      };
      const url =
        isEditing && board ? `/api/v1/boards/${encodeURIComponent(board.id)}` : '/api/v1/boards';
      const method = isEditing ? 'PATCH' : 'POST';
      const { response, payload } = await requestApi<BoardResponse>(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (redirectForExpiredSession(response, router)) {
        return;
      }

      if (!response.ok || !payload.success) {
        setRequestError(apiFailureMessage(payload, 'We could not save this board. Try again.'));
        return;
      }

      onOpenChange(false);
      onSaved(payload.data.board);
    } catch {
      setRequestError(
        'We could not confirm that your changes were saved. Check your connection and try again.'
      );
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <form className="board-editor-form" noValidate onSubmit={handleSubmit}>
      <TextInput
        autoComplete="off"
        autoFocus
        error={nameError}
        label="Board name"
        maxLength={BOARD_NAME_MAX_LENGTH}
        name="name"
        onChange={(event) => {
          setName(event.target.value);
          if (nameError) setNameError('');
        }}
        placeholder="e.g. Website refresh"
        required
        value={name}
      />
      <Textarea
        error={descriptionError}
        hint={`${description.length}/${BOARD_DESCRIPTION_MAX_LENGTH} characters`}
        label="Description"
        maxLength={BOARD_DESCRIPTION_MAX_LENGTH}
        name="description"
        onChange={(event) => {
          setDescription(event.target.value);
          if (descriptionError) setDescriptionError('');
        }}
        placeholder="What will you organize here? (optional)"
        value={description}
      />

      <fieldset className="board-background-fieldset">
        <legend className="ui-label">Choose a background</legend>
        <div aria-label="Board background" className="board-background-options" role="radiogroup">
          {BOARD_BACKGROUNDS.map((option) => (
            <label
              className={`board-background-choice ${background === option.id ? 'is-selected' : ''}`.trim()}
              key={option.id}
            >
              <input
                checked={background === option.id}
                name="background"
                onChange={() => setBackground(option.id)}
                type="radio"
                value={option.id}
              />
              <span aria-hidden="true" className={`board-background-swatch ${option.className}`} />
              <span className="board-background-label">{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="board-preview-wrap">
        <span className="board-preview-label">Preview</span>
        <div aria-hidden="true" className={`board-preview ${boardBackgroundClass(background)}`}>
          <span className="board-preview-pill" />
          <span className="board-preview-line" />
          <span className="board-preview-line board-preview-line--short" />
        </div>
      </div>

      {requestError ? (
        <p className="board-form-error" role="alert">
          {requestError}
        </p>
      ) : null}

      <div className="board-editor-actions">
        <Button disabled={isSaving} onClick={() => onOpenChange(false)} variant="outline">
          Cancel
        </Button>
        <Button loading={isSaving} type="submit">
          {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Create board'}
        </Button>
      </div>
    </form>
  );
}
