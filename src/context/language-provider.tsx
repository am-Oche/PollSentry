import { createContext, useContext, useEffect, useState } from 'react'

export type UiLang = 'en' | 'pcm'

const LANG_KEY = 'pollsentry_ui_lang'

interface LanguageContextValue {
  lang: UiLang
  setLang: (lang: UiLang) => void
  t: (en: string, pcm: string) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<UiLang>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY)
      return saved === 'en' ? 'en' : 'pcm'
    } catch {
      return 'pcm'
    }
  })

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (next: UiLang) => {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore
    }
  }

  const t = (en: string, pcm: string) => (lang === 'pcm' ? pcm : en)

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider')
  }
  return ctx
}
