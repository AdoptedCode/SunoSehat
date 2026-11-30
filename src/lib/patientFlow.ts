// Patient conversations, all live: talk to the voice assistant, reminders at real times,
// dose logging, symptoms, safety. Runs on Sunita's phone (the Patient app).

import { L, LANG, MEDS, PATIENT, SPEECH_LANG, type Line, type MedId } from './data'
import { parsePatient, type PatientParse } from './parser'
import {
  addLog, consecutiveMisses, dateKey, dueAt, isDueToday, nextDueDose, store, toast, updateDose, type Dose,
} from './store'
import { CONFIDENCE_FLOOR, interruptThen, voice, type ListenResult } from './voice'

const say = (l: Line) => voice.speak(l)
const MIN = 60000
const MISSED_AFTER = 60 * MIN // no answer an hour after the dose time -> missed
const RE_REMIND = 10 * MIN // after silence, ask again in 10 minutes

export function chime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    ;[880, 1174.66, 1567.98].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t = ctx.currentTime + i * 0.18
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.18, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6)
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t + 0.65)
    })
    setTimeout(() => ctx.close(), 1400)
  } catch {}
  return new Promise((r) => setTimeout(r, 750))
}

async function flashUnclear() {
  voice.setStatus('unclear')
  await new Promise((r) => setTimeout(r, 900))
}

const hear = (timeoutMs = 8000): Promise<ListenResult> => voice.listen({ lang: SPEECH_LANG[LANG], timeoutMs })

const doseOf = (medId: MedId) => store.get().doses.find((d) => d.medId === medId)
const medsInOrder = (): MedId[] => [...new Set(store.get().doses.map((d) => d.medId))]

function logIntent(p: PatientParse) {
  voice.setDebug({ intent: p.intent + (p.medId ? ` (${MEDS[p.medId].name})` : '') + (p.minutes ? ` ${p.minutes} min` : '') })
}

// ---------- actions ----------
async function markTaken(dose: Dose) {
  const fresh = store.get().doses.find((d) => d.id === dose.id)!
  if (fresh.status === 'taken' && isDueToday(fresh)) {
    await say(L.already())
    return
  }
  updateDose(dose.id, { status: 'taken', takenAt: Date.now(), snoozeUntil: undefined, dueDate: dateKey() })
  addLog('taken', dose.medId)
  store.set({ selectedMed: dose.medId })
  await say(L.logged(MEDS[dose.medId]))
}

async function snoozeDose(dose: Dose, minutes = 15) {
  updateDose(dose.id, { status: 'snoozed', snoozeUntil: Date.now() + minutes * MIN })
  addLog('snoozed', dose.medId, `${minutes} min`)
  await say(L.snooze(minutes))
}

function markMissed(dose: Dose) {
  updateDose(dose.id, { status: 'missed', snoozeUntil: undefined })
  addLog('missed', dose.medId)
  const log = store.get().log
  const misses = consecutiveMisses(log)
  const lastAlert = [...log].reverse().find((e) => e.kind === 'alert' || e.kind === 'taken')
  if (misses >= 2 && lastAlert?.kind !== 'alert') addLog('alert', undefined, `${misses} doses missed in a row`)
}

async function askYesNo(): Promise<'yes' | 'no' | 'other'> {
  const r = await hear()
  if (r.kind !== 'speech' || r.confidence < CONFIDENCE_FLOOR) return 'other'
  const p = parsePatient(r.text)
  logIntent(p)
  if (p.intent === 'yes' || p.intent === 'taken' || p.intent === 'takenAll') return 'yes'
  if (p.intent === 'no') return 'no'
  return 'other'
}

