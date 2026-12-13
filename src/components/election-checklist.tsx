import { useState } from 'react'
import {
  CHECKLIST_ITEMS,
  CHECKLIST_PHASES,
  CHECKLIST_STRINGS,
  type ChecklistRole,
} from '@/data/election-checklist'
import { type HelpLang } from '@/data/voter-help'
import { ListChecks } from 'lucide-react'
import { cn } from '@/lib/utils'

// Only the ids of ticked items are stored, and only on this device.
const STORAGE_KEY = 'pollsentry_checklist_v1'

function loadTicks(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved)
      ? saved.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

function saveTicks(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage blocked: ticks still work until the page closes
  }
}

export function ElectionChecklist({ lang }: { lang: HelpLang }) {
  const [role, setRole] = useState<ChecklistRole>('voter')
  const [ticks, setTicks] = useState(loadTicks)

  const s = (key: keyof typeof CHECKLIST_STRINGS) =>
    CHECKLIST_STRINGS[key][lang]
  const phases = CHECKLIST_ITEMS[role]
  const ids = CHECKLIST_PHASES.flatMap((phase) =>
    phases[phase].map((item) => item.id)
  )
  const doneCount = ids.filter((id) => ticks.includes(id)).length

  function update(next: string[]) {
    setTicks(next)
    saveTicks(next)
  }

  function toggle(id: string) {
    update(ticks.includes(id) ? ticks.filter((x) => x !== id) : [...ticks, id])
  }

  return (
    <section
      id='checklist'
      data-testid='election-checklist'
      aria-labelledby='checklist-title'
      className='scroll-mt-20 space-y-4 rounded-xl border-2 border-slate-300 bg-white p-4 text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50'
    >
      <div className='space-y-1'>
        <h2
          id='checklist-title'
          className='flex items-center gap-2 text-xl font-bold'
        >
          <ListChecks className='size-5 shrink-0' />
          {s('title')}
        </h2>
        <p className='text-sm'>{s('saved')}</p>
        <p className='text-xs font-semibold'>{s('draft')}</p>
      </div>

      <div
        role='group'
        aria-label={s('role')}
        className='grid grid-cols-2 gap-2'
      >
        {(['voter', 'observer'] as const).map((option) => (
          <button
            key={option}
            type='button'
            data-testid={`checklist-role-${option}`}
            aria-pressed={role === option}
            onClick={() => setRole(option)}
            className={cn(
              'min-h-12 cursor-pointer rounded-lg border-2 px-3 py-2 text-sm font-bold focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none dark:focus-visible:ring-white',
              role === option
                ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                : 'border-slate-400 bg-slate-50 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800'
            )}
          >
            {s(option)}
          </button>
        ))}
      </div>

      <div className='space-y-1'>
        <p
          data-testid='checklist-progress'
          aria-live='polite'
          className='text-sm font-bold'
        >
          {s('done')}: {doneCount}/{ids.length}
        </p>
        <progress
          aria-label={s('done')}
          value={doneCount}
          max={ids.length}
          className='h-2 w-full accent-emerald-700'
        />
      </div>

      {CHECKLIST_PHASES.map((phase) => (
        <fieldset key={phase} className='space-y-2'>
          <legend className='mb-2 text-base font-bold'>{s(phase)}</legend>
          {phases[phase].map((item) => (
            <label
              key={item.id}
              data-testid={`checklist-item-${item.id}`}
              className='flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 border-slate-300 px-3 py-2 text-base font-medium has-checked:border-emerald-700 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-slate-950 dark:border-slate-700 dark:has-checked:bg-emerald-950/40 dark:has-focus-visible:ring-white'
            >
              <input
                type='checkbox'
                checked={ticks.includes(item.id)}
                onChange={() => toggle(item.id)}
                className='size-6 shrink-0 accent-emerald-700'
              />
              <span>{item.text[lang]}</span>
            </label>
          ))}
        </fieldset>
      ))}

      <button
        type='button'
        data-testid='checklist-clear'
        disabled={doneCount === 0}
        onClick={() => update(ticks.filter((id) => !ids.includes(id)))}
        className='min-h-12 w-full cursor-pointer rounded-lg border-2 border-slate-400 px-4 text-sm font-bold hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-900'
      >
        {s('clear')}
      </button>
    </section>
  )
}
