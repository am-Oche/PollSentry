import { ArrowLeftRight } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Segmented } from '@/components/segmented'

/** In the top bar: shows the language in use. One tap changes it. */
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
      className='inline-flex h-12 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring'
    >
      {lang === 'pcm' ? 'Pidgin' : 'English'}
      <ArrowLeftRight aria-hidden className='size-4 text-muted-foreground' />
    </button>
  )
}

/** The same choice in Settings */
export function LangSwitch() {
  const { lang, setLang, t } = useLanguage()
  return (
    <Segmented
      label={t('App language', 'App language')}
      value={lang}
      onChange={setLang}
      options={[
        { value: 'pcm', label: 'Pidgin' },
        { value: 'en', label: 'English' },
      ]}
    />
  )
}
