import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ChevronDown, HelpCircle, Languages } from 'lucide-react'
import {
  getAvailableHelpLanguages,
  HELP_PAGE_STRINGS,
  VOTER_HELP_ITEMS,
  type HelpLang,
} from '@/data/voter-help'
import { cn } from '@/lib/utils'
import { ElectionChecklist } from '@/components/election-checklist'
import { Badge } from '@/components/ui/badge'

export const Route = createFileRoute('/help')({
  component: VoterHelpScreen,
})

function VoterHelpScreen() {
  const availableLangs = getAvailableHelpLanguages()
  const [helpLang, setHelpLang] = useState<HelpLang>(() =>
    availableLangs.includes('pcm') ? 'pcm' : (availableLangs[0] ?? 'en')
  )
  const [openId, setOpenId] = useState<string | null>(null)

  const pageStrings = HELP_PAGE_STRINGS[helpLang]

  function toggleQuestion(id: string) {
    setOpenId((prev) => (prev === id ? null : id))
  }

  return (
    <div className='mx-auto max-w-3xl space-y-5 pb-8'>
      <header className='space-y-2 rounded-xl border-2 border-slate-300 bg-white p-4 text-slate-950 shadow-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 sm:p-6'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300'>
            <HelpCircle className='size-5 shrink-0' />
            <span>PollSentry</span>
          </div>
          <Badge
            variant='outline'
            className='border-slate-400 text-xs font-semibold text-slate-800 dark:border-slate-600 dark:text-slate-200'
          >
            {pageStrings.label}
          </Badge>
        </div>

        <h1
          data-testid='help-page-title'
          className='text-2xl font-bold tracking-tight sm:text-3xl'
        >
          {pageStrings.title}
        </h1>
        <p className='text-base leading-relaxed text-slate-800 dark:text-slate-200'>
          {pageStrings.subtitle}
        </p>
      </header>

      {/* 5-language picker — Pidgin default, high-contrast 48px+ tap targets */}
      <section
        aria-label={pageStrings.pickerLabel}
        className='space-y-2 rounded-xl border-2 border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-950'
      >
        <div className='flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-slate-50'>
          <Languages className='size-4 shrink-0' />
          <span>{pageStrings.pickerLabel}</span>
        </div>

        <div className='flex flex-wrap gap-2'>
          {availableLangs.map((code) => {
            const active = helpLang === code
            return (
              <button
                key={code}
                type='button'
                data-testid={`help-lang-${code}`}
                aria-pressed={active}
                onClick={() => setHelpLang(code)}
                className={cn(
                  'min-h-12 cursor-pointer rounded-lg border-2 px-4 py-2 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none dark:focus-visible:ring-white',
                  active
                    ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                    : 'border-slate-400 bg-slate-50 text-slate-950 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50 dark:hover:bg-slate-800'
                )}
              >
                {HELP_PAGE_STRINGS[code].label}
              </button>
            )
          })}
        </div>

        <p className='text-xs font-medium text-slate-700 dark:text-slate-300'>
          {pageStrings.draftNote}
        </p>
      </section>

      <ElectionChecklist lang={helpLang} />

      <p className='px-1 text-sm font-medium text-slate-800 dark:text-slate-200'>
        {pageStrings.tapHint}
      </p>

      {/* Accordion Q&A cards — >=48px touch targets, sunlight-readable high contrast */}
      <section className='space-y-3' aria-label={pageStrings.title}>
        {VOTER_HELP_ITEMS.map((item) => {
          const entry = item.translations[helpLang]
          if (!entry) return null
          const isOpen = openId === item.id
          const panelId = `help-panel-${item.id}`

          return (
            <div
              key={item.id}
              className={cn(
                'overflow-hidden rounded-xl border-2 transition-colors',
                isOpen
                  ? 'border-slate-950 bg-white dark:border-slate-200 dark:bg-slate-950'
                  : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950'
              )}
            >
              <button
                type='button'
                data-testid={`help-question-${item.id}`}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleQuestion(item.id)}
                className='flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left text-base font-bold text-slate-950 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none dark:text-slate-50 dark:hover:bg-slate-900 dark:focus-visible:ring-white sm:px-5'
              >
                <span className='leading-snug'>{entry.question}</span>
                <ChevronDown
                  aria-hidden='true'
                  className={cn(
                    'size-5 shrink-0 text-slate-900 transition-transform duration-150 dark:text-slate-100',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  data-testid={`help-answer-${item.id}`}
                  className='border-t-2 border-slate-200 bg-slate-50 px-4 py-4 text-base leading-relaxed font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100 sm:px-5'
                >
                  {entry.answer}
                </div>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}
