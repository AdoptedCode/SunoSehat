// App state in a tiny external store.
// Shared state (prescription, doses, log, routine) is saved to localStorage and synced live
// across the Doctor, Patient and Caregiver apps, even in different tabs.
// Local UI state (open sheets, selection, toasts) stays in each app.

import { useSyncExternalStore } from 'react'
import { MEDS, PATIENTS, setLangInfo, setPatientInfo, type Meal, type PatientLang, type MedId, type Role, type Schedule } from './data'
import { savePatientRecordToFirebase, subscribeToPatientRecords, isFirebaseConfigured } from './firebase'

export interface RxRow {
  medId: MedId
  heardAs: string
  matchScore: number
  doseMg?: number
  tablets: number
  schedule?: Schedule
  meal?: Meal
  days?: number
  confirmed: boolean // doctor confirmed a low-confidence match
  source?: 'doctor' | 'caregiver' // caregiver = added from an uploaded prescription
  addedAt?: number
}

export type RowState = 'verified' | 'missing' | 'check'

export interface Rx {
  patientId: string
  rows: RxRow[]
  status: 'draft' | 'approved' | 'sent'
  sentAt?: number
  heardLanguage?: string
}

export type DoseStatus = 'upcoming' | 'taken' | 'snoozed' | 'missed' | 'pending'
export interface Dose {
  id: string
  medId: MedId
  schedule: Schedule
  meal: Meal
  time: string // HH:MM, anchored to routine
  dueDate: string // YYYY-MM-DD the next time this dose is due
  status: DoseStatus
  takenAt?: number
  snoozeUntil?: number
  remindedAt?: number
}

export type LogKind =
  | 'sent' | 'reminder' | 'taken' | 'snoozed' | 'missed' | 'pending' | 'question' | 'symptom'
  | 'safety' | 'alert' | 'voice-reminder' | 'emergency'
export interface LogEvent {
  id: string
  ts: number
  kind: LogKind
  medId?: MedId
  text?: string
}

/** Everything about one patient. Shared live across the three apps. */
export interface Shared {
  draft: Rx | null
  sent: Rx | null
  doses: Dose[]
  log: LogEvent[]
  routine: { wake: string; breakfast: string; lunch: string; dinner: string }
  nudgeAt: number // caregiver asked for a voice reminder on the patient's phone
  lang: PatientLang // the language the patient app speaks
}

export interface Local {
  role: Role | null
  patientId: string
  debug: boolean
  activeReminder: string | null
  showTapFallback: boolean
  callDoctor: boolean
  emergencyOpen: boolean
  selectedMed: MedId | null
  highlightMed: MedId | null
  toast: string | null
  heardLanguage: string
  sheet: null | 'patients' | 'pills' | 'add' | 'upload' | 'history' | 'routine' | 'manual' | { edit: MedId }
}

export type AppState = Shared & Local & { records: Record<string, Shared> }

const SHARED_KEY = 'sunosehat:records:v3'
const LOCAL_KEY = 'sunosehat:local:v3'

const sharedInitial = (): Shared => ({
  draft: null,
  sent: null,
  doses: [],
  log: [],
  routine: { wake: '06:30', breakfast: '08:00', lunch: '13:00', dinner: '20:30' },
  nudgeAt: 0,
  lang: 'mr',
})
const localInitial = (): Local => ({
  role: null,
  patientId: PATIENTS[0].id,
  debug: false,
  activeReminder: null,
  showTapFallback: false,
  callDoctor: false,
  emergencyOpen: false,
  selectedMed: null,
  highlightMed: null,
  toast: null,
  heardLanguage: '',
  sheet: null,
})
const SHARED_KEYS = Object.keys(sharedInitial()) as (keyof Shared)[]

// --- safe storage with in-memory fallback ---
const memory: Record<string, string> = {}
const storage = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k)
    } catch {
      return memory[k] ?? null
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v)
    } catch {
      memory[k] = v
    }
  },
  clear() {
    try {
      localStorage.removeItem(SHARED_KEY)
    } catch {}
    delete memory[SHARED_KEY]
  },
}

