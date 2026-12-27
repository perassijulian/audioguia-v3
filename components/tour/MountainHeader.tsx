export function MountainHeader({ children }: { children: React.ReactNode }) {
  return (
    <header className="bg-channel text-surface">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-2 px-4 pt-4">{children}</div>
      <svg
        aria-hidden="true"
        viewBox="0 0 400 64"
        preserveAspectRatio="none"
        className="mt-3 -mb-px block h-16 w-full"
      >
        <path
          className="fill-surface/30"
          d="M0 64V40l38-22 24 14 40-28 30 26 26-12 44 30 36-34 22 12 34-24 40 36 28-16 38 20v22z"
        />
        <path
          className="fill-background"
          d="M0 64V54l46-16 34 12 44-24 38 22 50-14 42 18 46-26 36 20 30-8 34 14v12z"
        />
      </svg>
    </header>
  );
}
