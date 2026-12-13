import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'

/** Phone top bar: both words on one button, the chosen one is solid. One tap changes it. */
export function LangToggle() {
  const { lang, setLang, t } = useLanguage()
  return (
    <button
      type='button'
      data-testid='lang-toggle'
      aria-label={t(
        'Language: English. Change to Pidgin',
        'Language: Pidgin. Change to English'
      )}
      onClick={() => setLang(lang === 'pcm' ? 'en' : 'pcm')}
      className='flex h-12 w-15 shrink-0 flex-col justify-center rounded-2xl text-[0.7rem] leading-none font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:hidden'
    >
      {(['pcm', 'en'] as const).map((code) => (
        <span
          key={code}
          className={cn(
            'rounded-full py-1.5',
            lang === code
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground'
          )}
        >
          {code === 'pcm' ? 'Pidgin' : 'English'}
        </span>
      ))}
    </button>
  )
}

/** English and Pidgin for every menu and button */
export function LangSwitch({
  full = false,
  className,
}: {
  full?: boolean
  className?: string
}) {
  const { lang, setLang, t } = useLanguage()
  return (
    <div
      role='group'
      aria-label={t('App language', 'App language')}
      className={cn(
        'inline-flex items-center rounded-full border bg-muted',
        full && 'grid w-full grid-cols-2',
        className
      )}
    >
      {(['pcm', 'en'] as const).map((code) => (
        <button
          key={code}
          type='button'
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn(
            'min-h-12 min-w-12 rounded-full px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
            lang === code
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {code === 'pcm' ? (
            'Pidgin'
          ) : full ? (
            'English'
          ) : (
            <>
              <span aria-hidden>EN</span>
              <span className='sr-only'>English</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}
