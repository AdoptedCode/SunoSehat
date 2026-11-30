import { MEDS, PATIENT, PATIENTS } from '../lib/data'
import { caregiverTalk } from '../lib/caregiverFlow'
import { requestNudge } from '../lib/patientFlow'
import { consecutiveMisses, dateKey, fmtTime, reanchor, store, useStore, type Dose, type LogEvent } from '../lib/store'
import { voice } from '../lib/voice'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheets'
import { Orb, VoiceLine, useVoice } from '../components/Voice'
import { useOrbMove } from '../components/OrbMove'

const DOSE_TEXT: Record<Dose['status'], string> = {
  upcoming: 'Upcoming',
  taken: 'Taken',
  snoozed: 'Snoozed',
  missed: 'Missed',
  pending: 'No answer',
}
const DAY = 86400000

const LOG_TEXT: Record<LogEvent['kind'], string> = {
  sent: 'Prescription from the doctor',
  reminder: 'Reminder played',
  taken: 'Taken',
  snoozed: 'Snoozed',
  missed: 'Missed',
  pending: 'No answer',
  question: 'Asked',
  symptom: 'Symptom',
  safety: 'Dose question, sent to doctor',
  alert: 'You were alerted',
  'voice-reminder': 'Your voice reminder played',
  emergency: 'Emergency button',
}

