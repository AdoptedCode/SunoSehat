import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { LANG, ui, type Role } from './lib/data'
import { announceNewPrescription, checkMissed, patientTick, playCaregiverNudge } from './lib/patientFlow'
import { store, useStore } from './lib/store'
import { voice } from './lib/voice'
import { Icon } from './components/Icon'
import { Toast, useVoice } from './components/Voice'
import { PatientPill, PatientSheet } from './components/Sheets'
import { UploadRxSheet } from './components/UploadRx'
import { isFirebaseConfigured } from './lib/firebase'
import { Doctor } from './screens/Doctor'
import { Patient } from './screens/Patient'
import { Caregiver } from './screens/Caregiver'

const ROLES: { id: Role; label: string; sub: string; icon: 'stethoscope' | 'user' | 'family' }[] = [
  { id: 'doctor', label: 'Doctor', sub: 'Dictate a prescription', icon: 'stethoscope' },
  { id: 'patient', label: 'Patient', sub: 'Sunita’s phone', icon: 'user' },
  { id: 'caregiver', label: 'Caregiver', sub: 'Rohan’s dashboard', icon: 'family' },
]
const APP_NAME: Record<Role, string> = { doctor: 'Doctor', patient: 'सुनोसेहत', caregiver: 'Family' }

// Apple's sheet curve
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- routing: one app per page (#/doctor, #/patient, #/caregiver) ----------
const readRoute = (): Role | null => {
  const r = location.hash.replace(/^#\/?/, '')
  return r === 'doctor' || r === 'patient' || r === 'caregiver' ? r : null
}
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
function useRoute() {
  return useSyncExternalStore(subscribeHash, readRoute)
}

/** A real 390×844 iPhone layout, scaled down to fit short windows (never squeezed). */
const phoneScale = () => Math.min(1, (window.innerHeight - 48) / 844, (window.innerWidth - 32) / 390)
function usePhoneScale() {
  useEffect(() => {
    const apply = () => document.documentElement.style.setProperty('--phone-scale', String(phoneScale()))
    apply()
    window.addEventListener('resize', apply)
    return () => window.removeEventListener('resize', apply)
  }, [])
}

/** The phone's on-screen box: must match `.device` sizing in CSS. */
function phoneRect() {
  const W = window.innerWidth
  const H = window.innerHeight
  if (W <= 460) return { left: 0, top: 0, width: W, height: H, radius: 0 }
  const k = phoneScale()
  const width = 390 * k
  const height = 844 * k
  return { left: (W - width) / 2, top: (H - height) / 2, width, height, radius: 56 * k }
}

/** Ask for the mic and wake speech once, inside a tap, so live voice works right away. */
function unlockVoice(needMic: boolean) {
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    window.speechSynthesis?.speak(u)
    const silent = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA')
    silent.play().catch(() => {})
  } catch {}
  if (needMic)
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((s) => s.getTracks().forEach((t) => t.stop()))
      .catch(() => {})
}

// ---------- start screen: logo splash -> (tap) -> who's using it ----------
let splashDone = false

function Start() {
  const [phase, setPhase] = useState<'splash' | 'choose'>(splashDone ? 'choose' : 'splash')
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (phase !== 'splash') return
    const go = () => {
      splashDone = true
      setPhase('choose')
    }
    const key = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && go()
    window.addEventListener('pointerdown', go)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', go)
      window.removeEventListener('keydown', key)
    }
  }, [phase])

  async function launch(role: Role, el: HTMLElement) {
    unlockVoice(role !== 'caregiver')
    if (reduceMotion()) {
      location.hash = `#/${role}`
      return
    }
    setLeaving(true)
    const from = el.getBoundingClientRect()
    const to = phoneRect()
    const ghost = document.createElement('div')
    ghost.className = 'morph-ghost'
    ghost.innerHTML = el.innerHTML
    Object.assign(ghost.style, {
      left: `${from.left}px`,
      top: `${from.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
    })
    document.body.appendChild(ghost)
    el.style.visibility = 'hidden'
    Array.from(ghost.children).forEach((c) =>
      (c as HTMLElement).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }),
    )
    await ghost.animate(
      [
        { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, borderRadius: '999px', backgroundColor: '#ffffff' },
        { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: `${to.radius}px`, backgroundColor: '#0b3b39' },
      ],
      { duration: 760, easing: EASE, fill: 'forwards' },
    ).finished
    location.hash = `#/${role}`
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        ghost
          .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' })
          .finished.then(() => ghost.remove())
      }),
    )
  }

  return (
    <main className={`start phase-${phase} ${leaving ? 'leaving' : ''}`}>
      <div className="splash-glow" aria-hidden="true" />
      <div className="start-inner">
        <img className="start-logo" src="./logo.webp" alt="SunoSehat logo" width={160} height={160} />
        <h1 className="start-title">SunoSehat</h1>
        {phase === 'splash' ? (
          <p className="tap-hint">Tap to begin</p>
        ) : (
          <div className="start-pills">
            {ROLES.map((r, i) => (
              <button
                key={r.id}
                className="start-pill"
                style={{ ['--i' as string]: i }}
                onClick={(e) => launch(r.id, e.currentTarget)}
              >
                <span className="sp-icon">
                  <Icon name={r.icon} size={24} />
                </span>
                <span className="sp-label">{r.label}</span>
                <span className="sp-arrow" aria-hidden="true">
                  <Icon name="chevron" size={20} strokeWidth={2.2} />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

// ---------- phone shell for one app ----------
function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10000)
    return () => clearInterval(t)
  }, [])
  return now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: false })
}

