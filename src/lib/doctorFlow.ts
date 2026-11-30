// Doctor dictation: speak -> parse -> fill grid -> read back -> ask for gaps -> approve -> send.

import { MEDS, en, PATIENT, type MedId } from './data'
import { detectLanguage, parseDoctor, type Fields } from './parser'
import { addLog, buildDoses, missingFields, rowState, store, toast, type Rx, type RxRow } from './store'
import { CONFIDENCE_FLOOR, voice, type ListenResult } from './voice'

// Auto-detect: Chrome's Marathi model also hears Hindi words and English drug names;
// the parser reads Devanagari and Latin alike, so the doctor never picks a language.
const RECOGNITION_LANG = 'mr-IN'
let micWarned = false

/** Two failures: open the first unfinished medicine for editing by hand. */
function openEditFallback() {
  const rows = store.get().draft?.rows ?? []
  const row = rows.find((r) => rowState(r) !== 'verified')
  if (row) store.set({ sheet: { edit: row.medId } })
}

function ensureDraft(): Rx {
  const s = store.get()
  if (s.draft && s.draft.status !== 'sent') return s.draft
  const draft: Rx = { patientId: PATIENT.id, rows: [], status: 'draft' }
  store.set({ draft })
  return draft
}

export function newPrescription() {
  voice.interrupt()
  store.set({ draft: { patientId: PATIENT.id, rows: [], status: 'draft' }, heardLanguage: '', sheet: null })
}

const mealPhrase = (r: RxRow) =>
  r.meal === 'Before Food' ? 'on empty stomach' : r.meal === 'After Breakfast' ? 'after breakfast' : 'after food'

function describe(r: RxRow): string {
  const med = MEDS[r.medId]
  const parts: string[] = []
  const strengthInName = r.medId === 'pantoprazole' && r.doseMg === 40
  parts.push(strengthInName ? med.name : `${med.name}${r.doseMg !== undefined ? ` ${r.doseMg} mg` : ''}`)
  const when = [r.schedule?.toLowerCase(), r.meal ? mealPhrase(r) : ''].filter(Boolean).join(' ')
  if (when) parts.push(when)
  if (r.days) parts.push(`${r.days} days`)
  const miss = missingFields(r)
  if (miss.length) parts.push(`${miss.join(' and ')} missing`)
  return parts.join(', ')
}

function nextQuestion(rows: RxRow[]): string {
  const check = rows.find((r) => rowState(r) === 'check')
  if (check) {
    const med = MEDS[check.medId]
    if (check.doseMg !== undefined && check.doseMg !== med.strengthMg)
      return `Please check ${med.name}: I heard ${check.doseMg} mg, but it comes as ${med.strengthMg} mg. Say confirm ${med.name} ${med.strengthMg} mg, or correct it.`
    return `I'm not sure I heard ${med.name} correctly. I heard "${check.heardAs}". Say confirm ${med.name}, or repeat the name.`
  }
  const missing = rows.filter((r) => rowState(r) === 'missing')
  if (missing.length) {
    const r = missing[0]
    const f = missingFields(r)
    if (f.length === 1 && f[0] === 'duration') return 'How many days?'
    return `Please tell me the ${f.join(' and ')} for ${MEDS[r.medId].name}.`
  }
  return `Everything is complete. Say approve to send it to ${PATIENT.short}.`
}

function applyFields(r: RxRow, f: Fields): RxRow {
  const n = { ...r }
  if (f.doseMg !== undefined) n.doseMg = f.doseMg
  if (f.tablets !== undefined) n.tablets = f.tablets
  if (f.schedule) n.schedule = f.schedule
  if (f.meal) n.meal = f.meal
  if (f.days !== undefined) n.days = f.days
  return n
}

export function allVerified(rows: RxRow[]) {
  return rows.length > 0 && rows.every((r) => rowState(r) === 'verified')
}

