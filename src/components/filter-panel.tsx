import { SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useIsPhone } from '@/hooks/use-is-phone'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

interface FilterPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** On the button: "Filter", or what is chosen */
  label: string
  /** Something is filtered now */
  active: boolean
  className?: string
  children: React.ReactNode
}

/** One Filter button. Phone: a sheet from the bottom. Laptop: a small panel. */
export function FilterPanel({
  open,
  onOpenChange,
  title,
  label,
  active,
  className,
  children,
}: FilterPanelProps) {
  const { t } = useLanguage()
  const isPhone = useIsPhone()
  const button = (
    <Button
      type='button'
      variant='outline'
      data-testid='filter-button'
      className={cn('px-3', active && 'text-brand', className)}
    >
      <SlidersHorizontal className='size-5' />
      {label}
    </Button>
  )
  if (isPhone) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger asChild>{button}</SheetTrigger>
        <SheetContent side='bottom' className='max-h-[85svh] overflow-y-auto'>
          <div className='space-y-4 p-4'>
            <SheetTitle className='flex min-h-8 items-center pe-12 text-lg font-bold'>
              {title}
            </SheetTitle>
            <SheetDescription className='sr-only'>
              {t('Choose what you want to see.', 'Choose wetin you wan see.')}
            </SheetDescription>
            {children}
          </div>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align='end' aria-label={title} className='space-y-3'>
        <p className='font-bold'>{title}</p>
        {children}
      </PopoverContent>
    </Popover>
  )
}
