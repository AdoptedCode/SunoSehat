// One parser for real speech and demo chips.
// Devanagari is transliterated to Latin, everything is normalised, then keywords are
// fuzzy-matched (edit distance <= 2) so accents, Hinglish and misheard words still land.

import { MEDS, type Meal, type MedId, type Schedule } from './data'

// ---------- Devanagari -> rough Latin ----------
const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ru', 'ए': 'e', 'ऐ': 'ai',
  'ओ': 'o', 'औ': 'au', 'ॲ': 'a', 'ऑ': 'o', 'ऍ': 'e',
}
const MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ru', 'े': 'e', 'ै': 'ai', 'ो': 'o',
  'ौ': 'au', 'ॅ': 'a', 'ॉ': 'o',
}
const CONS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh',
  'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd',
  'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r',
  'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
}
const DIGITS = '०१२३४५६७८९'

export function transliterate(input: string): string {
  let out = ''
  const chars = Array.from(input)
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    const next = chars[i + 1]
    if (CONS[c]) {
      out += CONS[c]
      if (next === '़') i++ // nukta: ignore
      const after = chars[i + 1]
      if (after && MATRAS[after]) {
        out += MATRAS[after]
        i++
      } else if (after === '्') {
        i++
      } else {
        // inherent schwa, dropped at the end of a word
        const isWordEnd = !after || !/[ऀ-ॿ]/.test(after) || after === 'ं' || after === 'ः'
        if (!isWordEnd || after === 'ं') out += 'a'
      }
    } else if (VOWELS[c]) out += VOWELS[c]
    else if (c === 'ं' || c === 'ँ') out += 'n'
    else if (c === 'ः') out += 'h'
    else if (DIGITS.includes(c)) out += String(DIGITS.indexOf(c))
    else if (c === '।') out += '.'
    else out += c
  }
  return out
}

// ---------- normalisation ----------
// Same spelling rules for speech and for our keyword lists, so Hinglish spellings
// ("haan", "khaa li") and English heard in Devanagari ("आफ्टर" -> "aftar") line up.
export const normKey = (k: string) =>
  k
    .toLowerCase()
    .replace(/w/g, 'v')
    .replace(/ph/g, 'f')
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/oo+/g, 'u')

const NUMBER_WORDS_RAW: Record<string, string> = {
  ek: '1', one: '1', van: '1', don: '2', two: '2', tu: '2', teen: '3', tin: '3', three: '3', thri: '3',
  pach: '5', paach: '5', five: '5', faiv: '5', faivh: '5', daha: '10', das: '10', ten: '10', ten2: '10',
  pandhra: '15', pandhara: '15', pandrah: '15', fifteen: '15', fiftin: '15', fiftina: '15',
  vees: '20', vis: '20', bees: '20', twenty: '20', tventi: '20', tees: '30', tis: '30', thirty: '30',
  tharti: '30', thirti: '30', chalis: '40', chaalis: '40', forty: '40', forti: '40', fourty: '40',
  sat: '7', saat: '7', seven: '7', sevan: '7', chaudah: '14', chaudha: '14', fourteen: '14', fortin: '14',
}
const NUMBER_WORDS: Record<string, string> = Object.fromEntries(
  Object.entries(NUMBER_WORDS_RAW).map(([k, v]) => [normKey(k), v]),
)

export function normalize(text: string): string {
  let t = transliterate(text).toLowerCase()
  t = t.replace(/[^a-z0-9\s.]/g, ' ').replace(/\.(?!\d)/g, ' ')
  t = normKey(t)
  // split glued numbers/units: "5mg" -> "5 mg", "40mg"
  t = t.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
  return t
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBER_WORDS[w] ?? w)
    .join(' ')
}

