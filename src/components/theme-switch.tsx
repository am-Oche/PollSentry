import { useEffect } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { useTheme } from '@/context/theme-provider'
import { Button } from '@/components/ui/button'
import { PillPicker } from '@/components/pill-picker'

/** One tap: light or dark */
export function ThemeSwitch({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const { t } = useLanguage()
  const dark = resolvedTheme === 'dark'

  useEffect(() => {
    document
      .querySelector("meta[name='theme-color']")
      ?.setAttribute('content', dark ? '#0a110d' : '#faf9f6')
  }, [dark])

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      className={className}
      aria-label={
        dark
          ? t('Use light screen', 'Use light screen')
          : t('Use dark screen', 'Use dark screen')
      }
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun className='size-5' /> : <Moon className='size-5' />}
    </Button>
  )
}

/** Same choice with words, for Settings */
export function ThemePicker() {
  const { resolvedTheme, setTheme } = useTheme()
  const { t } = useLanguage()
  return (
    <PillPicker
      label={t('Screen colour', 'Screen colour')}
      testId='theme'
      value={resolvedTheme}
      onChange={setTheme}
      options={[
        { value: 'light', label: t('Light', 'Light') },
        { value: 'dark', label: t('Dark', 'Dark') },
      ]}
      className='grid grid-cols-2'
    />
  )
}
