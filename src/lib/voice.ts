// Voice engine behind one interface. Today: Web Speech API (recognition + synthesis).
// Tomorrow: swap `WebSpeechProvider` for a Bhashini / Sarvam provider with the same shape.

import type { Line } from './data'

export type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'unclear'
export type ListenResult =
  | { kind: 'speech'; text: string; confidence: number; source: 'mic' | 'chip' }
  | { kind: 'silence' }
  | { kind: 'error'; reason: 'unsupported' | 'denied' | 'offline' | 'other' }
  | { kind: 'cancelled' }

export interface ListenOptions {
  lang: string
  timeoutMs?: number // no speech at all within this time -> silence
  continuous?: boolean // doctor dictation: keep listening until a pause
  pauseMs?: number
}

export interface VoiceState {
  status: VoiceStatus
  caption: Line | null
  interim: string
  debug: { transcript: string; intent: string; confidence: number | null; lang: string; voice: string; source: string }
  sttSupported: boolean
  ttsSupported: boolean
  micDown: 'denied' | 'unsupported' | null
  online: boolean
}

export interface SpeechProvider {
  sttSupported(): boolean
  ttsSupported(): boolean
  listen(o: ListenOptions, onInterim: (t: string) => void): { promise: Promise<ListenResult>; stop: () => void; abort: () => void }
  speak(line: Line): Promise<string> // resolves with the voice name used
  cancelSpeech(): void
}

// ---------------- Web Speech provider ----------------
type AnyRec = any
const SR: AnyRec =
  typeof window !== 'undefined' ? (window as AnyRec).SpeechRecognition || (window as AnyRec).webkitSpeechRecognition : null

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const by = (p: (v: SpeechSynthesisVoice) => boolean) => voices.find(p) ?? null
  const base = lang.split('-')[0]
  return (
    by((v) => v.lang.replace('_', '-') === lang) ||
    by((v) => v.lang.startsWith(base)) ||
    // No Marathi voice: Hindi reads Devanagari well; captions carry the Marathi.
    (base === 'mr' ? by((v) => v.lang.replace('_', '-') === 'hi-IN') || by((v) => v.lang.startsWith('hi')) : null) ||
    (base === 'en' ? by((v) => /en-(IN|GB)/.test(v.lang.replace('_', '-'))) || by((v) => v.lang.startsWith('en')) : null) ||
    null
  )
}

let activeCancel: (() => void) | null = null

