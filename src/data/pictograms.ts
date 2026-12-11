import type { ProblemCategory, Severity } from '@/lib/api'

// DRAFT translations — native speakers in Nigerian Pidgin, Hausa, Yoruba, and Igbo
// have NOT checked these translations yet. Never display English under a non-English label.

export type PickerLang = 'pcm' | 'ha' | 'yo' | 'ig' | 'en'

export interface PickerUiStrings {
  label: string
  categoryHeading: string
  categoryHint: string
  pickerLabel: string
  severityHeading: string
  severityHint: string
  draftNote: string
}

export interface PictogramLabel {
  shortLabel: string
  hint: string
}

export interface PictogramCategoryConfig {
  category: ProblemCategory
  translations: Partial<Record<PickerLang, PictogramLabel>>
}

export interface SeverityConfig {
  severity: Severity
  level: 1 | 2 | 3 | 4
  translations: Partial<Record<PickerLang, string>>
}

export const PICKER_LANG_ORDER: PickerLang[] = ['pcm', 'ha', 'yo', 'ig', 'en']

export const PICKER_UI_STRINGS: Partial<Record<PickerLang, PickerUiStrings>> = {
  // DRAFT — native Nigerian Pidgin review pending
  pcm: {
    label: 'Pidgin',
    categoryHeading: 'Tap picture for wetin happen',
    categoryHint:
      'Pick one picture first. You still fit add note, photo, voice note, and map pin below.',
    pickerLabel: 'Picture language',
    severityHeading: 'How serious e be?',
    severityHint: 'Pick level with words and bar scale.',
    draftNote: 'DRAFT translation — native speaker review pending.',
  },
  // DRAFT — native Hausa review pending
  ha: {
    label: 'Hausa',
    categoryHeading: 'Danna hoto don zaɓar matsala',
    categoryHint:
      'Zaɓi hoto ɗaya tukuna. Za ka iya ƙara rubutu, hoto, saƙon murya, da taswira a ƙasa.',
    pickerLabel: 'Harshen hotuna',
    severityHeading: 'Yaya tsananin matsalar yake?',
    severityHint: 'Zaɓi mataki da kalmomi da ma’aunin layuka.',
    draftNote: 'Fassarar DRAFT — tana jiran bitar mai magana da Hausa.',
  },
  // DRAFT — native Yoruba review pending
  yo: {
    label: 'Yorùbá',
    categoryHeading: 'Tẹ àwòrán fún ohun tó ṣẹlẹ̀',
    categoryHint:
      'Yan àwòrán kan ná. O ṣì lè fi àlàyé, fọ́tò, ohùn, àti àmì máàpù kún un nísàlẹ̀.',
    pickerLabel: 'Èdè àwòrán',
    severityHeading: 'Báwo ni ọ̀rọ̀ náà ṣe le tó?',
    severityHint: 'Yan ìpele pẹ̀lú ọ̀rọ̀ àti ìwọ̀n ìlà.',
    draftNote: 'Àkọsílẹ̀ DRAFT — a ń retí àyẹ̀wò olùsọ èdè Yorùbá.',
  },
  // DRAFT — native Igbo review pending
  ig: {
    label: 'Igbo',
    categoryHeading: 'Pịa foto maka ihe mere',
    categoryHint:
      'Họrọ otu foto buru ụzọ. I ka nwere ike itinye nkọwa, foto, olu, na maapụ n’okpuru.',
    pickerLabel: 'Asụsụ foto',
    severityHeading: 'Kedu ka ọ dị njọ ruo?',
    severityHint: 'Họrọ ọkwa site na okwu na akara nha.',
    draftNote: 'Nsụgharị DRAFT — ọ ka na-eche nyocha onye na-asụ Igbo.',
  },
  en: {
    label: 'English',
    categoryHeading: 'Tap a picture for what happened',
    categoryHint:
      'Pick one report type first. You can still add text, photo, voice note, and map pin below.',
    pickerLabel: 'Picker language',
    severityHeading: 'How serious is it?',
    severityHint: 'Shown with words and bar scale (never colour alone).',
    draftNote: 'Plain-language English labels.',
  },
}

