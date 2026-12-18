import { useRef, useState } from 'react'
import {
  getAvailablePictogramLanguages,
  PICKER_UI_STRINGS,
  PICTOGRAM_CATEGORIES,
  SEVERITY_SCALE,
  type PickerLang,
} from '@/data/pictograms'
import { Check } from 'lucide-react'
import type { ProblemCategory, Severity } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { CATEGORY_TINT, CategoryIcon } from '@/components/category-icon'
import { LanguageSelect } from '@/components/language-select'

const CHOICE =
  'rounded-lg border text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
const choiceLook = (on: boolean) =>
  on
    ? 'border-primary bg-secondary text-secondary-foreground shadow-[inset_0_0_0_1px_var(--primary)]'
    : 'border-input bg-card hover:bg-accent'

interface ReportProblemStepProps {
  category: ProblemCategory | null
  severity: Severity | null
  onCategory: (category: ProblemCategory) => void
  onSeverity: (severity: Severity) => void
  /** After the picture, bring the second question into view */
  showNext?: boolean
}

/** Pictures with words in 5 languages. Nothing is chosen for the person. */
export function ReportProblemStep({
  category,
  severity,
  onCategory,
  onSeverity,
  showNext = true,
}: ReportProblemStepProps) {
  const { lang } = useLanguage()
  const severityRef = useRef<HTMLDivElement | null>(null)
  // A language with any missing word is not in this list
  const langs = getAvailablePictogramLanguages()
  const [chosenLang, setChosenLang] = useState<PickerLang | null>(null)
  const pickerLang =
    chosenLang ?? (langs.includes(lang) ? lang : (langs[0] ?? 'en'))
  const ui = PICKER_UI_STRINGS[pickerLang] ?? PICKER_UI_STRINGS.en!

  return (
    <div lang={pickerLang} className='space-y-8'>
      <div className='space-y-4'>
        <div data-tour-keeps-playing className='max-w-xs space-y-2'>
          <LanguageSelect
            label={ui.pickerLabel}
            testId='pictogram-lang'
            value={pickerLang}
            onChange={setChosenLang}
            options={langs.map((code) => ({
              value: code,
              label: PICKER_UI_STRINGS[code]!.label,
            }))}
          />
          <p className='text-sm text-muted-foreground'>{ui.draftNote}</p>
        </div>
        <p>{ui.categoryHint}</p>
        <div
          role='group'
          aria-label={ui.categoryHeading}
          className='grid grid-cols-2 gap-2 sm:grid-cols-3'
        >
          {PICTOGRAM_CATEGORIES.map((item) => {
            const words = item.translations[pickerLang]
            if (!words) return null
            const selected = category === item.category
            return (
              <button
                key={item.category}
                type='button'
                data-testid={`pictogram-${item.category}`}
                aria-pressed={selected}
                onClick={() => {
                  onCategory(item.category)
                  if (showNext && !severity) {
                    const still = matchMedia('(prefers-reduced-motion: reduce)')
                    severityRef.current?.scrollIntoView({
                      behavior: still.matches ? 'auto' : 'smooth',
                      block: 'nearest',
                    })
                  }
                }}
                className={cn(
                  CHOICE,
                  choiceLook(selected),
                  'relative flex min-h-28 flex-col items-start gap-2 p-3'
                )}
              >
                <span
                  className={cn(
                    'flex size-10 items-center justify-center rounded-lg',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : CATEGORY_TINT[item.category]
                  )}
                >
                  <CategoryIcon category={item.category} className='size-6' />
                </span>
                {selected && (
                  <Check aria-hidden className='absolute end-3 top-3 size-5' />
                )}
                <span>
                  <span className='block leading-snug font-semibold'>
                    {words.shortLabel}
                  </span>
                  <span
                    className={cn(
                      'mt-1 block text-sm',
                      !selected && 'text-muted-foreground'
                    )}
                  >
                    {words.hint}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* The margin keeps it clear of the bar with Back and Next */}
      <div ref={severityRef} className='scroll-mb-28 space-y-3'>
        <h3 className='text-lg font-bold'>{ui.severityHeading}</h3>
        <div
          role='group'
          aria-label={ui.severityHeading}
          className='grid grid-cols-2 gap-2 sm:grid-cols-4'
        >
          {SEVERITY_SCALE.map((item) => {
            const word = item.translations[pickerLang]
            if (!word) return null
            const selected = severity === item.severity
            return (
              <button
                key={item.severity}
                type='button'
                data-testid={`severity-${item.severity}`}
                aria-pressed={selected}
                onClick={() => onSeverity(item.severity)}
                className={cn(
                  CHOICE,
                  choiceLook(selected),
                  'flex min-h-14 items-center justify-between gap-2 px-3 py-2 font-semibold'
                )}
              >
                {word}
                <span aria-hidden className='flex shrink-0 items-end gap-0.5'>
                  {[1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      style={{ height: 4 + bar * 4 }}
                      className={cn(
                        'w-1.5 rounded-xs bg-current',
                        bar > item.level && 'opacity-25'
                      )}
                    />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
