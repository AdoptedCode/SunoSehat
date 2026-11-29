<div align="center">

<img src="public/logo.webp" alt="SunoSehat logo" width="140" />

# SunoSehat · सुनोसेहत

**The doctor's words, explained and remembered in the patient's own language.**

A voice-first medication companion for patients who can't read an English prescription.

![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646cff?logo=vite&logoColor=white)
![Web Speech API](https://img.shields.io/badge/Voice-Web%20Speech%20API-137c74)
![Languages](https://img.shields.io/badge/Speaks-मराठी%20·%20हिंदी%20·%20English-2cc38f)
![No backend](https://img.shields.io/badge/Backend-none%20needed-0b3b39)

</div>

---

## 💊 The problem

A 68-year-old woman in a small Maharashtra town leaves a government hospital with five medicines for blood pressure and diabetes. The prescription says things like `Pan 40  1-0-0  BBF`. She can't read English, and her son works in another city.

So she guesses: which tablet, when, and before or after food. The result is **missed doses, accidental double doses, and treatment stopped early**. She faces this three or four times a day, every day, for months.

A text reminder doesn't help someone who can't read. **Voice is the only interface that works for her**, so in SunoSehat voice *is* the product.

## ✨ What it does

> 🩺 **Doctor** says: *"Patient la Amlodipine 5 mg sakali nashtya nantar, 30 diwasansathi. Ani Pan 40 sakali upashi poti."*
>
> 📱 **Sunita's phone**, at 7:30 AM: *"सुनीता ताई, पॅन ४० घ्यायची वेळ झाली आहे."*
>
> 👵 **Sunita**: *"हो, आता घेतली."* → ✅ logged
>
> 👨 **Her son in Pune** sees it live. If she misses two doses in a row, he's alerted and can play a voice reminder on her phone.

There is no typing, no reading and no menus. She taps the orb and talks.


## 🗣️ The voice flow

```mermaid
sequenceDiagram
    autonumber
    actor Dr as 🩺 Doctor
    participant App as SunoSehat
    actor P as 👵 Sunita
    actor C as 👨 Rohan

    Dr->>App: "Amlodipine 5 mg sakali nashtya nantar, 30 diwas. Ani Pan 40 upashi poti."
    App-->>Dr: "Pan 40, morning, empty stomach, duration missing. How many days?"
    Dr->>App: "Pan 40 pan 30 diwas. Approve."
    App-->>Dr: "Prescription verified and sent to Sunita tai."
    App->>P: 🔔 "डॉक्टरांनी नवीन औषधे पाठवली आहेत."
    P->>App: "माझी औषधे समजावून सांगा"
    App-->>P: "पहिली पॅन ४०, सकाळी नाश्त्याच्या आधी, रिकाम्या पोटी, एक गोळी…"
    Note over App,P: 7:30 AM: anchored to her breakfast, not a fixed clock time
    App->>P: 🔔 "सुनीता ताई, पॅन ४० घ्यायची वेळ झाली आहे."
    P->>App: "१५ मिनिटांनी आठवण कर"
    App-->>P: "ठीक आहे, १५ मिनिटांनंतर पुन्हा आठवण करीन."
    App->>C: ⏰ Snoozed until 7:45
    P->>App: "हो, आता घेतली"
    App->>C: ✅ Pan 40 taken at 7:46
```

### Things Sunita can say

| She says | SunoSehat does |
|---|---|
| *माझी औषधे समजावून सांगा* | Explains every medicine in order, highlighting each one as it speaks |
| *ही गोळी कधी घ्यायची?* | Answers for the selected pill, or asks *"कोणती गोळी, पॅन ४० की अमलोडिपिन?"* |
| *ही गोळी कशासाठी आहे?* | Says what it's for ("BP", "acidity") |
| *हो, आता घेतली* / *haan, kha li* | Logs the dose ✅ (and says so if it was already logged) |
| *मी सकाळची गोळी घेतली* | Asks *"दोन्ही घेतल्या का?"* and logs both only on *"हो"* |
| *१५ मिनिटांनी आठवण कर* | Snoozes for exactly that long |
| *मला चक्कर येतंय* | Logs the symptom, tells Rohan, shows **Call doctor** |
| *चुकून दोन वेळा गोळी घेतली तर?* | **Never advises.** Shows **Call doctor** and says the dose can't be changed |
| *मदत!* | Opens the emergency screen |

## 🛡️ Built for safety

SunoSehat treats medicine as something you **verify**, not guess.

- **Nothing reaches the patient until the doctor approves it.** Each medicine row is checked:
  - 🟢 **Green:** verified
  - 🟡 **Amber:** something missing, such as the duration
  - 🔴 **Red:** drug-name match below 85%, or a strength that doesn't exist (for example *Amlodipine 50 mg*). It stays red until the doctor confirms it.
- **Answers come only from the verified prescription.** Dose changes, double doses and side effects always get a fixed reply: *"मी औषधाचे प्रमाण बदलू शकत नाही. कृपया लगेच तुमच्या डॉक्टरांशी बोला."*
- **Unclear speech is never acted on.** Below 70% recognition confidence, the orb turns yellow and the app asks her to repeat. An ambiguous reply is read back, and the app waits for a clear *हो / नाही*.
- **Two failures in a row** bring up big tap buttons (✅ घेतली · ⏰ नंतर).
- **The mic is off while the app speaks**, so it never hears itself.
- **Missed-dose escalation:**

  | When | What happens |
  |---|---|
  | No answer | The app asks once more, then marks the dose *pending* and tries again in 10 minutes |
  | 60 minutes overdue | The dose is marked *missed* |
  | 2 misses in a row | Rohan is alerted |

## ⏰ Reminders follow her day, not the clock

For her, *"khane ke baad"* (after food) matters more than "9:00 AM". So doses are anchored to meals:

| Prescription says | Reminder rings |
|---|---|
| Before food / empty stomach | 30 min **before** the meal |
| After breakfast / after food | 30 min **after** the meal |

Rohan can change her breakfast, lunch and dinner times in **Meals**, and every reminder moves with them.

## 🐳 Run it with Docker (one command)

```bash
git clone https://github.com/AdoptedCode/SunoSehat.git
cd SunoSehat
docker compose up --build
```

Open **http://localhost:3000**. That's it.

- **No API keys and no `.env` needed.** The app starts and shows its main screen with zero configuration.
- **Port:** to use a different host port, copy `.env.example` to `.env` and set `APP_PORT` (default `3000`).
- **Microphone:** browsers only allow the mic on `localhost` or HTTPS. Open it as `http://localhost:3000`, not by IP address. Over plain HTTP from another machine the app still opens, but the mic stays off and the tap buttons take over.
- **How it's built:** two stages, Node 20 to build and nginx to serve the static files on port 3000. Stop it with `docker compose down`.

## 🚀 Run it without Docker

**You need:** [Node.js](https://nodejs.org) 18 or later, and **Chrome or Edge** (for the Web Speech API).

```bash
git clone https://github.com/AdoptedCode/SunoSehat.git
cd SunoSehat
npm install
npm run dev
```

Open **http://localhost:5173** and allow the microphone when asked.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |


## 🧠 How it works

```mermaid
flowchart LR
    Mic[🎙️ Mic] --> STT[Speech-to-text<br/>Web Speech API · mr-IN]
    STT --> Parser[Parser<br/>Devanagari → Latin<br/>fuzzy match ≤ 2 edits]
    Parser --> Intent{Intent}
    Intent -->|dictation| Rx[Prescription grid<br/>🟢 🟡 🔴]
    Intent -->|taken / snooze / question| Flow[Patient flows]
    Rx -->|approve + send| Store[(Shared store<br/>localStorage)]
    Flow --> Store
    Store <-->|storage events| Tabs[Doctor · Patient · Caregiver tabs]
    Flow --> TTS[Text-to-speech<br/>Marathi or Hindi voice] --> Spk[🔊 Speaker]
    Clock[⏰ Meal-anchored clock] --> Flow
```

- **One parser for every input.** Chrome's Marathi recogniser returns Devanagari (`अमलोडिपिन ५ एमजी सकाळी`). The parser transliterates it to Latin (`amalodipin 5 emaji sakali`), normalises spellings (`w→v`, `ph→f`, `aa→a`), turns number words into digits (`तीस → 30`, `chalis → 40`), then fuzzy-matches keywords within an edit distance of 2. So Marathi, Hindi, Hinglish and English said in a Marathi accent all land in the same place.
- **Language is auto-detected.** There's no picker; the app shows *"Heard: Marathi + English"*.
- **Swappable voice.** All speech goes through one `SpeechProvider` interface in [`src/lib/voice.ts`](src/lib/voice.ts), so [Bhashini](https://bhashini.gov.in) or [Sarvam AI](https://www.sarvam.ai) can replace the browser engine without touching the screens.
- **Live sync with no backend.** Each patient's record lives in `localStorage`. Browser `storage` events keep every open tab in sync. A per-tab in-memory fallback covers private browsing.

### Project structure

```
src/
├── App.tsx              # Splash → role picker → pill-to-phone morph, routing, live sync
├── lib/
│   ├── data.ts          # Patients, drug list, every spoken Marathi line
│   ├── parser.ts        # Transliteration, normalisation, fuzzy intents, language detection
│   ├── voice.ts         # Speech engine (STT + TTS) behind a swappable provider
│   ├── store.ts         # Per-patient shared state, cross-tab sync, dose clock helpers
│   ├── doctorFlow.ts    # Dictation → read-back → follow-up questions → approve → send
│   ├── patientFlow.ts   # Conversations, reminders, missed-dose logic, safety replies
│   └── caregiverFlow.ts # "How is Aai?" / "Remind her" by voice
├── screens/             # Doctor, Patient, Caregiver
└── components/          # Voice orb, sheets, patient picker, icons
Dockerfile               # Node build → nginx on :3000
docker-compose.yml       # docker compose up --build
nginx.conf               # SPA fallback, mic permission header, asset caching
.env.example             # Optional APP_PORT (no keys needed)
```



<div align="center">

Made with care for every <b>आई</b> and <b>बाबा</b> who deserves to understand their own medicines. 💚

</div>
