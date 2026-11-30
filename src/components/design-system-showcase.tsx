'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Avatar,
  AvatarStack,
  Badge,
  Button,
  Checkbox,
  ContentContainer,
  EmptyState,
  ErrorState,
  PageHeader,
  PasswordInput,
  SectionHeading,
  Select,
  Skeleton,
  Textarea,
  TextInput,
} from './boardly-ui';
import {
  ConfirmDialog,
  DropdownMenu,
  Modal,
  Tabs,
  Tooltip,
  useToasts,
} from './boardly-interactions';

export function DesignSystemShowcase({ isAuthenticated }: { isAuthenticated: boolean }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const { notify } = useToasts();

  async function handleLogout() {
    notify('info', 'Signing out…');

    try {
      const response = await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });

      if (!response.ok) {
        notify('error', 'We could not log you out. Please try again.');
        return;
      }

      router.replace('/login');
      router.refresh();
    } catch {
      notify('error', 'We could not connect. Please try logging out again.');
    }
  }

  const menuItems = [
    {
      label: 'Rename project',
      onSelect: () => notify('info', 'Project name editing is ready to connect.'),
    },
    {
      label: 'Move to another space',
      onSelect: () => notify('info', 'Choose a workspace to move the project.'),
    },
    { destructive: true, label: 'Archive project', onSelect: () => setConfirmOpen(true) },
  ];

  return (
    <div className="showcase-shell">
      <header className="showcase-topbar">
        <Link aria-label="Boardly design system home" className="showcase-brand" href="#top">
          <span aria-hidden="true" className="showcase-brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span>boardly</span>
        </Link>
        <div className="showcase-topbar-actions">
          <div className="showcase-topbar-note">
            <span className="showcase-presence" />
            The good-work toolkit
          </div>
          <nav aria-label="Account" className="showcase-auth-links">
            {isAuthenticated ? (
              <DropdownMenu
                align="end"
                items={[{ destructive: true, label: 'Log out', onSelect: handleLogout }]}
                label="Profile"
              />
            ) : (
              <>
                <Link className="showcase-auth-link" href="/login">
                  Log in
                </Link>
                <Link className="showcase-auth-link showcase-auth-link--primary" href="/register">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="showcase-main" id="top">
        <section className="showcase-intro">
          <div className="showcase-intro-copy">
            <p className="ui-eyebrow">
              <span className="showcase-eyebrow-dot" /> The Boardly design system
            </p>
            <h1>
              Little pieces.
              <br />
              <span>Better work.</span>
            </h1>
            <p className="showcase-intro-description">
              A colorful, thoughtful toolkit for making every corner of Boardly feel like it belongs
              together.
            </p>
          </div>
          <div aria-hidden="true" className="showcase-art">
            <div className="showcase-art-card showcase-art-card--blue">
              <span>ideas</span>
              <i />
            </div>
            <div className="showcase-art-card showcase-art-card--peach">
              <span>in motion</span>
              <i />
            </div>
            <div className="showcase-art-card showcase-art-card--lilac">
              <span>together</span>
              <i />
            </div>
            <div className="showcase-art-note">
              good work
              <br />
              starts here
            </div>
          </div>
        </section>

        <ContentContainer className="showcase-content">
          <PageHeader
            actions={<Badge tone="mint">Design foundations</Badge>}
            headingLevel={2}
            description="Reusable building blocks for a calmer, more colorful way to get work done."
            eyebrow="A shared language"
            title="The essentials"
          />

          <section aria-labelledby="buttons-heading" className="showcase-section">
            <SectionHeading
              id="buttons-heading"
              note="Clear actions, soft edges, and feedback you can feel."
            >
              Buttons
            </SectionHeading>
            <div className="showcase-panel">
              <p className="showcase-panel-label">Button styles</p>
              <div className="showcase-row showcase-button-row">
                <Button>Primary action</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="text">Text button</Button>
                <Button variant="destructive">Delete</Button>
              </div>
              <div className="showcase-divider" />
              <div className="showcase-row showcase-button-row">
                <Button size="small">Small</Button>
                <Button size="medium">Comfortable</Button>
                <Button size="large">Make it happen</Button>
                <Button disabled>Unavailable</Button>
                <Button loading>Saving changes</Button>
              </div>
            </div>
          </section>

          <section aria-labelledby="forms-heading" className="showcase-section">
            <SectionHeading
              id="forms-heading"
              note="Helpful labels, validation, and room to get it right."
            >
              Form controls
            </SectionHeading>
            <div className="showcase-panel showcase-form-panel">
              <form
                className="showcase-form-grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formData = new FormData(event.currentTarget);
                  const title = String(formData.get('projectTitle') ?? '').trim();
                  setFormMessage(
                    title
                      ? `“${title}” is ready for your team.`
                      : 'Add a project name before continuing.'
                  );
                  if (title) notify('success', 'Your project details are ready.');
                }}
              >
                <TextInput
                  autoComplete="organization-title"
                  hint="Keep it short and easy to spot."
                  label="Project name"
                  name="projectTitle"
                  placeholder="e.g. Spring launch"
                  required
                />
                <PasswordInput
                  label="Password"
                  name="password"
                  placeholder="At least 8 characters"
                />
                <Select
                  label="Workspace"
                  name="workspace"
                  options={[
                    { label: 'Product team', value: 'product' },
                    { label: 'Design studio', value: 'design' },
                    { label: 'Marketing crew', value: 'marketing' },
                  ]}
                  placeholder="Choose a workspace"
                />
                <TextInput
                  error="Please use a work email address."
                  label="Email with validation"
                  name="email"
                  placeholder="you@company.com"
                  type="email"
                />
                <div className="showcase-form-wide">
                  <Textarea
                    label="A few details"
                    name="details"
                    placeholder="What would you like to work on?"
                    rows={3}
                  />
                </div>
                <div className="showcase-form-wide showcase-form-footer">
                  <Checkbox
                    defaultChecked
                    label="Send me a little note when the team makes progress"
                    name="updates"
                  />
                  <Button type="submit">Save project details</Button>
                </div>
                {formMessage ? (
                  <p aria-live="polite" className="showcase-form-message">
                    {formMessage}
                  </p>
                ) : null}
              </form>
            </div>
          </section>

          <section aria-labelledby="menus-heading" className="showcase-section">
            <SectionHeading
              id="menus-heading"
              note="Every action works with a pointer or a keyboard."
            >
              Menus, dialogs & hints
            </SectionHeading>
            <div className="showcase-panel showcase-interaction-panel">
              <div className="showcase-interaction-item">
                <p className="showcase-panel-label">Dropdown menu</p>
                <DropdownMenu items={menuItems} label="Project actions" />
                <span className="showcase-help">Use ↑ and ↓ to move, Esc to close.</span>
              </div>
              <div className="showcase-interaction-item">
                <p className="showcase-panel-label">Modal & confirmation</p>
                <div className="showcase-row">
                  <Button onClick={() => setModalOpen(true)} variant="outline">
                    Open details
                  </Button>
                  <Button onClick={() => setConfirmOpen(true)} variant="destructive">
                    Remove item
                  </Button>
                </div>
                <Modal onOpenChange={setModalOpen} open={modalOpen} title="A little more detail">
                  <p className="ui-dialog-description">
                    Keep project conversations, decisions, and next steps all in one easy-to-find
                    place.
                  </p>
                  <div className="ui-dialog-actions">
                    <Button onClick={() => setModalOpen(false)}>Sounds good</Button>
                  </div>
                </Modal>
                <ConfirmDialog
                  description="This only removes the sample project from this view. Your team’s work stays safe."
                  onConfirm={() => notify('info', 'The sample project was removed from this view.')}
                  onOpenChange={setConfirmOpen}
                  open={confirmOpen}
                />
              </div>
              <div className="showcase-interaction-item">
                <p className="showcase-panel-label">Tooltip</p>
                <Tooltip label="A little extra context, right when you need it.">
                  <Button variant="text">Focus or hover for a hint</Button>
                </Tooltip>
              </div>
              <div className="showcase-interaction-item">
                <p className="showcase-panel-label">Toast notifications</p>
                <div className="showcase-row showcase-toast-buttons">
                  <Button
                    onClick={() => notify('success', 'All changes are safely in place.')}
                    variant="secondary"
                  >
                    Success
                  </Button>
                  <Button
                    onClick={() => notify('error', 'That didn’t work. Give it another try.')}
                    variant="outline"
                  >
                    Error
                  </Button>
                  <Button
                    onClick={() => notify('info', 'Your team has 2 new updates.')}
                    variant="text"
                  >
                    Info
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="tabs-heading" className="showcase-section">
            <SectionHeading id="tabs-heading" note="A familiar way to move between related views.">
              Tabs
            </SectionHeading>
            <div className="showcase-panel">
              <Tabs
                items={[
                  {
                    content: (
                      <p className="showcase-tab-copy">
                        A clear plan gives good ideas somewhere to go.
                      </p>
                    ),
                    id: 'plan',
                    label: 'Plan',
                  },
                  {
                    content: (
                      <p className="showcase-tab-copy">
                        Small steps add up. You’re right on track.
                      </p>
                    ),
                    id: 'progress',
                    label: 'Progress',
                  },
                  {
                    content: (
                      <p className="showcase-tab-copy">
                        Better work is a team sport. See who’s in.
                      </p>
                    ),
                    id: 'team',
                    label: 'Team',
                  },
                ]}
                label="Project sections"
              />
            </div>
          </section>

          <section aria-labelledby="identity-heading" className="showcase-section">
            <SectionHeading
              id="identity-heading"
              note="A friendly glance at the people and priorities behind the work."
            >
              People & labels
            </SectionHeading>
            <div className="showcase-panel showcase-identity-panel">
              <div className="showcase-identity-item">
                <p className="showcase-panel-label">Avatars</p>
                <div className="showcase-row showcase-avatar-row">
                  <Avatar name="Maya Chen" />
                  <Avatar name="Omar Hassan" className="ui-avatar--lilac" />
                  <Avatar name="Priya Patel" className="ui-avatar--peach" />
                  <AvatarStack
                    names={['Maya Chen', 'Omar Hassan', 'Priya Patel', 'Leo Williams']}
                  />
                </div>
              </div>
              <div className="showcase-identity-item">
                <p className="showcase-panel-label">Badges & labels</p>
                <div className="showcase-row showcase-badge-row">
                  <Badge tone="blue">In progress</Badge>
                  <Badge tone="purple">Creative</Badge>
                  <Badge tone="mint">Ready</Badge>
                  <Badge tone="peach">Needs a look</Badge>
                  <Badge tone="success">On track</Badge>
                  <Badge tone="warning">Due soon</Badge>
                  <Badge tone="danger">Blocked</Badge>
                  <Badge>Backlog</Badge>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="states-heading" className="showcase-section">
            <SectionHeading
              id="states-heading"
              note="Useful feedback for the in-between moments, too."
            >
              Loading & empty states
            </SectionHeading>
            <div className="showcase-panel showcase-state-grid">
              <div
                aria-busy="true"
                aria-label="Loading project preview"
                className="showcase-loading-example"
                role="status"
              >
                <p className="showcase-panel-label">Loading preview</p>
                <div className="showcase-skeleton-card">
                  <Skeleton className="showcase-skeleton-title" />
                  <Skeleton className="showcase-skeleton-copy" />
                  <Skeleton className="showcase-skeleton-copy showcase-skeleton-copy--short" />
                  <div className="showcase-skeleton-bottom">
                    <Skeleton shape="circle" />
                    <Skeleton shape="circle" />
                    <Skeleton shape="line" className="showcase-skeleton-label" />
                  </div>
                </div>
              </div>
              <EmptyState
                action={
                  <Button onClick={() => notify('success', 'Your new board is ready to shape.')}>
                    Create a board
                  </Button>
                }
                description="Start with a board for the ideas your team wants to move forward."
                title="A fresh space awaits"
              />
              <ErrorState
                description="We couldn’t load this sample just now. Your work is safe — try again in a moment."
                onRetry={() => notify('success', 'The preview is back in a good place.')}
              />
            </div>
          </section>

          <section
            aria-labelledby="layout-heading"
            className="showcase-section showcase-layout-section"
          >
            <SectionHeading
              id="layout-heading"
              note="A reusable title and a comfortable reading width, ready for any feature."
            >
              Page layout
            </SectionHeading>
            <div className="showcase-layout-preview">
              <PageHeader
                actions={<Button size="small">New task</Button>}
                headingLevel={2}
                description="Keep the next step visible, with just enough context to get moving."
                eyebrow="Your workspace"
                title="A page header, ready to go"
              />
              <div className="showcase-layout-placeholder">
                <span className="showcase-placeholder-dot" />
                Your feature content goes here
              </div>
            </div>
          </section>

          <section className="showcase-quick-tip">
            <div aria-hidden="true" className="showcase-tip-spark">
              ✳
            </div>
            <div>
              <p className="ui-eyebrow">A note for future makers</p>
              <h2 id="quick-tip-heading">Use the pieces. Keep the feeling.</h2>
              <p>
                Start with these shared components and tokens; compose a new pattern only when the
                work truly needs one.
              </p>
            </div>
            <Badge tone="purple">Made to reuse</Badge>
          </section>
        </ContentContainer>
      </main>

      <footer className="showcase-footer">
        <span>Made for good work, together.</span>
        <span>
          Boardly design foundations <span aria-hidden="true">·</span> 2026
        </span>
      </footer>
    </div>
  );
}
