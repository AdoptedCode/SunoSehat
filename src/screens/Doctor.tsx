import { DOCTOR, MEDS, PATIENT, PATIENTS, type Meal, type MedId, type Schedule } from '../lib/data'
import { addRowByHand, allVerified, approve, confirmRow, editRow, newPrescription, sendTap, startDictation } from '../lib/doctorFlow'
import { missingFields, rowState, store, useStore, type RxRow } from '../lib/store'
import { voice } from '../lib/voice'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheets'
import { Orb, VoiceLine, useVoice } from '../components/Voice'
import { useOrbMove } from '../components/OrbMove'

// Stable empty list: a fresh [] in a store selector re-renders forever.
const NO_ROWS: RxRow[] = []

const MEAL_SHORT: Record<Meal, string> = { 'Before Food': 'empty stomach', 'After Breakfast': 'after breakfast', 'After Food': 'after food' }

function meta(r: RxRow) {
  const miss = missingFields(r)
  const bits = [
    r.doseMg !== undefined ? `${r.doseMg} mg` : '',
    r.schedule ? r.schedule.toLowerCase() : '',
    r.meal ? MEAL_SHORT[r.meal] : '',
    r.days ? `${r.days} days` : '',
  ].filter(Boolean)
  if (rowState(r) === 'check') {
    const med = MEDS[r.medId]
    return r.doseMg !== undefined && r.doseMg !== med.strengthMg ? `Check: ${r.doseMg} mg? Usually ${med.strengthMg} mg` : `Check name: heard “${r.heardAs}”`
  }
  if (miss.length) return `${bits.join(' · ')}${bits.length ? ' · ' : ''}${miss.join(', ')} missing`
  return bits.join(' · ')
}

function MedPill({ r }: { r: RxRow }) {
  const st = rowState(r)
  return (
    <li>
      <button className={`med-pill m-${st}`} onClick={() => store.set({ sheet: { edit: r.medId } })}>
        <span className="mp-dot" aria-hidden="true">
          {st === 'verified' ? <Icon name="check" size={16} strokeWidth={2.6} /> : st === 'missing' ? '?' : '!'}
        </span>
        <span className="mp-text">
          <span className="mp-name">{MEDS[r.medId].name}</span>
          <span className="mp-meta">{meta(r)}</span>
        </span>
      </button>
    </li>
  )
}

/** A medicine the caregiver added from an uploaded prescription (read-only for the doctor). */
function UploadPill({ r }: { r: RxRow }) {
  const bits = [
    r.doseMg !== undefined ? `${r.doseMg} mg` : '',
    r.schedule ? r.schedule.toLowerCase() : '',
    r.meal ? MEAL_SHORT[r.meal] : '',
    r.days ? `${r.days} days` : '',
  ].filter(Boolean)
  return (
    <li>
      <div className="med-pill m-upload" aria-label={`${MEDS[r.medId].name}, uploaded by ${PATIENT.caregiver} as a reminder`}>
        <span className="mp-dot" aria-hidden="true">
          <Icon name="camera" size={17} />
        </span>
        <span className="mp-text">
          <span className="mp-name">
            {MEDS[r.medId].name} <span className="mp-tag">Caregiver upload</span>
          </span>
          <span className="mp-meta">Reminder set by {PATIENT.caregiver} · {bits.join(' · ')}</span>
        </span>
      </div>
    </li>
  )
}