function readRecords(): Record<string, Shared> {
  try {
    const raw = storage.get(SHARED_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}
/** Older saved data has no row source: rows the history shows as uploaded by the caregiver get tagged. */
function tagSources(r: Shared): Shared {
  if (!r.sent || r.sent.rows.every((row) => row.source)) return r
  const uploaded = r.log
    .filter((e) => e.kind === 'sent' && e.text?.startsWith('Uploaded prescription:'))
    .flatMap((e) => e.text!.slice('Uploaded prescription:'.length).split(',').map((n) => n.trim()))
  const inDraft = (id: MedId) => !!r.draft?.rows.some((d) => d.medId === id)
  const rows = r.sent.rows.map((row) =>
    row.source ? row : { ...row, source: uploaded.includes(MEDS[row.medId].name) && !inDraft(row.medId) ? ('caregiver' as const) : ('doctor' as const) },
  )
  return { ...r, sent: { ...r.sent, rows } }
}
const recordOf = (records: Record<string, Shared>, id: string): Shared => tagSources({ ...sharedInitial(), ...(records[id] ?? {}) })

function readLocal(): Local {
  try {
    const raw = storage.get(LOCAL_KEY)
    const saved = raw ? JSON.parse(raw) : {}
    const patientId = PATIENTS.some((p) => p.id === saved.patientId) ? saved.patientId : PATIENTS[0].id
    return { ...localInitial(), debug: !!saved.debug, patientId }
  } catch {
    return localInitial()
  }
}

const local0 = readLocal()
const records0 = readRecords()
setPatientInfo(local0.patientId)
let state: AppState = { ...recordOf(records0, local0.patientId), ...local0, records: records0 }
setLangInfo(state.lang)
const listeners = new Set<() => void>()
const notify = () => {
  setLangInfo(state.lang)
  listeners.forEach((l) => l())
}

function pickShared(s: AppState): Shared {
  const o = {} as Shared
  SHARED_KEYS.forEach((k) => ((o as any)[k] = s[k]))
  return o
}

export const store = {
  get: () => state,
  set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
    const p = typeof patch === 'function' ? patch(state) : patch
    state = { ...state, ...p }
    if (SHARED_KEYS.some((k) => k in p)) {
      // re-read so a write from another tab about another patient is never lost
      const sharedRecord = pickShared(state)
      const records = { ...readRecords(), [state.patientId]: sharedRecord }
      state.records = records
      storage.set(SHARED_KEY, JSON.stringify(records))
      savePatientRecordToFirebase(state.patientId, sharedRecord)
    }
    if ('debug' in p || 'patientId' in p)
      storage.set(LOCAL_KEY, JSON.stringify({ debug: state.debug, patientId: state.patientId }))
    notify()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Switch which patient this app shows. */
  setPatient(id: string) {
    setPatientInfo(id)
    const records = readRecords()
    state = { ...state, ...recordOf(records, id), records, patientId: id, activeReminder: null, selectedMed: null, sheet: null, heardLanguage: '' }
    storage.set(LOCAL_KEY, JSON.stringify({ debug: state.debug, patientId: id }))
    notify()
  },
  reset() {
    storage.clear()
    state = { ...sharedInitial(), ...localInitial(), role: state.role, patientId: state.patientId, records: {} }
    notify()
  },
}

// Live sync: another tab (Doctor / Patient / Caregiver) changed some patient's data.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== SHARED_KEY) return
    const records = e.newValue ? JSON.parse(e.newValue) : {}
    state = { ...state, ...recordOf(records, state.patientId), records }
    notify()
  })

  // Firebase Real-time cloud sync
  subscribeToPatientRecords((patientId, remoteShared) => {
    const curRecords = readRecords()
    const curPatientData = curRecords[patientId]
    if (curPatientData && JSON.stringify(curPatientData) === JSON.stringify(remoteShared)) {
      return
    }
    const updatedRecords = { ...curRecords, [patientId]: remoteShared }
    storage.set(SHARED_KEY, JSON.stringify(updatedRecords))
    if (state.patientId === patientId) {
      state = { ...state, ...remoteShared, records: updatedRecords }
    } else {
      state = { ...state, records: updatedRecords }
    }
    notify()
  })
}

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(store.get()))
}

// ---------- helpers ----------
export const uid = () => Math.random().toString(36).slice(2, 9)

export function addLog(kind: LogKind, medId?: MedId, text?: string) {
  store.set((s) => ({ log: [...s.log, { id: uid(), ts: Date.now(), kind, medId, text }] }))
}

let toastTimer: number | undefined
export function toast(msg: string) {
  store.set({ toast: msg })
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => store.set({ toast: null }), 3200)
}

