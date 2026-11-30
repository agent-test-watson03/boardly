'use client';

import { useDroppable } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ConfirmDialog, DropdownMenu, Modal, useToasts } from '@/components/boardly-interactions';
import { Button, ErrorState, Skeleton, TextInput, Textarea } from '@/components/boardly-ui';
import type { ApiResponse } from '@/types/api';

type CardPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type CardRecord = {
  id: string;
  title: string;
  description: string | null;
  listId: string;
  position: number;
  priority: CardPriority | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CardListController = {
  getCards: () => CardRecord[];
  setCards: (cards: CardRecord[]) => void;
  reload: (minimumCount?: number) => Promise<void>;
};

type BoardListOption = { id: string; name: string };

type CardsResponse = { cards: CardRecord[]; nextCursor: string | null };
type CardResponse = { card: CardRecord };
type DeleteCardResponse = { cardId: string; deleted: true };

type CardDetailsInput = {
  title: string;
  description: string;
  priority: CardPriority | '';
  dueDate: string;
};

const CARD_PAGE_SIZE = 50;
const CARD_TITLE_MAX_LENGTH = 200;
const CARD_DESCRIPTION_MAX_LENGTH = 5000;
const PRIORITY_LABELS: Record<CardPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};
const PRIORITY_CLASS: Record<CardPriority, string> = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
};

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

function sortCards(cards: CardRecord[]): CardRecord[] {
  return [...cards].sort(
    (left, right) => left.position - right.position || left.id.localeCompare(right.id)
  );
}

function cardDateInputValue(card: CardRecord): string {
  return card.dueDate ? card.dueDate.slice(0, 10) : '';
}