async function takenAll() {
  const open = store.get().doses.filter((d) => d.schedule === 'Morning' && !(d.status === 'taken' && isDueToday(d)))
  if (!open.length) return say(L.already())
  if (open.length === 1) return markTaken(open[0])
  await say(L.askBoth(open.map((d) => MEDS[d.medId])))
  const a = await askYesNo()
  if (a === 'yes') {
    open.forEach((d) => {
      updateDose(d.id, { status: 'taken', takenAt: Date.now(), snoozeUntil: undefined, dueDate: dateKey() })
      addLog('taken', d.medId)
    })
    await say(L.loggedMany(open.length))
  } else await say(L.nothingLogged())
}

async function explainAll() {
  const s = store.get()
  if (!s.sent) return say(L.noMeds())
  const ids = medsInOrder()
  store.set({ sheet: 'pills' }) // show the pills while explaining them
  await say(L.explainIntro(ids.length))
  for (let i = 0; i < ids.length; i++) {
    const row = s.sent.rows.find((r) => r.medId === ids[i])!
    store.set({ highlightMed: ids[i] })
    await say(L.explainItem(i, MEDS[ids[i]], row.schedule!, row.meal!))
  }
  store.set({ highlightMed: null })
}

async function answer(p: PatientParse, text: string, fallbackMed?: MedId) {
  const s = store.get()
  if (!s.sent) return say(L.noMeds())
  let medId = p.medId ?? fallbackMed ?? s.selectedMed ?? undefined
  const meds = medsInOrder()
  if (!medId && meds.length === 1) medId = meds[0]
  if (!medId) {
    await say(L.whichPill(meds.map((m) => MEDS[m])))
    const r = await hear()
    if (r.kind === 'speech' && r.confidence >= CONFIDENCE_FLOOR) {
      const q = parsePatient(r.text)
      logIntent(q)
      medId = q.medId
    }
    if (!medId) return say(L.notUnderstood())
  }
  const row = s.sent.rows.find((r) => r.medId === medId)
  if (!row) return say(L.askDoctor())
  store.set({ selectedMed: medId, highlightMed: medId })
  addLog('question', medId, text)
  await say(p.purpose ? L.purposeAnswer(MEDS[medId]) : L.whenAnswer(MEDS[medId], row.schedule!, row.meal!))
  store.set({ highlightMed: null })
}

async function safety(text: string) {
  store.set({ callDoctor: true })
  addLog('safety', undefined, text)
  await say(L.safeDoctor())
}

async function symptom(text: string) {
  store.set({ callDoctor: true })
  addLog('symptom', undefined, text)
  await say(L.symptomSaved())
}

async function emergency(text: string) {
  store.set({ emergencyOpen: true })
  addLog('emergency', undefined, text)
  await say(L.emergency())
}

/** One thing Sunita said to the assistant. Returns false when the conversation should end. */
async function handleUtterance(text: string, confidence: number): Promise<boolean> {
  if (confidence < CONFIDENCE_FLOOR) {
    await flashUnclear()
    await say(L.unclear())
    return true
  }
  const p = parsePatient(text)
  logIntent(p)
  const s = store.get()
  switch (p.intent) {
    case 'explain':
      await explainAll()
      return true
    case 'question':
      await answer(p, text)
      return true
    case 'danger':
      await safety(text)
      return true
    case 'symptom':
      await symptom(text)
      return true
    case 'emergency':
      await emergency(text)
      return false
    case 'takenAll':
      await takenAll()
      return true
    case 'taken': {
      if (!s.sent) {
        await say(L.noMeds())
        return true
      }
      const medId = p.medId ?? s.selectedMed
      const dose = medId ? doseOf(medId) : nextDueDose(s)
      if (!dose) await say(L.already())
      else await markTaken(dose)
      return true
    }
    case 'snooze': {
      const dose = nextDueDose(s)
      if (!dose) await say(L.allDone())
      else await snoozeDose(dose, p.minutes ?? 15)
      return false
    }
    case 'no':
    case 'yes':
      return false
    default:
      await say(L.notUnderstood())
      return true
  }
}