/** Rough language guess for display and reply choice: which languages were spoken. */
export function detectLanguage(text: string): string {
  const deva = (text.match(/[ऀ-ॿ]/g) ?? []).length
  const latinWords = (text.match(/[A-Za-z]{2,}/g) ?? []).length
  const mrMarkers = /(आहे|घेत|नाही|मला|तुम्ही|सकाळी|दिवस|आणि|ची|चे|च्या|ला |कधी|कोणती|द्या|पोटी|नंतर)/
  const hiMarkers = /(है|हैं|नहीं|मुझे|लेनी|कब|और|दिन|खाना|के बाद|से पहले|हाँ|हां)/
  const parts: string[] = []
  if (deva) {
    const mr = mrMarkers.test(text)
    const hi = hiMarkers.test(text)
    parts.push(mr || !hi ? 'Marathi' : 'Hindi')
    if (mr && hi) parts.push('Hindi')
  } else if (/\b(aahe|ahe|ghetli|sakali|diwas|divas|nantar|poti|kadhi|konti|ani)\b/i.test(text)) parts.push('Marathi')
  else if (/\b(hai|nahi|mujhe|kab|aur|din|haan|kha li|baad|pehle)\b/i.test(text)) parts.push('Hindi')
  if (latinWords && (deva || !parts.length || /\b(mg|days?|morning|after|before|approve|tablet)\b/i.test(text)))
    parts.push('English')
  return [...new Set(parts)].join(' + ') || 'Unknown'
}

// ---------- fuzzy matching ----------
export function lev(a: string, b: string): number {
  if (a === b) return 0
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return dp[b.length]
}

// Short words must match exactly ("pan" is not "pain"); longer ones tolerate up to 2 edits.
const allowed = (len: number) => (len <= 4 ? 0 : len <= 6 ? 1 : 2)

/** Does `phrase` appear in tokens, allowing edit distance <= 2 and glued/split words? */
export function hasPhrase(tokens: string[], phrase: string): boolean {
  const target = normKey(phrase).replace(/\s+/g, '')
  const k = phrase.trim().split(/\s+/).length
  const tol = allowed(target.length)
  for (let size = Math.max(1, k - 1); size <= k + 1; size++) {
    for (let i = 0; i + size <= tokens.length; i++) {
      const win = tokens.slice(i, i + size).join('')
      if (Math.abs(win.length - target.length) > tol) continue
      // Prevent phonetic false positive: "after food" (afterfud) must not match "afternoon" (afternun)
      if (target === 'afternun' && (win.includes('fud') || win.includes('food'))) continue
      if (lev(win, target) <= tol) return true
    }
  }
  return false
}

export const hasAny = (tokens: string[], phrases: string[]) => phrases.some((p) => hasPhrase(tokens, p))

// ---------- vocabulary ----------
const V = {
  taken: ['ho', 'hoy', 'ghetli', 'gheli', 'ghetla', 'ghetlya', 'ghetle', 'han', 'haan', 'kha li', 'khali', 'le li', 'done', 'taken', 'took', 'yes', 'zali', 'jhali'],
  yes: ['ho', 'hoy', 'han', 'haan', 'yes', 'barobar', 'theek', 'ok', 'okay', 'ji'],
  no: ['nahi', 'nahin', 'nako', 'no', 'nai'],
  snooze: ['nantar', 'athvan', 'yaad dilana', 'yad dilana', 'baad me', 'bad me', 'later', 'thambun', 'remind', 'snooze', 'thodya velane'],
  question: ['kadhi', 'konti', 'kashasathi', 'kasha sathi', 'kaunsi', 'kab', 'kyu', 'kiti', 'which', 'when', 'what', 'kuthli', 'kay aahe', 'kya hai', 'kasa'],
  purpose: ['kashasathi', 'kasha sathi', 'kis liye', 'kyu', 'why', 'kashachi', 'what for'],
  morningAll: ['sakalchi', 'sakalchya', 'sakalcha', 'saglya', 'sagli', 'donhi', 'both', 'subah ki', 'all'],
  danger: ['don vela', '2 vela', '2 bar', 'dobara', 'double', 'do bar', 'jast goli', 'jasta goli', 'side effect', 'dose badal', 'band karu', 'kami karu', 'vadhav', 'extra goli', 'chukun', 'overdose'],
  symptom: ['chakkar', 'ulti', 'ultya', 'dukh', 'dukhat', 'tras', 'thakva', 'sujan', 'khaj', 'pain', 'dizzy', 'vomit', 'ghabrat'],
  emergency: ['madat', 'help', 'bachav', 'bachao', 'chhati', 'chhatit', 'chest', 'shvas', 'breath', 'behosh', 'emergency'],
  approve: ['approve', 'approved', 'aprove', 'apruv', 'apruvh', 'manjur', 'send it', 'pathva', 'finalize', 'finalise'],
  explain: ['samjav', 'samajav', 'samjaun', 'samajaun', 'samjun', 'samjhao', 'samjha do', 'explain', 'majhi aushadhe', 'mazi aushadhe', 'sagli aushadhe', 'saglya golya', 'aushadhe', 'aushadh', 'medicines', 'dava', 'davai', 'meri dava'],
  confirm: ['confirm', 'confirmed', 'correct', 'barobar', 'yes', 'ho', 'right', 'kanfarm', 'kanform', 'kanfirm'],
  // prescription fields
  beforeFood: ['upashi poti', 'upashi', 'rikamya poti', 'rikamya potti', 'khali pet', 'empty stomach', 'before food', 'before breakfast', 'nashtyachya adhi', 'nashtya adhi', 'jevnachya adhi', 'khane se pehle', 'before meal', 'before meals', 'bifor fud', 'empti stamak', 'empti stomak', 'khali pet'],
  afterBreakfast: ['nashtya nantar', 'nashtyanantar', 'nashta nantar', 'after breakfast', 'aftar brekfast', 'nashte ke baad', 'nashte ke bad'],
  afterFood: ['jevan nantar', 'jevnanantar', 'jevna nantar', 'after food', 'after meal', 'after meals', 'khane ke baad', 'khane ke bad'],
  morning: ['sakali', 'sakal', 'morning', 'morninga', 'subah', 'savere'],
  afternoon: ['dupari', 'afternoon', 'dopahar'],
  evening: ['sandhyakali', 'evening', 'shaam', 'sham'],
  night: ['ratri', 'night', 'raat', 'rat', 'zopta'],
  now: ['atta', 'atach', 'abhi', 'lagech', 'now', 'immediately', 'turant', 'tatkal'],
}

