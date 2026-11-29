// Hardcoded demo data: patient, family, drug catalogue and every spoken line.

export type MedId =
  | 'amlodipine' | 'pantoprazole' | 'metformin' | 'glimepiride' | 'telmisartan' | 'atorvastatin' | 'aspirin' | 'paracetamol'
export type Schedule = 'Now' | 'Morning' | 'Afternoon' | 'Evening' | 'Night'
export type Meal = 'Before Food' | 'After Breakfast' | 'After Food'
export type Role = 'doctor' | 'patient' | 'caregiver'
export type DoctorLang = 'mr' | 'hi' | 'en'

export interface Med {
  id: MedId
  name: string // how the doctor and the box name it
  mr: string // Devanagari spelling for captions and TTS
  strengthMg: number // usual strength
  strengths: number[] // strengths that exist
  purpose: string
  purposeMr: string
  purposeRoman: string
  hi: string
  purposeHi: string
  purposeHiRoman: string
  aliases: string[] // normalised spellings, incl. transliterated Devanagari
}

export const MEDS: Record<MedId, Med> = {
  amlodipine: {
    id: 'amlodipine',
    name: 'Amlodipine',
    mr: 'अमलोडिपिन',
    strengthMg: 5,
    strengths: [2.5, 5, 10],
    purpose: 'Blood pressure',
    purposeMr: 'बीपीसाठी',
    purposeRoman: 'BP sathi',
    hi: 'एमलोडिपिन',
    purposeHi: 'बीपी के लिए',
    purposeHiRoman: 'BP ke liye',
    aliases: ['amlodipine', 'amlodipin', 'amalodipin', 'amalodipine', 'amlodepin', 'amlo'],
  },
  pantoprazole: {
    id: 'pantoprazole',
    name: 'Pan 40',
    mr: 'पॅन ४०',
    strengthMg: 40,
    strengths: [20, 40],
    purpose: 'Acidity',
    purposeMr: 'ॲसिडिटीसाठी',
    purposeRoman: 'acidity sathi',
    hi: 'पैन 40',
    purposeHi: 'एसिडिटी के लिए',
    purposeHiRoman: 'acidity ke liye',
    aliases: ['pantoprazole', 'pantoprazol', 'pantop', 'pantaprazol'],
  },
  metformin: {
    id: 'metformin',
    name: 'Metformin',
    mr: 'मेटफॉर्मिन',
    strengthMg: 500,
    strengths: [500, 850, 1000],
    purpose: 'Diabetes',
    purposeMr: 'साखरेसाठी',
    purposeRoman: 'sakharesathi',
    hi: 'मेटफॉर्मिन',
    purposeHi: 'शुगर के लिए',
    purposeHiRoman: 'sugar ke liye',
    aliases: ['metformin', 'metformine', 'metaformin', 'metfarmin', 'glycomet'],
  },
  glimepiride: {
    id: 'glimepiride',
    name: 'Glimepiride',
    mr: 'ग्लिमेपिराइड',
    strengthMg: 1,
    strengths: [1, 2, 4],
    purpose: 'Diabetes',
    purposeMr: 'साखरेसाठी',
    purposeRoman: 'sakharesathi',
    hi: 'ग्लिमेपिराइड',
    purposeHi: 'शुगर के लिए',
    purposeHiRoman: 'sugar ke liye',
    aliases: ['glimepiride', 'glimepirid', 'glimipiride', 'glimiprid', 'amaryl'],
  },
  telmisartan: {
    id: 'telmisartan',
    name: 'Telmisartan',
    mr: 'टेल्मिसार्टन',
    strengthMg: 40,
    strengths: [20, 40, 80],
    purpose: 'Blood pressure',
    purposeMr: 'बीपीसाठी',
    purposeRoman: 'BP sathi',
    hi: 'टेल्मिसर्टन',
    purposeHi: 'बीपी के लिए',
    purposeHiRoman: 'BP ke liye',
    aliases: ['telmisartan', 'telmisartun', 'telmisartaan', 'telmi'],
  },
  atorvastatin: {
    id: 'atorvastatin',
    name: 'Atorvastatin',
    mr: 'ॲटोर्व्हास्टॅटिन',
    strengthMg: 10,
    strengths: [10, 20, 40],
    purpose: 'Cholesterol',
    purposeMr: 'कोलेस्टेरॉलसाठी',
    purposeRoman: 'cholesterol sathi',
    hi: 'एटोरवास्टेटिन',
    purposeHi: 'कोलेस्ट्रॉल के लिए',
    purposeHiRoman: 'cholesterol ke liye',
    aliases: ['atorvastatin', 'atorvastatine', 'atorvastetin', 'atorva'],
  },
  aspirin: {
    id: 'aspirin',
    name: 'Aspirin',
    mr: 'ॲस्पिरिन',
    strengthMg: 75,
    strengths: [75, 150],
    purpose: 'The heart',
    purposeMr: 'हृदयासाठी',
    purposeRoman: 'hrudayasathi',
    hi: 'एस्पिरिन',
    purposeHi: 'दिल के लिए',
    purposeHiRoman: 'dil ke liye',
    aliases: ['aspirin', 'asprin', 'ecosprin', 'ekosprin'],
  },
  paracetamol: {
    id: 'paracetamol',
    name: 'Paracetamol',
    mr: 'पॅरासिटामॉल',
    strengthMg: 500,
    strengths: [500, 650],
    purpose: 'Fever and pain',
    purposeMr: 'ताप आणि दुखण्यासाठी',
    purposeRoman: 'taap ani dukhnyasathi',
    hi: 'पैरासिटामोल',
    purposeHi: 'बुखार और दर्द के लिए',
    purposeHiRoman: 'bukhar aur dard ke liye',
    aliases: ['paracetamol', 'paracetamole', 'parasitamol', 'paracitamol', 'crocin', 'dolo'],
  },
}