/** Live back-and-forth: after each answer the mic opens again, until she stops talking. */
async function converse() {
  let silences = 0
  for (let turn = 0; turn < 8; turn++) {
    const r = await hear(turn === 0 ? 8000 : 7000)
    if (r.kind === 'cancelled') return
    if (r.kind === 'error') {
      if (r.reason !== 'unsupported') await say(L.micUnavailable())
      return
    }
    if (r.kind === 'silence') {
      if (turn === 0 && ++silences === 1) {
        await say(L.listeningPrompt())
        continue
      }
      return
    }
    const goOn = await handleUtterance(r.text, r.confidence)
    if (!goOn) return
  }
}

/** The orb: tap to talk, tap again to stop. */
export async function talk() {
  if (voice.busy) {
    if (voice.isListening) voice.stopListening()
    else voice.interrupt()
    return
  }
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true })
      s.getTracks().forEach((t) => t.stop())
    } catch {
      store.set({ toast: 'Microphone is blocked. Click the icon in your address bar to Allow.' })
    }
  }
  void voice.flow(converse)
}

/** "Tell how you feel": ask, listen, log the symptom (safety words go to the doctor). */
export function askFeeling() {
  if (voice.busy) return voice.interrupt()
  void voice.flow(async () => {
    await say(L.howFeeling())
    const r = await hear(10000)
    if (r.kind === 'error') return say(L.micUnavailable())
    if (r.kind !== 'speech') return
    if (r.confidence < CONFIDENCE_FLOOR) {
      await flashUnclear()
      return say(L.unclear())
    }
    const p = parsePatient(r.text)
    logIntent(p)
    if (p.intent === 'emergency') return emergency(r.text)
    if (p.intent === 'danger') return safety(r.text)
    return symptom(r.text)
  })
}

// ---------- reminders ----------
function closeReminder() {
  store.set({ activeReminder: null, showTapFallback: false })
}

export function runReminder(doseId: string, opening?: Line) {
  const s = store.get()
  const dose = s.doses.find((d) => d.id === doseId)
  if (!dose || voice.busy) return
  updateDose(dose.id, { remindedAt: Date.now() })
  store.set({ activeReminder: doseId, showTapFallback: false, selectedMed: dose.medId })
  addLog('reminder', dose.medId)
  void voice.flow(async () => {
    const med = MEDS[dose.medId]
    await chime()
    await say(opening ?? L.reminder(med))
    let fails = 0
    let silences = 0
    const fail = () => {
      if (++fails >= 2) store.set({ showTapFallback: true })
    }
    for (let turn = 0; turn < 8; turn++) {
      if (store.get().activeReminder !== doseId) return
      const r = await hear(8000)
      if (store.get().activeReminder !== doseId) return
      if (r.kind === 'cancelled') return
      if (r.kind === 'error') {
        store.set({ showTapFallback: true })
        if (r.reason !== 'unsupported') await say(L.micUnavailable())
        return
      }
      if (r.kind === 'silence') {
        if (++silences === 1) {
          await say(L.silenceAsk())
          continue
        }
        updateDose(dose.id, { status: 'pending', snoozeUntil: Date.now() + RE_REMIND })
        addLog('pending', dose.medId)
        await say(L.pending())
        closeReminder()
        return
      }
      if (r.confidence < CONFIDENCE_FLOOR) {
        await flashUnclear()
        await say(L.unclear())
        fail()
        continue
      }
      const p = parsePatient(r.text)
      logIntent(p)
      switch (p.intent) {
        case 'taken':
        case 'yes':
          await markTaken(p.medId ? doseOf(p.medId) ?? dose : dose)
          closeReminder()
          return
        case 'takenAll':
          await takenAll()
          closeReminder()
          return
        case 'snooze':
          await snoozeDose(dose, p.minutes ?? 15)
          closeReminder()
          return
        case 'no':
          await snoozeDose(dose, 15)
          closeReminder()
          return
        case 'explain':
          await explainAll()
          continue
        case 'question':
          await answer(p, r.text, dose.medId)
          continue
        case 'danger':
          await safety(r.text)
          continue
        case 'symptom':
          await symptom(r.text)
          continue
        case 'emergency':
          await emergency(r.text)
          closeReminder()
          return
        default: {
          // Ambiguous: repeat back and only act on a clear Ho / Nahi.
          await say(L.repeatBack(r.text))
          const a = await askYesNo()
          if (a === 'yes') {
            await markTaken(dose)
            closeReminder()
            return
          }
          if (a === 'no') {
            await snoozeDose(dose, 15)
            closeReminder()
            return
          }
          fail()
        }
      }
    }
  })
}