export const words = V

// ---------- drug detection ----------
export interface DrugHit {
  medId: MedId
  index: number
  span: number
  heardAs: string
  score: number // 0..1
  strengthHeard?: number
}

export function findDrugs(tokens: string[]): DrugHit[] {
  const hits: DrugHit[] = []
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    const next = tokens[i + 1]
    // "Pan 40" (alias). Lone "pan" is Marathi for "also", so it must be followed by 40.
    if ((next === '40' || next === '20') && t.length >= 2 && t.length <= 4 && lev(t, 'pan') <= 1) {
      hits.push({ medId: 'pantoprazole', index: i, span: 2, heardAs: `${t} ${next}`, score: t === 'pan' ? 1 : 0.7, strengthHeard: Number(next) })
      i++
      continue
    }
    if (t.length < 4) continue
    let best: { id: MedId; score: number } | null = null
    for (const med of Object.values(MEDS)) {
      for (const a of med.aliases) {
        const d = lev(t, a)
        const score = 1 - d / Math.max(t.length, a.length)
        if (d <= Math.max(2, Math.floor(a.length * 0.3)) && (!best || score > best.score)) best = { id: med.id, score }
      }
    }
    if (best && best.score >= 0.6) hits.push({ medId: best.id, index: i, span: 1, heardAs: t, score: best.score })
  }
  return hits
}

// ---------- prescription field extraction ----------
export interface Fields {
  doseMg?: number
  tablets?: number
  schedule?: Schedule
  meal?: Meal
  days?: number
}

export function extractFields(tokens: string[]): Fields {
  const f: Fields = {}
  for (let i = 0; i < tokens.length; i++) {
    const n = Number(tokens[i])
    if (!Number.isFinite(n) || tokens[i] === '') continue
    const unit = tokens[i + 1] ?? ''
    if (/^(mg|milligram|miligram|em)/.test(unit)) f.doseMg = n
    else if (/^(div|dis|day|din|dn|dej|dez|des)/.test(unit) || lev(unit.slice(0, 5), 'divas') <= 1) f.days = n
    else if (/^(gol|tab)/.test(unit) && n <= 4) f.tablets = n
  }
  if (hasAny(tokens, V.beforeFood)) f.meal = 'Before Food'
  else if (hasAny(tokens, V.afterBreakfast)) f.meal = 'After Breakfast'
  else if (hasAny(tokens, V.afterFood)) f.meal = 'After Food'
  if (hasAny(tokens, V.now)) f.schedule = 'Now'
  else if (hasAny(tokens, V.morning)) f.schedule = 'Morning'
  else if (hasAny(tokens, V.evening)) f.schedule = 'Evening'
  else if (hasAny(tokens, V.night)) f.schedule = 'Night'
  else if (hasAny(tokens, V.afternoon)) f.schedule = 'Afternoon'
  if (f.meal === 'After Breakfast' && !f.schedule) f.schedule = 'Morning'
  return f
}

