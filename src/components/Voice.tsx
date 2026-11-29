import { useSyncExternalStore } from 'react'
import { voice, type VoiceState } from '../lib/voice'
import { store, useStore } from '../lib/store'
import { Icon } from './Icon'

export function useVoice<T>(sel: (s: VoiceState) => T): T {
  return useSyncExternalStore(voice.subscribe, () => sel(voice.getState()))
}

const LABEL: Record<VoiceState['status'], { en: string; mr: string }> = {
  idle: { en: 'Ready', mr: 'तयार' },
  listening: { en: 'Listening', mr: 'ऐकत आहे' },
  thinking: { en: 'Thinking', mr: 'समजून घेत आहे' },
  speaking: { en: 'Speaking', mr: 'बोलत आहे' },
  unclear: { en: "Couldn't hear", mr: 'ऐकू आलं नाही' },
}

export function StatusChip({ marathi = false }: { marathi?: boolean }) {
  const status = useVoice((s) => s.status)
  const online = useVoice((s) => s.online)
  return (
    <div className={`status-chip s-${status}`} role="status" aria-live="polite">
      <span className="status-dot" />
      {marathi ? LABEL[status].mr : LABEL[status].en}
      {!online && <Icon name="wifiOff" size={16} />}
    </div>
  )
}

/** The voice orb: the logo's lobes become a glass sphere whose wave bars show the state. */
export function Orb({ size = 132, onClick, label }: { size?: number; onClick?: () => void; label: string }) {
  const status = useVoice((s) => s.status)
  return (
    <button
      type="button"
      className={`orb o-${status}`}
      style={{ width: size, height: size }}
      onClick={onClick}
      aria-label={label}
    >
      <span className="orb-glow" />
      <span className="orb-glass" />
      <span className="orb-bars" aria-hidden="true">
        {[0.45, 0.75, 1, 0.75, 0.45].map((h, i) => (
          <i key={i} style={{ ['--h' as string]: h, ['--d' as string]: `${i * 0.11}s` }} />
        ))}
      </span>
    </button>
  )
}

export function Caption({ big = false }: { big?: boolean }) {
  const caption = useVoice((s) => s.caption)
  const status = useVoice((s) => s.status)
  const interim = useVoice((s) => s.interim)
  if (status === 'listening' && interim)
    return (
      <div className={`caption heard ${big ? 'big' : ''}`} aria-live="polite">
        <Icon name="mic" size={18} /> <span>{interim}</span>
      </div>
    )
  if (!caption || status !== 'speaking') return null
  return (
    <div className={`caption ${big ? 'big' : ''}`} aria-live="polite">
      <p className="cap-main" lang={caption.lang.slice(0, 2)}>{caption.text}</p>
      {caption.roman && <p className="cap-roman">{caption.roman}</p>}
    </div>
  )
}

/**
 * The one line of text under the orb: what she is saying (live), what the app is saying,
 * or a short prompt. Fixed height so nothing jumps.
 */
export function VoiceLine({ prompt, promptSub, big = false }: { prompt: string; promptSub?: string; big?: boolean }) {
  const caption = useVoice((s) => s.caption)
  const status = useVoice((s) => s.status)
  const interim = useVoice((s) => s.interim)
  let main = prompt
  let sub = promptSub
  let kind = 'prompt'
  let lang: string | undefined
  if (status === 'listening' && interim) {
    main = interim
    sub = undefined
    kind = 'heard'
  } else if ((status === 'speaking' || status === 'thinking' || status === 'unclear') && caption) {
    main = caption.text
    sub = caption.roman
    kind = 'said'
    lang = caption.lang.slice(0, 2)
  }
  return (
    <div className={`voice-line vl-${kind} ${big ? 'big' : ''}`} aria-live="polite">
      <p key={main} className="vl-main" lang={lang}>
        {main}
      </p>
      {sub && <p className="vl-sub">{sub}</p>}
    </div>
  )
}

export function DebugPanel() {
  const open = useStore((s) => s.debug)
  const st = useVoice((s) => s)
  if (!open) return null
  const conf = st.debug.confidence
  return (
    <aside className="debug" aria-label="Debug panel">
      <header>
        <strong>Debug</strong>
        <button className="icon-btn" onClick={() => store.set({ debug: false })} aria-label="Close debug panel">
          <Icon name="x" size={18} />
        </button>
      </header>
      <dl>
        <dt>Transcript</dt>
        <dd>{st.debug.transcript || '—'}</dd>
        <dt>Intent</dt>
        <dd>{st.debug.intent || '—'}</dd>
        <dt>Confidence</dt>
        <dd className={conf !== null && conf < 0.7 ? 'bad' : ''}>
          {conf === null ? '—' : `${Math.round(conf * 100)}%`} {st.debug.source && `(${st.debug.source})`}
        </dd>
        <dt>Status</dt>
        <dd>{st.status}</dd>
        <dt>Language</dt>
        <dd>{st.debug.lang || '—'}</dd>
        <dt>Voice</dt>
        <dd>{st.debug.voice || '—'}</dd>
        <dt>Speech input</dt>
        <dd>{st.sttSupported ? 'Web Speech API' : 'Not supported in this browser'}</dd>
      </dl>
    </aside>
  )
}

export function Toast() {
  const t = useStore((s) => s.toast)
  if (!t) return null
  return (
    <div className="toast" role="status">
      <Icon name="check" size={18} /> {t}
    </div>
  )
}