function formatDueDate(dueDate: string): string {
  const date = new Date(`${dueDate.slice(0, 10)}T00:00:00.000Z`);
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function isOverdue(dueDate: string): boolean {
  const currentDate = new Date();
  const today = [
    currentDate.getFullYear(),
    String(currentDate.getMonth() + 1).padStart(2, '0'),
    String(currentDate.getDate()).padStart(2, '0'),
  ].join('-');
  return dueDate.slice(0, 10) < today;
}

export function ListCards({
  boardId,
  listId,
  registerCardList,
  isDragDisabled,
  availableLists,
  onMoveCard,
}: {
  boardId: string;
  listId: string;
  registerCardList: (listId: string, controller: CardListController | null) => void;
  isDragDisabled: boolean;
  availableLists: BoardListOption[];
  onMoveCard: (
    cardId: string,
    sourceListId: string,
    targetListId: string,
    position: number
  ) => Promise<void>;
}) {
  const router = useRouter();
  const { notify } = useToasts();
  const [cards, setCards] = useState<CardRecord[]>([]);
  const cardsRef = useRef(cards);

  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);
  const { isDropTarget: isCardListDropTarget, ref: cardListDropRef } = useDroppable({
    id: `card-list:${listId}`,
    type: 'card',
    accept: 'card',
    data: { kind: 'card-list', listId },
  });
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [moreError, setMoreError] = useState('');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTitleError, setQuickTitleError] = useState('');
  const [quickAddError, setQuickAddError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<CardRecord | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailsLoadError, setDetailsLoadError] = useState('');
  const [detailsInput, setDetailsInput] = useState<CardDetailsInput>({
    title: '',
    description: '',
    priority: '',
    dueDate: '',
  });
  const [detailsError, setDetailsError] = useState('');
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [isDeletingCard, setIsDeletingCard] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);
  const createInProgress = useRef(false);
  const detailRequestId = useRef(0);
  const saveInProgress = useRef(false);
  const deleteInProgress = useRef(false);

  const cardsUrl = `/api/v1/boards/${encodeURIComponent(boardId)}/lists/${encodeURIComponent(listId)}/cards`;

  const loadCards = useCallback(
    async (cursor?: string) => {
      if (cursor) {
        setIsLoadingMore(true);
        setMoreError('');
      } else {
        setIsLoading(true);
        setLoadError('');
        setMoreError('');
      }

      const query = new URLSearchParams({ limit: String(CARD_PAGE_SIZE) });
      if (cursor) query.set('cursor', cursor);

      try {
        const { response, payload } = await requestApi<CardsResponse>(
          `${cardsUrl}?${query.toString()}`
        );

        if (response.status === 401) {
          router.replace('/login');
          return;
        }

        if (!response.ok || !payload.success) {
          const message = payload.success
            ? 'We could not load cards for this list.'
            : payload.error.message;
          if (cursor) setMoreError(message);
          else setLoadError(message);
          return;
        }

        setCards((current) =>
          sortCards(cursor ? [...current, ...payload.data.cards] : payload.data.cards)
        );
        setNextCursor(payload.data.nextCursor);
      } catch {
        const message = 'We could not connect. Check your connection and try again.';
        if (cursor) setMoreError(message);
        else setLoadError(message);
      } finally {
        if (cursor) setIsLoadingMore(false);
        else setIsLoading(false);
      }
    },
    [cardsUrl, router]
  );

  const reloadCards = useCallback(
    async (minimumCount = cardsRef.current.length) => {
      const loadedCards: CardRecord[] = [];
      const requiredCount = Math.max(0, Math.floor(minimumCount));
      let cursor: string | undefined;
      let nextPageCursor: string | null = null;

      setMoreError('');

      try {
        while (true) {
          const query = new URLSearchParams({ limit: String(CARD_PAGE_SIZE) });
          if (cursor) query.set('cursor', cursor);

          const { response, payload } = await requestApi<CardsResponse>(
            `${cardsUrl}?${query.toString()}`
          );

          if (response.status === 401) {
            router.replace('/login');
            return;
          }

          if (!response.ok || !payload.success) {
            setMoreError(
              payload.success ? 'We could not refresh cards after the move.' : payload.error.message
            );
            return;
          }

          loadedCards.push(...payload.data.cards);
          nextPageCursor = payload.data.nextCursor;
          if (!nextPageCursor || loadedCards.length >= requiredCount) break;
          cursor = nextPageCursor;
        }

        setCards(sortCards(loadedCards));
        setNextCursor(nextPageCursor);
      } catch {
        setMoreError('We could not refresh cards after the move. Reload this list to try again.');
      }
    },
    [cardsUrl, router]
  );

  const cardListController = useMemo<CardListController>(
    () => ({
      getCards: () => cardsRef.current,
      setCards,
      reload: reloadCards,
    }),
    [reloadCards]
  );

  useEffect(() => {
    registerCardList(listId, cardListController);

    return () => registerCardList(listId, null);
  }, [cardListController, listId, registerCardList]);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (isActive) void loadCards();
    });

    return () => {
      isActive = false;
    };
  }, [loadCards]);

  function resetQuickAdd() {
    setIsQuickAddOpen(false);
    setQuickTitle('');
    setQuickTitleError('');
    setQuickAddError('');
  }

  async function createCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = quickTitle.trim();

    if (!title) {
      setQuickTitleError('Enter a task title.');
      return;
    }

    if (title.length > CARD_TITLE_MAX_LENGTH) {
      setQuickTitleError(`Task titles must be ${CARD_TITLE_MAX_LENGTH} characters or fewer.`);
      return;
    }

    if (createInProgress.current) return;

    createInProgress.current = true;
    setIsCreating(true);
    setQuickAddError('');

    try {
      const { response, payload } = await requestApi<CardResponse>(cardsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (!response.ok || !payload.success) {
        setQuickAddError(
          payload.success ? 'We could not add this card. Try again.' : payload.error.message
        );
        return;
      }

      setCards((current) => sortCards([...current, payload.data.card]));
      resetQuickAdd();
      notify('success', 'Card added to the list.');
    } catch {
      setQuickAddError(
        'We could not confirm that the card was saved. Check your connection and try again.'
      );
    } finally {
      createInProgress.current = false;
      setIsCreating(false);
    }
  }

  async function loadCardDetails(cardId: string) {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setSelectedCardId(cardId);
    setActiveCard(null);
    setIsLoadingDetails(true);
    setDetailsLoadError('');
    setDetailsError('');

    try {
      const { response, payload } = await requestApi<CardResponse>(
        `${cardsUrl}/${encodeURIComponent(cardId)}`
      );

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (requestId !== detailRequestId.current) return;

      if (!response.ok || !payload.success) {
        setDetailsLoadError(
          payload.success ? 'We could not load this card.' : payload.error.message
        );
        return;
      }

      const card = payload.data.card;
      setActiveCard(card);
      setDetailsInput({
        title: card.title,
        description: card.description ?? '',
        priority: card.priority ?? '',
        dueDate: cardDateInputValue(card),
      });
    } catch {
      if (requestId === detailRequestId.current) {
        setDetailsLoadError('We could not connect. Try opening this card again.');
      }
    } finally {
      if (requestId === detailRequestId.current) setIsLoadingDetails(false);
    }
  }

  const isDetailsDirty = Boolean(
    activeCard &&
    (detailsInput.title !== activeCard.title ||
      detailsInput.description !== (activeCard.description ?? '') ||
      detailsInput.priority !== (activeCard.priority ?? '') ||
      detailsInput.dueDate !== cardDateInputValue(activeCard))
  );

  function closeCardDetails() {
    if (isSavingDetails || isDeletingCard) return;

    if (isDetailsDirty) {
      setIsDiscardConfirmOpen(true);
      return;
    }

    detailRequestId.current += 1;
    setSelectedCardId(null);
    setActiveCard(null);
    setDetailsLoadError('');
    setDetailsError('');
  }

  function discardDetails() {
    detailRequestId.current += 1;
    setSelectedCardId(null);
    setActiveCard(null);
    setIsDiscardConfirmOpen(false);
    setDetailsLoadError('');
    setDetailsError('');
  }

  async function saveCardDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = detailsInput.title.trim();

    if (!title) {
      setDetailsError('Enter a task title.');
      return;
    }

    if (title.length > CARD_TITLE_MAX_LENGTH) {
      setDetailsError(`Task titles must be ${CARD_TITLE_MAX_LENGTH} characters or fewer.`);
      return;
    }

    if (!activeCard || saveInProgress.current) return;

    saveInProgress.current = true;
    setIsSavingDetails(true);
    setDetailsError('');

    try {
      const { response, payload } = await requestApi<CardResponse>(
        `${cardsUrl}/${encodeURIComponent(activeCard.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            description: detailsInput.description.trim() || null,
            priority: detailsInput.priority || null,
            dueDate: detailsInput.dueDate || null,
          }),
        }
      );

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (!response.ok || !payload.success) {
        setDetailsError(
          payload.success ? 'We could not save these changes. Try again.' : payload.error.message
        );
        return;
      }

      const updatedCard = payload.data.card;
      setActiveCard(updatedCard);
      setDetailsInput({
        title: updatedCard.title,
        description: updatedCard.description ?? '',
        priority: updatedCard.priority ?? '',
        dueDate: cardDateInputValue(updatedCard),
      });
      setCards((current) =>
        current.map((card) => (card.id === updatedCard.id ? updatedCard : card))
      );
      notify('success', 'Card details saved.');
    } catch {
      setDetailsError(
        'We could not confirm that your changes were saved. Check your connection and try again.'
      );
    } finally {
      saveInProgress.current = false;
      setIsSavingDetails(false);
    }
  }

  async function deleteCard() {
    if (!activeCard || deleteInProgress.current) return;

    deleteInProgress.current = true;
    setIsDeletingCard(true);

    try {
      const { response, payload } = await requestApi<DeleteCardResponse>(
        `${cardsUrl}/${encodeURIComponent(activeCard.id)}`,
        { method: 'DELETE' }
      );

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (!response.ok || !payload.success) {
        notify('error', payload.success ? 'We could not delete this card.' : payload.error.message);
        return;
      }

      setCards((current) => current.filter((card) => card.id !== payload.data.cardId));
      detailRequestId.current += 1;
      setSelectedCardId(null);
      setActiveCard(null);
      setIsDeleteConfirmOpen(false);
      notify('success', 'Card deleted.');
    } catch {
      notify('error', 'We could not connect. Try deleting the card again.');
    } finally {
      deleteInProgress.current = false;
      setIsDeletingCard(false);
    }
  }

  const cardCount = cards.length;

  return (
    <div className="board-task-area">
      {isLoading ? (
        <div aria-label="Loading cards" className="board-task-loading" role="status">
          {[0, 1].map((item) => (
            <div className="board-task-skeleton" key={item}>
              <Skeleton className="board-task-skeleton-title" />
              <Skeleton className="board-task-skeleton-copy" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState description={loadError} onRetry={() => void loadCards()} />
      ) : (
        <>
          <ol
            aria-label="Cards in this list"
            className={`board-task-list ${isCardListDropTarget ? 'board-task-list--drop-target' : ''}`.trim()}
            ref={cardListDropRef}
          >
            {cardCount ? (
              cards.map((card, index) => (
                <SortableCard
                  availableLists={availableLists}
                  card={card}
                  disabled={isDragDisabled}
                  index={index}
                  key={card.id}
                  listLength={cardCount}
                  onMoveCard={onMoveCard}
                  onOpen={() => void loadCardDetails(card.id)}
                />
              ))
            ) : (
              <li className="board-task-empty">
                <p>No cards yet. Add a task to get things moving.</p>
              </li>
            )}
          </ol>

          {moreError ? (
            <div className="board-task-more-error" role="alert">
              <p>{moreError}</p>
              <Button onClick={() => void loadCards()} size="small" variant="outline">
                Reload cards
              </Button>
            </div>
          ) : nextCursor ? (
            <Button
              className="board-task-load-more"
              loading={isLoadingMore}
              onClick={() => void loadCards(nextCursor)}
              size="small"
              variant="outline"
            >
              {isLoadingMore ? 'Loading cards…' : 'Load more cards'}
            </Button>
          ) : null}

          {isQuickAddOpen ? (
            <form className="board-task-quick-form" noValidate onSubmit={createCard}>
              <TextInput
                autoComplete="off"
                autoFocus
                disabled={isCreating}
                error={quickTitleError}
                label="Task title"
                maxLength={CARD_TITLE_MAX_LENGTH}
                name="title"
                onChange={(event) => {
                  setQuickTitle(event.target.value);
                  if (quickTitleError) setQuickTitleError('');
                }}
                placeholder="e.g. Create login page"
                required
                value={quickTitle}
              />
              {quickAddError ? (
                <p className="board-task-form-error" role="alert">
                  {quickAddError}
                </p>
              ) : null}
              <div className="board-task-quick-actions">
                <Button
                  disabled={isCreating}
                  onClick={resetQuickAdd}
                  size="small"
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button loading={isCreating} size="small" type="submit">
                  {isCreating ? 'Saving…' : 'Save card'}
                </Button>
              </div>
            </form>
          ) : (
            <Button
              className="board-task-add"
              onClick={() => {
                setQuickAddError('');
                setQuickTitleError('');
                setIsQuickAddOpen(true);
              }}
              size="small"
              variant="text"
            >
              <span aria-hidden="true">＋</span>
              Add card
            </Button>
          )}
        </>
      )}

      <Modal
        onOpenChange={(open) => {
          if (!open) closeCardDetails();
        }}
        open={Boolean(selectedCardId)}
        title="Card details"
      >
        {isLoadingDetails ? (
          <div
            aria-label="Loading card details"
            className="board-card-details-loading"
            role="status"
          >
            <Skeleton className="board-task-skeleton-title" />
            <Skeleton className="board-task-skeleton-copy" />
            <Skeleton className="board-task-skeleton-copy" />
          </div>
        ) : detailsLoadError ? (
          <div className="board-card-details-state">
            <ErrorState
              description={detailsLoadError}
              onRetry={() => {
                if (selectedCardId) void loadCardDetails(selectedCardId);
              }}
            />
          </div>
        ) : activeCard ? (
          <form className="board-card-editor" noValidate onSubmit={saveCardDetails}>
            <TextInput
              autoFocus
              disabled={isSavingDetails || isDeletingCard}
              error={
                detailsError.startsWith('Enter a task title.') ||
                detailsError.startsWith('Task titles')
                  ? detailsError
                  : ''
              }
              label="Task title"
              maxLength={CARD_TITLE_MAX_LENGTH}
              name="title"
              onChange={(event) => {
                setDetailsInput((current) => ({ ...current, title: event.target.value }));
                setDetailsError('');
              }}
              required
              value={detailsInput.title}
            />
            <Textarea
              disabled={isSavingDetails || isDeletingCard}
              hint={`${detailsInput.description.length}/${CARD_DESCRIPTION_MAX_LENGTH} characters`}
              label="Description"
              maxLength={CARD_DESCRIPTION_MAX_LENGTH}
              name="description"
              onChange={(event) => {
                setDetailsInput((current) => ({ ...current, description: event.target.value }));
                setDetailsError('');
              }}
              placeholder="Add useful context for this task."
              value={detailsInput.description}
            />
            <label className="ui-field" htmlFor="card-priority">
              <span className="ui-label">Priority</span>
              <select
                className="ui-input ui-select"
                disabled={isSavingDetails || isDeletingCard}
                id="card-priority"
                name="priority"
                onChange={(event) => {
                  setDetailsInput((current) => ({
                    ...current,
                    priority: event.target.value as CardPriority | '',
                  }));
                  setDetailsError('');
                }}
                value={detailsInput.priority}
              >
                <option value="">No priority</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </label>
            <TextInput
              disabled={isSavingDetails || isDeletingCard}
              label="Due date"
              name="dueDate"
              onChange={(event) => {
                setDetailsInput((current) => ({ ...current, dueDate: event.target.value }));
                setDetailsError('');
              }}
              type="date"
              value={detailsInput.dueDate}
            />
            {detailsError &&
            !detailsError.startsWith('Enter a task title.') &&
            !detailsError.startsWith('Task titles') ? (
              <p className="board-task-form-error" role="alert">
                {detailsError}
              </p>
            ) : null}
            <div className="board-card-editor-footer">
              <Button
                disabled={isSavingDetails || isDeletingCard}
                onClick={() => setIsDeleteConfirmOpen(true)}
                variant="destructive"
              >
                Delete card
              </Button>
              <div className="board-card-editor-actions">
                <Button
                  disabled={isSavingDetails || isDeletingCard}
                  onClick={closeCardDetails}
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button loading={isSavingDetails} type="submit">
                  {isSavingDetails ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </div>
          </form>
        ) : null}
      </Modal>
      <ConfirmDialog
        confirmLabel={isDeletingCard ? 'Deleting…' : 'Delete card'}
        description={
          activeCard
            ? `“${activeCard.title}” will be permanently deleted. This action cannot be undone.`
            : ''
        }
        onConfirm={() => void deleteCard()}
        onOpenChange={setIsDeleteConfirmOpen}
        open={isDeleteConfirmOpen}
        title="Delete this card?"
      />
      <ConfirmDialog
        confirmLabel="Discard changes"
        description="Your unsaved changes to this card will be lost."
        onConfirm={discardDetails}
        onOpenChange={setIsDiscardConfirmOpen}
        open={isDiscardConfirmOpen}
        title="Discard unsaved changes?"
      />
    </div>
  );
}

function SortableCard({
  card,
  index,
  listLength,
  disabled,
  availableLists,
  onMoveCard,
  onOpen,
}: {
  card: CardRecord;
  index: number;
  listLength: number;
  disabled: boolean;
  availableLists: BoardListOption[];
  onMoveCard: (
    cardId: string,
    sourceListId: string,
    targetListId: string,
    position: number
  ) => Promise<void>;
  onOpen: () => void;
}) {
  const { ref, handleRef, isDragSource, isDropTarget } = useSortable({
    id: `card:${card.id}`,
    index,
    group: card.listId,
    type: 'card',
    accept: 'card',
    disabled,
    data: {
      kind: 'card',
      listId: card.listId,
      cardId: card.id,
      title: card.title,
    },
  });

  const moveActions = [
    {
      disabled: disabled || index === 0,
      label: 'Move up',
      onSelect: () => void onMoveCard(card.id, card.listId, card.listId, index - 1),
    },
    {
      disabled: disabled || index === listLength - 1,
      label: 'Move down',
      onSelect: () => void onMoveCard(card.id, card.listId, card.listId, index + 1),
    },
    ...availableLists
      .filter((list) => list.id !== card.listId)
      .map((list) => ({
        id: `move-list-${list.id}`,
        disabled,
        label: `Move to ${list.name}`,
        onSelect: () => void onMoveCard(card.id, card.listId, list.id, 0),
      })),
  ];

  return (
    <li
      className={`board-task-item ${isDragSource ? 'is-dragging' : ''} ${isDropTarget ? 'is-drop-target' : ''}`.trim()}
      ref={ref}
    >
      <button
        aria-label={`Open card: ${card.title}`}
        className="board-task-card"
        onClick={onOpen}
        type="button"
      >
        <span className="board-task-card-title">{card.title}</span>
        {card.description ? (
          <span className="board-task-card-description">{card.description}</span>
        ) : null}
        {card.priority || card.dueDate ? (
          <span className="board-task-card-meta">
            {card.priority ? (
              <span
                className={`board-task-priority board-task-priority--${PRIORITY_CLASS[card.priority]}`}
              >
                <span aria-hidden="true" className="board-task-priority-dot" />
                {PRIORITY_LABELS[card.priority]}
              </span>
            ) : null}
            {card.dueDate ? (
              <span
                className={`board-task-due ${isOverdue(card.dueDate) ? 'board-task-due--overdue' : ''}`.trim()}
              >
                <span aria-hidden="true">◷</span>
                {isOverdue(card.dueDate) ? 'Overdue' : 'Due'} {formatDueDate(card.dueDate)}
              </span>
            ) : null}
          </span>
        ) : null}
      </button>
      <div className="board-task-controls">
        <button
          aria-label={`Drag card ${card.title}`}
          className="board-task-drag-handle"
          disabled={disabled}
          ref={handleRef}
          type="button"
        >
          <span aria-hidden="true">⠿</span>
        </button>
        <DropdownMenu align="end" items={moveActions} label="Move" />
      </div>
    </li>
  );
}
