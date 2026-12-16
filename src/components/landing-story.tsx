import { useEffect, useRef, useState } from 'react'
import { EXAMPLE_PINS } from '@/data/landing-examples'
import { useLanguage } from '@/context/language-provider'
import { DangerBadge } from '@/components/danger-badge'
import { LeafletMap } from '@/components/leaflet-map'
import { StageMark } from '@/components/stage-mark'
import { AllClearBadge, StatusBadge } from '@/components/status-badge'

const STEP_MS = 500
/** The card lies over the end of the map */
const COVER = { top: 0, bottom: 24 }

/**
 * One problem at one polling unit, from the first report to the All-Clear. An example,
 * and it says so. Every word is there from the start; only the marks fill, once.
 */
export function LandingStory() {
  const { t } = useLanguage()
  const [done, setDone] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 4 : 0
  )
  // Starts when the person can see it, on a phone that is after a little scroll
  const listRef = useRef<HTMLOListElement | null>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setSeen(true),
      { threshold: 0.4 }
    )
    if (listRef.current) watch.observe(listRef.current)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!seen || done >= 4) return
    const timer = setTimeout(() => setDone(done + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [seen, done])

  // The alert and All-Clear use the same words the app really sends
  const rows = [
    {
      time: '09:12',
      title: t('A voter reports', 'One voter report'),
      text: t(
        'Voting materials are missing.',
        'Voting materials never complete.'
      ),
      tag: <StatusBadge status='reported' />,
    },
    {
      time: '09:18',
      title: t('A different observer confirms', 'Another observer confirm am'),
      text: t(
        'They looked at it themselves. The voter could not confirm their own report.',
        'Dem look am with their own eye. The voter no fit confirm their own report.'
      ),
    },
    {
      time: '09:19',
      title: t('Voters get one calm alert', 'Voters get one calm alert'),
      text: t(
        '“Notice for Garki Model Primary School: voting materials are missing. Stay calm and avoid conflict.”',
        '“Abeg, for Garki Model Primary School, dem say voting materials never complete. No fear, no fight.”'
      ),
      tag: <DangerBadge level='Low' />,
    },
    {
      time: '10:04',
      title: t('The problem is over', 'Wahala don finish'),
      text: t('Voting has resumed.', 'Voting don start back.'),
      tag: <AllClearBadge />,
    },
  ]

  return (
    <figure className='rounded-xl bg-deep p-3'>
      <figcaption className='px-1 pb-3 text-sm text-white'>
        <span className='font-semibold'>{t('Sample.', 'Sample.')}</span>{' '}
        {t(
          'The map and this story are examples, not real reports.',
          'The map and this story na example, no be real report.'
        )}
      </figcaption>
      <LeafletMap
        showWords
        pins={EXAMPLE_PINS}
        cover={COVER}
        className='h-56 overflow-hidden rounded-lg'
      />
      <div className='relative z-10 -mt-6 rounded-lg bg-card p-4 text-card-foreground sm:p-5'>
        <p>
          <span className='block font-bold'>Garki Model Primary School</span>
          <span className='block text-sm text-muted-foreground'>
            {t(
              'Missing materials · AMAC, Abuja',
              'Materials no dey · AMAC, Abuja'
            )}
          </span>
        </p>
        <ol ref={listRef} data-testid='landing-story' className='mt-4'>
          {rows.map(({ time, title, text, tag }, i) => (
            <li key={time} className='flex gap-3'>
              <span className='w-10 shrink-0 pt-0.5 text-sm text-muted-foreground tabular-nums'>
                {time}
              </span>
              <span aria-hidden className='flex flex-col items-center'>
                <StageMark
                  size={24}
                  state={i < done ? 'done' : i === done ? 'now' : 'later'}
                />
                {i < rows.length - 1 && (
                  <span className='w-0.5 flex-1 bg-border'>
                    <span
                      className='ps-grow block h-full bg-primary'
                      style={
                        {
                          '--grow-y': i + 1 < done ? 1 : 0,
                        } as React.CSSProperties
                      }
                    />
                  </span>
                )}
              </span>
              <div className={i < rows.length - 1 ? 'min-w-0 pb-5' : 'min-w-0'}>
                <p className='font-semibold'>{title}</p>
                <p className='text-sm text-muted-foreground'>{text}</p>
                {tag && <div className='mt-1.5'>{tag}</div>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}
