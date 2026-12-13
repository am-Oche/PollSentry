export function SkipToMain() {
  return (
    <a
      className={`fixed inset-s-4 top-0 z-999 inline-flex min-h-12 -translate-y-52 items-center rounded-full bg-primary px-5 text-sm font-medium whitespace-nowrap text-primary-foreground opacity-95 shadow-sm transition hover:bg-primary/90 focus:translate-y-3 focus:transform focus-visible:ring-1 focus-visible:ring-ring`}
      href='#content'
    >
      Skip to Main
    </a>
  )
}