export interface PatientInfo {
  id: string
  name: string
  short: string // how the app addresses them (romanised)
  shortMr: string
  shortHi: string
  initials: string
  age: number
  sex: 'F' | 'M'
  place: string
  caregiver: string
  caregiverMr: string
  relation: string // what the caregiver calls them
}

export const PATIENTS: PatientInfo[] = [
  { id: 'sunita', name: 'Sunita Deshmukh', short: 'Sunita tai', shortMr: 'सुनीता ताई', shortHi: 'सुनीता जी', initials: 'SD', age: 68, sex: 'F', place: 'Satara', caregiver: 'Rohan', caregiverMr: 'रोहन', relation: 'Aai' },
  { id: 'vasant', name: 'Vasant Deshmukh', short: 'Vasantrao', shortMr: 'वसंतराव', shortHi: 'वसंत जी', initials: 'VD', age: 74, sex: 'M', place: 'Satara', caregiver: 'Rohan', caregiverMr: 'रोहन', relation: 'Baba' },
  { id: 'kamla', name: 'Kamla Patil', short: 'Kamla tai', shortMr: 'कमला ताई', shortHi: 'कमला जी', initials: 'KP', age: 71, sex: 'F', place: 'Kolhapur', caregiver: 'Meera', caregiverMr: 'मीरा', relation: 'Aaji' },
]

export const DOCTOR = 'Dr. Anjali'

/** The patient this app is currently looking at (live binding: importers see changes). */
export let PATIENT: PatientInfo = PATIENTS[0]
export function setPatientInfo(id: string) {
  PATIENT = PATIENTS.find((p) => p.id === id) ?? PATIENTS[0]
}

// --- The language the patient app speaks (chosen per patient, synced across tabs) ---
export type PatientLang = 'mr' | 'hi' | 'en'
export const PATIENT_LANGS: { id: PatientLang; label: string; sub: string }[] = [
  { id: 'mr', label: 'मराठी', sub: 'Marathi' },
  { id: 'hi', label: 'हिंदी', sub: 'Hindi' },
  { id: 'en', label: 'English', sub: 'English' },
]
export const SPEECH_LANG: Record<PatientLang, 'mr-IN' | 'hi-IN' | 'en-IN'> = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' }

