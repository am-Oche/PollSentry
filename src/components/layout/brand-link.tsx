import { Link } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'

export function BrandLink({ to = '/' }: { to?: '/' | '/home' }) {
  return (
    <Link
      to={to}
      className='inline-flex min-h-12 min-w-12 shrink-0 items-center gap-1.5 rounded-full text-base font-bold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:gap-2 sm:text-lg'
    >
      {/* Very narrow phones keep the name and drop the picture */}
      <span className='hidden size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground min-[380px]:flex sm:size-9'>
        <ShieldCheck aria-hidden className='size-5' />
      </span>
      PollSentry
    </Link>
  )
}