export function tapTaken() {
  const id = store.get().activeReminder
  const dose = store.get().doses.find((d) => d.id === id)
  if (!dose) return
  closeReminder()
  void interruptThen(() => void voice.flow(() => markTaken(dose)))
}

export function tapSnooze() {
  const id = store.get().activeReminder
  const dose = store.get().doses.find((d) => d.id === id)
  if (!dose) return
  closeReminder()
  void interruptThen(() => void voice.flow(() => snoozeDose(dose, 15)))
}

export function dismissReminder() {
  voice.interrupt()
  closeReminder()
}

// ---------- synced events from the other apps ----------
/** Doctor just sent a prescription: tell Sunita and open the mic for her question. */
export function announceNewPrescription() {
  void interruptThen(() =>
    void voice.flow(async () => {
      await chime()
      await say(L.newRx())
      await say(L.askMe())
      await converse()
    }),
  )
}

/** Caregiver pressed "Send voice reminder": play it here and listen for her answer. */
export function playCaregiverNudge() {
  const s = store.get()
  addLog('voice-reminder')
  const open = nextDueDose(s)
  const missed = [...s.doses].reverse().find((d) => d.status === 'missed' && isDueToday(d))
  const target = open ?? missed
  void interruptThen(() => {
    if (target) runReminder(target.id, L.caregiverNudge())
    else void voice.flow(() => say(L.caregiverNudge()))
  })
}

/** Caregiver side: ask Sunita's phone to play a reminder (synced through shared state). */
export function requestNudge() {
  store.set({ nudgeAt: Date.now() })
  toast(`Voice reminder sent to ${PATIENT.short}’s phone`)
}

// ---------- the clock ----------
/** New day: every dose is due again. */
function rollover() {
  const today = dateKey()
  const stale = store.get().doses.some((d) => d.dueDate < today)
  if (!stale) return
  store.set((s) => ({
    doses: s.doses
      .filter((d) => !(d.schedule === 'Now' && d.dueDate < today)) // "now" doses are one-off
      .map((d) =>
      d.dueDate < today
        ? { ...d, dueDate: today, status: 'upcoming', takenAt: undefined, snoozeUntil: undefined, remindedAt: undefined }
        : d,
    ),
  }))
}

/** Runs every second on the Patient app: real reminder times, snoozes, missed doses. */
export function patientTick() {
  const s = store.get()
  if (!s.sent) return
  rollover()
  checkMissed()
  if (s.activeReminder || voice.busy) return
  const now = Date.now()
  for (const d of store.get().doses) {
    if (!isDueToday(d)) continue
    const at = dueAt(d)
    if (d.status === 'upcoming' && now >= at && !d.remindedAt) return runReminder(d.id)
    if ((d.status === 'snoozed' || d.status === 'pending') && d.snoozeUntil && now >= d.snoozeUntil)
      return runReminder(d.id)
  }
}

/** Also runs on the Caregiver app, so misses show even if Sunita's app is closed. */
export function checkMissed() {
  const s = store.get()
  if (!s.sent) return
  const now = Date.now()
  for (const d of s.doses) {
    if (!isDueToday(d) || d.status === 'taken' || d.status === 'missed') continue
    if (s.activeReminder === d.id) continue
    if (now > dueAt(d) + MISSED_AFTER && (!d.snoozeUntil || now > d.snoozeUntil + MISSED_AFTER / 2)) markMissed(d)
  }
}
