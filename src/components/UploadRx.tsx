import { useRef } from 'react'
import { MEDS, PATIENT, type Meal, type MedId, type Schedule } from '../lib/data'
import { missingFields, rowState, store, useStore } from '../lib/store'
import { voice } from '../lib/voice'
import {
  addScanRow, addScannedToReminders, editScanRow, removeScanRow, resetScan, scanPrescription, scanStore, useScan,
  type ScannedRow,
} from '../lib/rxScan'
import { Choice } from '../screens/Doctor'
import { Icon } from './Icon'
import { Sheet } from './Sheets'

const MEAL_SHORT: Record<Meal, string> = { 'Before Food': 'empty stomach', 'After Breakfast': 'after breakfast', 'After Food': 'after food' }

/** "Upload prescription" button for the caregiver's patient menu. */
export function UploadRxButton() {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button className="pill-btn primary block upload-btn" onClick={() => input.current?.click()}>
        <Icon name="camera" size={20} /> Upload prescription
        <span className="upload-hint">Photo or PDF</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          store.set({ sheet: 'upload' })
          void scanPrescription(file)
        }}
      />
    </>
  )
}

function meta(r: ScannedRow) {
  if (rowState(r) === 'check') {
    const med = MEDS[r.medId]
    return r.doseMg !== undefined && !med.strengths.includes(r.doseMg)
      ? `Check: ${r.doseMg} mg? Usually ${med.strengthMg} mg`
      : `Check name: read “${r.heardAs}”`
  }
  const bits = [
    r.doseMg !== undefined ? `${r.doseMg} mg` : '',
    r.schedule ? r.schedule.toLowerCase() : '',
    r.meal ? MEAL_SHORT[r.meal] : '',
    r.days ? `${r.days} days` : '',
  ].filter(Boolean)
  const miss = missingFields(r)
  return `${bits.join(' · ')}${miss.length ? `${bits.length ? ' · ' : ''}${miss.join(', ')} missing` : ''}`
}

function RowEditor({ r }: { r: ScannedRow }) {
  const med = MEDS[r.medId]
  const st = rowState(r)
  const doses: [number, string][] = med.strengths.map((mg) => [mg, `${mg} mg`])
  return (
    <div className="rx-edit">
      {r.note && (
        <p className="rx-note">
          <Icon name="alert" size={16} /> {r.note}
        </p>
      )}
      <Choice<number> label="Dose" value={r.doseMg} options={doses} onPick={(v) => editScanRow(r.medId, { doseMg: v })} />
      <Choice<Schedule>
        label="When"
        value={r.schedule}
        options={[['Morning', 'Morning'], ['Afternoon', 'Afternoon'], ['Evening', 'Evening'], ['Night', 'Night']]}
        onPick={(v) => editScanRow(r.medId, { schedule: v })}
      />
      <Choice<Meal>
        label="Food"
        value={r.meal}
        options={[['Before Food', 'Empty stomach'], ['After Breakfast', 'After breakfast'], ['After Food', 'After food']]}
        onPick={(v) => editScanRow(r.medId, { meal: v })}
      />
      <Choice<number> label="Days" value={r.days} options={[[5, '5'], [7, '7'], [14, '14'], [30, '30']]} onPick={(v) => editScanRow(r.medId, { days: v })} />
      <div className="pill-row">
        {st === 'check' && (
          <button className="pill-btn soft grow" onClick={() => editScanRow(r.medId, { confirmed: true, doseMg: r.doseMg !== undefined && med.strengths.includes(r.doseMg) ? r.doseMg : med.strengthMg })}>
            <Icon name="check" size={18} /> It’s {med.name}
          </button>
        )}
        <button className="pill-btn soft" onClick={() => removeScanRow(r.medId)}>
          <Icon name="x" size={18} /> Remove
        </button>
      </div>
    </div>
  )
}

