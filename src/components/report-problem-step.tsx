import { useState } from 'react'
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
import { CategoryIcon } from '@/components/category-icon'
import { PillPicker } from '@/components/pill-picker'

const CHOICE =
  'ps-pick rounded-3xl border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
const choiceLook = (on: boolean) =>
  on
    ? 'border-primary bg-primary text-primary-foreground'
    : 'glass bg-card hover:bg-muted'

interface ReportProblemStepProps {
  category: ProblemCategory | null
  severity: Severity | null
  onCategory: (category: ProblemCategory) => void
  onSeverity: (severity: Severity) => void
}

/** Pictures with words in 5 languages. Nothing is chosen for the person. */
export function ReportProblemStep({
  category,
  severity,
  onCategory,
  onSeverity,
}: ReportProblemStepProps) {
  const { lang } = useLanguage()
  // A language with any missing word is not in this list
  const langs = getAvailablePictogramLanguages()
  const [chosenLang, setChosenLang] = useState<PickerLang | null>(null)
  const pickerLang =
    chosenLang ?? (langs.includes(lang) ? lang : (langs[0] ?? 'en'))
  const ui = PICKER_UI_STRINGS[pickerLang] ?? PICKER_UI_STRINGS.en!

  return (
    <div lang={pickerLang} className='space-y-7'>
      <div className='space-y-3'>
        <PillPicker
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
        <p>{ui.categoryHint}</p>
        <div
          role='group'
          aria-label={ui.categoryHeading}
          className='grid grid-cols-2 gap-3 sm:grid-cols-3'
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
                onClick={() => onCategory(item.category)}
                className={cn(
                  CHOICE,
                  choiceLook(selected),
                  'relative flex min-h-36 flex-col items-start gap-3 p-4'
                )}
              >
                <span aria-hidden className='ps-pick-icon'>
                  <CategoryIcon category={item.category} className='size-8' />
                </span>
                {selected && (
                  <Check
                    aria-hidden
                    className='absolute top-4 right-4 size-6'
                  />
                )}
                <span>
                  <span className='block leading-tight font-bold'>
                    {words.shortLabel}
                  </span>
                  <span
                    className={cn(
                      'mt-1 block text-sm leading-snug',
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

      <div className='space-y-3'>
        <h3 className='text-lg font-bold'>{ui.severityHeading}</h3>
        <div
          role='group'
          aria-label={ui.severityHeading}
          className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'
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
                  'flex min-h-16 items-center justify-between gap-2 px-4 py-3 font-semibold'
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
