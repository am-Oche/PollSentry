export function SkipToMain() {
  return (
    <a
      className={`fixed inset-s-4 top-0 z-999 inline-flex min-h-12 -translate-y-52 items-center rounded-lg bg-primary px-5 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-transform hover:bg-primary-hover focus:translate-y-3 focus:transform focus-visible:ring-1 focus-visible:ring-ring`}
      href='#content'
    >
      Skip to Main
    </a>
  )
}