// Exact ProblemCategory values from openapi.yaml (do NOT invent new backend enum values)
export const PICTOGRAM_CATEGORIES: PictogramCategoryConfig[] = [
  {
    category: 'violence_intimidation',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Fight / Threat', hint: 'Violence or intimidation' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Faɗa / Barazana', hint: 'Tashin hankali ko tsoratarwa' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Ìjà / Ìdẹ́rùbà', hint: 'Wàhálà tàbí ìbẹ̀rù' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Ọgụ / Egwu', hint: 'Ime ihe ike ma ọ bụ egwu' },
      en: { shortLabel: 'Violence / Threat', hint: 'Fighting or intimidation' },
    },
  },
  {
    category: 'vote_buying',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Buy Vote', hint: 'Sharing cash or gifts' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Sayen Kuri’a', hint: 'Raba kuɗi ko kyauta' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Rírà Ìbò', hint: 'Pípín owó tàbí ẹ̀bùn' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Ịzụ Votu', hint: 'Ịkesa ego ma ọ bụ onyinye' },
      en: { shortLabel: 'Vote Buying', hint: 'Sharing cash or gifts' },
    },
  },
  {
    category: 'missing_materials',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Missing Paper / Box', hint: 'No ballot, BVAS, or EC8A' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Kayan Zaɓe Ba Su Cika Ba', hint: 'Babu takarda, BVAS ko akwati' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Ohun Èlò Kò Pé', hint: 'Àìsí ìwé ìbò tàbí BVAS' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Ngwa Ezughị Oke', hint: 'Enweghị akwụkwọ ma ọ bụ BVAS' },
      en: { shortLabel: 'Missing Materials', hint: 'Ballots, BVAS, or sheets' },
    },
  },
  {
    category: 'late_start',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Start Late', hint: 'Long wait, materials delay' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Jinkirin Farawa', hint: 'Layi mai tsawo ko makara' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Ìbẹ̀rẹ̀ Pẹ́', hint: 'Ìdádúró pẹ̀lú ìlà gígùn' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Ịmalite n’Àzụ Oge', hint: 'Nchere ogologo oge' },
      en: { shortLabel: 'Late Start', hint: 'Delayed arrival or long wait' },
    },
  },
  {
    category: 'fake_inec_notice',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Fake Notice Paper', hint: 'Wrong closing time or notice' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Sanarwar Ƙarya', hint: 'Takardar ƙarya a rumfa' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Ìkéde Ayédèrú', hint: 'Ìwé irọ́ ní ibùdó ìdìbò' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Ọkwa Adịgboroja', hint: 'Akwụkwọ ụgha gbasara ntuli aka' },
      en: { shortLabel: 'Fake INEC Notice', hint: 'Unverified flyer or claim' },
    },
  },
  {
    category: 'other',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: { shortLabel: 'Another Problem', hint: 'Any other polling unit issue' },
      // DRAFT — native Hausa review pending
      ha: { shortLabel: 'Wata Matsala Daban', hint: 'Sauran matsalar rumfar zaɓe' },
      // DRAFT — native Yoruba review pending
      yo: { shortLabel: 'Ìṣòro Mìíràn', hint: 'Ọ̀rọ̀ mìíràn ní ibùdó ìdìbò' },
      // DRAFT — native Igbo review pending
      ig: { shortLabel: 'Nsogbu Ọzọ', hint: 'Ihe ọzọ mere na ebe ntuli aka' },
      en: { shortLabel: 'Other Problem', hint: 'Any other issue at the unit' },
    },
  },
]

// Exact Severity values from openapi.yaml (low, medium, high, critical)
export const SEVERITY_SCALE: SeverityConfig[] = [
  {
    severity: 'low',
    level: 1,
    translations: {
      // DRAFT — native speaker review pending
      pcm: 'Low (Small)',
      ha: 'Ƙarami',
      yo: 'Kékeré',
      ig: 'Obere',
      en: 'Low',
    },
  },
  {
    severity: 'medium',
    level: 2,
    translations: {
      // DRAFT — native speaker review pending
      pcm: 'Medium',
      ha: 'Matsakaici',
      yo: 'Àárín',
      ig: 'Etiti',
      en: 'Medium',
    },
  },
  {
    severity: 'high',
    level: 3,
    translations: {
      // DRAFT — native speaker review pending
      pcm: 'High (Serious)',
      ha: 'Babba',
      yo: 'Pàtàkì',
      ig: 'Nnukwu',
      en: 'High',
    },
  },
  {
    severity: 'critical',
    level: 4,
    translations: {
      // DRAFT — native speaker review pending
      pcm: 'Critical (Urgent)',
      ha: 'Gaggawa',
      yo: 'Kánjúkánjú',
      ig: 'Dị Mkpa Ngwa',
      en: 'Critical',
    },
  },
]

// Hard rule: if a label translation is missing for a language, hide that language option.
// Never display English under a Hausa / Yoruba / Igbo / Pidgin label.
export function getAvailablePictogramLanguages(): PickerLang[] {
  return PICKER_LANG_ORDER.filter((lang) => {
    const ui = PICKER_UI_STRINGS[lang]
    if (
      !ui ||
      !ui.label.trim() ||
      !ui.categoryHeading.trim() ||
      !ui.severityHeading.trim()
    ) {
      return false
    }
    const allCats = PICTOGRAM_CATEGORIES.every((item) => {
      const tr = item.translations[lang]
      return Boolean(tr && tr.shortLabel.trim() && tr.hint.trim())
    })
    const allSevs = SEVERITY_SCALE.every((item) =>
      Boolean(item.translations[lang]?.trim())
    )
    return allCats && allSevs
  })
}
