// Hardcoded demo data: patient, family, drug catalogue and every spoken line.

export type MedId = 'amlodipine' | 'pantoprazole'
export type Schedule = 'Morning' | 'Afternoon' | 'Evening' | 'Night'
export type Meal = 'Before Food' | 'After Breakfast' | 'After Food'
export type Role = 'doctor' | 'patient' | 'caregiver'
export type DoctorLang = 'mr' | 'hi' | 'en'

export interface Med {
  id: MedId
  name: string // how the doctor and the box name it
  mr: string // Devanagari spelling for captions and TTS
  strengthMg: number
  purpose: string
  purposeMr: string
  purposeRoman: string
  aliases: string[] // normalised spellings, incl. transliterated Devanagari
}

export const MEDS: Record<MedId, Med> = {
  amlodipine: {
    id: 'amlodipine',
    name: 'Amlodipine',
    mr: 'अमलोडिपिन',
    strengthMg: 5,
    purpose: 'Blood pressure',
    purposeMr: 'बीपीसाठी',
    purposeRoman: 'BP sathi',
    aliases: ['amlodipine', 'amlodipin', 'amalodipin', 'amalodipine', 'amlodepin', 'amlo'],
  },
  pantoprazole: {
    id: 'pantoprazole',
    name: 'Pan 40',
    mr: 'पॅन ४०',
    strengthMg: 40,
    purpose: 'Acidity',
    purposeMr: 'ॲसिडिटीसाठी',
    purposeRoman: 'acidity sathi',
    aliases: ['pantoprazole', 'pantoprazol', 'pantop', 'pantaprazol'],
  },
}

export interface PatientInfo {
  id: string
  name: string
  short: string // how the app addresses them (romanised)
  shortMr: string
  initials: string
  age: number
  sex: 'F' | 'M'
  place: string
  caregiver: string
  caregiverMr: string
  relation: string // what the caregiver calls them
}

export const PATIENTS: PatientInfo[] = [
  { id: 'sunita', name: 'Sunita Deshmukh', short: 'Sunita tai', shortMr: 'सुनीता ताई', initials: 'SD', age: 68, sex: 'F', place: 'Satara', caregiver: 'Rohan', caregiverMr: 'रोहन', relation: 'Aai' },
  { id: 'vasant', name: 'Vasant Deshmukh', short: 'Vasantrao', shortMr: 'वसंतराव', initials: 'VD', age: 74, sex: 'M', place: 'Satara', caregiver: 'Rohan', caregiverMr: 'रोहन', relation: 'Baba' },
  { id: 'kamla', name: 'Kamla Patil', short: 'Kamla tai', shortMr: 'कमला ताई', initials: 'KP', age: 71, sex: 'F', place: 'Kolhapur', caregiver: 'Meera', caregiverMr: 'मीरा', relation: 'Aaji' },
]

export const DOCTOR = 'Dr. Anjali'

/** The patient this app is currently looking at (live binding: importers see changes). */
export let PATIENT: PatientInfo = PATIENTS[0]
export function setPatientInfo(id: string) {
  PATIENT = PATIENTS.find((p) => p.id === id) ?? PATIENTS[0]
}

