import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId, useState } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'destructive';
type ButtonSize = 'small' | 'medium' | 'large';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  children,
  className = '',
  disabled,
  loading = false,
  size = 'medium',
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      aria-busy={loading || undefined}
      className={`ui-button ui-button--${variant} ui-button--${size} ${className}`.trim()}
      disabled={disabled || loading}
      type={type}
    >
      {loading ? <span aria-hidden="true" className="ui-spinner" /> : null}
      {children}
    </button>
  );
}

interface FieldShellProps {
  children: ReactNode;
  error?: string;
  hint?: string;
  id: string;
  label: string;
  required?: boolean;
}

function FieldShell({ children, error, hint, id, label, required }: FieldShellProps) {
  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={id}>
        {label}
        {required ? (
          <span aria-hidden="true" className="ui-required">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <span className="ui-hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="ui-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  hint?: string;
  label: string;
}

export function TextInput({
  error,
  hint,
  id: suppliedId,
  label,
  required,
  ...props
}: TextInputProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <FieldShell error={error} hint={hint} id={id} label={label} required={required}>
      <input
        {...props}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`ui-input ${props.className ?? ''}`.trim()}
        id={id}
        required={required}
      />
    </FieldShell>
  );
}

export type PasswordInputProps = Omit<TextInputProps, 'type'>;

export function PasswordInput({
  className = '',
  error,
  hint,
  id: suppliedId,
  label,
  required,
  ...props
}: PasswordInputProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const [visible, setVisible] = useState(false);
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <FieldShell error={error} hint={hint} id={id} label={label} required={required}>
      <span className="ui-password-wrap">
        <input
          {...props}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          autoComplete={props.autoComplete ?? 'current-password'}
          className={`ui-input ${className}`.trim()}
          id={id}
          required={required}
          type={visible ? 'text' : 'password'}
        />
        <button
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="ui-password-toggle"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </span>
    </FieldShell>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
  hint?: string;
  label: string;
}

export function Textarea({
  error,
  hint,
  id: suppliedId,
  label,
  required,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <FieldShell error={error} hint={hint} id={id} label={label} required={required}>
      <textarea
        {...props}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`ui-input ui-textarea ${props.className ?? ''}`.trim()}
        id={id}
        required={required}
      />
    </FieldShell>
  );
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
  hint?: string;
  label: string;
  options: SelectOption[];
  placeholder?: string;
}

export function Select({
  error,
  hint,
  id: suppliedId,
  label,
  options,
  placeholder,
  required,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <FieldShell error={error} hint={hint} id={id} label={label} required={required}>
      <select
        {...props}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`ui-input ui-select ${props.className ?? ''}`.trim()}
        id={id}
        required={required}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  error?: string;
  label: ReactNode;
  hint?: string;
}

export function Checkbox({
  className = '',
  error,
  hint,
  id: suppliedId,
  label,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`ui-checkbox-field ${className}`.trim()}>
      <label className="ui-checkbox-label" htmlFor={id}>
        <input
          {...props}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className="ui-checkbox"
          id={id}
          type="checkbox"
        />
        <span>{label}</span>
      </label>
      {hint ? (
        <span className="ui-hint ui-checkbox-hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="ui-error ui-checkbox-hint" id={errorId} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export type BadgeTone =
  'blue' | 'purple' | 'lilac' | 'mint' | 'peach' | 'neutral' | 'success' | 'warning' | 'danger';

export function Badge({
  children,
  className = '',
  tone = 'neutral',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span {...props} className={`ui-badge ui-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function Avatar({
  name,
  className = '',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <span
      {...props}
      aria-label={name}
      className={`ui-avatar ${className}`.trim()}
      role="img"
      title={name}
    >
      {initials || '?'}
    </span>
  );
}

export function AvatarStack({
  names,
  label = 'Team members',
}: {
  names: string[];
  label?: string;
}) {
  return (
    <div aria-label={label} className="ui-avatar-stack" role="group">
      {names.map((name) => (
        <Avatar key={name} name={name} />
      ))}
    </div>
  );
}

export function Skeleton({
  className = '',
  shape = 'line',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { shape?: 'line' | 'circle' | 'block' }) {
  return (
    <span
      {...props}
      aria-hidden="true"
      className={`ui-skeleton ui-skeleton--${shape} ${className}`.trim()}
    />
  );
}

export function EmptyState({
  action,
  description,
  title,
}: {
  action?: ReactNode;
  description: string;
  title: string;
}) {
  return (
    <div className="ui-state ui-empty-state">
      <span aria-hidden="true" className="ui-state-mark ui-state-mark--empty">
        +
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="ui-state-action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  description,
  onRetry,
  title = 'That didn’t go as planned',
}: {
  description: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div className="ui-state ui-error-state" role="alert">
      <span aria-hidden="true" className="ui-state-mark ui-state-mark--error">
        !
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function PageHeader({
  actions,
  description,
  eyebrow,
  headingLevel = 1,
  title,
}: {
  actions?: ReactNode;
  description?: string;
  eyebrow?: string;
  headingLevel?: 1 | 2 | 3;
  title: string;
}) {
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3';

  return (
    <header className="ui-page-header">
      <div className="ui-page-heading">
        {eyebrow ? <p className="ui-eyebrow">{eyebrow}</p> : null}
        <Heading>{title}</Heading>
        {description ? <p className="ui-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="ui-page-actions">{actions}</div> : null}
    </header>
  );
}

export function ContentContainer({
  children,
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} className={`ui-content-container ${className}`.trim()}>
      {children}
    </div>
  );
}

export function SectionHeading({
  children,
  id,
  note,
}: {
  children: ReactNode;
  id?: string;
  note?: string;
}) {
  return (
    <div className="ui-section-heading">
      <h2 id={id}>{children}</h2>
      {note ? <p>{note}</p> : null}
    </div>
  );
}