/** Live sync between the three apps + the real-time clock. */
function useSyncedEvents(role: Role, ready: boolean) {
  useEffect(() => {
    if (!ready) return
    if (role === 'patient') {
      const seenGet = (k: string) => Number(sessionStorage.getItem(k) || 0)
      const check = () => {
        const s = store.get()
        const rxKey = `ss:seenRx:${s.patientId}`
        const nudgeKey = `ss:seenNudge:${s.patientId}`
        const sentAt = s.sent?.sentAt ?? 0
        if (sentAt > seenGet(rxKey)) {
          sessionStorage.setItem(rxKey, String(sentAt))
          if (Date.now() - sentAt < 30 * 60000) announceNewPrescription()
        }
        if (s.nudgeAt > seenGet(nudgeKey)) {
          sessionStorage.setItem(nudgeKey, String(s.nudgeAt))
          if (Date.now() - s.nudgeAt < 10 * 60000) playCaregiverNudge()
        }
      }
      const startDelay = setTimeout(check, 900)
      const unsub = store.subscribe(check)
      const t = setInterval(patientTick, 1000)
      return () => {
        clearTimeout(startDelay)
        unsub()
        clearInterval(t)
      }
    }
    if (role === 'caregiver') {
      checkMissed()
      const t = setInterval(checkMissed, 5000)
      return () => clearInterval(t)
    }
  }, [role, ready])
}

