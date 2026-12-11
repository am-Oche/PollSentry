// DRAFT translations — native speakers in Nigerian Pidgin, Hausa, Yoruba, and Igbo
// have NOT checked these translations yet. Do not ship as verified copy without review.

export type HelpLang = 'pcm' | 'ha' | 'yo' | 'ig' | 'en'

export interface HelpQuestionTranslation {
  question: string
  answer: string
}

export interface HelpPageStrings {
  label: string
  title: string
  subtitle: string
  pickerLabel: string
  tapHint: string
  draftNote: string
}

export interface HelpItem {
  id: string
  translations: Partial<Record<HelpLang, HelpQuestionTranslation>>
}

// DRAFT UI strings per language (strictly translated; never show English under non-English labels)
export const HELP_PAGE_STRINGS: Record<HelpLang, HelpPageStrings> = {
  // DRAFT — native Nigerian Pidgin review pending
  pcm: {
    label: 'Pidgin',
    title: 'Voter Help — Question & Answer',
    subtitle:
      'Simple answers for voters. No login needed, and PollSentry no dey collect your personal data.',
    pickerLabel: 'Choose language',
    tapHint: 'Tap any question to open or close the answer.',
    draftNote: 'DRAFT translation — native speaker review pending.',
  },
  // DRAFT — native Hausa review pending
  ha: {
    label: 'Hausa',
    title: 'Taimakon Mai Zaɓe — Tambayoyi da Amsoshi',
    subtitle:
      'Gajerun amsoshi masu sauƙin fahimta ga masu zaɓe. Ba a buƙatar shiga asusu, kuma ba a karɓar bayanan sirri.',
    pickerLabel: 'Zaɓi harshe',
    tapHint: 'Danna kowace tambaya don buɗewa ko rufe amsar.',
    draftNote: 'Fassarar DRAFT — tana jiran bitar mai magana da Hausa.',
  },
  // DRAFT — native Yoruba review pending
  yo: {
    label: 'Yorùbá',
    title: 'Ìrànlọ́wọ́ Olùdìbò — Ìbéèrè àti Ìdáhùn',
    subtitle:
      'Àwọn ìdáhùn kúkúrú fún olùdìbò. Kò nílò ìwọlé, a kì í sì gba àlàyé ara ẹni.',
    pickerLabel: 'Yan èdè rẹ',
    tapHint: 'Tẹ ìbéèrè èyíkéyìí láti ṣí tàbí pa ìdáhùn rẹ̀.',
    draftNote: 'Àkọsílẹ̀ DRAFT — a ń retí àyẹ̀wò olùsọ èdè Yorùbá.',
  },
  // DRAFT — native Igbo review pending
  ig: {
    label: 'Igbo',
    title: 'Enyemaka Onye Ntuli Aka — Ajụjụ na Azịza',
    subtitle:
      'Azịza dị mkpirikpi ma dị mfe nghọta maka ndị ntuli aka. Achọghị nbanye akaụntụ, anaghịkwa anakọta ozi nkeonwe gị.',
    pickerLabel: 'Họrọ asụsụ gị',
    tapHint: 'Pịa ajụjụ ọ bụla iji mepee ma ọ bụ mechie azịza ya.',
    draftNote: 'Nsụgharị DRAFT — ọ ka na-eche nyocha onye na-asụ Igbo.',
  },
  en: {
    label: 'English',
    title: 'Voter Help — Questions & Answers',
    subtitle:
      'Plain, short answers for first-time voters. No login needed, and no personal data is collected.',
    pickerLabel: 'Choose language',
    tapHint: 'Tap any question card to open or close the answer.',
    draftNote: 'Plain-language English guide for voters.',
  },
}

// Ordered default-first: Pidgin (pcm, default), Hausa (ha), Yoruba (yo), Igbo (ig), English (en)
export const HELP_LANG_ORDER: HelpLang[] = ['pcm', 'ha', 'yo', 'ig', 'en']