export const WebSpeechProvider: SpeechProvider = {
  sttSupported: () => !!SR,
  ttsSupported: () => typeof window !== 'undefined' && 'speechSynthesis' in window,

  listen(o, onInterim) {
    let resolve!: (r: ListenResult) => void
    const promise = new Promise<ListenResult>((r) => (resolve = r))
    if (!SR) {
      resolve({ kind: 'error', reason: 'unsupported' })
      return { promise, stop() {}, abort() {} }
    }
    const rec = new SR()
    rec.lang = o.lang
    rec.interimResults = true
    rec.continuous = !!o.continuous
    rec.maxAlternatives = 1
    let done = false
    let finalText = ''
    let interimText = ''
    let conf: number[] = []
    let pauseTimer: number | undefined
    const finish = (r: ListenResult) => {
      if (done) return
      done = true
      clearTimeout(silenceTimer)
      clearTimeout(pauseTimer)
      resolve(r)
      try { rec.abort() } catch {}
    }
    const heardSomething = () => (finalText + interimText).trim().length > 0
    const finishWithText = () => {
      const text = (finalText || interimText).trim()
      if (!text) return finish({ kind: 'silence' })
      const valid = conf.filter((c) => c > 0)
      // Chrome reports 0 when it has no estimate: treat as unknown, not as noise.
      const confidence = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : finalText ? 0.9 : 0.75
      finish({ kind: 'speech', text, confidence, source: 'mic' })
    }
    rec.onresult = (e: AnyRec) => {
      interimText = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) {
          finalText += (finalText ? ' ' : '') + r[0].transcript.trim()
          conf.push(r[0].confidence)
        } else interimText += r[0].transcript
      }
      onInterim((finalText + ' ' + interimText).trim())
      clearTimeout(silenceTimer)
      if (o.continuous) {
        clearTimeout(pauseTimer)
        pauseTimer = window.setTimeout(finishWithText, o.pauseMs ?? 2200)
      }
    }
    rec.onerror = (e: AnyRec) => {
      if (e.error === 'no-speech') finish({ kind: 'silence' })
      else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') finish({ kind: 'error', reason: 'denied' })
      else if (e.error === 'network') finish({ kind: 'error', reason: 'offline' })
      else if (e.error === 'aborted') finish({ kind: 'cancelled' })
      else finish({ kind: 'error', reason: 'other' })
    }
    rec.onend = () => {
      if (done) return
      if (heardSomething()) finishWithText()
      else finish({ kind: 'silence' })
    }
    const silenceTimer = window.setTimeout(() => {
      if (!heardSomething()) finish({ kind: 'silence' })
    }, o.timeoutMs ?? 8000)
    try {
      rec.start()
    } catch {
      finish({ kind: 'error', reason: 'other' })
    }
    return {
      promise,
      stop: () => (heardSomething() ? finishWithText() : finish({ kind: 'silence' })),
      abort: () => finish({ kind: 'cancelled' }),
    }
  },

  speak(line) {
    return new Promise((resolveOuter) => {
      let finished = false
      const resolve = (v: string) => {
        if (finished) return
        finished = true
        activeCancel = null
        resolveOuter(v)
      }
      const synth = window.speechSynthesis
      const voice = pickVoice(line.lang)
      const name = voice ? `${voice.name} (${voice.lang})` : 'none'
      // Chrome cuts long utterances: speak sentence by sentence.
      const parts = line.text.match(/[^.?!।]+[.?!।]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [line.text]
      const estimate = Math.max(1400, line.text.length * 75)
      if (!synth || !voice) {
        // No usable voice: let the caption be read, then continue.
        const t = setTimeout(() => resolve(name), Math.min(estimate, 3500))
        activeCancel = () => {
          clearTimeout(t)
          resolve(name)
        }
        return
      }
      synth.cancel()
      let i = 0
      const guard = window.setTimeout(() => resolve(name), estimate + 4000)
      activeCancel = () => {
        clearTimeout(guard)
        resolve(name)
      }
      const next = () => {
        if (finished) return
        if (i >= parts.length) {
          clearTimeout(guard)
          resolve(name)
          return
        }
        const u = new SpeechSynthesisUtterance(parts[i++])
        u.voice = voice
        u.lang = voice.lang
        u.rate = line.lang === 'en-IN' ? 1 : 0.9
        u.onend = next
        u.onerror = next
        synth.speak(u)
      }
      next()
    })
  },
  cancelSpeech() {
    const c = activeCancel
    activeCancel = null
    window.speechSynthesis?.cancel()
    c?.()
  },
}

// ---------------- engine (singleton store) ----------------
type Listener = () => void
type DefaultHandler = (text: string, confidence: number) => void

