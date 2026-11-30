// Upload a prescription photo (Caregiver app): read it in the browser with OCR,
// pick out known medicines and their instructions, let the caregiver check every row,
// then add them to the patient's reminders. Nothing is added without that review.

import { useSyncExternalStore } from 'react'
import { MEDS, PATIENT, type MedId, type Schedule } from './data'
import { extractFields, findDrugs, normalize } from './parser'
import { addLog, buildDoses, rowState, store, toast, type Rx, type RxRow } from './store'

// ---------- reading written prescriptions ----------
const SLOTS: Schedule[] = ['Morning', 'Afternoon', 'Night']
const SLOT_WORD: Record<Schedule, string> = { Now: 'now', Morning: 'morning', Afternoon: 'afternoon', Evening: 'evening', Night: 'night' }

/** Fields written the way doctors write them: 1-0-1, OD/BD/HS, BBF/AC/PC, x 2 weeks. */
function writtenFields(seg: string[]) {
  const f: { schedule?: Schedule; meal?: RxRow['meal']; days?: number; note?: string } = {}
  // 1-0-0 / 1-0-1 / 0-0-1 (normalised to "1 0 1")
  for (let i = 0; i + 2 < seg.length; i++) {
    const trio = seg.slice(i, i + 3)
    if (trio.every((t) => /^[012]$/.test(t)) && trio.some((t) => t !== '0')) {
      const on = trio.map((t, k) => (t !== '0' ? SLOTS[k] : null)).filter(Boolean) as Schedule[]
      f.schedule = on[0]
      if (on.length > 1)
        f.note = `Written ${trio.join('-')} (${on.length} times a day). Only the ${SLOT_WORD[on[0]]} reminder is set; add the others by hand.`
      break
    }
  }
  const has = (...w: string[]) => seg.some((t) => w.includes(t))
  if (has('sos', 'prn')) f.note = 'Written SOS (only when needed). Set a time only if a daily reminder is wanted.'
  if (!f.schedule) {
    if (has('night', 'hs', 'bedtime', 'ratri', 'raat')) f.schedule = 'Night'
    else if (has('evening', 'shaam', 'sham', 'sandhyakali')) f.schedule = 'Evening'
    else if (has('afternoon', 'dupari', 'dopahar')) f.schedule = 'Afternoon'
    else if (has('morning', 'od', 'sakali', 'subah')) f.schedule = 'Morning'
    else if (has('bd', 'bid')) {
      f.schedule = 'Morning'
      f.note = 'Written BD (twice a day). Only the morning reminder is set; add the evening one by hand.'
    } else if (has('tds', 'tid')) {
      f.schedule = 'Morning'
      f.note = 'Written TDS (three times a day). Only the morning reminder is set; add the others by hand.'
    }
  }
  if (has('bbf', 'ac', 'empty')) f.meal = 'Before Food'
  else if (has('abf', 'breakfast')) f.meal = 'After Breakfast'
  else if (has('pc', 'food', 'meal')) f.meal = 'After Food'
  // durations: "5 d", "2 weeks" (normalised "viks"), "1 month". The first one written wins.
  for (let i = 0; i + 1 < seg.length && !f.days; i++) {
    const n = Number(seg[i])
    if (!Number.isFinite(n) || seg[i] === '') continue
    const u = seg[i + 1]
    if (u === 'd' || u === 'days' || u === 'day') f.days = n
    else if (/^(vik|vek|vk)/.test(u)) f.days = n * 7
    else if (/^month/.test(u)) f.days = n * 30
  }
  // Tabular fallback: trailing standalone day count (e.g., "After breakfast 30")
  if (!f.days) {
    for (let i = seg.length - 1; i >= 0; i--) {
      const n = Number(seg[i])
      if (Number.isInteger(n) && n > 0 && n <= 365) {
        f.days = n
        break
      }
    }
  }
  return f
}

export interface ScannedRow extends RxRow {
  note?: string
}

/** OCR text -> rows for known medicines. Never guesses silently: weak name matches stay "check". */
// Lines like "Review after 1 month" or the doctor's signature never belong to a medicine.
const STOP_LINE = /^(review|follow|advice|next|date|sign|dr|signature|investigation|diagnosis)/

