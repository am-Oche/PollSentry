// DRAFT translations: native speakers of Nigerian Pidgin, Hausa, Yoruba, and Igbo
// have NOT checked these yet. Do not present them as verified.
// Keep items general: no claims about INEC or police, no result sheets, and never
// tell a voter to go to another polling unit.
import { type HelpLang } from '@/data/voter-help'

export type ChecklistRole = 'voter' | 'observer'
export type ChecklistPhase = 'before' | 'during' | 'after'

export interface ChecklistItem {
  id: string
  text: Record<HelpLang, string>
}

export const CHECKLIST_PHASES: ChecklistPhase[] = ['before', 'during', 'after']

export const CHECKLIST_ITEMS: Record<
  ChecklistRole,
  Record<ChecklistPhase, ChecklistItem[]>
> = {
  voter: {
    before: [
      {
        id: 'v-card',
        text: {
          pcm: 'My voter card (PVC) dey with me.',
          ha: 'Ina tare da katin zaɓena (PVC).',
          yo: 'Káàdì ìdìbò mi (PVC) wà lọ́wọ́ mi.',
          ig: 'Eji m kaadị ntuli aka m (PVC).',
          en: 'I have my voter card (PVC).',
        },
      },
      {
        id: 'v-unit',
        text: {
          pcm: 'I know the name of my polling unit.',
          ha: 'Na san sunan rumfar zaɓena.',
          yo: 'Mo mọ orúkọ ibùdó ìdìbò mi.',
          ig: 'Ama m aha ebe m ga-atụ vootu.',
          en: 'I know the name of my polling unit.',
        },
      },
      {
        id: 'v-phone',
        text: {
          pcm: 'I don charge my phone.',
          ha: 'Na yi cajin wayata.',
          yo: 'Mo ti gba iná sí fóònù mi.',
          ig: 'Achajịala m ekwentị m.',
          en: 'My phone is charged.',
        },
      },
    ],
    during: [
      {
        id: 'v-calm',
        text: {
          pcm: 'I dey calm for queue.',
          ha: 'Ina cikin layi cikin natsuwa.',
          yo: 'Mo wà lórí ìlà pẹ̀lú ìfọ̀kànbalẹ̀.',
          ig: 'Anọ m n’ahịrị n’udo.',
          en: 'I am calm in the queue.',
        },
      },
      {
        id: 'v-secret',
        text: {
          pcm: 'I keep my vote secret.',
          ha: 'Na ɓoye zaɓena.',
          yo: 'Mo pa ìbò mi mọ́ ní àṣírí.',
          ig: 'Edebere m vootu m na nzuzo.',
          en: 'I keep my vote secret.',
        },
      },
      {
        id: 'v-report',
        text: {
          pcm: 'If I see wahala, I go report am for PollSentry.',
          ha: 'Idan na ga matsala, zan kai rahoto a PollSentry.',
          yo: 'Bí mo bá rí ìṣòro, màá ròyìn rẹ̀ lórí PollSentry.',
          ig: 'Ọ bụrụ na m hụ nsogbu, aga m akọ ya na PollSentry.',
          en: 'If I see a problem, I will report it in PollSentry.',
        },
      },
    ],
    after: [
      {
        id: 'v-follow',
        text: {
          pcm: 'If I send report, I don check My Report.',
          ha: 'Idan na aika rahoto, na duba My Report.',
          yo: 'Bí mo bá fi ìròyìn ránṣẹ́, mo ti wo My Report.',
          ig: 'Ọ bụrụ na m zipụrụ akụkọ, elelela m My Report.',
          en: 'If I sent a report, I checked My Report.',
        },
      },
      {
        id: 'v-share',
        text: {
          pcm: 'I dey share only alert wey observer don confirm.',
          ha: 'Ina raba faɗakarwar da mai sa ido ya tabbatar kaɗai.',
          yo: 'Ìkìlọ̀ tí alákìíyèsí ti jẹ́rìí sí nìkan ni mò ń pín.',
          ig: 'Ọ bụ naanị ọkwa onye nlekọta kwadoro ka m na-ekesa.',
          en: 'I share only alerts that an observer confirmed.',
        },
      },
    ],
  },
  observer: {
    before: [
      {
        id: 'o-id',
        text: {
          pcm: 'My observer ID card dey with me.',
          ha: 'Ina tare da katin shaidar mai sa ido.',
          yo: 'Káàdì ìdánimọ̀ alákìíyèsí mi wà lọ́wọ́ mi.',
          ig: 'Eji m kaadị njirimara onye nlekọta m.',
          en: 'I have my observer ID card.',
        },
      },
      {
        id: 'o-phone',
        text: {
          pcm: 'I don charge my phone and power bank.',
          ha: 'Na yi cajin wayata da power bank.',
          yo: 'Mo ti gba iná sí fóònù àti power bank mi.',
          ig: 'Achajịala m ekwentị m na power bank.',
          en: 'My phone and power bank are charged.',
        },
      },
    ],
    during: [
      {
        id: 'o-checkin',
        text: {
          pcm: 'I don tap Check In for the polling unit.',
          ha: 'Na danna Check In a rumfar zaɓe.',
          yo: 'Mo ti tẹ Check In ní ibùdó ìdìbò.',
          ig: 'Apịala m Check In n’ebe a na-atụ vootu.',
          en: 'I tapped Check In at the polling unit.',
        },
      },
      {
        id: 'o-see',
        text: {
          pcm: 'I dey check am with my own eye before I confirm.',
          ha: 'Ina gani da idona kafin in tabbatar.',
          yo: 'Mo ń fi ojú ara mi rí i kí n tó jẹ́rìí sí i.',
          ig: 'Eji m anya m hụ ya tupu m akwado ya.',
          en: 'I check with my own eyes before I confirm.',
        },
      },
      {
        id: 'o-own',
        text: {
          pcm: 'I no dey confirm my own report.',
          ha: 'Ba na tabbatar da rahoton kaina.',
          yo: 'N kì í jẹ́rìí sí ìròyìn ara mi.',
          ig: 'Anaghị m akwado akụkọ nke m.',
          en: 'I do not confirm my own report.',
        },
      },
      {
        id: 'o-notice',
        text: {
          pcm: 'I dey run Notice Checker before I send alert.',
          ha: 'Ina amfani da Notice Checker kafin in aika faɗakarwa.',
          yo: 'Mo ń lo Notice Checker kí n tó fi ìkìlọ̀ ránṣẹ́.',
          ig: 'Ana m eji Notice Checker tupu m ezipụ ọkwa.',
          en: 'I run Notice Checker before I send an alert.',
        },
      },
    ],
    after: [
      {
        id: 'o-clear',
        text: {
          pcm: 'I dey send All-Clear only when the wahala don finish.',
          ha: 'Ina aika All-Clear ne kawai idan matsalar ta ƙare.',
          yo: 'Mo ń fi All-Clear ránṣẹ́ nígbà tí ìṣòro bá parí nìkan.',
          ig: 'Ana m ezipụ All-Clear naanị mgbe nsogbu kwụsịrị.',
          en: 'I send All-Clear only when the problem has ended.',
        },
      },
      {
        id: 'o-checkout',
        text: {
          pcm: 'I don tap Check Out.',
          ha: 'Na danna Check Out.',
          yo: 'Mo ti tẹ Check Out.',
          ig: 'Apịala m Check Out.',
          en: 'I tapped Check Out.',
        },
      },
    ],
  },
}