export function rowState(r: RxRow): RowState {
  const med = MEDS[r.medId]
  const strengthOff = r.doseMg !== undefined && !med.strengths.includes(r.doseMg)
  if ((r.matchScore < 0.85 || strengthOff) && !r.confirmed) return 'check'
  if (r.doseMg === undefined || !r.schedule || !r.meal || !r.days) return 'missing'
  return 'verified'
}

export function missingFields(r: RxRow): string[] {
  const m: string[] = []
  if (r.doseMg === undefined) m.push('dose')
  if (!r.schedule) m.push('time of day')
  if (!r.meal) m.push('meal rule')
  if (!r.days) m.push('duration')
  return m
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const tomorrowKey = () => dateKey(new Date(Date.now() + 86400000))

/** When a dose is due, as a timestamp. */
export function dueAt(d: Pick<Dose, 'dueDate' | 'time'>): number {
  const [y, mo, da] = d.dueDate.split('-').map(Number)
  const [h, mi] = d.time.split(':').map(Number)
  return new Date(y, mo - 1, da, h, mi).getTime()
}

/** Anchor a dose to the patient's routine rather than a fixed clock time. */
export function anchorTime(schedule: Schedule, meal: Meal, routine: Shared['routine']): string {
  if (schedule === 'Now') return nowHHMM()
  const meal0 =
    schedule === 'Morning' ? routine.breakfast : schedule === 'Afternoon' ? routine.lunch : schedule === 'Evening' ? '18:00' : routine.dinner
  const base = toMin(meal0)
  return toHHMM(meal === 'Before Food' ? base - 30 : base + 30)
}

export const nowHHMM = () => {
  const d = new Date()
  return toHHMM(d.getHours() * 60 + d.getMinutes())
}
/** A dose whose time already passed today starts tomorrow. */
export function firstDueDate(time: string): string {
  const today = dateKey()
  return dueAt({ dueDate: today, time }) > Date.now() ? today : tomorrowKey()
}

export function buildDoses(rx: Rx, routine: Shared['routine']): Dose[] {
  return rx.rows
    .map((r) => {
      const time = anchorTime(r.schedule!, r.meal!, routine)
      return {
        id: `${r.medId}-${r.schedule}`,
        medId: r.medId,
        schedule: r.schedule!,
        meal: r.meal!,
        time,
        // "Now" rings straight away on the patient's phone; the rest start at their next slot
        dueDate: r.schedule === 'Now' ? dateKey() : firstDueDate(time),
        status: 'upcoming' as DoseStatus,
      }
    })
    .sort((a, b) => toMin(a.time) - toMin(b.time))
}

/** Caregiver changed the routine: re-anchor times; open doses move to the next due slot. */
export function reanchor(s: Shared, routine: Shared['routine']): Dose[] {
  return s.doses
    .map((d) => {
      if (d.schedule === 'Now') return d // a one-off "now" dose keeps its time
      const time = anchorTime(d.schedule, d.meal, routine)
      if (d.status === 'upcoming') return { ...d, time, dueDate: firstDueDate(time), remindedAt: undefined }
      return { ...d, time }
    })
    .sort((a, b) => toMin(a.time) - toMin(b.time))
}

export function fmtTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ampm}`
}

export function updateDose(id: string, patch: Partial<Dose>) {
  store.set((s) => ({ doses: s.doses.map((d) => (d.id === id ? { ...d, ...patch } : d)) }))
}

/** Missed doses in a row, counted back from the latest dose outcome. */
export function consecutiveMisses(log: LogEvent[]): number {
  let n = 0
  for (let i = log.length - 1; i >= 0; i--) {
    const k = log[i].kind
    if (k === 'missed') n++
    else if (k === 'taken' || k === 'sent') break
  }
  return n
}

export const isDueToday = (d: Dose) => d.dueDate === dateKey()
/** The dose that will actually ring next, by real due time (not by clock time of day). */
export function upcomingDose(doses: Dose[]): Dose | undefined {
  const today = dateKey()
  let best: { d: Dose; at: number } | undefined
  for (const d of doses) {
    let at: number
    if (d.status === 'taken' || d.status === 'missed') {
      if (d.schedule === 'Now') continue // one-off
      at = dueAt({ time: d.time, dueDate: d.dueDate > today ? d.dueDate : tomorrowKey() })
    } else at = d.snoozeUntil ?? dueAt(d)
    if (!best || at < best.at) best = { d, at }
  }
  return best?.d
}

export function nextDueDose(s: Shared): Dose | undefined {
  return s.doses.find((d) => isDueToday(d) && d.status !== 'taken' && d.status !== 'missed')
}