export function Choice<T extends string | number>({ value, options, onPick, label }: { value?: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      <p className="choice-label">{label}</p>
      <div className="choice-row">
        {options.map(([v, text]) => (
          <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function EditSheet({ medId }: { medId: MedId }) {
  const row = useStore((s) => s.draft?.rows.find((r) => r.medId === medId))
  if (!row) return null
  const med = MEDS[medId]
  const st = rowState(row)
  const close = () => store.set({ sheet: null })
  const doseOptions: [number, string][] = med.strengths.map((mg) => [mg, `${mg} mg`])
  if (row.doseMg && !med.strengths.includes(row.doseMg)) doseOptions.push([row.doseMg, `${row.doseMg} mg?`])
  return (
    <Sheet title={med.name} onClose={close}>
      <div className="edit-grid">
        <Choice<number> label="Dose" value={row.doseMg} options={doseOptions} onPick={(v) => editRow(medId, { doseMg: v, confirmed: true })} />
        <Choice<Schedule> label="When" value={row.schedule} options={[['Now', 'Now'], ['Morning', 'Morning'], ['Afternoon', 'Afternoon'], ['Evening', 'Evening'], ['Night', 'Night']]} onPick={(v) => editRow(medId, { schedule: v })} />
        {row.schedule === 'Now' && (
          <p className="now-note">
            <Icon name="bell" size={16} /> Rings on {PATIENT.short.split(' ')[0]}’s phone as soon as you send
          </p>
        )}
        <Choice<Meal> label="Food" value={row.meal} options={[['Before Food', 'Empty stomach'], ['After Breakfast', 'After breakfast'], ['After Food', 'After food']]} onPick={(v) => editRow(medId, { meal: v })} />
        <Choice<number> label="Days" value={row.days} options={[[5, '5'], [7, '7'], [14, '14'], [30, '30']]} onPick={(v) => editRow(medId, { days: v })} />
      </div>
      <button
        className="pill-btn primary block"
        onClick={() => {
          if (st === 'check') confirmRow(medId)
          close()
        }}
      >
        <Icon name="check" /> {st === 'check' ? 'Confirm' : 'Done'}
      </button>
    </Sheet>
  )
}

function AddSheet() {
  const rows = useStore((s) => (s.draft?.status === 'sent' ? NO_ROWS : s.draft?.rows ?? NO_ROWS))
  return (
    <Sheet title="Add medicine" onClose={() => store.set({ sheet: null })}>
      <ul className="pick-list">
        {(Object.keys(MEDS) as MedId[]).map((id) => {
          const m = MEDS[id]
          const has = rows.some((r) => r.medId === id)
          return (
            <li key={id}>
              <button
                className={`pick ${has ? 'on' : ''}`}
                onClick={() => {
                  if (!has) addRowByHand(id)
                  store.set({ sheet: { edit: id } })
                }}
              >
                <span className="mini-avatar big">
                  <Icon name={has ? 'check' : 'plus'} size={20} strokeWidth={2.4} />
                </span>
                <span className="pick-text">
                  <span className="pick-name">{m.name}</span>
                  <span className="pick-sub">
                    {m.purpose} · {m.strengths.map((s) => `${s}`).join(' / ')} mg
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

function ManualSheet() {
  const rows = useStore((s) => s.draft?.rows ?? NO_ROWS)
  return (
    <Sheet title="Edit by hand" onClose={() => store.set({ sheet: null })}>
      <div className="choice-row stack">
        {(Object.keys(MEDS) as MedId[]).map((id) => {
          const has = rows.some((r) => r.medId === id)
          return (
            <button
              key={id}
              className="pick"
              onClick={() => {
                if (!has) addRowByHand(id)
                store.set({ sheet: { edit: id } })
              }}
            >
              <span className="mini-avatar big">
                <Icon name={has ? 'edit' : 'pill'} size={20} />
              </span>
              <span className="pick-text">
                <span className="pick-name">{MEDS[id].name}</span>
                <span className="pick-sub">{has ? 'Edit' : 'Add'}</span>
              </span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

export function Doctor() {
  const draft = useStore((s) => s.draft)
  const sheet = useStore((s) => s.sheet)
  const heard = useStore((s) => s.heardLanguage)
  const patientId = useStore((s) => s.patientId)
  const p = PATIENTS.find((x) => x.id === patientId)!
  const status = useVoice((s) => s.status)
  const listening = status === 'listening'
  const rows = draft?.rows ?? []
  const sentRx = useStore((s) => s.sent)
  const uploads = (sentRx?.rows ?? []).filter((u) => u.source === 'caregiver' && !rows.some((r) => r.medId === u.medId))
  const listed = rows.length + uploads.length
  // no medicines: orb in the middle; medicines: orb glides to the header's top-right
  const docked = listed > 0
  const orbRef = useOrbMove(docked ? 'docked' : 'center')
  const ready = allVerified(rows)
  const approved = draft?.status === 'approved'
  const sent = draft?.status === 'sent'
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const talk = async () => {
    if (listening) return voice.stopListening()
    if (voice.busy) return voice.interrupt()
    if (sent) newPrescription()
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true })
        s.getTracks().forEach((t) => t.stop())
      } catch {
        store.set({ toast: 'Microphone is blocked. Click the icon in your address bar to Allow.' })
      }
    }
    startDictation()
  }

  return (
    <div className="screen-fit doctor">
      <header className="hero fit-hero">
        <div className="hero-row">
          <div className="hero-row-main">
            <p className="hello">
              {greet}, {DOCTOR}
            </p>
            {docked && (
              <div className="dock-caption">
                <VoiceLine prompt={sent ? 'Tap for the next one' : 'Tap to add more'} />
              </div>
            )}
          </div>
          {docked && (
            <div className="orb-slot" ref={orbRef}>
              <Orb size={60} onClick={talk} label={listening ? 'Stop listening' : 'Tap and dictate'} />
            </div>
          )}
        </div>
        <button className="patient-card" onClick={() => store.set({ sheet: 'patients' })} aria-label="Change patient">
          <span className="avatar">{p.initials}</span>
          <span className="pc-text">
            <span className="pp-name">
              {p.name} ({p.age}
              {p.sex})
            </span>
            <span className="pp-sub">{p.place}</span>
          </span>
          <Icon name="chevron" size={20} strokeWidth={2.2} className="pp-chev" />
        </button>
        <span className="auto-lang">
          <Icon name="wave" size={16} />
          {heard ? `Heard: ${heard}` : 'Auto language'}
        </span>
      </header>

      <section className="fit-sheet">
        {!docked && (
          <div className="orb-block centered">
            <div className="orb-slot" ref={orbRef}>
              <Orb size={128} onClick={talk} label={listening ? 'Stop listening' : 'Tap and dictate'} />
            </div>
            <VoiceLine prompt="Speak to add medicines" />
            <div className="pill-row quick-chips" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '6px', margin: '8px 0 4px' }}>
              {[
                { label: 'Amlodipine 5mg', text: 'Amlodipine 5 mg morning after breakfast for 30 days' },
                { label: 'Pan 40', text: 'Pan 40 morning empty stomach for 14 days' },
                { label: 'Metformin 500mg', text: 'Metformin 500 mg evening after food for 30 days' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  className="pill-btn chip"
                  style={{ fontSize: '12px', padding: '5px 10px', background: 'rgba(255,255,255,0.08)' }}
                  onClick={() => {
                    if (sent) newPrescription()
                    startDictation({ text: chip.text, confidence: 0.98 })
                  }}
                  title={`Dictate: "${chip.text}"`}
                >
                  🎙️ {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pill-row">
          <button
            className="pill-btn label grow"
            onClick={() => {
              if (sent) newPrescription()
              store.set({ sheet: 'add' })
            }}
          >
            <Icon name="plus" size={18} strokeWidth={2.4} /> Medicines{rows.length ? ` · ${rows.length}` : ''}
          </button>
          <button className="pill-btn soft" onClick={() => store.set({ sheet: 'manual' })}>
            <Icon name="edit" size={18} /> Edit by hand
          </button>
        </div>

        {listed > 0 && (
          <ul className="pill-list scrolly">
            {rows.map((r) => (
              <MedPill key={r.medId} r={r} />
            ))}
            {uploads.map((r) => (
              <UploadPill key={`up-${r.medId}`} r={r} />
            ))}
          </ul>
        )}

        <div className="pill-row fit-actions">
          {sent ? (
            <>
              <span className="pill-btn done grow">
                <Icon name="check" strokeWidth={2.4} /> Sent
              </span>
              <button className="pill-btn soft" onClick={newPrescription}>
                New
              </button>
            </>
          ) : (
            <>
              <button className="pill-btn soft grow" disabled={!ready || approved} onClick={() => approve()}>
                <Icon name="check" /> {approved ? 'Approved' : 'Approve'}
              </button>
              <button className="pill-btn primary grow" disabled={!approved} onClick={sendTap}>
                <Icon name="send" /> Send to {PATIENT.short.split(' ')[0]}
              </button>
            </>
          )}
        </div>
      </section>

      {sheet === 'manual' && <ManualSheet />}
      {sheet === 'add' && <AddSheet />}
      {sheet && typeof sheet === 'object' && 'edit' in sheet && <EditSheet medId={sheet.edit} />}
    </div>
  )
}