export function parseWrittenRx(text: string): ScannedRow[] {
  const lines = text.split(/\r?\n/).map((l) => normalize(l).split(' ').filter(Boolean)).filter((l) => l.length)
  const lineHits = lines.map((l) => findDrugs(l))
  const rows: ScannedRow[] = []
  lineHits.forEach((hits, li) => {
    hits.forEach((hit, k) => {
    if (rows.some((r) => r.medId === hit.medId)) return // first mention wins
    const line = lines[li]
    const end = k + 1 < hits.length ? hits[k + 1].index : line.length
    let seg = line.slice(hit.index + hit.span, end)
    // instructions may continue on the next line when it names no medicine
    const next = lines[li + 1]
    if (k === hits.length - 1 && next && !lineHits[li + 1].length && !STOP_LINE.test(next[0] ?? '')) seg = [...seg, ...next]
    const spoken = extractFields(seg)
    const written = writtenFields(seg)
    const med = MEDS[hit.medId]
    let doseMg = spoken.doseMg ?? hit.strengthHeard
    if (doseMg === undefined && med.strengths.includes(Number(seg[0]))) doseMg = Number(seg[0])
    rows.push({
      medId: hit.medId,
      heardAs: hit.heardAs,
      matchScore: hit.score,
      doseMg,
      tablets: spoken.tablets ?? 1,
      schedule: written.schedule ?? spoken.schedule,
      meal: written.meal ?? spoken.meal,
      days: written.days ?? spoken.days,
      confirmed: false,
      note: written.note,
    })
    })
  })
  return rows
}

// ---------- scan state (a tiny store for the upload sheet) ----------
export interface ScanState {
  phase: 'idle' | 'reading' | 'review' | 'error'
  progress: number // 0..1
  stage: string
  imageUrl: string | null
  text: string
  rows: ScannedRow[]
  open: MedId | null
  error: string
}
const initial: ScanState = { phase: 'idle', progress: 0, stage: '', imageUrl: null, text: '', rows: [], open: null, error: '' }
let scan: ScanState = initial
const subs = new Set<() => void>()
function setScan(p: Partial<ScanState>) {
  scan = { ...scan, ...p }
  subs.forEach((l) => l())
}
export const scanStore = {
  get: () => scan,
  set: setScan,
  subscribe(l: () => void) {
    subs.add(l)
    return () => subs.delete(l)
  },
}
export function useScan<T>(sel: (s: ScanState) => T): T {
  return useSyncExternalStore(scanStore.subscribe, () => sel(scan))
}

// ---------- OCR (Tesseract.js, runs in the browser; loaded only when needed) ----------
let workerP: Promise<any> | null = null
let onLog: ((m: { status: string; progress: number }) => void) | null = null

function getWorker() {
  if (!workerP)
    workerP = import('tesseract.js')
      .then(({ createWorker }) =>
        createWorker(['eng', 'hin'], 1, { logger: (m: { status: string; progress: number }) => onLog?.(m) }),
      )
      .catch((e) => {
        workerP = null
        throw e
      })
  return workerP
}

/** Large phone photos are slow to read: scale to at most 2000 px. */
async function prepare(file: File): Promise<HTMLCanvasElement | File> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * scale)
    c.height = Math.round(bmp.height * scale)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return c
  } catch {
    return file
  }
}

// ---------- PDF (pdf.js, runs in the browser; loaded only when needed) ----------
const MAX_PDF_PAGES = 4
const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

async function openPdf(file: File) {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
}

/** Typed PDFs (most e-prescriptions) already contain their text: read it directly. */
async function pdfText(doc: any, pages: number): Promise<string> {
  const out: string[] = []
  for (let n = 1; n <= pages; n++) {
    const page = await doc.getPage(n)
    const content = await page.getTextContent()
    let line = ''
    for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
      if (item.str === undefined) continue
      line += (line && !line.endsWith(' ') && item.str && !item.str.startsWith(' ') ? ' ' : '') + item.str
      if (item.hasEOL) {
        out.push(line.replace(/\s+/g, ' ').trim())
        line = ''
      }
    }
    if (line.trim()) out.push(line.replace(/\s+/g, ' ').trim())
  }
  return out.filter(Boolean).join('\n')
}

/** Scanned PDFs are pictures: render each page for OCR. */
async function renderPage(doc: any, n: number, maxSide = 2000): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(3, maxSide / Math.max(base.width, base.height)) })
  const c = document.createElement('canvas')
  c.width = Math.round(viewport.width)
  c.height = Math.round(viewport.height)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  // 'print' intent renders without requestAnimationFrame, so it also finishes in a background tab
  await page.render({ canvasContext: ctx, viewport, intent: 'print' }).promise
  return c
}

