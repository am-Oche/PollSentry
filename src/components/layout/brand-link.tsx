import { Link } from '@tanstack/react-router'
import { Shield } from '@/components/layout/shield'

export function BrandLink({ to = '/' }: { to?: '/' | '/home' }) {
  return (
    <Link
      to={to}
      aria-label='PollSentry'
      className='inline-flex min-h-12 min-w-12 shrink-0 items-center gap-2 rounded-lg text-lg font-bold tracking-[-0.03em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
    >
      <Shield className='size-7 text-[#0b5d3b] dark:text-[#0e7a4c]' />
      {/* Very narrow phones keep only the shield */}
      <span className='max-[359px]:hidden'>PollSentry</span>
    </Link>
  )
}