/** Live binding: the current patient's language. */
export let LANG: PatientLang = 'mr'
export function setLangInfo(l: PatientLang | undefined) {
  LANG = l === 'hi' || l === 'en' ? l : 'mr'
}

// Spoken lines. `text` is read by TTS and shown as caption, `roman` is a subtitle.
export interface Line {
  text: string
  roman?: string
  lang: 'mr-IN' | 'hi-IN' | 'en-IN'
}

type Pair = [string, string]
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const en = (text: string): Line => ({ text, lang: 'en-IN' })

/** Pick the line for the current language: [Marathi, roman], [Hindi, roman], English. */
const say3 = (m: Pair, h: Pair, e: string): Line =>
  LANG === 'hi'
    ? { text: h[0], roman: h[1], lang: 'hi-IN' }
    : LANG === 'en'
      ? { text: e, lang: 'en-IN' }
      : { text: m[0], roman: m[1], lang: 'mr-IN' }

/** How the app addresses the patient in the current language. */
export const patientName = () => (LANG === 'hi' ? PATIENT.shortHi : LANG === 'en' ? PATIENT.short : PATIENT.shortMr)
const medHi = (m: Med) => m.hi

const SCHEDULE: Record<Schedule, { mr: Pair; hi: Pair; en: string }> = {
  Now: { mr: ['आत्ता', 'atta'], hi: ['अभी', 'abhi'], en: 'now' },
  Morning: { mr: ['सकाळी', 'sakali'], hi: ['सुबह', 'subah'], en: 'in the morning' },
  Afternoon: { mr: ['दुपारी', 'dupari'], hi: ['दोपहर में', 'dopahar mein'], en: 'in the afternoon' },
  Evening: { mr: ['संध्याकाळी', 'sandhyakali'], hi: ['शाम को', 'sham ko'], en: 'in the evening' },
  Night: { mr: ['रात्री', 'ratri'], hi: ['रात को', 'raat ko'], en: 'at night' },
}

function mealWords(meal: Meal, schedule: Schedule): { mr: Pair; hi: Pair; en: string } {
  if (meal === 'Before Food')
    return schedule === 'Morning'
      ? {
          mr: ['नाश्त्याच्या आधी, रिकाम्या पोटी', 'nashtyachya adhi, rikamya poti'],
          hi: ['नाश्ते से पहले, खाली पेट', 'nashte se pehle, khali pet'],
          en: 'before breakfast, on an empty stomach',
        }
      : {
          mr: ['जेवणाच्या आधी, रिकाम्या पोटी', 'jevnachya adhi, rikamya poti'],
          hi: ['खाने से पहले, खाली पेट', 'khane se pehle, khali pet'],
          en: 'before food, on an empty stomach',
        }
  if (meal === 'After Breakfast') return { mr: ['नाश्त्यानंतर', 'nashtya nantar'], hi: ['नाश्ते के बाद', 'nashte ke baad'], en: 'after breakfast' }
  return { mr: ['जेवणानंतर', 'jevna nantar'], hi: ['खाने के बाद', 'khane ke baad'], en: 'after food' }
}

/** "When" and "meal" words for on-screen captions, in the current language. */
export function whenWords(schedule: Schedule, meal: Meal): [string, string] {
  const s = SCHEDULE[schedule]
  const m = mealWords(meal, schedule)
  if (LANG === 'hi') return [s.hi[0], m.hi[0]]
  if (LANG === 'en') return [cap(s.en), m.en]
  return [s.mr[0], m.mr[0]]
}

