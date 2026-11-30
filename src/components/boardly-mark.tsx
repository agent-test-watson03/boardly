export function BoardlyMark() {
  return (
    <span aria-hidden="true" className="relative block size-9">
      <span className="bg-brand absolute top-2 left-0 size-5 rotate-[-12deg] rounded-[0.4rem]" />
      <span className="bg-coral absolute top-0 right-0 size-5 rotate-[10deg] rounded-[0.4rem]" />
      <span className="bg-sun absolute right-1 bottom-0 size-4 rounded-[0.35rem]" />
    </span>
  );
}