/** Returns 'approved' when sent, 'more' when we need an answer, 'nothing' when nothing was understood. */
export async function processDoctorText(text: string): Promise<'approved' | 'more' | 'nothing'> {
  const p = parseDoctor(text)
  const heard = detectLanguage(text)
  store.set({ heardLanguage: heard })
  voice.setDebug({ lang: `${RECOGNITION_LANG} (heard ${heard})` })
  const draft = ensureDraft()
  let rows = [...draft.rows]
  const touched: MedId[] = []

  for (const { hit, fields } of p.segments) {
    const i = rows.findIndex((r) => r.medId === hit.medId)
    const base: RxRow =
      i >= 0 ? rows[i] : { medId: hit.medId, heardAs: hit.heardAs, matchScore: hit.score, tablets: 1, confirmed: false }
    let next = applyFields(base, fields)
    if (hit.score > next.matchScore) next = { ...next, matchScore: hit.score, heardAs: hit.heardAs }
    if (p.confirm) next.confirmed = true
    if (i >= 0) rows[i] = next
    else rows.push(next)
    touched.push(hit.medId)
  }

  // "30 diwas" with no drug name: give it to the one row that lacks it.
  if (!p.segments.length) {
    const f = p.loose
    const keys = (Object.keys(f) as (keyof Fields)[]).filter((k) => f[k] !== undefined)
    if (keys.length) {
      const target = rows.find((r) => keys.some((k) => r[k] === undefined))
      if (target) {
        rows = rows.map((r) => (r === target ? applyFields(r, f) : r))
        touched.push(target.medId)
      }
    }
    if (p.confirm) {
      const checks = rows.filter((r) => rowState(r) === 'check')
      if (checks.length === 1) {
        rows = rows.map((r) => (r === checks[0] ? { ...r, confirmed: true } : r))
        touched.push(checks[0].medId)
      }
    }
  }

  store.set({ draft: { ...draft, rows, heardLanguage: heard, status: touched.length ? 'draft' : draft.status } })
  voice.setDebug({
    intent: [
      p.segments.map((s) => `${MEDS[s.hit.medId].name} (${Math.round(s.hit.score * 100)}%)`).join(', ') || 'no drug',
      p.approve ? 'approve' : '',
      p.confirm ? 'confirm' : '',
    ]
      .filter(Boolean)
      .join(' + '),
  })

  if (p.approve) {
    if (allVerified(rows)) {
      approve(false)
      await send()
      return 'approved'
    }
    await voice.speak(en(`I can't approve yet. ${nextQuestion(rows)}`))
    return 'more'
  }

  if (!touched.length) {
    await voice.speak(en("I didn't catch a medicine. Please say the medicine, dose, time and number of days."))
    return 'nothing'
  }

  const said = [...new Set(touched)].map((id) => describe(rows.find((r) => r.medId === id)!))
  await voice.speak(en(`I noted ${said.join('. ')}. ${nextQuestion(rows)}`))
  return 'more'
}

async function hear(): Promise<ListenResult> {
  return voice.listen({ lang: RECOGNITION_LANG, timeoutMs: 10000, continuous: true, pauseMs: 2200 })
}

async function flashUnclear() {
  voice.setStatus('unclear')
  await new Promise((r) => setTimeout(r, 900))
}

