import { Link } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'

export function BrandLink({ to = '/' }: { to?: '/' | '/home' }) {
  return (
    <Link
      to={to}
      aria-label='PollSentry'
      className='inline-flex min-h-12 min-w-12 shrink-0 items-center gap-2 rounded-lg text-lg font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
    >
      <ShieldCheck aria-hidden className='size-6 text-brand' />
      {/* Very narrow phones keep only the shield */}
      <span className='max-[359px]:hidden'>PollSentry</span>
    </Link>
  )
}