export function UploadRxSheet() {
  const open = useStore((s) => s.sheet === 'upload')
  const sc = useScan((s) => s)
  if (!open) return null
  const close = () => {
    resetScan()
    store.set({ sheet: null })
  }
  const ready = sc.rows.length > 0 && sc.rows.every((r) => rowState(r) === 'verified')
  const left = sc.rows.filter((r) => rowState(r) !== 'verified').length
  const others = (Object.keys(MEDS) as MedId[]).filter((id) => !sc.rows.some((r) => r.medId === id))

  return (
    <Sheet title="Prescription" onClose={close}>
      <div className="rx-review">
        <div className="rx-head">
          {sc.imageUrl && <img className="rx-thumb" src={sc.imageUrl} alt="Uploaded prescription" />}
          <div className="rx-head-text">
            {sc.phase === 'reading' && (
              <>
                <p className="rx-title">{sc.stage === 'Reading' ? 'Reading prescription…' : 'Getting the reader ready…'}</p>
                <div className="rx-bar" aria-label="Progress">
                  <span style={{ width: `${Math.round(sc.progress * 100)}%` }} />
                </div>
              </>
            )}
            {sc.phase === 'review' && (
              <>
                <p className="rx-title">
                  {sc.rows.length ? `Found ${sc.rows.length} medicine${sc.rows.length > 1 ? 's' : ''}` : 'No known medicines found'}
                </p>
                <p className="muted small">
                  {sc.rows.length ? (left ? `Check ${left} more before adding` : `Ready for ${PATIENT.relation}’s reminders`) : 'Add them by hand below, or try a clearer photo.'}
                </p>
              </>
            )}
            {sc.phase === 'error' && <p className="rx-title">{sc.error}</p>}
          </div>
        </div>

        {sc.phase === 'review' && (
          <>
            <ul className="pill-list tight">
              {sc.rows.map((r) => {
                const st = rowState(r)
                const isOpen = sc.open === r.medId
                return (
                  <li key={r.medId}>
                    <button className={`med-pill m-${st} ${isOpen ? 'open' : ''}`} onClick={() => scanStore.set({ open: isOpen ? null : r.medId })} aria-expanded={isOpen}>
                      <span className="mp-dot" aria-hidden="true">
                        {st === 'verified' ? <Icon name="check" size={16} strokeWidth={2.6} /> : st === 'missing' ? '?' : '!'}
                      </span>
                      <span className="mp-text">
                        <span className="mp-name">{MEDS[r.medId].name}</span>
                        <span className="mp-meta">{meta(r)}</span>
                      </span>
                    </button>
                    {isOpen && <RowEditor r={r} />}
                  </li>
                )
              })}
            </ul>

            {others.length > 0 && (
              <div className="rx-add">
                <p className="choice-label">Missing one? Add it</p>
                <div className="choice-row">
                  {others.map((id) => (
                    <button key={id} onClick={() => addScanRow(id)}>
                      + {MEDS[id].name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sc.text.trim() && (
              <details className="rx-text">
                <summary>What we read</summary>
                <pre>{sc.text.trim()}</pre>
              </details>
            )}
          </>
        )}

        <div className="pill-row rx-actions">
          {sc.phase !== 'reading' && (
            <label className="pill-btn soft">
              <Icon name="camera" size={18} /> Retake
              <input
                type="file"
                accept="image/*,application/pdf,.pdf"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void scanPrescription(f)
                }}
              />
            </label>
          )}
          {sc.phase === 'review' && (
            <button
              className="pill-btn soft"
              onClick={async () => {
                if (!sc.rows.length) return
                const lang = store.get().lang
                let script = ''
                let speechLang: 'mr-IN' | 'hi-IN' | 'en-IN' = 'en-IN'
                let roman = ''

                const mrWhen = (s?: Schedule) =>
                  s === 'Morning' ? 'सकाळी' : s === 'Afternoon' ? 'दुपारी' : s === 'Evening' ? 'संध्याकाळी' : s === 'Night' ? 'रात्री' : 'आत्ता'
                const mrMeal = (m?: Meal) =>
                  m === 'Before Food' ? 'उपाशीपोटी' : m === 'After Breakfast' ? 'न्याहारीनंतर' : 'जेवणानंतर'

                const hiWhen = (s?: Schedule) =>
                  s === 'Morning' ? 'सुबह' : s === 'Afternoon' ? 'दोपहर' : s === 'Evening' ? 'शाम को' : s === 'Night' ? 'रात को' : 'अभी'
                const hiMeal = (m?: Meal) =>
                  m === 'Before Food' ? 'खाली पेट' : m === 'After Breakfast' ? 'नाश्ते के बाद' : 'खाने के बाद'

                const enWhen = (s?: Schedule) => s?.toLowerCase() ?? 'scheduled'
                const enMeal = (m?: Meal) => (m === 'Before Food' ? 'empty stomach' : m === 'After Breakfast' ? 'after breakfast' : 'after food')

                if (lang === 'mr') {
                  speechLang = 'mr-IN'
                  script = `प्रिस्क्रिप्शन: ${sc.rows.map((r, i) => `गोळी ${i + 1}: ${MEDS[r.medId].mr}, ${r.doseMg ?? MEDS[r.medId].strengthMg} मिलीग्रॅम, ${mrWhen(r.schedule)} ${mrMeal(r.meal)}, ${r.days ?? 30} दिवस`).join('. ')}`
                  roman = `Prescription: ${sc.rows.map((r, i) => `goli ${i + 1}: ${MEDS[r.medId].name}, ${r.doseMg ?? MEDS[r.medId].strengthMg} mg, ${enWhen(r.schedule)} ${enMeal(r.meal)}, ${r.days ?? 30} days`).join('. ')}`
                } else if (lang === 'hi') {
                  speechLang = 'hi-IN'
                  script = `पर्चा: ${sc.rows.map((r, i) => `दवा ${i + 1}: ${MEDS[r.medId].hi}, ${r.doseMg ?? MEDS[r.medId].strengthMg} मिलीग्राम, ${hiWhen(r.schedule)} ${hiMeal(r.meal)}, ${r.days ?? 30} दिन`).join('. ')}`
                  roman = `Prescription: ${sc.rows.map((r, i) => `dawa ${i + 1}: ${MEDS[r.medId].name}, ${r.doseMg ?? MEDS[r.medId].strengthMg} mg, ${enWhen(r.schedule)} ${enMeal(r.meal)}, ${r.days ?? 30} days`).join('. ')}`
                } else {
                  speechLang = 'en-IN'
                  script = `Prescription: ${sc.rows.map((r, i) => `Medicine ${i + 1}: ${MEDS[r.medId].name} ${r.doseMg ?? MEDS[r.medId].strengthMg} mg, ${enWhen(r.schedule)} ${enMeal(r.meal)} for ${r.days ?? 30} days`).join('. ')}`
                  roman = script
                }

                await voice.speak({ text: script, roman, lang: speechLang })
              }}
              title="Read prescription aloud"
            >
              <Icon name="speaker" size={18} /> Listen
            </button>
          )}
          {sc.phase === 'review' && (
            <button className="pill-btn primary grow" disabled={!ready} onClick={addScannedToReminders}>
              <Icon name="bell" size={18} /> Add to reminders
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}