/** The dictation conversation. `first` lets a chip start it. */
export function startDictation(first?: { text: string; confidence: number }) {
  if (voice.busy) return
  ensureDraft()
  void voice.flow(async () => {
    let fails = 0
    let silentOnce = false
    let pre: ListenResult | null = first ? { kind: 'speech', source: 'chip', ...first } : null
    for (let turn = 0; turn < 12; turn++) {
      const r = pre ?? (await hear())
      pre = null
      if (r.kind === 'cancelled') return
      if (r.kind === 'error') {
        // Mic unavailable is not a misunderstanding: keep the grid, just say it once.
        if (micWarned) return
        micWarned = true
        const why =
          r.reason === 'unsupported'
            ? 'Voice input needs Chrome or Edge.'
            : r.reason === 'denied'
              ? 'Microphone permission is off.'
              : 'Voice input is unavailable right now.'
        await voice.speak(en(`${why} Tap a medicine to edit it by hand.`))
        return
      }
      if (r.kind === 'silence') {
        if (silentOnce) {
          await voice.speak(en("I didn't hear anything. Tap Start dictation when you're ready."))
          return
        }
        silentOnce = true
        await voice.speak(en("I'm listening. Please dictate the prescription."))
        continue
      }
      if (r.confidence < CONFIDENCE_FLOOR) {
        fails++
        await flashUnclear()
        await voice.speak(en("Couldn't hear clearly, please repeat."))
        if (fails >= 2) {
          openEditFallback()
          await voice.speak(en('You can also tap a medicine to edit it.'))
          return
        }
        continue
      }
      const res = await processDoctorText(r.text)
      if (res === 'approved') return
      if (res === 'nothing' && ++fails >= 2) {
        openEditFallback()
        return
      }
      // Without a microphone, stop here and wait for the next chip.
      if (!voice.state.sttSupported) return
    }
  })
}

export function approve(speak = true) {
  const s = store.get()
  if (!s.draft || !allVerified(s.draft.rows)) return
  store.set({ draft: { ...s.draft, status: 'approved' } })
  if (speak) void voice.flow(() => voice.speak(en('Prescription verified. Tap Send to patient.')))
}

export async function send() {
  const s = store.get()
  if (!s.draft || s.draft.status === 'draft') return
  const mine = s.draft.rows.map((r) => ({ ...r, source: 'doctor' as const }))
  // Medicines the caregiver added from an uploaded prescription stay, unless the doctor prescribes them now.
  const uploads = (s.sent?.rows ?? []).filter((r) => r.source === 'caregiver' && !mine.some((m) => m.medId === r.medId))
  const at = Date.now()
  const rx: Rx = { ...s.draft, status: 'sent', sentAt: at, rows: [...mine, ...uploads] }
  const keptDoses = s.doses.filter((d) => uploads.some((u) => u.medId === d.medId))
  store.set({
    draft: { ...s.draft, status: 'sent', sentAt: at, rows: mine },
    sent: rx,
    doses: [...buildDoses({ ...rx, rows: mine }, s.routine), ...keptDoses].sort((a, b) => a.time.localeCompare(b.time)),
    selectedMed: null,
    callDoctor: false,
  })
  addLog('sent', undefined, mine.map((r) => MEDS[r.medId].name).join(', '))
  toast(`Sent to ${PATIENT.short}'s phone`)
  await voice.speak(en(`Prescription verified and sent to ${PATIENT.short}.`))
}

export function sendTap() {
  void voice.flow(send)
}

export function confirmRow(medId: MedId) {
  const s = store.get()
  if (!s.draft) return
  store.set({
    draft: {
      ...s.draft,
      rows: s.draft.rows.map((r) =>
        r.medId === medId ? { ...r, confirmed: true, doseMg: r.doseMg ?? MEDS[medId].strengthMg } : r,
      ),
    },
  })
}

export function editRow(medId: MedId, patch: Partial<RxRow>) {
  const s = store.get()
  if (!s.draft) return
  store.set({ draft: { ...s.draft, status: 'draft', rows: s.draft.rows.map((r) => (r.medId === medId ? { ...r, ...patch } : r)) } })
}

export function addRowByHand(medId: MedId) {
  const draft = ensureDraft()
  if (draft.rows.some((r) => r.medId === medId)) return
  store.set({
    draft: {
      ...draft,
      rows: [...draft.rows, { medId, heardAs: 'typed', matchScore: 1, tablets: 1, confirmed: true, doseMg: MEDS[medId].strengthMg }],
    },
  })
}