const ORD: { mr: Pair; hi: Pair; en: string }[] = [
  { mr: ['पहिली', 'Pahili'], hi: ['पहली', 'Pehli'], en: 'First' },
  { mr: ['दुसरी', 'Dusri'], hi: ['दूसरी', 'Doosri'], en: 'Second' },
  { mr: ['तिसरी', 'Tisri'], hi: ['तीसरी', 'Teesri'], en: 'Third' },
  { mr: ['चौथी', 'Chauthi'], hi: ['चौथी', 'Chauthi'], en: 'Fourth' },
  { mr: ['पाचवी', 'Pachvi'], hi: ['पाँचवीं', 'Panchvi'], en: 'Fifth' },
  { mr: ['सहावी', 'Sahavi'], hi: ['छठी', 'Chhathi'], en: 'Sixth' },
  { mr: ['सातवी', 'Satvi'], hi: ['सातवीं', 'Saatvi'], en: 'Seventh' },
  { mr: ['आठवी', 'Athvi'], hi: ['आठवीं', 'Aathvi'], en: 'Eighth' },
]
const COUNT: { mr: Pair; hi: Pair; en: string }[] = [
  { mr: ['एक गोळी', 'ek goli'], hi: ['एक गोली', 'ek goli'], en: 'one tablet' },
  { mr: ['दोन गोळ्या', 'don golya'], hi: ['दो गोलियाँ', 'do goliyan'], en: 'two tablets' },
  { mr: ['तीन गोळ्या', 'teen golya'], hi: ['तीन गोलियाँ', 'teen goliyan'], en: 'three tablets' },
  { mr: ['चार गोळ्या', 'char golya'], hi: ['चार गोलियाँ', 'char goliyan'], en: 'four tablets' },
  { mr: ['पाच गोळ्या', 'pach golya'], hi: ['पाँच गोलियाँ', 'panch goliyan'], en: 'five tablets' },
  { mr: ['सहा गोळ्या', 'saha golya'], hi: ['छह गोलियाँ', 'chhah goliyan'], en: 'six tablets' },
  { mr: ['सात गोळ्या', 'saat golya'], hi: ['सात गोलियाँ', 'saat goliyan'], en: 'seven tablets' },
  { mr: ['आठ गोळ्या', 'aath golya'], hi: ['आठ गोलियाँ', 'aath goliyan'], en: 'eight tablets' },
]