const canvasUrl = (c: HTMLCanvasElement) =>
  new Promise<string | null>((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/png'))

function finish(text: string) {
  const rows = parseWrittenRx(text)
  setScan({ phase: 'review', progress: 1, text, rows, open: rows.find((r) => rowState(r) !== 'verified')?.medId ?? null })
}

async function scanPdf(file: File) {
  setScan({ stage: 'Opening PDF' })
  const doc = await openPdf(file)
  const pages = Math.min(doc.numPages, MAX_PDF_PAGES)
  const thumb = await canvasUrl(await renderPage(doc, 1, 400))
  if (thumb) setScan({ imageUrl: thumb })
  const text = await pdfText(doc, pages)
  // A text layer with real words is enough; otherwise it's a scan, so OCR each page.
  if ((text.match(/[A-Za-zऀ-ॿ]{3,}/g) ?? []).length >= 3) return finish(text)
  const worker = await getWorker()
  const parts: string[] = []
  for (let n = 1; n <= pages; n++) {
    onLog = (m) => {
      if (m.status === 'recognizing text')
        setScan({ stage: pages > 1 ? `Reading page ${n} of ${pages}` : 'Reading', progress: 0.3 + (0.7 * (n - 1 + m.progress)) / pages })
    }
    const { data } = await worker.recognize(await renderPage(doc, n))
    parts.push(data.text ?? '')
  }
  finish(parts.join('\n'))
}

export async function scanPrescription(file: File) {
  if (scan.imageUrl) URL.revokeObjectURL(scan.imageUrl)
  const pdf = isPdf(file)
  setScan({ ...initial, phase: 'reading', stage: 'Getting ready', imageUrl: pdf ? null : URL.createObjectURL(file) })
  onLog = (m) => {
    if (m.status === 'recognizing text') setScan({ stage: 'Reading', progress: 0.3 + 0.7 * m.progress })
    else setScan({ stage: 'Getting ready', progress: Math.max(scan.progress, 0.3 * (m.progress || 0)) })
  }
  try {
    if (pdf) {
      await scanPdf(file)
    } else {
      const [worker, image] = await Promise.all([getWorker(), prepare(file)])
      const { data } = await worker.recognize(image)
      finish(data.text ?? '')
    }
  } catch (e: any) {
    setScan({
      phase: 'error',
      error:
        e?.name === 'PasswordException'
          ? 'This PDF is password-protected. Open it, save an unlocked copy, and upload that.'
          : !navigator.onLine
            ? 'The reader needs the internet the first time it runs. Connect and try again.'
            : pdf
              ? 'Could not read this PDF. Try a photo of the prescription instead.'
              : 'Could not read this image. Try a clearer, well-lit photo.',
    })
  } finally {
    onLog = null
  }
}

export function resetScan() {
  if (scan.imageUrl) URL.revokeObjectURL(scan.imageUrl)
  setScan(initial)
}

// ---------- editing rows in the review ----------
export function editScanRow(medId: MedId, patch: Partial<ScannedRow>) {
  setScan({ rows: scan.rows.map((r) => (r.medId === medId ? { ...r, ...patch } : r)) })
}
export function removeScanRow(medId: MedId) {
  setScan({ rows: scan.rows.filter((r) => r.medId !== medId), open: scan.open === medId ? null : scan.open })
}
export function addScanRow(medId: MedId) {
  if (scan.rows.some((r) => r.medId === medId)) return setScan({ open: medId })
  const row: ScannedRow = { medId, heardAs: 'added by hand', matchScore: 1, tablets: 1, confirmed: true, doseMg: MEDS[medId].strengthMg }
  setScan({ rows: [...scan.rows, row], open: medId })
}

// ---------- add to the patient's reminders ----------
export function addScannedToReminders() {
  const rows = scan.rows
  if (!rows.length || rows.some((r) => rowState(r) !== 'verified')) return
  const s = store.get()
  const clean: RxRow[] = rows.map(({ note: _n, ...r }) => ({ ...r, confirmed: true, source: 'caregiver' as const, addedAt: Date.now() }))
  const ids = new Set(clean.map((r) => r.medId))
  const base: Rx = s.sent ?? { patientId: PATIENT.id, rows: [], status: 'sent' }
  const rx: Rx = { ...base, status: 'sent', sentAt: Date.now(), rows: [...base.rows.filter((r) => !ids.has(r.medId)), ...clean] }
  const fresh = buildDoses({ ...rx, rows: clean }, s.routine)
  const doses = [...s.doses.filter((d) => !ids.has(d.medId)), ...fresh].sort((a, b) => a.time.localeCompare(b.time))
  store.set({ sent: rx, doses })
  const names = clean.map((r) => MEDS[r.medId].name).join(', ')
  addLog('sent', undefined, `Uploaded prescription: ${names}`)
  toast(`Added to ${PATIENT.relation}’s reminders: ${names}`)
  resetScan()
  store.set({ sheet: null })
}
