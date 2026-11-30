import { useEffect, useState } from 'react'
import { PATIENT_LANGS, PATIENTS } from '../lib/data'
import { store, useStore } from '../lib/store'
import { voice } from '../lib/voice'
import { Icon } from './Icon'
import { UploadRxButton } from './UploadRx'

/** iOS-style bottom sheet inside the phone. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const [closing, setClosing] = useState(false)
  const close = () => {
    setClosing(true)
    setTimeout(onClose, 260)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  return (
    <div className={`sheet-wrap ${closing ? 'closing' : ''}`}>
      <button className="sheet-backdrop" aria-label="Close" onClick={close} />
      <div className="sheet-panel" role="dialog" aria-modal="true" aria-label={title}>
        <span className="grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="round-btn" onClick={close} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function PatientPill() {
  const id = useStore((s) => s.patientId)
  const p = PATIENTS.find((x) => x.id === id)!
  return (
    <button className="patient-pill" onClick={() => store.set({ sheet: 'patients' })} aria-label={`Patient: ${p.name}. Change patient`}>
      <span className="mini-avatar">{p.initials}</span>
      <span>{p.name.split(' ')[0]}</span>
      <Icon name="chevron" size={16} strokeWidth={2.2} className="pp-chev" />
    </button>
  )
}

export function PatientSheet() {
  const open = useStore((s) => s.sheet === 'patients')
  const id = useStore((s) => s.patientId)
  const records = useStore((s) => s.records)
  const lang = useStore((s) => s.lang)
  const role = useStore((s) => s.role)
  if (!open) return null
  return (
    <Sheet title="Patients" onClose={() => store.set({ sheet: null })}>
      {role === 'caregiver' && <UploadRxButton />}
      <p className="sheet-label">Language · {PATIENTS.find((p) => p.id === id)!.name.split(' ')[0]}</p>
      <div className="lang-row" role="radiogroup" aria-label="Language the patient app speaks">
        {PATIENT_LANGS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={l.id === lang}
            aria-label={l.sub}
            lang={l.id}
            className={`lang-pill ${l.id === lang ? 'on' : ''}`}
            onClick={() => {
              voice.interrupt()
              store.set({ lang: l.id })
            }}
          >
            {l.id === lang && <Icon name="check" size={16} strokeWidth={2.6} />}
            {l.label}
          </button>
        ))}
      </div>
      <p className="sheet-label">Patient</p>
      <ul className="pick-list">
        {PATIENTS.map((p) => {
          const rec = records[p.id]
          const meds = rec?.sent?.rows.length ?? 0
          return (
            <li key={p.id}>
              <button
                className={`pick ${p.id === id ? 'on' : ''}`}
                onClick={() => {
                  voice.interrupt()
                  store.setPatient(p.id)
                }}
              >
                <span className="mini-avatar big">{p.initials}</span>
                <span className="pick-text">
                  <span className="pick-name">{p.name}</span>
                  <span className="pick-sub">
                    {p.age}{p.sex} · {meds ? `${meds} medicine${meds > 1 ? 's' : ''}` : 'No prescription'}
                  </span>
                </span>
                {p.id === id && <Icon name="check" size={20} strokeWidth={2.4} />}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
