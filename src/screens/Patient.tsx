import { L, LANG, MEDS, PATIENT, patientName, ui, whenWords } from '../lib/data'
import { dismissReminder, tapSnooze, tapTaken, talk } from '../lib/patientFlow'
import { dateKey, fmtTime, isDueToday, store, upcomingDose, useStore, type Dose } from '../lib/store'
import { voice } from '../lib/voice'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheets'
import { Orb, VoiceLine, useVoice } from '../components/Voice'

function DosePill({ d }: { d: Dose }) {
  const med = MEDS[d.medId]
  const highlight = useStore((s) => s.highlightMed === d.medId)
  const selected = useStore((s) => s.selectedMed === d.medId)
  const tomorrow = d.dueDate > dateKey()
  const status: Dose['status'] = tomorrow ? 'upcoming' : d.status
  const t = ui()
  const meal = whenWords(d.schedule, d.meal)[1].split(', ').pop()!.replace(/^on an /, '')
  return (
    <li>
      <button
        className={`dose-pill ds-${status} ${highlight ? 'speaking' : ''} ${selected ? 'selected' : ''}`}
        onClick={() => store.set({ selectedMed: selected ? null : d.medId })}
        aria-pressed={selected}
      >
        <span className="dp-icons" aria-hidden="true">
          <span className="dp-icon">
            <Icon name={d.schedule === 'Now' ? 'bell' : d.schedule === 'Night' || d.schedule === 'Evening' ? 'moon' : 'sun'} size={24} />
          </span>
          <span className="dp-icon plate">
            <Icon name={d.meal === 'Before Food' ? 'plateEmpty' : 'plateFull'} size={24} />
          </span>
        </span>
        <span className="dp-text">
          <span className="dp-name">{med.name}</span>
          <span className="dp-when" lang={LANG}>
            {fmtTime(d.time)} · {meal}
          </span>
        </span>
        <span className={`dp-status st-${status}`} lang={LANG}>
          {status === 'taken' ? <Icon name="check" size={22} strokeWidth={2.8} /> : tomorrow ? t.tomorrow : t.status[status]}
        </span>
      </button>
    </li>
  )
}

function ReminderSheet() {
  const active = useStore((s) => s.activeReminder)
  const dose = useStore((s) => s.doses.find((d) => d.id === s.activeReminder))
  const fallback = useStore((s) => s.showTapFallback)
  const micDown = useVoice((s) => s.micDown)
  if (!active || !dose) return null
  const med = MEDS[dose.medId]
  const [when, meal] = whenWords(dose.schedule, dose.meal)
  const t = ui()
  const showTaps = fallback || !!micDown
  return (
    <div className="reminder" role="dialog" aria-modal="true" aria-label={`Reminder for ${med.name}`}>
      <button className="reminder-close round-btn light" onClick={dismissReminder} aria-label="Close reminder">
        <Icon name="x" />
      </button>
      <p className="reminder-time">
        <Icon name="bell" size={20} /> {fmtTime(dose.time)}
      </p>
      <h2 className="reminder-title">{med.name}</h2>
      <p className="reminder-when" lang={LANG}>
        {when} {meal}
      </p>
      <div className="reminder-orb">
        <Orb size={190} label="Listening for your answer" />
      </div>
      <VoiceLine big prompt={t.sayTaken[0]} promptSub={t.sayTaken[1] || undefined} />
      {showTaps && (
        <div className="tap-fallback">
          <button className="pill-btn taken" onClick={tapTaken}>
            <Icon name="check" size={26} strokeWidth={2.6} />
            <span lang={LANG}>{t.taken}</span>
          </button>
          <button className="pill-btn later" onClick={tapSnooze}>
            <Icon name="snooze" size={26} />
            <span lang={LANG}>{t.later}</span>
          </button>
        </div>
      )}
    </div>
  )
}

function PillsSheet() {
  const doses = useStore((s) => s.doses)
  const sent = useStore((s) => s.sent)
  const t = ui()
  return (
    <Sheet title={t.myPills} onClose={() => store.set({ sheet: null, selectedMed: null })}>
      {sent && doses.length > 0 ? (
        <ul className="pill-list pills-sheet">
          {doses.map((d) => (
            <DosePill key={d.id} d={d} />
          ))}
        </ul>
      ) : (
        <p className="muted" lang={LANG}>
          {L.noMeds().text}
        </p>
      )}
    </Sheet>
  )
}

function demoCall(who: string) {
  store.set({ toast: `Demo only: no call placed to ${who}` })
  setTimeout(() => store.set({ toast: null }), 2500)
}