export const L = {
  explainIntro: (n: number) => {
    const c = COUNT[Math.min(n, COUNT.length) - 1] ?? COUNT[0]
    return say3(
      [`नमस्कार ${PATIENT.shortMr}. तुम्हाला ${c.mr[0]} घ्यायच्या आहेत.`, `Namaskar ${PATIENT.short}. Tumhala ${c.mr[1]} ghyaychya aahet.`],
      [`नमस्ते ${PATIENT.shortHi}. आपको ${c.hi[0]} लेनी हैं.`, `Namaste ${PATIENT.short}. Aapko ${c.hi[1]} leni hain.`],
      `Hello ${PATIENT.short}. You have ${c.en} to take.`,
    )
  },
  explainItem: (i: number, med: Med, schedule: Schedule, meal: Meal) => {
    const o = ORD[i] ?? ORD[ORD.length - 1]
    const s = SCHEDULE[schedule]
    const m = mealWords(meal, schedule)
    return say3(
      [`${o.mr[0]} ${med.mr}, ${s.mr[0]} ${m.mr[0]}, एक गोळी.`, `${o.mr[1]} ${med.name}, ${s.mr[1]} ${m.mr[1]}, ek goli.`],
      [`${o.hi[0]} ${medHi(med)}, ${s.hi[0]} ${m.hi[0]}, एक गोली.`, `${o.hi[1]} ${med.name}, ${s.hi[1]} ${m.hi[1]}, ek goli.`],
      `${o.en}, ${med.name}, one tablet ${s.en}, ${m.en}.`,
    )
  },
  whenAnswer: (med: Med, schedule: Schedule, meal: Meal) => {
    const s = SCHEDULE[schedule]
    const m = mealWords(meal, schedule)
    return say3(
      [`ही ${med.mr} आहे. ${s.mr[0]} ${m.mr[0]}, एक गोळी घ्या.`, `Hi ${med.name} aahe. ${cap(s.mr[1])} ${m.mr[1]}, ek goli ghya.`],
      [`यह ${medHi(med)} है. ${s.hi[0]} ${m.hi[0]}, एक गोली लीजिए.`, `Yeh ${med.name} hai. ${cap(s.hi[1])} ${m.hi[1]}, ek goli lijiye.`],
      `This is ${med.name}. Take one tablet ${s.en}, ${m.en}.`,
    )
  },
  purposeAnswer: (med: Med) =>
    say3(
      [`ही ${med.mr} आहे. ही ${med.purposeMr} आहे.`, `Hi ${med.name} aahe. Hi ${med.purposeRoman} aahe.`],
      [`यह ${medHi(med)} है. यह ${med.purposeHi} है.`, `Yeh ${med.name} hai. Yeh ${med.purposeHiRoman} hai.`],
      `This is ${med.name}. It is for ${med.purpose.toLowerCase()}.`,
    ),
  whichPill: (names: Med[]) =>
    say3(
      [`कोणती गोळी, ${names.map((m) => m.mr).join(' की ')}?`, `Konti goli, ${names.map((m) => m.name).join(' ki ')}?`],
      [`कौन सी गोली, ${names.map(medHi).join(' या ')}?`, `Kaun si goli, ${names.map((m) => m.name).join(' ya ')}?`],
      `Which tablet, ${names.map((m) => m.name).join(' or ')}?`,
    ),
  reminder: (med: Med) =>
    say3(
      [`${PATIENT.shortMr}, ${med.mr} घ्यायची वेळ झाली आहे.`, `${PATIENT.short}, ${med.name} ghyaychi vel jhali aahe.`],
      [`${PATIENT.shortHi}, ${medHi(med)} लेने का समय हो गया है.`, `${PATIENT.short}, ${med.name} lene ka samay ho gaya hai.`],
      `${PATIENT.short}, it's time to take ${med.name}.`,
    ),
  logged: (med: Med) =>
    say3(
      [`छान, ${med.mr} नोंदवली गेली आहे.`, `Chhan, ${med.name} nondavli geli aahe.`],
      [`बहुत अच्छा, ${medHi(med)} दर्ज हो गई है.`, `Bahut achha, ${med.name} darj ho gayi hai.`],
      `Great, ${med.name} is logged.`,
    ),
  loggedMany: (n = 2) =>
    n === 2
      ? say3(
          ['छान, दोन्ही गोळ्या नोंदवल्या गेल्या आहेत.', 'Chhan, donhi golya nondavlya gelya aahet.'],
          ['बहुत अच्छा, दोनों गोलियाँ दर्ज हो गई हैं.', 'Bahut achha, dono goliyan darj ho gayi hain.'],
          'Great, both tablets are logged.',
        )
      : say3(
          ['छान, सगळ्या गोळ्या नोंदवल्या गेल्या आहेत.', 'Chhan, saglya golya nondavlya gelya aahet.'],
          ['बहुत अच्छा, सारी गोलियाँ दर्ज हो गई हैं.', 'Bahut achha, saari goliyan darj ho gayi hain.'],
          'Great, all the tablets are logged.',
        ),
  snooze: (min: number) =>
    say3(
      [`ठीक आहे, ${min} मिनिटांनंतर पुन्हा आठवण करीन.`, `Thik aahe, ${min} minute nantar punha athvan karin.`],
      [`ठीक है, ${min} मिनट बाद फिर से याद दिलाया जाएगा.`, `Theek hai, ${min} minute baad phir se yaad dilaya jayega.`],
      `Okay, I'll remind you again in ${min} minutes.`,
    ),
  askBoth: (meds: Med[]) =>
    say3(
      [`${meds.map((m) => m.mr).join(' आणि ')}, दोन्ही घेतल्या का?`, `${meds.map((m) => m.name).join(' ani ')}, donhi ghetlya ka?`],
      [`${meds.map(medHi).join(' और ')}, दोनों ले लीं?`, `${meds.map((m) => m.name).join(' aur ')}, dono le li?`],
      `${meds.map((m) => m.name).join(' and ')}, did you take ${meds.length === 2 ? 'both' : 'all of them'}?`,
    ),
  nothingLogged: () =>
    say3(
      ['ठीक आहे, मी काहीही नोंदवलं नाही.', 'Thik aahe, me kahihi nondavla nahi.'],
      ['ठीक है, कुछ भी दर्ज नहीं किया गया.', 'Theek hai, kuchh bhi darj nahin kiya gaya.'],
      "Okay, I haven't logged anything.",
    ),
  already: () =>
    say3(
      ['तुम्ही ही गोळी आधीच घेतली आहे.', 'Tumhi hi goli aadhich ghetli aahe.'],
      ['यह गोली पहले ही ली जा चुकी है.', 'Yeh goli pehle hi li ja chuki hai.'],
      "You've already taken this tablet.",
    ),
  unclear: () =>
    say3(
      ['आवाज स्पष्ट येत नाहीये, कृपया जवळ येऊन पुन्हा बोला.', 'Aawaz spashta yet nahiye, krupaya jawal yeun punha bola.'],
      ['आवाज़ साफ़ नहीं आ रही, कृपया पास आकर फिर से बोलिए.', 'Aawaz saaf nahin aa rahi, kripaya paas aakar phir se boliye.'],
      "I can't hear you clearly. Please come closer and say it again.",
    ),
  silenceAsk: () =>
    say3(
      [`${PATIENT.shortMr}, तुम्ही गोळी घेतली का?`, `${PATIENT.short}, tumhi goli ghetli ka?`],
      [`${PATIENT.shortHi}, क्या आपने गोली ली?`, `${PATIENT.short}, kya aapne goli li?`],
      `${PATIENT.short}, did you take your tablet?`,
    ),
  pending: () =>
    say3(
      ['ठीक आहे, मी थोड्या वेळाने पुन्हा आठवण करीन.', 'Thik aahe, me thodya velane punha athvan karin.'],
      ['ठीक है, थोड़ी देर में फिर से याद दिलाया जाएगा.', 'Theek hai, thodi der mein phir se yaad dilaya jayega.'],
      "Okay, I'll remind you again in a little while.",
    ),
  repeatBack: (heard: string) =>
    say3(
      [`तुम्ही म्हणालात, "${heard}". गोळी घेतली का? हो की नाही?`, `Tumhi mhanalat, "${heard}". Goli ghetli ka? Ho ki nahi?`],
      [`आपने कहा, "${heard}". क्या गोली ली? हाँ या नहीं?`, `Aapne kaha, "${heard}". Kya goli li? Haan ya nahin?`],
      `You said, "${heard}". Did you take the tablet? Yes or no?`,
    ),
  safeDoctor: () =>
    say3(
      ['मी औषधाचे प्रमाण बदलू शकत नाही. कृपया लगेच तुमच्या डॉक्टरांशी बोला.', 'Me aushadhache praman badlu shakat nahi. Krupaya lagech tumchya doctoranshi bola.'],
      ['दवा की मात्रा यहाँ से नहीं बदली जा सकती. कृपया तुरंत अपने डॉक्टर से बात कीजिए.', 'Dava ki matra yahan se nahin badli ja sakti. Kripaya turant apne doctor se baat kijiye.'],
      "I can't change your medicine dose. Please talk to your doctor right away.",
    ),
  askDoctor: () =>
    say3(
      [`हा प्रश्न कृपया तुमच्या डॉक्टरांना विचारा. मी तो ${PATIENT.caregiverMr}ला कळवला आहे.`, `Ha prashna krupaya tumchya doctorana vichara. Me to ${PATIENT.caregiver}la kalavla aahe.`],
      [`यह सवाल कृपया अपने डॉक्टर से पूछिए. ${PATIENT.caregiverMr} को बता दिया गया है.`, `Yeh sawal kripaya apne doctor se poochhiye. ${PATIENT.caregiver} ko bata diya gaya hai.`],
      `Please ask your doctor this question. I've let ${PATIENT.caregiver} know.`,
    ),
  notUnderstood: () =>
    say3(
      ['माफ करा, समजलं नाही. गोळी घेतली असेल तर "हो" म्हणा.', 'Maaf kara, samajla nahi. Goli ghetli asel tar "ho" mhana.'],
      ['माफ़ कीजिए, समझ नहीं आया. गोली ले ली हो तो "हाँ" कहिए.', 'Maaf kijiye, samajh nahin aaya. Goli le li ho to "haan" kahiye.'],
      `Sorry, I didn't understand. If you've taken the tablet, say "yes".`,
    ),
  howFeeling: () =>
    say3(
      ['तुम्हाला कसं वाटतंय? सांगा.', 'Tumhala kasa vatatay? Sanga.'],
      ['आप कैसा महसूस कर रहे हैं? बताइए.', 'Aap kaisa mehsoos kar rahe hain? Bataiye.'],
      'How are you feeling? Tell me.',
    ),
  symptomSaved: () =>
    say3(
      [`धन्यवाद. मी हे नोंदवलं आहे आणि ${PATIENT.caregiverMr}ला कळवलं आहे.`, `Dhanyavad. Me he nondavla aahe ani ${PATIENT.caregiver}la kalavla aahe.`],
      [`धन्यवाद. यह दर्ज कर लिया गया है और ${PATIENT.caregiverMr} को बता दिया गया है.`, `Dhanyavaad. Yeh darj kar liya gaya hai aur ${PATIENT.caregiver} ko bata diya gaya hai.`],
      `Thank you. I've noted this and told ${PATIENT.caregiver}.`,
    ),
  caregiverNudge: () =>
    say3(
      [`${PATIENT.shortMr}, तुमची गोळी घ्यायची राहिली आहे, कृपया घ्या.`, `${PATIENT.short}, tumchi goli ghyaychi rahili aahe, krupaya ghya.`],
      [`${PATIENT.shortHi}, आपकी गोली लेनी बाकी है, कृपया ले लीजिए.`, `${PATIENT.short}, aapki goli leni baaki hai, kripaya le lijiye.`],
      `${PATIENT.short}, you still have a tablet to take. Please take it.`,
    ),
  noMeds: () =>
    say3(
      ['अजून डॉक्टरांनी औषधे पाठवली नाहीत.', 'Ajun doctorani aushadhe pathavli nahit.'],
      ['डॉक्टर ने अभी तक दवाइयाँ नहीं भेजी हैं.', 'Doctor ne abhi tak davaiyan nahin bheji hain.'],
      "The doctor hasn't sent any medicines yet.",
    ),
  allDone: () =>
    say3(
      ['आजच्या सगळ्या गोळ्या घेऊन झाल्या आहेत. छान!', 'Aajchya saglya golya gheun jhalya aahet. Chhan!'],
      ['आज की सारी गोलियाँ ले ली गई हैं. बहुत अच्छा!', 'Aaj ki saari goliyan le li gayi hain. Bahut achha!'],
      "You've taken all of today's tablets. Well done!",
    ),
  emergency: () =>
    say3(
      [`घाबरू नका. मी ${PATIENT.caregiverMr}ला कळवत आहे. मदतीसाठी लाल बटण दाबा.`, `Ghabru naka. Me ${PATIENT.caregiver}la kalavat aahe. Madatisathi lal button daba.`],
      [`घबराइए मत. ${PATIENT.caregiverMr} को ख़बर दी जा रही है. मदद के लिए लाल बटन दबाइए.`, `Ghabraiye mat. ${PATIENT.caregiver} ko khabar di ja rahi hai. Madad ke liye laal button dabaiye.`],
      `Don't worry. I'm letting ${PATIENT.caregiver} know. Press the red button for help.`,
    ),
  newRx: () =>
    say3(
      [`${PATIENT.shortMr}, डॉक्टरांनी नवीन औषधे पाठवली आहेत.`, `${PATIENT.short}, doctorani navin aushadhe pathavli aahet.`],
      [`${PATIENT.shortHi}, डॉक्टर ने नई दवाइयाँ भेजी हैं.`, `${PATIENT.short}, doctor ne nayi davaiyan bheji hain.`],
      `${PATIENT.short}, the doctor has sent new medicines.`,
    ),
  askMe: () =>
    say3(
      ['समजून घ्यायला विचारा: माझी औषधे समजावून सांगा.', 'Samjun ghyayla vichara: majhi aushadhe samjavun sanga.'],
      ['समझने के लिए पूछिए: मेरी दवाइयाँ समझाओ.', 'Samajhne ke liye poochhiye: meri davaiyan samjhao.'],
      'To understand them, ask: explain my medicines.',
    ),
  listeningPrompt: () =>
    say3(['मी ऐकत आहे, बोला.', 'Me aikat aahe, bola.'], ['जी, बोलिए.', 'Ji, boliye.'], "I'm listening, go ahead."),
  micUnavailable: () =>
    say3(
      ['माइक चालू होत नाहीये. कृपया खालची बटणे वापरा.', 'Mic chalu hot nahiye. Krupaya khalchi buttons vapra.'],
      ['माइक चालू नहीं हो रहा. कृपया नीचे के बटन इस्तेमाल कीजिए.', 'Mic chalu nahin ho raha. Kripaya neeche ke button istemaal kijiye.'],
      "The mic isn't working. Please use the buttons below.",
    ),
}