export const VOTER_HELP_ITEMS: HelpItem[] = [
  {
    id: 'how-to-report',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '1. How I fit report problem for my polling unit?',
        answer:
          'Tap "Report Problem" for home page or menu, then pick your polling unit. Choose wetin happen, add small note or photo if you want, then tap Send. You fit follow the report for Map screen too.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '1. Ta yaya zan kai rahoton matsala a rumfar zaɓe ta?',
        answer:
          'Danna "Report Problem" a shafin farko ko menu, sannan ka zaɓi rumfar zaɓenka. Zaɓi abin da ya faru, ka rubuta ɗan bayani ko ka sa hoto idan kana so, sannan ka danna aikawa. Za ka iya duba halin rahoton a shafin Map.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '1. Báwo ni mo ṣe lè fi ìṣòro ní ibùdó ìdìbò mi tó yín létí?',
        answer:
          'Tẹ "Report Problem" ní ojú-ewé àkọ́kọ́ tàbí àtòjọ, lẹ́yìn náà yan ibùdó ìdìbò rẹ. Yan ohun tó ṣẹlẹ̀, fi àlàyé kúkúrú tàbí fọ́tò kún un bí o bá fẹ́, kí o sì tẹ ìfiránṣẹ́. O lè wo ipò ìròyìn náà lórí ojú-ewé Map.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '1. Kedu ka m ga-esi kọọ nsogbu na ebe ntuli aka m?',
        answer:
          'Pịa "Report Problem" na ihu mbụ ma ọ bụ menu wee họrọ ebe ntuli aka gị. Họrọ ihe mere, tinye obere nkọwa ma ọ bụ foto ma ị chọọ, wee pịa izipu. I nwere ike ileba anya na ọnọdụ ya na ihu Map.',
      },
      en: {
        question: '1. How do I report a problem at my polling unit?',
        answer:
          'Tap "Report Problem" on the home screen or menu and select your polling unit. Pick what happened, add a short note or photo if you want, and tap send. You can check the status anytime on the Map screen.',
      },
    },
  },
  {
    id: 'who-confirms',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '2. Who go confirm my report?',
        answer:
          'Another accredited observer wey no be the person wey send the report must check and confirm am before any alert go show. One person alone no fit ever trigger alert, even if na observer report am. Notice Checker go also check any INEC notice talk against real official page.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '2. Wa ke tabbatar da rahotona?',
        answer:
          'Wani daban mai sa ido da aka amince da shi ne zai duba kuma ya tabbatar da rahoton kafin a fitar da gargaɗi. Mutum ɗaya kaɗai ba zai taɓa iya fitar da gargaɗi ba, ko da shi ma mai sa ido ne. Notice Checker kuma yana gwada duk wata sanarwar INEC da shafukan hukuma.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '2. Ta ni yóò fìdí ìròyìn mi múlẹ̀?',
        answer:
          'Olùṣọ́ àjọṣe mìíràn tó ní ìwé àṣẹ gbọ́dọ̀ ṣàyẹ̀wò kí ó sì fìdí ìròyìn rẹ múlẹ̀ kí ìkìlọ̀ tó lè jáde. Ẹnì kan ṣoṣo kò lè dá ìkìlọ̀ sílẹ̀ láéláé, kódà bí olùṣọ́ fúnra rẹ̀ bá fi ìròyìn ránṣẹ́. Notice Checker náà ń fi ìkéde INEC wé orísun ìjọba gidi.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '2. Onye na-akwado akụkọ m?',
        answer:
          'Onye nlekọta ọzọ a kwadoro nke ọma ga-elele ma kwado akụkọ gị tupu ọkwa ọ bụla apụta. Otu onye naanị enweghị ike ịkpalite ọkwa mgbe ọ bụla, ọ bụlagodi ma onye nlekọta zitere akụkọ ahụ. Notice Checker na-enyochakwa ọkwa INEC ọ bụla megide ezigbo saịtị gọọmentị.',
      },
      en: {
        question: '2. Who confirms my report?',
        answer:
          'A different accredited observer must verify and confirm your report before any alert goes out. One person alone can never trigger an alert, even if an observer files the report. Notice Checker also checks any claimed INEC notice against official sources.',
      },
    },
  },
  {
    id: 'what-alert-means',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '3. Wetin Alert mean, and wetin make I do?',
        answer:
          'Alert mean say two people don verify wahala near polling unit so voters go take care. Calm down, stay safe, and no go another polling unit to try vote. Wait until All-Clear come before you return to YOUR own polling unit.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '3. Me Gargaɗi (Alert) ke nufi, kuma me zan yi?',
        answer:
          'Gargaɗi yana nufin mutane biyu sun tabbatar da wata matsala kusa da rumfar zaɓe don ka kula da lafiyarka. Ka kwantar da hankali, ka kare kanka, kuma kada ka je wata rumfar zaɓe ta daban. Ka jira har sai sanarwar All-Clear ta iso kafin ka koma rumfar zaɓenka.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '3. Kí ni Ìkìlọ̀ (Alert) túmọ̀ sí, kí ni kí n ṣe?',
        answer:
          'Ìkìlọ̀ túmọ̀ sí pé ènìyàn méjì ti fìdí ìṣòro kan múlẹ̀ nítòsí ibùdó ìdìbò kí o lè ṣọ́ra. Dákẹ́ jẹ́ẹ́, dáàbò bo ara rẹ, má sì lọ sí ibùdó ìdìbò mìíràn láti dìbò. Dúró títí ìkéde All-Clear fi dé kí o tó padà sí ibùdó ìdìbò TIRẸ.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '3. Gịnị ka Ọkwa (Alert) pụtara, gịnị ka m ga-eme?',
        answer:
          'Ọkwa pụtara na mmadụ abụọ ekwenyela na e nwere nsogbu nso ebe ntuli aka ka i nwee ike ịkpachara anya. Dịrị jụụ, chebe onwe gị, agala ebe ntuli aka ọzọ ịtụ vootu. Chere ruo mgbe ozi All-Clear bịara tupu ị laghachi na ebe ntuli aka GỊ.',
      },
      en: {
        question: '3. What does an Alert mean? What should I do?',
        answer:
          'An Alert means two separate people verified a problem near a polling unit so voters can stay safe. Stay calm, keep yourself safe, and never go to a different polling unit. Wait for the All-Clear message, then return to YOUR polling unit.',
      },
    },
  },
  {
    id: 'what-all-clear-means',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '4. Wetin All-Clear mean?',
        answer:
          'All-Clear mean say observer don confirm say the earlier wahala for that polling unit don settle and voting don resume. Only a different observer fit send All-Clear under the same two-person rule. You fit safely return to your polling unit now.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '4. Me All-Clear ke nufi?',
        answer:
          'All-Clear yana nufin mai sa ido ya tabbatar cewa matsalar da ta faru a wannan rumfar zaɓen ta ƙare kuma ana ci gaba da zaɓe. Wani mai sa ido na daban ne kawai zai iya tura All-Clear bisa ƙa’idar mutum biyu. Yanzu za ka iya komawa rumfar zaɓenka cikin aminci.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '4. Kí ni All-Clear túmọ̀ sí?',
        answer:
          'All-Clear túmọ̀ sí pé olùṣọ́ ti fìdí rẹ̀ múlẹ̀ pé ìṣòro tó wáyé tẹ́lẹ̀ ní ibùdó ìdìbò náà ti parí, ìdìbò sì ti padà bẹ̀rẹ̀. Olùṣọ́ mìíràn tó yàtọ̀ sí ẹni àkọ́kọ́ nìkan ló lè fi All-Clear ránṣẹ́ lábẹ́ òfin ènìyàn méjì kan náà. O ti lè padà sí ibùdó ìdìbò rẹ láìsí ewu báyìí.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '4. Gịnị ka All-Clear pụtara?',
        answer:
          'All-Clear pụtara na onye nlekọta ekwenyela na nsogbu mere na mbụ na ebe ntuli aka ahụ akwụsịla nakwa na ntuli aka amalitela ọzọ. Naanị onye nlekọta ọzọ dị iche nwere ike izipu All-Clear n’okpuru otu iwu mmadụ abụọ ahụ. I nwere ike ịlaghachi n’udo na ebe ntuli aka gị ugbu a.',
      },
      en: {
        question: '4. What does All-Clear mean?',
        answer:
          'All-Clear means an observer confirmed the earlier problem at that polling unit is resolved and voting has resumed. Only a different accredited observer can send an All-Clear under the same two-person rule. You can now safely return to your polling unit.',
      },
    },
  },
  {
    id: 'find-polling-unit',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '5. How I go take find my polling unit?',
        answer:
          'Open "Report Problem" and type the name of your school, area, or polling unit inside the search box. You fit also tap "Find nearest to my GPS" so the units near you go show first. Pick your correct unit before you send report.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '5. Ta yaya zan gano rumfar zaɓe ta?',
        answer:
          'Buɗe "Report Problem" ka rubuta sunan makarantarka, unguwa, ko rumfar zaɓe a cikin akwatin bincike. Za ka iya danna "Find nearest to my GPS" don ganin rumfunan da ke kusa da kai da farko. Zaɓi rumfarka daidai kafin ka aika rahoto.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '5. Báwo ni mo ṣe lè rí ibùdó ìdìbò mi?',
        answer:
          'Ṣí "Report Problem" kí o sì tẹ orúkọ ilé-ìwé, àdúgbò, tàbí ibùdó ìdìbò rẹ sínú àpótí ìwádìí. O tún lè tẹ "Find nearest to my GPS" láti rí àwọn ibùdó tó súnmọ́ ọ jù lọ lákọ̀ọ́kọ́. Yan ibùdó rẹ gangan kí o tó fi ìròyìn ránṣẹ́.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '5. Kedu ka m ga-esi chọta ebe ntuli aka m?',
        answer:
          'Mepee "Report Problem" wee pịnye aha ụlọ akwụkwọ gị, mpaghara gị, ma ọ bụ ebe ntuli aka gị n’ime igbe ọchụchọ. I nwekwara ike ịpị "Find nearest to my GPS" ka ebe ndị kacha gị nso buru ụzọ pụta. Họrọ ebe ziri ezi tupu i zipu akụkọ.',
      },
      en: {
        question: '5. How do I find my polling unit?',
        answer:
          'Open "Report Problem" and type your school, street, or polling unit name into the search box. You can also tap "Find nearest to my GPS" to list nearby units first. Tap the matching polling unit before submitting.',
      },
    },
  },
  {
    id: 'privacy-name-phone',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '6. Anybody go see my name or phone number?',
        answer:
          'No, never. Nobody fit see your name, phone number, or email for Map or Public Alerts, and shared alerts no dey carry reporter name at all. Any face inside public photo go blur, and photo GPS location go comot automatically.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '6. Ana nuna sunana ko lambar wayata ga wani?',
        answer:
          'A’a, ba a taɓa nunawa. Ba a taɓa nuna sunanka, lambar wayarka, ko imel a shafin jama’a na Map ko Alerts, kuma gargaɗin da aka raba ba ya ɗaukar sunan wanda ya aiko. Ana dusashe fuskoki a hotunan jama’a sannan a cire bayanan wurin GPS ta atomatik.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '6. Ṣé a máa ń fi orúkọ mi tàbí nọ́mbà fóònù mi han ẹnikẹ́ni?',
        answer:
          'Rárá, láéláé. A kì í fi orúkọ rẹ, nọ́mbà fóònù rẹ, tàbí ímeèlì rẹ hàn lórí Map tàbí Alerts gbogbogbò, ìkìlọ̀ tí a bá sì pín kì í ní orúkọ olùròyìn nínú rárá. A máa ń bo ojú ènìyàn nínú fọ́tò gbogbogbò, a sì máa ń pa àmì GPS fọ́tò rẹ́ fúnra rẹ̀.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '6. A na-egosi onye ọ bụla aha m ma ọ bụ nọmba ekwentị m?',
        answer:
          'Mba, ọ dịghị mgbe ọ bụla. A naghị egosi aha gị, nọmba ekwentị gị, ma ọ bụ email gị na Map ma ọ bụ Alerts ọha na eze, ọkwa a na-ekesa anaghịkwa enwe aha onye kọrọ ya. A na-egbochi ihu mmadụ na foto ọha ma wepụkwa ebe GPS foto ozugbo.',
      },
      en: {
        question: '6. Is my name or phone shown to anybody?',
        answer:
          'No, never. Your name, phone number, and email are never shown on the public Map or Alerts screens, and shared alerts never include reporter details. Faces in public photos are blurred and GPS metadata is stripped automatically.',
      },
    },
  },
  {
    id: 'inec-or-police',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '7. PollSentry dey send my report go INEC or police?',
        answer:
          'No. PollSentry no dey send reports go INEC or police, and INEC or police no get any login or button inside PollSentry. PollSentry na only for voters and independent accredited observers to share verified alerts.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '7. Shin PollSentry yana tura rahotona zuwa INEC ko ’yan sanda?',
        answer:
          'A’a. PollSentry ba ya tura rahoto zuwa INEC ko ’yan sanda, kuma INEC ko ’yan sanda ba su da shiga ko maɓalli a cikin PollSentry. PollSentry na masu zaɓe da masu sa ido masu zaman kansu ne kawai don raba gargaɗin da aka tabbatar.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '7. Ṣé PollSentry máa ń fi ìròyìn mi ránṣẹ́ sí INEC tàbí ọlọ́pàá?',
        answer:
          'Rárá. PollSentry kì í fi ìròyìn ránṣẹ́ sí INEC tàbí ọlọ́pàá, INEC tàbí ọlọ́pàá kò sì ní ìwọlé tàbí bọ́tìnì kankan nínú PollSentry. PollSentry wà fún àwọn olùdìbò àti àwọn olùṣọ́ aládàáni nìkan láti pín ìkìlọ̀ tí a fìdí rẹ̀ múlẹ̀.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '7. PollSentry ọ na-eziga akụkọ m na INEC ma ọ bụ ndị uwe ojii?',
        answer:
          'Mba. PollSentry anaghị ezigara INEC ma ọ bụ ndị uwe ojii akụkọ ọ bụla, ha enweghịkwa nbanye ma ọ bụ bọtịnụ ọ bụla n’ime PollSentry. PollSentry bụ naanị maka ndị ntuli aka na ndị nlekọta nwere onwe ha ikesa ọkwa e kwadoro.',
      },
      en: {
        question: '7. Does PollSentry send my report to INEC or the police?',
        answer:
          'No. PollSentry does not send reports to INEC or the police, and INEC has no login or button anywhere in PollSentry. PollSentry is strictly for voters and independent accredited observers to share confirmed alerts.',
      },
    },
  },
  {
    id: 'demo-mode',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '8. Wetin be Demo Mode?',
        answer:
          'Demo Mode na test mode wey allow judges and voters try every feature without login. E dey use sample data only, e no fit mix with real election data, and orange DEMO MODE banner go show for top. Voter Help dey show the exact same answers whether Demo Mode dey ON or OFF.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '8. Menene Demo Mode?',
        answer:
          'Demo Mode yanayin gwaji ne da ke barin alƙalai da masu zaɓe su gwada komai ba tare da shiga asusu ba. Yana amfani da bayanan gwaji ne kawai, ba ya haɗuwa da ainihin bayanan zaɓe, kuma akwai alamar DEMO MODE a sama. Taimakon Mai Zaɓe yana nuna amsoshi iri ɗaya ko Demo Mode yana kunne ko a kashe.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '8. Kí ni Demo Mode?',
        answer:
          'Demo Mode jẹ́ ipò ìdánwò tí ó ń jẹ́ kí àwọn adájọ́ àti olùdìbò dán gbogbo ohun èlò wò láìní ìwọlé. Ó ń lo àpẹẹrẹ dátà nìkan, kò sì lè dàpọ̀ mọ́ dátà ìdìbò gidi láéláé, àmì DEMO MODE yóò sì hàn lókè. Ìrànlọ́wọ́ Olùdìbò ń fi ìdáhùn kan náà hàn yálà Demo Mode wà ní títàn tàbí pípa.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '8. Gịnị bụ Demo Mode?',
        answer:
          'Demo Mode bụ ọnọdụ nnwale nke na-enye ndị ikpe na ndị ntuli aka ohere ịnwale atụmatụ niile n’enweghị nbanye akaụntụ. Ọ na-eji naanị ihe atụ e debere, anaghịkwa agwakọta ya na ezigbo data ntuli aka, ọ na-egosikwa ọkọlọtọ DEMO MODE n’elu. Enyemaka Onye Ntuli Aka na-egosi otu azịza ahụ ma Demo Mode gbanyere ma ọ bụ gbanyụọ.',
      },
      en: {
        question: '8. What is Demo Mode?',
        answer:
          'Demo Mode is for judges and testing so anyone can try the full flow with no login. It uses seeded sample data only, never mixes with real election data, and displays a bright DEMO MODE banner. Voter Help shows the exact same answers in Demo Mode and normal mode.',
      },
    },
  },
  {
    id: 'no-observer-at-unit',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '9. Wetin go happen if no observer dey my polling unit?',
        answer:
          'You still fit send your report, and e go save with photo proof as pending. You fit check Map or Report screen to see if "Observer present" don show for your unit. Public alert go only come out after another accredited observer review and confirm the report.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '9. Idan babu mai sa ido a rumfar zaɓe ta fa?',
        answer:
          'Har yanzu za ka iya aika rahotonka, kuma za a ajiye shi da shaidar hoto yana jiran dubawa. Za ka iya duba Map ko shafin Report don ganin ko mai sa ido yana nan. Gargaɗin jama’a ba zai fita ba sai wani mai sa ido na daban ya duba ya tabbatar.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '9. Bí kò bá sí olùṣọ́ kankan ní ibùdó ìdìbò mi ńkọ́?',
        answer:
          'O ṣì lè fi ìròyìn rẹ ránṣẹ́, yóò sì dúró pẹ̀lú ẹ̀rí fọ́tò rẹ̀ ní ipò ìdádúró. O lè wo Map tàbí ojú-ewé Report láti mọ̀ bóyá olùṣọ́ ti wọlé sí ibùdó rẹ. Ìkìlọ̀ gbogbogbò kì í jáde àfi tí olùṣọ́ mìíràn bá ṣàyẹ̀wò tí ó sì fìdí rẹ̀ múlẹ̀.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '9. Kedu ma ọ bụrụ na onweghị onye nlekọta nọ na ebe ntuli aka m?',
        answer:
          'I ka nwere ike izipu akụkọ gị, a ga-echekwa ya na foto akaebe gị dị ka ihe na-eche nyocha. I nwere ike ịlele Map ma ọ bụ ihu Report iji hụ ma onye nlekọta abanyela na ebe gị. Ọkwa ọha ga-apụta naanị mgbe onye nlekọta ọzọ a kwadoro nyochara ma kwado ya.',
      },
      en: {
        question: '9. What if there is no observer at my unit?',
        answer:
          'You can still submit your report, and it stays saved with its photo proof awaiting review. You can check the Map or Report screen to see whether an observer has checked in at your polling unit. A public alert only goes out once a different accredited observer confirms it.',
      },
    },
  },
  {
    id: 'share-alert-family',
    translations: {
      // DRAFT — native Nigerian Pidgin review pending
      pcm: {
        question: '10. How I fit share alert give my family?',
        answer:
          'Open "Public Alerts" and tap the "Share Alert" button under the Alert or All-Clear card. Your phone share menu go open so you choose where you want send am. If your browser no get share menu, PollSentry go copy the message cleanly for you.',
      },
      // DRAFT — native Hausa review pending
      ha: {
        question: '10. Ta yaya zan raba gargaɗi da iyalina?',
        answer:
          'Buɗe "Public Alerts" ka danna maɓallin "Share Alert" a ƙarƙashin gargaɗin ko sanarwar All-Clear. Menu na raba saƙo a wayarka zai buɗe don ka zaɓi inda za ka tura shi. Idan burauzarka ba ta da maɓallin rabawa, PollSentry zai kwafi rubutun don ka liƙa a ko’ina.',
      },
      // DRAFT — native Yoruba review pending
      yo: {
        question: '10. Báwo ni mo ṣe lè pín ìkìlọ̀ pẹ̀lú ẹbí mi?',
        answer:
          'Ṣí "Public Alerts" kí o sì tẹ bọ́tìnì "Share Alert" lábẹ́ ìkìlọ̀ tàbí ìkéde All-Clear. Àtòjọ ìpínròyìn fóònù rẹ yóò ṣí sílẹ̀ kí o lè yan ibi tí o fẹ́ fi ránṣẹ́ sí. Bí aṣàwákiri rẹ kò bá ní ètò ìpínròyìn, PollSentry yóò da ọ̀rọ̀ náà kọ fún ọ láti lẹ̀ mọ́ ibikíbi.',
      },
      // DRAFT — native Igbo review pending
      ig: {
        question: '10. Kedu ka m ga-esi kesaa ọkwa na ezinụlọ m?',
        answer:
          'Mepee "Public Alerts" wee pịa bọtịnụ "Share Alert" n’okpuru ọkwa ma ọ bụ ozi All-Clear. Menu nkesa ekwentị gị ga-emepe ka i wee họrọ ebe ịchọrọ iziga ya. Ọ bụrụ na ihe nchọgharị gị enweghị nkesa, PollSentry ga-edepụtaghachi ozi ahụ ka i wee tinye ya ebe ọ bụla.',
      },
      en: {
        question: '10. How do I share an alert with my family?',
        answer:
          'Open "Public Alerts" and tap the "Share Alert" button on any Alert or All-Clear card. Your device share menu opens so you choose the app or contact where it goes. If share is unavailable, PollSentry copies the message to your clipboard.',
      },
    },
  },
]

// Hard rule: if a translation is missing for a language, hide that language cleanly.
// Never show English under a Hausa / Yoruba / Igbo / Pidgin label.
export function getAvailableHelpLanguages(): HelpLang[] {
  return HELP_LANG_ORDER.filter((lang) => {
    const strings = HELP_PAGE_STRINGS[lang]
    if (!strings || !strings.title.trim() || !strings.subtitle.trim()) {
      return false
    }
    return VOTER_HELP_ITEMS.every((item) => {
      const tr = item.translations[lang]
      return Boolean(tr && tr.question.trim() && tr.answer.trim())
    })
  })
}