class VoiceEngine {
  provider: SpeechProvider = WebSpeechProvider
  state: VoiceState = {
    status: 'idle',
    caption: null,
    interim: '',
    debug: { transcript: '', intent: '', confidence: null, lang: '', voice: '', source: '' },
    sttSupported: WebSpeechProvider.sttSupported(),
    ttsSupported: WebSpeechProvider.ttsSupported(),
    micDown: WebSpeechProvider.sttSupported() ? null : 'unsupported',
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
  }
  private listeners = new Set<Listener>()
  private session: { stop: () => void; abort: () => void; resolve: (r: ListenResult) => void } | null = null
  private queue: { text: string; confidence: number }[] = []
  private speakToken = 0
  flowDepth = 0
  private killFlows = false
  micDown: 'denied' | 'unsupported' | null = WebSpeechProvider.sttSupported() ? null : 'unsupported'
  defaultHandler: DefaultHandler | null = null

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.set({ online: true }))
      window.addEventListener('offline', () => this.set({ online: false }))
      window.speechSynthesis?.getVoices()
      window.speechSynthesis?.addEventListener?.('voiceschanged', () => this.emit())
    }
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getState = () => this.state
  private emit() {
    this.state = { ...this.state }
    this.listeners.forEach((l) => l())
  }
  set(p: Partial<VoiceState>) {
    this.state = { ...this.state, ...p }
    this.listeners.forEach((l) => l())
  }
  setDebug(p: Partial<VoiceState['debug']>) {
    this.set({ debug: { ...this.state.debug, ...p } })
  }
  setStatus(status: VoiceStatus) {
    this.set({ status })
  }

  get busy() {
    return this.flowDepth > 0
  }

  /** Run an async conversation; chips arriving mid-flow are queued for its next listen. */
  async flow<T>(fn: () => Promise<T>): Promise<T> {
    this.flowDepth++
    try {
      return await fn()
    } finally {
      this.flowDepth--
      if (this.flowDepth === 0) {
        const killed = this.killFlows
        const leftover = this.queue.shift()
        this.killFlows = false
        this.queue = []
        if (this.state.status !== 'unclear') this.setStatus('idle')
        // A chip that arrived while the app was talking (not listening) is answered next.
        if (leftover && !killed)
          setTimeout(() => {
            this.recordHeard(leftover.text, leftover.confidence, 'chip')
            this.defaultHandler?.(leftover.text, leftover.confidence)
          }, 0)
      }
    }
  }

  async speak(line: Line) {
    if (this.killFlows) return
    this.session?.abort() // mic off while the app speaks (no echo)
    const token = ++this.speakToken
    this.set({ status: 'speaking', caption: line, interim: '' })
    this.setDebug({ lang: line.lang })
    const voice = await this.provider.speak(line)
    if (token === this.speakToken) {
      this.setDebug({ voice })
      // inside a conversation the next step sets the status; avoids a "Ready" flicker
      if (this.flowDepth === 0) this.set({ status: 'idle' })
    }
  }

  stopSpeaking() {
    this.speakToken++
    this.provider.cancelSpeech()
    if (this.state.status === 'speaking') this.set({ status: 'idle' })
  }

  async listen(o: ListenOptions): Promise<ListenResult> {
    if (this.killFlows) return { kind: 'cancelled' }
    const queued = this.queue.shift()
    if (queued) return this.chipResult(queued.text, queued.confidence)
    this.set({ status: 'listening', interim: '' })
    this.setDebug({ lang: o.lang })
    return new Promise<ListenResult>((outer) => {
      let settled = false
      const resolve = (r: ListenResult) => {
        if (settled) return
        settled = true
        outer(r)
      }
      if (this.micDown === 'unsupported') {
        this.set({ status: 'idle', interim: '' })
        return resolve({ kind: 'error', reason: 'unsupported' })
      }
      const h = this.provider.listen(o, (t) => this.set({ interim: t }))
      const session = { stop: h.stop, abort: h.abort, resolve }
      this.session = session
      h.promise.then((r) => {
        if (settled) return
        if (this.session === session) this.session = null
        if (r.kind === 'error' && (r.reason === 'denied' || r.reason === 'unsupported')) {
          this.micDown = r.reason === 'unsupported' ? 'unsupported' : null
          this.set({ micDown: r.reason })
        } else if (r.kind === 'speech' && this.state.micDown) this.set({ micDown: null })
        if (r.kind === 'speech') this.recordHeard(r.text, r.confidence, 'mic')
        if (r.kind !== 'speech') this.set({ status: 'idle', interim: '' })
        resolve(r)
      })
    })
  }

  /** Stop listening early and keep what was heard. */
  stopListening() {
    this.session?.stop()
  }
  cancelListening() {
    this.session?.abort()
  }
  get isListening() {
    return !!this.session
  }

  private recordHeard(text: string, confidence: number, source: 'mic' | 'chip') {
    this.set({ status: 'thinking', interim: '' })
    this.setDebug({ transcript: text, confidence, source })
  }
  private chipResult(text: string, confidence: number): ListenResult {
    this.recordHeard(text, confidence, 'chip')
    return { kind: 'speech', text, confidence, source: 'chip' }
  }

  /** Demo chips and "Simulate noise" enter here: same path as real speech. */
  inject(text: string, confidence = 0.96) {
    if (this.session) {
      const s = this.session
      this.session = null
      s.abort()
      s.resolve(this.chipResult(text, confidence))
      return
    }
    if (this.busy) {
      this.stopSpeaking()
      this.queue.push({ text, confidence })
      return
    }
    this.recordHeard(text, confidence, 'chip')
    this.defaultHandler?.(text, confidence)
  }

  /** "Simulate silence": end the current listen with nothing heard. */
  injectSilence() {
    if (this.session) {
      const s = this.session
      this.session = null
      s.abort()
      this.set({ status: 'idle', interim: '' })
      s.resolve({ kind: 'silence' })
    }
  }

  /** Cancel everything: taps on fallback buttons win over voice. */
  interrupt() {
    if (this.flowDepth > 0) this.killFlows = true
    this.queue = []
    this.stopSpeaking()
    if (this.session) {
      const s = this.session
      this.session = null
      s.abort()
      s.resolve({ kind: 'cancelled' })
    }
  }
}

export const voice = new VoiceEngine()

/** Stop whatever is talking/listening, wait for it to unwind, then run `fn`. */
export async function interruptThen(fn: () => void) {
  voice.interrupt()
  const start = Date.now()
  while (voice.busy && Date.now() - start < 2000) await new Promise((r) => setTimeout(r, 25))
  fn()
}

export const CONFIDENCE_FLOOR = 0.7
