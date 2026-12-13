import { useState } from 'react'
import {
  CHECKLIST_ITEMS,
  CHECKLIST_PHASES,
  CHECKLIST_STRINGS,
  type ChecklistRole,
} from '@/data/election-checklist'
import { type HelpLang } from '@/data/voter-help'
import { ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PillPicker } from '@/components/pill-picker'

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
      className='scroll-mt-20 space-y-5 rounded-3xl border glass bg-card p-4 sm:p-6'
    >
      <div className='space-y-1'>
        <h2
          id='checklist-title'
          className='flex items-center gap-2 text-2xl font-bold tracking-tight'
        >
          <ListChecks aria-hidden className='size-6 shrink-0 text-brand' />
          {s('title')}
        </h2>
        <p className='text-sm text-muted-foreground'>{s('saved')}</p>
        <p className='text-xs text-muted-foreground'>{s('draft')}</p>
      </div>

      <PillPicker
        label={s('role')}
        testId='checklist-role'
        value={role}
        onChange={setRole}
        options={[
          { value: 'voter', label: s('voter') },
          { value: 'observer', label: s('observer') },
        ]}
        className='grid grid-cols-2'
      />

      <div className='space-y-1'>
        <p
          data-testid='checklist-progress'
          aria-live='polite'
          className='text-base font-semibold tabular-nums'
        >
          {s('done')}: {doneCount}/{ids.length}
        </p>
        <progress
          aria-label={s('done')}
          value={doneCount}
          max={ids.length}
          className='ps-progress'
        />
      </div>

      {CHECKLIST_PHASES.map((phase) => (
        <fieldset key={phase} className='space-y-2'>
          <legend className='mb-2 text-base font-bold'>{s(phase)}</legend>
          {phases[phase].map((item) => (
            <label
              key={item.id}
              data-testid={`checklist-item-${item.id}`}
              className='flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-card px-4 py-2.5 text-base font-medium has-checked:border-brand has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring'
            >
              <input
                type='checkbox'
                checked={ticks.includes(item.id)}
                onChange={() => toggle(item.id)}
                className='ps-check'
              />
              <span>{item.text[lang]}</span>
            </label>
          ))}
        </fieldset>
      ))}

      <Button
        type='button'
        variant='outline'
        data-testid='checklist-clear'
        disabled={doneCount === 0}
        onClick={() => update(ticks.filter((id) => !ids.includes(id)))}
        className='w-full'
      >
        {s('clear')}
      </Button>
    </section>
  )
}