/** On-screen words of the patient app. */
const UI_TEXT = {
  mr: {
    hello: 'नमस्कार,',
    progress: (n: number, t: number) => `आज ${n} पैकी ${t} घेतल्या`,
    next: 'पुढची',
    speak: 'बोला',
    medsHere: 'औषधे इथे दिसतील',
    feeling: 'तब्येत सांगा',
    seePills: 'गोळ्या पहा',
    myPills: 'माझ्या गोळ्या',
    help: 'मदत',
    status: { upcoming: 'बाकी', taken: 'घेतली', snoozed: 'नंतर', missed: 'राहिली', pending: 'बाकी' },
    tomorrow: 'उद्या',
    sayTaken: ['“हो, घेतली”', 'Ho, ghetli'] as Pair,
    taken: 'घेतली',
    later: 'नंतर',
    callDoctor: 'डॉक्टरांना फोन करा',
    needHelp: 'मदत हवी आहे?',
    ambulance: '१०८ ॲम्ब्युलन्स',
    callCaregiver: () => `${PATIENT.caregiverMr}ला फोन`,
    callDoc: 'डॉक्टरांना फोन',
    close: 'बंद करा',
    tapToStart: 'सुरू करण्यासाठी दाबा',
  },
  hi: {
    hello: 'नमस्ते,',
    progress: (n: number, t: number) => `आज ${n} में से ${t} लीं`,
    next: 'अगली',
    speak: 'बोलिए',
    medsHere: 'दवाइयाँ यहाँ दिखेंगी',
    feeling: 'हाल बताइए',
    seePills: 'गोलियाँ देखें',
    myPills: 'मेरी गोलियाँ',
    help: 'मदद',
    status: { upcoming: 'बाकी', taken: 'ली', snoozed: 'बाद में', missed: 'छूटी', pending: 'बाकी' },
    tomorrow: 'कल',
    sayTaken: ['“हाँ, ले ली”', 'Haan, le li'] as Pair,
    taken: 'ले ली',
    later: 'बाद में',
    callDoctor: 'डॉक्टर को फ़ोन करें',
    needHelp: 'मदद चाहिए?',
    ambulance: '108 एम्बुलेंस',
    callCaregiver: () => `${PATIENT.caregiverMr} को फ़ोन`,
    callDoc: 'डॉक्टर को फ़ोन',
    close: 'बंद करें',
    tapToStart: 'शुरू करने के लिए दबाइए',
  },
  en: {
    hello: 'Hello,',
    progress: (n: number, t: number) => `${t} of ${n} taken today`,
    next: 'Next',
    speak: 'Speak',
    medsHere: 'Medicines will show here',
    feeling: 'How I feel',
    seePills: 'See pills',
    myPills: 'My pills',
    help: 'Help',
    status: { upcoming: 'Later', taken: 'Taken', snoozed: 'Later', missed: 'Missed', pending: 'Due' },
    tomorrow: 'Tmrw',
    sayTaken: ['“Yes, I took it”', ''] as Pair,
    taken: 'Taken',
    later: 'Later',
    callDoctor: 'Call the doctor',
    needHelp: 'Need help?',
    ambulance: '108 Ambulance',
    callCaregiver: () => `Call ${PATIENT.caregiver}`,
    callDoc: 'Call the doctor',
    close: 'Close',
    tapToStart: 'Tap to start',
  },
}
export const ui = () => UI_TEXT[LANG]
