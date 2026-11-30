'use client';

import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { BoardlyMark } from '@/components/boardly-mark';
import type { ONBOARDING_STEPS } from '@/lib/onboarding';

type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]['id'];
type InboxTask = { id: number; title: string };

const initialInboxTasks: InboxTask[] = [{ id: 0, title: 'Review the launch plan' }];
const boardLists = [
  { id: 'todo', title: 'To Do', tasks: ['Draft project outline', 'Gather team ideas'] },
  { id: 'progress', title: 'In Progress', tasks: ['Share a first sketch'] },
  { id: 'done', title: 'Done', tasks: ['Choose a project name'] },
] as const;

export function OnboardingTutorialPreview({
  stepId,
  completed,
}: {
  stepId: OnboardingStepId;
  completed: boolean;
}) {
  const [inboxTasks, setInboxTasks] = useState(initialInboxTasks);
  const [newTask, setNewTask] = useState('');
  const [cardMoved, setCardMoved] = useState(false);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [lastAddedTask, setLastAddedTask] = useState('');
  const nextTaskId = useRef(1);

  function addInboxTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();

    if (!title) {
      return;
    }

    setInboxTasks((tasks) => [...tasks, { id: nextTaskId.current, title }]);
    nextTaskId.current += 1;
    setLastAddedTask(title);
    setNewTask('');
  }

  function dropSampleCard(event: DragEvent<HTMLElement>) {
    event.preventDefault();

    if (event.dataTransfer.getData('text/plain') === 'draft-outline') {
      setCardMoved(true);
    }

    setDraggedCardId(null);
  }

  return (
    <aside aria-label="Interactive tutorial example" className="onboarding-visual">
      {stepId === 'welcome' ? (
        <section aria-label="A preview of work taking shape" className="tutorial-welcome">
          <div className="tutorial-welcome-brand">
            <BoardlyMark />
            <span>Ideas, meet their place.</span>
          </div>
          <div className="tutorial-welcome-stack" aria-hidden="true">
            <div className="tutorial-welcome-card tutorial-welcome-card--blue">
              <span>Capture a thought</span>
              <i />
            </div>
            <div className="tutorial-welcome-card tutorial-welcome-card--peach">
              <span>Find your next step</span>
              <i />
            </div>
            <div className="tutorial-welcome-card tutorial-welcome-card--mint">
              <span>Make it happen</span>
              <i />
            </div>
          </div>
          <p className="tutorial-welcome-note">A little more room to think.</p>
        </section>
      ) : null}

      {stepId === 'inbox' ? (
        <section aria-labelledby="tutorial-inbox-title" className="tutorial-inbox">
          <div className="tutorial-preview-heading">
            <div>
              <p className="tutorial-preview-kicker">Your workspace</p>
              <h2 id="tutorial-inbox-title">Inbox</h2>
            </div>
            <span className="tutorial-sample-label">Tutorial sample</span>
          </div>
          <p className="tutorial-preview-copy">A safe spot for ideas before they find a board.</p>
          <ul aria-label="Example inbox tasks" className="tutorial-inbox-list">
            {inboxTasks.map((task, index) => (
              <li className="tutorial-inbox-task" key={task.id}>
                <span aria-hidden="true" className="tutorial-task-check" />
                <span className="tutorial-inbox-task-title">{task.title}</span>
                {index === 0 ? <span className="tutorial-example-label">Example</span> : null}
              </li>
            ))}
          </ul>
          <form className="tutorial-quick-add" onSubmit={addInboxTask}>
            <label className="sr-only" htmlFor="tutorial-task-input">
              Add a sample task
            </label>
            <input
              autoComplete="off"
              id="tutorial-task-input"
              maxLength={120}
              onChange={(event) => setNewTask(event.currentTarget.value)}
              placeholder="Add a task to try it out"
              value={newTask}
            />
            <button className="tutorial-add-button" disabled={!newTask.trim()} type="submit">
              Add task
            </button>
          </form>
          <p aria-live="polite" className="sr-only">
            {lastAddedTask ? `${lastAddedTask} was added to the Inbox.` : ''}
          </p>
        </section>
      ) : null}

      {stepId === 'organize' || stepId === 'move' ? (
        <section aria-labelledby="tutorial-board-title" className="tutorial-board">
          <div className="tutorial-preview-heading">
            <div>
              <p className="tutorial-preview-kicker">Sample board</p>
              <h2 id="tutorial-board-title">Let’s Get Organized</h2>
            </div>
            <span aria-hidden="true" className="tutorial-board-menu">
              ···
            </span>
          </div>
          <div aria-label="Sample board lists" className="tutorial-board-lists" role="group">
            {boardLists.map((list) => {
              const isProgressList = list.id === 'progress';
              const taskTitles =
                list.id === 'todo' && cardMoved
                  ? list.tasks.filter((task) => task !== 'Draft project outline')
                  : list.id === 'progress' && cardMoved
                    ? ['Draft project outline', ...list.tasks]
                    : list.tasks;

              return (
                <section
                  aria-labelledby={`tutorial-list-${list.id}`}
                  className="tutorial-board-list"
                  data-drop-target={draggedCardId && isProgressList ? 'true' : undefined}
                  key={list.id}
                  onDragOver={
                    stepId === 'move' && isProgressList
                      ? (event) => event.preventDefault()
                      : undefined
                  }
                  onDrop={stepId === 'move' && isProgressList ? dropSampleCard : undefined}
                >
                  <div className="tutorial-board-list-heading">
                    <h3 id={`tutorial-list-${list.id}`}>{list.title}</h3>
                    <span>{taskTitles.length}</span>
                  </div>
                  {stepId === 'move' && isProgressList && draggedCardId ? (
                    <p className="tutorial-drop-hint">Drop the card here</p>
                  ) : null}
                  <div className="tutorial-board-cards">
                    {taskTitles.map((title) => {
                      const isSampleCard = title === 'Draft project outline';

                      return (
                        <article
                          className="tutorial-board-card"
                          draggable={stepId === 'move' && isSampleCard && !cardMoved}
                          key={title}
                          onDragEnd={() => setDraggedCardId(null)}
                          onDragStart={(event) => {
                            if (stepId === 'move' && isSampleCard) {
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', 'draft-outline');
                              setDraggedCardId('draft-outline');
                            }
                          }}
                        >
                          <span>{title}</span>
                          {stepId === 'move' && isSampleCard ? (
                            <button
                              aria-label={
                                cardMoved
                                  ? 'Move draft project outline back to To Do'
                                  : 'Move draft project outline to In Progress'
                              }
                              className="tutorial-card-move"
                              onClick={() => setCardMoved((moved) => !moved)}
                              type="button"
                            >
                              {cardMoved ? 'Move back' : 'Move to In Progress'}
                            </button>
                          ) : null}
                        </article>
                      );
                    })}
                    {list.id === 'todo' && cardMoved ? (
                      <p className="tutorial-board-empty">All caught up in this list.</p>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </div>
          {stepId === 'move' ? (
            <p aria-live="polite" className="tutorial-board-feedback">
              {cardMoved
                ? 'Nice move — your card is now In Progress.'
                : 'Try dragging the card or use its move button.'}
            </p>
          ) : (
            <p className="tutorial-board-caption">
              Lists show each stage, from the first idea to the finished work.
            </p>
          )}
        </section>
      ) : null}

      {stepId === 'celebration' ? (
        <section
          aria-label="Tutorial celebration"
          className="tutorial-celebration"
          data-completed={completed}
        >
          {completed ? (
            <div aria-hidden="true" className="tutorial-confetti">
              {Array.from({ length: 14 }, (_, index) => (
                <span key={index} />
              ))}
            </div>
          ) : null}
          <span aria-hidden="true" className="tutorial-celebration-mark">
            ✓
          </span>
          <p className="tutorial-preview-kicker">{completed ? 'Nicely done' : 'One last step'}</p>
          <h2>
            {completed ? 'Look at you, getting organized.' : 'Ready to make room for good work?'}
          </h2>
          <p>
            {completed
              ? 'You’ve got the flow: capture, organize, and keep moving.'
              : 'Finish the walkthrough and your workspace is ready.'}
          </p>
        </section>
      ) : null}
    </aside>
  );
}
