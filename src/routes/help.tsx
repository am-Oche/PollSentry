import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  getAvailableHelpLanguages,
  HELP_PAGE_STRINGS,
  VOTER_HELP_ITEMS,
  type HelpLang,
} from '@/data/voter-help'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { ElectionChecklist } from '@/components/election-checklist'
import { LanguageSelect } from '@/components/language-select'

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
    <div lang={helpLang} className='mx-auto max-w-3xl space-y-8'>
      <header className='space-y-4'>
        <div>
          <h1
            data-testid='help-page-title'
            className='text-2xl text-display font-bold text-balance'
          >
            {pageStrings.title}
          </h1>
          <p className='mt-1 text-muted-foreground'>{pageStrings.subtitle}</p>
        </div>
        {/* 5 languages, Pidgin default */}
        <div data-tour-keeps-playing className='max-w-xs space-y-2'>
          <LanguageSelect
            label={pageStrings.pickerLabel}
            testId='help-lang'
            value={helpLang}
            onChange={setHelpLang}
            options={availableLangs.map((code) => ({
              value: code,
              label: HELP_PAGE_STRINGS[code].label,
            }))}
          />
          <p className='text-sm text-muted-foreground'>
            {pageStrings.draftNote}
          </p>
        </div>
      </header>

      <ElectionChecklist lang={helpLang} />

      {/* Questions: tap one to read the answer */}
      <section
        id='questions'
        className='scroll-mt-28 border-t pt-8'
        aria-label={pageStrings.title}
      >
        <p className='mb-3 text-muted-foreground'>{pageStrings.tapHint}</p>
        <div className='divide-y border-y'>
          {VOTER_HELP_ITEMS.map((item) => {
            const entry = item.translations[helpLang]
            if (!entry) return null
            const isOpen = openId === item.id
            const panelId = `help-panel-${item.id}`

            return (
              <div key={item.id}>
                <button
                  type='button'
                  data-testid={`help-question-${item.id}`}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleQuestion(item.id)}
                  className='flex min-h-14 w-full items-center justify-between gap-3 py-3.5 text-start font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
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
                    className='max-w-[65ch] pb-5 leading-relaxed'
                  >
                    {entry.answer}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
