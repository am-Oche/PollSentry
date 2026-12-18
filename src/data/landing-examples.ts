import { DANGER_LOOK, OVER, PLAIN_PIN } from '@/data/danger'
import type { AlertLang } from '@/lib/api'
import type { MapPin } from '@/components/leaflet-map'

// Examples for the first page only. The page always labels them as examples.

/** The report in the second example: 09:12 this morning, in Nigeria */
export const EXAMPLE_TIME = `${new Date().toISOString().slice(0, 10)}T08:12:00Z`

/** A person a short walk away from one school, for the guide line */
export const EXAMPLE_WAY = {
  here: { latitude: 9.0289, longitude: 7.4806 },
  unit: { latitude: 9.0333, longitude: 7.4889 },
}
export const EXAMPLE_UNIT_PIN: MapPin[] = [
  {
    id: 'example-unit',
    ...EXAMPLE_WAY.unit,
    category: 'place',
    word: 'My polling unit',
    label: 'Example: my polling unit',
    ...PLAIN_PIN,
  },
]

export const EXAMPLE_PINS: MapPin[] = [
  {
    id: 'example-over',
    latitude: 9.0353,
    longitude: 7.4042,
    category: 'missing_materials',
    word: 'All-Clear',
    label: 'Example: the problem is over, All-Clear sent',
    state: 'over',
    ...OVER,
  },
  {
    id: 'example-unconfirmed',
    latitude: 9.0333,
    longitude: 7.4889,
    category: 'late_start',
    word: 'Unconfirmed',
    label: 'Example: one report, not confirmed yet',
    state: 'open',
    ...DANGER_LOOK.Unconfirmed,
  },
  {
    id: 'example-high',
    latitude: 9.0267,
    longitude: 7.5683,
    category: 'vote_buying',
    count: 3,
    pulse: DANGER_LOOK.High.bg,
    word: 'High',
    label: 'Example: three reports, high danger',
    ...DANGER_LOOK.High,
  },
]

// DRAFT: native speakers have not checked the Pidgin, Hausa, Yoruba and Igbo yet.
// Same words the app sends for an All-Clear.
export const EXAMPLE_ALL_CLEAR: Record<
  AlertLang,
  { name: string; text: string }
> = {
  pcm: {
    name: 'Pidgin',
    text: 'All clear for Garki Model Primary School. Voting don start back. You fit come back to your polling unit.',
  },
  ha: {
    name: 'Hausa',
    text: "Komai ya daidaita a Garki Model Primary School. An ci gaba da kada kuri'a. Kuna iya komawa rumfar zabenku.",
  },
  yo: {
    name: 'Yoruba',
    text: 'Ohun gbogbo ti pada si deede ni Garki Model Primary School. Idibo ti tun bere. E le pada si ibudo idibo yin.',
  },
  ig: {
    name: 'Igbo',
    text: "Ihe niile adila mma na Garki Model Primary School. Ntuli aka amalitela ozo. I nwere ike ilaghachi n'ebe ntuli aka gi.",
  },
  en: {
    name: 'English',
    text: 'All clear at Garki Model Primary School. Voting has resumed. You can return to your polling unit.',
  },
}