export const CHECKLIST_STRINGS = {
  title: {
    pcm: 'Election-day Checklist',
    ha: 'Jerin Abubuwan Ranar Zaɓe',
    yo: 'Àkójọ Ọjọ́ Ìdìbò',
    ig: 'Ndepụta Ụbọchị Ntuli Aka',
    en: 'Election-day checklist',
  },
  saved: {
    pcm: 'Your ticks dey save for this phone only. We no dey collect your name or any personal data.',
    ha: 'Ana adana alamominka a wannan wayar kaɗai. Ba ma karɓar sunanka ko bayanan sirri.',
    yo: 'Orí fóònù yìí nìkan ni a ń fi àmì rẹ pamọ́ sí. A kì í gba orúkọ tàbí àlàyé ara ẹni rẹ.',
    ig: 'Naanị n’ekwentị a ka a na-echekwa akara gị. Anaghị anyị anakọta aha gị ma ọ bụ ozi nkeonwe gị.',
    en: 'Your ticks are saved on this phone only. We do not collect your name or any personal data here.',
  },
  draft: {
    pcm: 'DRAFT translation. Native speaker never check am.',
    ha: 'Fassarar DRAFT. Mai magana da Hausa bai duba ta ba tukuna.',
    yo: 'Ìtumọ̀ DRAFT. Olùsọ èdè Yorùbá kò tíì yẹ̀ ẹ́ wò.',
    ig: 'Nsụgharị DRAFT. Onye na-asụ Igbo elebeghị ya anya.',
    en: 'DRAFT. Native speakers have not checked the other languages yet.',
  },
  role: {
    pcm: 'Who you be?',
    ha: 'Wane ne kai?',
    yo: 'Ta ni ọ́?',
    ig: 'Onye ka ị bụ?',
    en: 'Who are you?',
  },
  voter: {
    pcm: 'Voter',
    ha: 'Mai zaɓe',
    yo: 'Olùdìbò',
    ig: 'Onye ntuli aka',
    en: 'Voter',
  },
  observer: {
    pcm: 'Observer',
    ha: 'Mai sa ido',
    yo: 'Alákìíyèsí',
    ig: 'Onye nlekọta',
    en: 'Observer',
  },
  before: {
    pcm: 'Before voting',
    ha: 'Kafin zaɓe',
    yo: 'Ṣáájú ìdìbò',
    ig: 'Tupu ịtụ vootu',
    en: 'Before voting',
  },
  during: {
    pcm: 'During voting',
    ha: 'Lokacin zaɓe',
    yo: 'Nígbà ìdìbò',
    ig: 'N’oge ịtụ vootu',
    en: 'During voting',
  },
  after: {
    pcm: 'After voting',
    ha: 'Bayan zaɓe',
    yo: 'Lẹ́yìn ìdìbò',
    ig: 'Mgbe atụchara vootu',
    en: 'After voting',
  },
  done: {
    pcm: 'Done',
    ha: 'An gama',
    yo: 'Ó ti parí',
    ig: 'Emechaala',
    en: 'Done',
  },
  clear: {
    pcm: 'Clear my ticks',
    ha: 'Goge alamomina',
    yo: 'Pa àwọn àmì mi rẹ́',
    ig: 'Hichapụ akara m',
    en: 'Clear my ticks',
  },
} satisfies Record<string, Record<HelpLang, string>>