function SafetySheets() {
  const callDoctor = useStore((s) => s.callDoctor)
  const emergencyOpen = useStore((s) => s.emergencyOpen)
  const t = ui()
  return (
    <>
      {callDoctor && !emergencyOpen && (
        <div className="float-pill-wrap">
          <button className="pill-btn danger block" onClick={() => demoCall('the doctor')}>
            <Icon name="phone" /> <span lang={LANG}>{t.callDoctor}</span>
          </button>
          <button className="round-btn" onClick={() => store.set({ callDoctor: false })} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
      )}
      {emergencyOpen && (
        <div className="emergency" role="dialog" aria-modal="true" aria-label="Emergency">
          <Icon name="sos" size={48} />
          <h2 lang={LANG}>{t.needHelp}</h2>
          <button className="pill-btn white block" onClick={() => demoCall('Ambulance 108')}>
            <Icon name="phone" /> <span lang={LANG}>{t.ambulance}</span>
          </button>
          <button className="pill-btn glass block" onClick={() => demoCall(PATIENT.caregiver)}>
            <Icon name="phone" /> <span lang={LANG}>{t.callCaregiver()}</span>
          </button>
          <button className="pill-btn glass block" onClick={() => demoCall('the doctor')}>
            <Icon name="stethoscope" /> <span lang={LANG}>{t.callDoc}</span>
          </button>
          <button className="pill-btn ghost-light" onClick={() => store.set({ emergencyOpen: false })}>
            <span lang={LANG}>{t.close}</span>
          </button>
        </div>
      )}
    </>
  )
}

export function Patient() {
  const sent = useStore((s) => s.sent)
  const doses = useStore((s) => s.doses)
  const listening = useVoice((s) => s.status === 'listening')
  useStore((s) => s.patientId) // re-render the greeting when the patient changes
  useStore((s) => s.lang) // ...and when the language changes
  const sheet = useStore((s) => s.sheet)
  const t = ui()
  const today = doses.filter(isDueToday)
  const taken = today.filter((d) => d.status === 'taken').length
  const next = upcomingDose(doses)
  const lang = useStore((s) => s.lang)

  const quickPrompts: { label: string; text: string }[] =
    lang === 'hi'
      ? [
          { label: 'हाँ, ले ली', text: 'हाँ, मैंने गोली ले ली' },
          { label: 'दवाइयाँ समझाओ', text: 'मेरी दवाइयाँ समझाओ' },
          { label: '१५ मिनट बाद', text: 'पंद्रह मिनट बाद याद दिलाना' },
        ]
      : lang === 'en'
        ? [
            { label: 'Yes, taken', text: 'Yes, I took my pill' },
            { label: 'Explain medicines', text: 'Explain my medicines' },
            { label: '15 min snooze', text: 'Remind me in fifteen minutes' },
          ]
        : [
            { label: 'हो, घेतली', text: 'हो, मी गोळी घेतली' },
            { label: 'औषधे समजावून सांगा', text: 'माझी औषधे समजावून सांगा' },
            { label: '१५ मिनिटांनंतर', text: 'पंधरा मिनिटांनी आठवण करा' },
          ]

  return (
    <div className="screen-fit patient">
      <header className="hero fit-hero">
        <p className="hello" lang={LANG}>
          {t.hello}
        </p>
        <h1 className="hero-title big" lang={LANG}>
          {patientName()}
        </h1>
        {sent && today.length > 0 && (
          <>
            <p className="progress-line" lang={LANG}>
              {t.progress(today.length, taken)}
            </p>
            <div className="progress" aria-hidden="true">
              {today.map((d) => (
                <span key={d.id} className={`pg pg-${d.status}`} />
              ))}
            </div>
          </>
        )}
        {sent && next && (
          <p className="next-line" lang={LANG}>
            <Icon name="bell" size={18} /> {t.next}: {MEDS[next.medId].name}, {fmtTime(next.time)}
          </p>
        )}
      </header>

      <section className="fit-sheet">
        <div className="orb-block centered">
          <Orb size={150} onClick={talk} label={listening ? 'Stop listening' : 'Talk to SunoSehat'} />
          <VoiceLine big prompt={sent ? t.speak : L.noMeds().text} />
        </div>

        <div className="pill-row quick-chips" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '6px', margin: '-4px 0 10px' }}>
          {quickPrompts.map((q) => (
            <button
              key={q.label}
              className="pill-btn chip"
              style={{ fontSize: '13px', padding: '6px 12px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
              onClick={async () => {
                if (voice.busy) voice.interrupt()
                void talk()
                setTimeout(() => voice.inject(q.text), 300)
              }}
              title={`Simulate saying: "${q.text}"`}
            >
              💬 {q.label}
            </button>
          ))}
        </div>

        <div className="pill-row fit-actions">
          <button className="pill-btn soft grow big-text" onClick={() => store.set({ sheet: 'pills' })}>
            <Icon name="pill" size={24} /> <span lang={LANG}>{t.seePills}</span>
          </button>
          <button
            className="pill-btn sos grow big-text"
            onClick={() => {
              voice.interrupt()
              store.set({ emergencyOpen: true })
            }}
          >
            <Icon name="sos" size={24} /> <span lang={LANG}>{t.help}</span>
          </button>
        </div>
      </section>

      {sheet === 'pills' && <PillsSheet />}
      <SafetySheets />
      <ReminderSheet />
    </div>
  )
}