function Shell({ role }: { role: Role }) {
  const clock = useClock()
  const online = useVoice((s) => s.online)
  const vstatus = useVoice((s) => s.status)
  const stageRef = useRef<HTMLDivElement>(null)
  // the backdrop glow leans gently toward the pointer
  const onPointer = (e: React.PointerEvent) => {
    const el = stageRef.current
    if (!el) return
    el.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3))
    el.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3))
  }
  const deviceRef = useRef<HTMLDivElement>(null)
  const [gate, setGate] = useState(() => role !== 'caregiver' && !(navigator as any).userActivation?.hasBeenActive)

  useEffect(() => {
    store.set({ role, activeReminder: null, showTapFallback: false, callDoctor: false, emergencyOpen: false })
    document.title = `SunoSehat · ${role[0].toUpperCase() + role.slice(1)}`
  }, [role])
  useSyncedEvents(role, !gate)

  async function back() {
    voice.interrupt()
    const el = deviceRef.current
    if (el && !reduceMotion())
      await el.animate(
        [{ scale: '1', opacity: 1 }, { scale: '0.92', opacity: 0 }],
        { duration: 320, easing: EASE, fill: 'forwards' },
      ).finished
    location.hash = '#/'
  }

  const others = (['doctor', 'patient', 'caregiver'] as Role[]).filter((r) => r !== role)

  return (
    <div className={`stage v-${vstatus}`} ref={stageRef} onPointerMove={onPointer}>
      <nav className="side side-left">
        <button className="side-btn" onClick={back}>
          <Icon name="home" size={18} /> All apps
        </button>
      </nav>
      <nav className="side side-right" aria-label="Open the other apps">
        <p className="side-label">Open in a new tab</p>
        {others.map((r) => (
          <a key={r} className="side-btn" href={`#/${r}`} target="_blank" rel="noreferrer">
            <Icon name={r === 'doctor' ? 'stethoscope' : r === 'patient' ? 'user' : 'family'} size={18} />
            {r[0].toUpperCase() + r.slice(1)}
          </a>
        ))}
      </nav>
      <div className="side side-bottom">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: isFirebaseConfigured() ? '#34d399' : '#94a3b8', padding: '4px 10px', background: 'rgba(255,255,255,0.06)', borderRadius: '999px', backdropFilter: 'blur(8px)' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: isFirebaseConfigured() ? '#34d399' : '#94a3b8' }} />
          <span>{isFirebaseConfigured() ? 'Firebase: Connected' : 'Firebase: Local Mode'}</span>
        </div>
        <button
          className="side-btn ghost"
          onClick={() => {
            if (confirm('Clear the prescription, doses and history in all three apps?')) {
              voice.interrupt()
              store.reset()
            }
          }}
        >
          <Icon name="refresh" size={16} /> Reset data
        </button>
      </div>

      <div className="device enter" ref={deviceRef}>
        <div className="statusbar" aria-hidden="true">
          <span>{clock}</span>
          <span className="island" />
          <span className="sb-icons">
            <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="7" rx="1" /><rect x="10" y="2.5" width="3" height="9.5" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
            <svg width="26" height="12" viewBox="0 0 26 12"><rect x="0.5" y="0.5" width="22" height="11" rx="3.5" fill="none" stroke="currentColor" /><rect x="2.5" y="2.5" width="16" height="7" rx="2" /><rect x="24" y="4" width="1.6" height="4" rx="0.8" /></svg>
          </span>
        </div>
        <div className="topbar">
          <button className="app-back" onClick={back} aria-label="Back to all apps">
            <img src="./logo.webp" alt="" width={28} height={28} />
            <span lang={role === 'patient' ? 'mr' : 'en'}>{APP_NAME[role]}</span>
          </button>
          {role !== 'doctor' && <PatientPill />}
        </div>
        {!online && (
          <p className="offline">
            <Icon name="wifiOff" size={16} /> Offline. Reminders still ring; use the buttons to answer.
          </p>
        )}
        <div className="viewport">
          {role === 'doctor' && <Doctor />}
          {role === 'patient' && <Patient />}
          {role === 'caregiver' && <Caregiver />}
        </div>
        <PatientSheet />
        <UploadRxSheet />
        <Toast />
        {gate && (
          <button
            className="gate"
            onClick={() => {
              unlockVoice(true)
              setGate(false)
            }}
          >
            <img src="./logo.webp" alt="" width={88} height={88} />
            <span lang={role === 'patient' ? LANG : 'en'}>{role === 'patient' ? ui().tapToStart : 'Tap to start'}</span>
            <small>Turns on the microphone and voice</small>
          </button>
        )}
        <span className="home-indicator" aria-hidden="true" />
      </div>
    </div>
  )
}

export default function App() {
  const role = useRoute()
  usePhoneScale()
  return role ? <Shell key={role} role={role} /> : <Start />
}