// Spoken lines. `mr` is Devanagari (read by TTS and shown as caption), `roman` is a subtitle.
export interface Line {
  text: string
  roman?: string
  lang: 'mr-IN' | 'hi-IN' | 'en-IN'
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const mr = (text: string, roman: string): Line => ({ text, roman, lang: 'mr-IN' })
export const en = (text: string): Line => ({ text, lang: 'en-IN' })

export const SCHEDULE_MR: Record<Schedule, [string, string]> = {
  Morning: ['सकाळी', 'sakali'],
  Afternoon: ['दुपारी', 'dupari'],
  Evening: ['संध्याकाळी', 'sandhyakali'],
  Night: ['रात्री', 'ratri'],
}

export function mealMr(meal: Meal, schedule: Schedule): [string, string] {
  if (meal === 'Before Food')
    return schedule === 'Morning'
      ? ['नाश्त्याच्या आधी, रिकाम्या पोटी', 'nashtyachya adhi, rikamya poti']
      : ['जेवणाच्या आधी, रिकाम्या पोटी', 'jevnachya adhi, rikamya poti']
  if (meal === 'After Breakfast') return ['नाश्त्यानंतर', 'nashtya nantar']
  return ['जेवणानंतर', 'jevna nantar']
}

const ORD_MR: [string, string][] = [
  ['पहिली', 'Pahili'],
  ['दुसरी', 'Dusri'],
  ['तिसरी', 'Tisri'],
]
const COUNT_MR: [string, string][] = [
  ['एक गोळी', 'ek goli'],
  ['दोन गोळ्या', 'don golya'],
  ['तीन गोळ्या', 'teen golya'],
]

export const L = {
  explainIntro: (n: number) => {
    const [c, cr] = COUNT_MR[Math.min(n, 3) - 1] ?? COUNT_MR[0]
    return mr(
      `नमस्कार ${PATIENT.shortMr}. तुम्हाला ${c} घ्यायच्या आहेत.`,
      `Namaskar ${PATIENT.short}. Tumhala ${cr} ghyaychya aahet.`,
    )
  },
  explainItem: (i: number, med: Med, schedule: Schedule, meal: Meal) => {
    const [o, or] = ORD_MR[i] ?? ORD_MR[2]
    const [s, sr] = SCHEDULE_MR[schedule]
    const [m, mrr] = mealMr(meal, schedule)
    return mr(`${o} ${med.mr}, ${s} ${m}, एक गोळी.`, `${or} ${med.name}, ${sr} ${mrr}, ek goli.`)
  },
  whenAnswer: (med: Med, schedule: Schedule, meal: Meal) => {
    const [s, sr] = SCHEDULE_MR[schedule]
    const [m, mrr] = mealMr(meal, schedule)
    return mr(`ही ${med.mr} आहे. ${s} ${m}, एक गोळी घ्या.`, `Hi ${med.name} aahe. ${cap(sr)} ${mrr}, ek goli ghya.`)
  },
  purposeAnswer: (med: Med) =>
    mr(`ही ${med.mr} आहे. ही ${med.purposeMr} आहे.`, `Hi ${med.name} aahe. Hi ${med.purposeRoman} aahe.`),
  whichPill: (names: Med[]) =>
    mr(
      `कोणती गोळी, ${names.map((m) => m.mr).join(' की ')}?`,
      `Konti goli, ${names.map((m) => m.name).join(' ki ')}?`,
    ),
  reminder: (med: Med) =>
    mr(`${PATIENT.shortMr}, ${med.mr} घ्यायची वेळ झाली आहे.`, `${PATIENT.short}, ${med.name} ghyaychi vel jhali aahe.`),
  logged: (med: Med) => mr(`छान, ${med.mr} नोंदवली गेली आहे.`, `Chhan, ${med.name} nondavli geli aahe.`),
  loggedMany: () => mr('छान, दोन्ही गोळ्या नोंदवल्या गेल्या आहेत.', 'Chhan, donhi golya nondavlya gelya aahet.'),
  snooze: (min: number) =>
    mr(`ठीक आहे, ${min} मिनिटांनंतर पुन्हा आठवण करीन.`, `Thik aahe, ${min} minute nantar punha athvan karin.`),
  askBoth: (meds: Med[]) =>
    mr(
      `${meds.map((m) => m.mr).join(' आणि ')}, दोन्ही घेतल्या का?`,
      `${meds.map((m) => m.name).join(' ani ')}, donhi ghetlya ka?`,
    ),
  nothingLogged: () => mr('ठीक आहे, मी काहीही नोंदवलं नाही.', 'Thik aahe, me kahihi nondavla nahi.'),
  already: () => mr('तुम्ही ही गोळी आधीच घेतली आहे.', 'Tumhi hi goli aadhich ghetli aahe.'),
  unclear: () =>
    mr('आवाज स्पष्ट येत नाहीये, कृपया जवळ येऊन पुन्हा बोला.', 'Aawaz spashta yet nahiye, krupaya jawal yeun punha bola.'),
  silenceAsk: () => mr(`${PATIENT.shortMr}, तुम्ही गोळी घेतली का?`, `${PATIENT.short}, tumhi goli ghetli ka?`),
  pending: () =>
    mr('ठीक आहे, मी थोड्या वेळाने पुन्हा आठवण करीन.', 'Thik aahe, me thodya velane punha athvan karin.'),
  repeatBack: (heard: string) =>
    mr(`तुम्ही म्हणालात, "${heard}". गोळी घेतली का? हो की नाही?`, `Tumhi mhanalat, "${heard}". Goli ghetli ka? Ho ki nahi?`),
  safeDoctor: () =>
    mr(
      'मी औषधाचे प्रमाण बदलू शकत नाही. कृपया लगेच तुमच्या डॉक्टरांशी बोला.',
      'Me aushadhache praman badlu shakat nahi. Krupaya lagech tumchya doctoranshi bola.',
    ),
  askDoctor: () =>
    mr(`हा प्रश्न कृपया तुमच्या डॉक्टरांना विचारा. मी तो ${PATIENT.caregiverMr}ला कळवला आहे.`, `Ha prashna krupaya tumchya doctorana vichara. Me to ${PATIENT.caregiver}la kalavla aahe.`),
  notUnderstood: () =>
    mr('माफ करा, समजलं नाही. गोळी घेतली असेल तर "हो" म्हणा.', 'Maaf kara, samajla nahi. Goli ghetli asel tar "ho" mhana.'),
  howFeeling: () => mr('तुम्हाला कसं वाटतंय? सांगा.', 'Tumhala kasa vatatay? Sanga.'),
  symptomSaved: () =>
    mr(`धन्यवाद. मी हे नोंदवलं आहे आणि ${PATIENT.caregiverMr}ला कळवलं आहे.`, `Dhanyavad. Me he nondavla aahe ani ${PATIENT.caregiver}la kalavla aahe.`),
  caregiverNudge: () =>
    mr(`${PATIENT.shortMr}, तुमची गोळी घ्यायची राहिली आहे, कृपया घ्या.`, `${PATIENT.short}, tumchi goli ghyaychi rahili aahe, krupaya ghya.`),
  noMeds: () =>
    mr('अजून डॉक्टरांनी औषधे पाठवली नाहीत.', 'Ajun doctorani aushadhe pathavli nahit.'),
  allDone: () => mr('आजच्या सगळ्या गोळ्या घेऊन झाल्या आहेत. छान!', 'Aajchya saglya golya gheun jhalya aahet. Chhan!'),
  emergency: () =>
    mr(`घाबरू नका. मी ${PATIENT.caregiverMr}ला कळवत आहे. मदतीसाठी लाल बटण दाबा.`, `Ghabru naka. Me ${PATIENT.caregiver}la kalavat aahe. Madatisathi lal button daba.`),
  newRx: () => mr(`${PATIENT.shortMr}, डॉक्टरांनी नवीन औषधे पाठवली आहेत.`, `${PATIENT.short}, doctorani navin aushadhe pathavli aahet.`),
  askMe: () => mr('समजून घ्यायला विचारा: माझी औषधे समजावून सांगा.', 'Samjun ghyayla vichara: majhi aushadhe samjavun sanga.'),
  listeningPrompt: () => mr('मी ऐकत आहे, बोला.', 'Me aikat aahe, bola.'),
  micUnavailable: () =>
    mr('माइक चालू होत नाहीये. कृपया खालची बटणे वापरा.', 'Mic chalu hot nahiye. Krupaya khalchi buttons vapra.'),
}
