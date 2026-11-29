// Caregiver voice: ask how the patient is doing, or send a reminder, by speaking.

import { en, MEDS, PATIENT } from './data'
import { hasAny, normalize } from './parser'
import { consecutiveMisses, dateKey, fmtTime, store } from './store'
import { requestNudge } from './patientFlow'
import { CONFIDENCE_FLOOR, voice } from './voice'

function summary(): string {
  const s = store.get()
  if (!s.sent) return `The doctor hasn't sent a prescription for ${PATIENT.short} yet.`
  const due = s.doses.filter((d) => d.dueDate === dateKey())
  const taken = due.filter((d) => d.status === 'taken').map((d) => MEDS[d.medId].name)
  const missed = due.filter((d) => d.status === 'missed').map((d) => MEDS[d.medId].name)
  const next = s.doses.find((d) => d.status !== 'taken' && d.status !== 'missed')
  const parts = [`${PATIENT.short} has taken ${taken.length} of ${due.length} doses today.`]
  if (missed.length) parts.push(`Missed: ${missed.join(' and ')}.`)
  if (next) parts.push(`Next is ${MEDS[next.medId].name} at ${fmtTime(next.time)}.`)
  if (consecutiveMisses(s.log) >= 2) parts.push('You may want to send a voice reminder.')
  return parts.join(' ')
}

export function caregiverTalk() {
  if (voice.busy) {
    if (voice.isListening) voice.stopListening()
    else voice.interrupt()
    return
  }
  void voice.flow(async () => {
    const r = await voice.listen({ lang: 'en-IN', timeoutMs: 8000 })
    if (r.kind === 'error') return voice.speak(en('The microphone is off. Use the buttons instead.'))
    if (r.kind !== 'speech') return
    if (r.confidence < CONFIDENCE_FLOOR) {
      voice.setStatus('unclear')
      return voice.speak(en("Couldn't hear clearly, please repeat."))
    }
    const t = normalize(r.text).split(' ')
    if (hasAny(t, ['remind', 'reminder', 'nudge', 'tell her', 'tell him', 'call', 'yaad', 'athvan'])) {
      voice.setDebug({ intent: 'send reminder' })
      requestNudge()
      return voice.speak(en(`Done. A voice reminder is playing on ${PATIENT.short}'s phone.`))
    }
    voice.setDebug({ intent: 'status' })
    return voice.speak(en(summary()))
  })
}

export const caregiverSummary = summary