function HistorySheet() {
  const log = useStore((s) => s.log)
  return (
    <Sheet title="History" onClose={() => store.set({ sheet: null })}>
      {!log.length ? (
        <p className="muted">Nothing yet.</p>
      ) : (
        <ol className="history">
          {[...log].reverse().slice(0, 12).map((e) => (
            <li key={e.id} className={`h-${e.kind}`}>
              <span className="h-time">{new Date(e.ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
              <span className="h-dot" />
              <div>
                <p className="h-what">
                  {LOG_TEXT[e.kind]}
                  {e.medId && ` · ${MEDS[e.medId].name}`}
                </p>
                {e.text && <p className="muted small">{e.kind === 'snoozed' ? e.text : `“${e.text}”`}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  )
}

function RoutineSheet() {
  const routine = useStore((s) => s.routine)
  return (
    <Sheet title="Meal times" onClose={() => store.set({ sheet: null })}>
      <p className="muted small">Reminders ring 30 minutes before or after these meals.</p>
      <div className="routine">
        {(['breakfast', 'lunch', 'dinner'] as const).map((k) => (
          <label key={k}>
            <span>{k[0].toUpperCase() + k.slice(1)}</span>
            <input
              type="time"
              value={routine[k]}
              onChange={(e) =>
                store.set((s) => {
                  const next = { ...s.routine, [k]: e.target.value }
                  return { routine: next, doses: reanchor(s, next) }
                })
              }
            />
          </label>
        ))}
      </div>
    </Sheet>
  )
}

function WeekStrip() {
  const today = new Date()
  const start = new Date(today)
  start.setDate(today.getDate() - today.getDay())
  return (
    <div className="week" aria-label="This week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start)
        d.setDate(start.getDate() + i)
        const isToday = d.toDateString() === today.toDateString()
        return (
          <div key={i} className={`wk ${isToday ? 'today' : ''} ${d < today && !isToday ? 'past' : ''}`}>
            <span className="wk-d">{'SMTWTFS'[i]}</span>
            <span className="wk-n">{d.getDate()}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Caregiver() {
  const sent = useStore((s) => s.sent)
  const doses = useStore((s) => s.doses)
  const log = useStore((s) => s.log)
  const sheet = useStore((s) => s.sheet)
  const patientId = useStore((s) => s.patientId)
  const records = useStore((s) => s.records)
  const listening = useVoice((s) => s.status === 'listening')
  const today = dateKey()
  const due = doses.filter((d) => d.dueDate === today)
  const taken = due.filter((d) => d.status === 'taken').length
  const misses = consecutiveMisses(log)
  const alert = misses >= 2
  const asked = [...log].reverse().find((e) => e.kind === 'question' || e.kind === 'symptom' || e.kind === 'safety')
  const nudge = () => {
    voice.interrupt()
    requestNudge()
  }
  // no medicines: orb in the middle; medicines: orb glides to the header's top-right
  const docked = !!sent
  const orbRef = useOrbMove(docked ? 'docked' : 'center')
  const orbLabel = listening ? 'Stop listening' : `Ask about ${PATIENT.relation}`
  const prompt = `Ask “How is ${PATIENT.relation}?”`

  return (
    <div className="screen-fit caregiver">
      <header className="hero fit-hero care-hero">
        <div className="care-hero-main">
        <div className="care-top">
          <div className="avatar">{PATIENT.caregiver.slice(0, 1)}{PATIENT.name.split(' ')[1]?.[0]}</div>
          <p className="hello strong">Hi {PATIENT.caregiver}</p>
          {alert && (
            <span className="alert-pill">
              <Icon name="alert" size={16} /> Alert
            </span>
          )}
        </div>
        <p className="care-stat">
          {sent && due.length ? (
            <>
              <strong>{taken}</strong>
              <span>
                of {due.length} taken · {PATIENT.relation}
              </span>
            </>
          ) : (
            <span className="care-none">{sent ? 'Starts tomorrow' : 'No prescription yet'}</span>
          )}
        </p>
        {docked && (
          <div className="dock-caption">
            <VoiceLine prompt={prompt} />
          </div>
        )}
        </div>
        {docked && (
          <div className="orb-slot" ref={orbRef}>
            <Orb size={68} onClick={caregiverTalk} label={orbLabel} />
          </div>
        )}
      </header>

      <section className="fit-sheet">
        <WeekStrip />

        {!docked && (
          <div className="orb-block centered">
            <div className="orb-slot" ref={orbRef}>
              <Orb size={120} onClick={caregiverTalk} label={orbLabel} />
            </div>
            <VoiceLine prompt={prompt} />
          </div>
        )}

        {alert && (
          <button className="pill-btn danger block" onClick={nudge}>
            <Icon name="speaker" /> Missed {misses} in a row · Remind
          </button>
        )}


        {sent ? (
          <ul className="pill-list tight scrolly">
            {doses.map((d) => {
              const tomorrow = d.dueDate > today
              const st = tomorrow ? 'upcoming' : d.status
              return (
                <li key={d.id}>
                  <div className={`med-pill light c-${st}`}>
                    <span className="mp-dot" aria-hidden="true">
                      {st === 'taken' ? <Icon name="check" size={16} strokeWidth={2.6} /> : st === 'missed' ? '!' : <Icon name="clock" size={18} />}
                    </span>
                    <span className="mp-text">
                      <span className="mp-name">{MEDS[d.medId].name}</span>
                      <span className="mp-meta">
                        {fmtTime(d.time)} · {tomorrow ? 'from tomorrow' : DOSE_TEXT[st]}
                      </span>
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="pill-btn empty-pill block">
            <Icon name="pill" size={18} /> Doses appear here
          </div>
        )}

        {sent && (
          <div className="pill-row scroll-x">
            {sent.rows.map((r) => {
              const left = (r.days ?? 0) - Math.floor((Date.now() - (sent.sentAt ?? Date.now())) / DAY)
              return (
                <span key={r.medId} className={`pill-btn chip ${left <= 5 ? 'warn' : ''}`}>
                  <Icon name="refresh" size={15} /> {MEDS[r.medId].name} · {left}d
                </span>
              )
            })}
          </div>
        )}

        {asked && (
          <button className="pill-btn chip block asked-pill" onClick={() => store.set({ sheet: 'history' })}>
            <Icon name={asked.kind === 'question' ? 'chat' : 'alert'} size={16} />
            <span className="ellipsis">“{asked.text}”</span>
          </button>
        )}

        <div className="pill-row family-row" aria-label="Family">
          {PATIENTS.map((p) => {
            const rec = records[p.id]
            const m = rec ? consecutiveMisses(rec.log) : 0
            return (
              <button
                key={p.id}
                className={`fam-pill ${p.id === patientId ? 'on' : ''} ${m >= 2 ? 'warn' : ''}`}
                onClick={() => {
                  voice.interrupt()
                  store.setPatient(p.id)
                }}
              >
                <span className="mini-avatar">{p.initials}</span>
                {p.relation}
              </button>
            )
          })}
        </div>

        <div className="pill-row fit-actions">
          <button className="pill-btn primary grow" onClick={nudge} disabled={!sent}>
            <Icon name="speaker" size={18} /> Remind
          </button>
          <button className="pill-btn soft" onClick={() => store.set({ sheet: 'history' })}>
            <Icon name="history" size={18} /> History
          </button>
          <button className="pill-btn soft" onClick={() => store.set({ sheet: 'routine' })}>
            <Icon name="sunrise" size={18} /> Meals
          </button>
        </div>
      </section>

      {sheet === 'history' && <HistorySheet />}
      {sheet === 'routine' && <RoutineSheet />}
    </div>
  )
}
