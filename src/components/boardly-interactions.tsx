'use client';

import {
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Button } from './boardly-ui';

export interface MenuItem {
  id?: string;
  destructive?: boolean;
  disabled?: boolean;
  label: string;
  onSelect: () => void;
}

export function DropdownMenu({
  align = 'start',
  items,
  label,
}: {
  align?: 'start' | 'end';
  items: MenuItem[];
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function focusItem(index: number) {
    const enabledItems = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
    );
    enabledItems[index]?.focus();
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const menuItems = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
    );
    const currentIndex = menuItems.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem((currentIndex + 1) % menuItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem((currentIndex - 1 + menuItems.length) % menuItems.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem(menuItems.length - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      rootRef.current?.querySelector<HTMLButtonElement>('.ui-button')?.focus();
    }
  }

  return (
    <div className="ui-menu-root" ref={rootRef}>
      <Button
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((current) => !current)}
      >
        {label}
        <span aria-hidden="true" className="ui-chevron">
          ⌄
        </span>
      </Button>
      {open ? (
        <div
          aria-label={`${label} options`}
          className={`ui-menu ui-menu--${align}`}
          onKeyDown={handleMenuKeyDown}
          ref={menuRef}
          role="menu"
        >
          {items.map((item) => (
            <button
              className={`ui-menu-item ${item.destructive ? 'ui-menu-item--destructive' : ''}`.trim()}
              disabled={item.disabled}
              key={item.id ?? item.label}
              onClick={() => {
                item.onSelect();
                setOpen(false);
              }}
              role="menuitem"
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Modal({
  children,
  onOpenChange,
  open,
  title,
}: {
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      aria-labelledby={titleId}
      className="ui-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      ref={dialogRef}
    >
      <div className="ui-dialog-content">
        <div className="ui-dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button
            aria-label="Close dialog"
            className="ui-icon-button"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({
  confirmLabel = 'Yes, remove it',
  description,
  onConfirm,
  onOpenChange,
  open,
  title = 'Remove this item?',
}: {
  confirmLabel?: string;
  description: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title?: string;
}) {
  return (
    <Modal onOpenChange={onOpenChange} open={open} title={title}>
      <p className="ui-dialog-description">{description}</p>
      <div className="ui-dialog-actions">
        <Button onClick={() => onOpenChange(false)} variant="outline">
          Keep it
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onOpenChange(false);
          }}
          variant="destructive"
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Tooltip({
  children,
  label,
}: {
  children: ReactElement<{ 'aria-describedby'?: string }>;
  label: string;
}) {
  const id = useId();
  return (
    <span className="ui-tooltip">
      {cloneElement(children, { 'aria-describedby': id })}
      <span className="ui-tooltip-content" id={id} role="tooltip">
        {label}
      </span>
    </span>
  );
}

export interface TabItem {
  content: ReactNode;
  id: string;
  label: string;
}

export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? '');
  const tabRefs = useRef<HTMLButtonElement[]>([]);
  const id = useId();
  const selectedId = items.some((item) => item.id === activeId) ? activeId : (items[0]?.id ?? '');

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;
    else return;

    const nextItem = items[nextIndex];
    if (!nextItem) return;

    event.preventDefault();
    setActiveId(nextItem.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="ui-tabs">
      <div aria-label={label} className="ui-tab-list" role="tablist">
        {items.map((item, index) => (
          <button
            aria-controls={`${id}-panel-${item.id}`}
            aria-selected={item.id === selectedId}
            className="ui-tab"
            id={`${id}-tab-${item.id}`}
            key={item.id}
            onClick={() => setActiveId(item.id)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            ref={(element) => {
              if (element) tabRefs.current[index] = element;
            }}
            role="tab"
            tabIndex={item.id === selectedId ? 0 : -1}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          aria-labelledby={`${id}-tab-${item.id}`}
          className="ui-tab-panel"
          hidden={item.id !== selectedId}
          id={`${id}-panel-${item.id}`}
          key={item.id}
          role="tabpanel"
          tabIndex={0}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}

type ToastKind = 'success' | 'error' | 'info';
interface ToastMessage {
  id: number;
  kind: ToastKind;
  message: string;
}
interface ToastContextValue {
  dismiss: (id: number) => void;
  notify: (kind: ToastKind, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastItem({ item, dismiss }: { item: ToastMessage; dismiss: (id: number) => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => dismiss(item.id), 4500);
    return () => window.clearTimeout(timeout);
  }, [dismiss, item.id]);

  return (
    <div
      className={`ui-toast ui-toast--${item.kind}`}
      role={item.kind === 'error' ? 'alert' : 'status'}
    >
      <span className="ui-toast-mark" aria-hidden="true">
        {item.kind === 'success' ? '✓' : item.kind === 'error' ? '!' : 'i'}
      </span>
      <p>{item.message}</p>
      <button
        aria-label="Dismiss notification"
        className="ui-toast-dismiss"
        onClick={() => dismiss(item.id)}
        type="button"
      >
        ×
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current + 1;
    nextId.current = id;
    setToasts((current) => [...current, { id, kind, message }].slice(-4));
  }, []);

  const value = useMemo(() => ({ dismiss, notify }), [dismiss, notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="ui-toast-region"
        aria-live="polite"
        aria-relevant="additions"
      >
        {toasts.map((item) => (
          <ToastItem dismiss={dismiss} item={item} key={item.id} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToasts() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToasts must be used inside ToastProvider.');
  return context;
}
