# SunoSehat (सुनोसेहत)

A voice-first medication companion. It carries a prescription from the doctor's voice to the patient's ear, in the patient's own language (Marathi, Hindi or English).

There are three synced apps in one web app:
- **Doctor** dictates a prescription by voice. Medicines are checked and must be approved before they are sent.
- **Patient** taps the orb and talks. The app explains her medicines, reminds her at meal-anchored times and logs doses by voice.
- **Caregiver** sees today's doses, missed-dose alerts, refills and history, and can send a voice reminder.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173 in Chrome or Edge and allow the microphone. Open each app in its own tab to watch them sync live.

## Tech

React, TypeScript and Vite. Speech uses the Web Speech API (recognition and synthesis), behind one swappable interface so Bhashini or Sarvam can replace it later. Data is kept in localStorage and synced across tabs. No backend is needed.
