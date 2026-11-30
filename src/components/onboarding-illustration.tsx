type OnboardingIllustrationProps = {
  variant: 'board' | 'focus';
};

const taskCards = [
  { label: 'Set the direction', state: 'Today', detail: 'Project planning' },
  { label: 'Sketch the first pass', state: 'In progress', detail: 'A good start' },
  { label: 'Share with your team', state: 'Up next', detail: 'When you’re ready' },
];

export function OnboardingIllustration({ variant }: OnboardingIllustrationProps) {
  return (
    <div
      aria-hidden="true"
      className={`onboarding-illustration onboarding-illustration--${variant}`}
    >
      {taskCards.map((card) => (
        <div className="onboarding-task-card" key={card.label}>
          <span className="onboarding-task-mark" />
          <span className="onboarding-task-copy">
            {card.label}
            <small>{card.detail}</small>
          </span>
          <span className="onboarding-task-state">{card.state}</span>
        </div>
      ))}
    </div>
  );
}
