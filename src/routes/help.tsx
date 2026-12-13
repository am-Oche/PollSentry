import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  getAvailableHelpLanguages,
  HELP_PAGE_STRINGS,
  VOTER_HELP_ITEMS,
  type HelpLang,
} from '@/data/voter-help'
import { ChevronDown, Languages } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { ElectionChecklist } from '@/components/election-checklist'
import { PillPicker } from '@/components/pill-picker'

export const Route = createFileRoute('/help')({
  component: VoterHelpScreen,
})

function VoterHelpScreen() {
  const availableLangs = getAvailableHelpLanguages()
  // Follows the app language until the person taps another one
  const { lang } = useLanguage()
  const [chosenLang, setHelpLang] = useState<HelpLang | null>(null)
  const helpLang =
    chosenLang ??
    (availableLangs.includes(lang) ? lang : (availableLangs[0] ?? 'en'))
  const [openId, setOpenId] = useState<string | null>(null)

  const pageStrings = HELP_PAGE_STRINGS[helpLang]

  function toggleQuestion(id: string) {
    setOpenId((prev) => (prev === id ? null : id))
  }

  return (
    <div lang={helpLang} className='mx-auto max-w-3xl space-y-6'>
      <header>
        <h1
          data-testid='help-page-title'
          className='text-3xl text-display font-bold text-balance sm:text-4xl'
        >
          {pageStrings.title}
        </h1>
        <p className='mt-1 text-muted-foreground'>{pageStrings.subtitle}</p>
      </header>

      {/* 5-language picker, Pidgin default */}
      <section aria-label={pageStrings.pickerLabel} className='space-y-2'>
        <div className='flex items-center gap-2 text-sm font-semibold'>
          <Languages aria-hidden className='size-4 shrink-0 text-brand' />
          <span>{pageStrings.pickerLabel}</span>
        </div>
        <PillPicker
          label={pageStrings.pickerLabel}
          testId='help-lang'
          value={helpLang}
          onChange={setHelpLang}
          options={availableLangs.map((code) => ({
            value: code,
            label: HELP_PAGE_STRINGS[code].label,
          }))}
        />
        <p className='text-xs text-muted-foreground'>{pageStrings.draftNote}</p>
      </section>

      <ElectionChecklist lang={helpLang} />

      {/* Accordion Q&A cards — >=48px touch targets, sunlight-readable high contrast */}
      <section
        id='questions'
        className='scroll-mt-40 space-y-3'
        aria-label={pageStrings.title}
      >
        <p className='text-muted-foreground'>{pageStrings.tapHint}</p>
        {VOTER_HELP_ITEMS.map((item) => {
          const entry = item.translations[helpLang]
          if (!entry) return null
          const isOpen = openId === item.id
          const panelId = `help-panel-${item.id}`

          return (
            <div
              key={item.id}
              className={cn(
                'overflow-hidden rounded-3xl border glass bg-card transition-colors',
                isOpen && 'border-primary'
              )}
            >
              <button
                type='button'
                data-testid={`help-question-${item.id}`}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleQuestion(item.id)}
                className='flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-base font-semibold outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset sm:px-5'
              >
                <span className='leading-snug'>{entry.question}</span>
                <ChevronDown
                  aria-hidden='true'
                  className={cn(
                    'size-5 shrink-0 transition-transform duration-150',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  data-testid={`help-answer-${item.id}`}
                  className='border-t px-4 py-4 text-base leading-relaxed sm:px-5'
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
