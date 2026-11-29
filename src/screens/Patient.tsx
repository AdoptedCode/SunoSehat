import { L, MEDS, PATIENT, SCHEDULE_MR, mealMr } from '../lib/data'
import { askFeeling, dismissReminder, tapSnooze, tapTaken, talk } from '../lib/patientFlow'
import { dateKey, fmtTime, isDueToday, store, useStore, type Dose } from '../lib/store'
import { voice } from '../lib/voice'
import { Icon } from '../components/Icon'
import { Orb, VoiceLine, useVoice } from '../components/Voice'

const STATUS_MR: Record<Dose['status'], string> = {
  upcoming: 'बाकी',
  taken: 'घेतली',
  snoozed: 'नंतर',
  missed: 'राहिली',
  pending: 'बाकी',
}

function DosePill({ d }: { d: Dose }) {
  const med = MEDS[d.medId]
  const highlight = useStore((s) => s.highlightMed === d.medId)
  const selected = useStore((s) => s.selectedMed === d.medId)
  const tomorrow = d.dueDate > dateKey()
  const status: Dose['status'] = tomorrow ? 'upcoming' : d.status
  const meal = d.meal === 'Before Food' ? 'उपाशी पोटी' : d.meal === 'After Breakfast' ? 'नाश्त्यानंतर' : 'जेवणानंतर'
  return (
    <li>
      <button
        className={`dose-pill ds-${status} ${highlight ? 'speaking' : ''} ${selected ? 'selected' : ''}`}
        onClick={() => store.set({ selectedMed: selected ? null : d.medId })}
        aria-pressed={selected}
      >
        <span className="dp-icons" aria-hidden="true">
          <span className="dp-icon">
            <Icon name={d.schedule === 'Night' ? 'moon' : 'sun'} size={24} />
          </span>
          <span className="dp-icon plate">
            <Icon name={d.meal === 'Before Food' ? 'plateEmpty' : 'plateFull'} size={24} />
          </span>
        </span>
        <span className="dp-text">
          <span className="dp-name">{med.name}</span>
          <span className="dp-when" lang="mr">
            {fmtTime(d.time)} · {meal}
          </span>
        </span>
        <span className={`dp-status st-${status}`} lang="mr">
          {status === 'taken' ? <Icon name="check" size={22} strokeWidth={2.8} /> : tomorrow ? 'उद्या' : STATUS_MR[status]}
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
  const [when] = SCHEDULE_MR[dose.schedule]
  const [meal] = mealMr(dose.meal, dose.schedule)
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
      <p className="reminder-when" lang="mr">
        {when} {meal}
      </p>
      <div className="reminder-orb">
        <Orb size={190} label="Listening for your answer" />
      </div>
      <VoiceLine big prompt="“हो, घेतली”" promptSub="Ho, ghetli" />
      {showTaps && (
        <div className="tap-fallback">
          <button className="pill-btn taken" onClick={tapTaken}>
            <Icon name="check" size={26} strokeWidth={2.6} />
            <span lang="mr">घेतली</span>
          </button>
          <button className="pill-btn later" onClick={tapSnooze}>
            <Icon name="snooze" size={26} />
            <span lang="mr">नंतर</span>
          </button>
        </div>
      )}
    </div>
  )
}

function demoCall(who: string) {
  store.set({ toast: `Demo only: no call placed to ${who}` })
  setTimeout(() => store.set({ toast: null }), 2500)
}

function SafetySheets() {
  const callDoctor = useStore((s) => s.callDoctor)
  const emergencyOpen = useStore((s) => s.emergencyOpen)
  return (
    <>
      {callDoctor && !emergencyOpen && (
        <div className="float-pill-wrap">
          <button className="pill-btn danger block" onClick={() => demoCall('the doctor')}>
            <Icon name="phone" /> <span lang="mr">डॉक्टरांना फोन करा</span>
          </button>
          <button className="round-btn" onClick={() => store.set({ callDoctor: false })} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
      )}
      {emergencyOpen && (
        <div className="emergency" role="dialog" aria-modal="true" aria-label="Emergency">
          <Icon name="sos" size={48} />
          <h2 lang="mr">मदत हवी आहे?</h2>
          <button className="pill-btn white block" onClick={() => demoCall('Ambulance 108')}>
            <Icon name="phone" /> <span lang="mr">१०८ ॲम्ब्युलन्स</span>
          </button>
          <button className="pill-btn glass block" onClick={() => demoCall(PATIENT.caregiver)}>
            <Icon name="phone" /> <span lang="mr">{PATIENT.caregiverMr}ला फोन</span>
          </button>
          <button className="pill-btn glass block" onClick={() => demoCall('the doctor')}>
            <Icon name="stethoscope" /> <span lang="mr">डॉक्टरांना फोन</span>
          </button>
          <button className="pill-btn ghost-light" onClick={() => store.set({ emergencyOpen: false })}>
            <span lang="mr">बंद करा</span>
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
  const today = doses.filter(isDueToday)
  const taken = today.filter((d) => d.status === 'taken').length
  const next = doses.find((d) => d.status !== 'taken' && d.status !== 'missed') ?? doses.find((d) => d.dueDate > dateKey())

  return (
    <div className="screen-fit patient">
      <header className="hero fit-hero">
        <p className="hello" lang="mr">
          नमस्कार,
        </p>
        <h1 className="hero-title big" lang="mr">
          {PATIENT.shortMr}
        </h1>
        {sent && today.length > 0 && (
          <>
            <p className="progress-line" lang="mr">
              आज {today.length} पैकी {taken} घेतल्या
            </p>
            <div className="progress" aria-hidden="true">
              {today.map((d) => (
                <span key={d.id} className={`pg pg-${d.status}`} />
              ))}
            </div>
          </>
        )}
        {sent && next && (
          <p className="next-line" lang="mr">
            <Icon name="bell" size={18} /> पुढची: {MEDS[next.medId].name}, {fmtTime(next.time)}
          </p>
        )}
      </header>

      <section className="fit-sheet">
        <div className="orb-block">
          <Orb size={150} onClick={talk} label={listening ? 'Stop listening' : 'Talk to SunoSehat'} />
          <VoiceLine big prompt={sent ? 'बोला' : L.noMeds().text} />
        </div>

        {sent && doses.length > 0 ? (
          <ul className="pill-list">
            {doses.map((d) => (
              <DosePill key={d.id} d={d} />
            ))}
          </ul>
        ) : (
          <div className="pill-btn empty-pill block" lang="mr">
            <Icon name="pill" size={20} /> औषधे इथे दिसतील
          </div>
        )}

        <div className="pill-row fit-actions">
          <button className="pill-btn soft grow big-text" onClick={askFeeling}>
            <Icon name="heart" size={24} /> <span lang="mr">तब्येत सांगा</span>
          </button>
          <button
            className="pill-btn sos grow big-text"
            onClick={() => {
              voice.interrupt()
              store.set({ emergencyOpen: true })
            }}
          >
            <Icon name="sos" size={24} /> <span lang="mr">मदत</span>
          </button>
        </div>
      </section>

      <SafetySheets />
      <ReminderSheet />
    </div>
  )
}