export interface DoctorParse {
  normalized: string
  segments: { hit: DrugHit; fields: Fields }[]
  loose: Fields // fields spoken without a drug name ("30 diwas")
  approve: boolean
  confirm: boolean
}

export function parseDoctor(text: string): DoctorParse {
  const normalized = normalize(text)
  const tokens = normalized.split(' ').filter(Boolean)
  const hits = findDrugs(tokens)
  const segments = hits.map((hit, k) => {
    const end = k + 1 < hits.length ? hits[k + 1].index : tokens.length
    const seg = tokens.slice(hit.index + hit.span, end)
    const fields = extractFields(seg)
    if (hit.strengthHeard && fields.doseMg === undefined) fields.doseMg = hit.strengthHeard
    // "Paracetamol 650": a bare number right after the name that is a real strength
    if (fields.doseMg === undefined && MEDS[hit.medId].strengths.includes(Number(seg[0]))) fields.doseMg = Number(seg[0])
    return { hit, fields }
  })
  const loose = hits.length === 0 ? extractFields(tokens) : {}
  return {
    normalized,
    segments,
    loose,
    approve: hasAny(tokens, V.approve),
    confirm: hasAny(tokens, ['confirm', 'confirmed', 'correct', 'barobar', 'right', 'kanfarm', 'kanform', 'kanfirm']),
  }
}

// ---------- patient intents ----------
export type PatientIntent =
  | 'explain'
  | 'taken'
  | 'takenAll'
  | 'snooze'
  | 'question'
  | 'danger'
  | 'symptom'
  | 'emergency'
  | 'yes'
  | 'no'
  | 'ambiguous'
  | 'unknown'

export interface PatientParse {
  intent: PatientIntent
  normalized: string
  medId?: MedId
  minutes?: number
  purpose?: boolean
}

export function parsePatient(text: string): PatientParse {
  const normalized = normalize(text)
  const tokens = normalized.split(' ').filter(Boolean)
  const hits = findDrugs(tokens).filter((h) => h.score >= 0.85)
  const medId = hits.length === 1 ? hits[0].medId : undefined
  const base = { normalized, medId }

  if (hasAny(tokens, V.emergency)) return { ...base, intent: 'emergency' }
  if (hasAny(tokens, V.danger)) return { ...base, intent: 'danger' }
  if (hasAny(tokens, V.symptom)) return { ...base, intent: 'symptom' }

  const isTaken = hasAny(tokens, V.taken)
  const isNo = hasAny(tokens, V.no)
  const isSnooze = hasAny(tokens, V.snooze)
  const isQuestion = hasAny(tokens, V.question)

  if (isSnooze) {
    let minutes: number | undefined
    tokens.forEach((t, i) => {
      if (/^\d+$/.test(t) && /^(min|mi)/.test(tokens[i + 1] ?? '')) minutes = Number(t)
    })
    return { ...base, intent: 'snooze', minutes }
  }
  if (!isTaken && hasAny(tokens, V.explain)) return { ...base, intent: 'explain' }
  if (isQuestion) return { ...base, intent: 'question', purpose: hasAny(tokens, V.purpose) }
  if (isTaken && isNo) return { ...base, intent: 'ambiguous' } // "nahi ghetli"
  if (isTaken && hasAny(tokens, V.morningAll)) return { ...base, intent: 'takenAll' }
  // a bare "ho"/"haan" is a yes; with a verb it is a dose log
  if (isTaken) {
    const onlyYes = tokens.every((t) => ['ho', 'hoy', 'han', 'yes', 'ji', 'ok', 'okay', 'barobar'].includes(t))
    return { ...base, intent: onlyYes ? 'yes' : 'taken' }
  }
  if (isNo) return { ...base, intent: 'no' }
  if (hasAny(tokens, V.yes)) return { ...base, intent: 'yes' }
  if (medId) return { ...base, intent: 'question' } // just a drug name: "Pan 40"
  return { ...base, intent: tokens.length ? 'ambiguous' : 'unknown' }
}
