import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import { getFirestore, doc, collection, onSnapshot, setDoc, type Firestore } from 'firebase/firestore'
import { getDatabase, ref, onValue, set, type Database } from 'firebase/database'
import type { Shared } from './store'

export interface FirebaseConfig {
  apiKey?: string
  authDomain?: string
  projectId?: string
  storageBucket?: string
  messagingSenderId?: string
  appId?: string
  databaseURL?: string
}

// Retrieve configuration from Vite environment variables or window
const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : ({} as Record<string, string>)

export const firebaseConfig: FirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
  databaseURL: env.VITE_FIREBASE_DATABASE_URL || '',
}

export const isFirebaseConfigured = (): boolean => {
  const k = firebaseConfig.apiKey?.trim()
  if (!k || k === 'your_api_key_here' || k === 'YOUR_API_KEY') return false
  const p = firebaseConfig.projectId?.trim()
  const u = firebaseConfig.databaseURL?.trim()
  return Boolean((p && p !== 'your_project_id') || (u && u !== 'https://...'))
}

let app: FirebaseApp | null = null
let firestoreDb: Firestore | null = null
let realtimeDb: Database | null = null
let isInitialized = false

export function initFirebase() {
  if (isInitialized) return { app, firestoreDb, realtimeDb }
  if (!isFirebaseConfigured()) {
    console.info('[Firebase] Configuration not provided in environment. Running in local/offline storage mode.')
    return { app: null, firestoreDb: null, realtimeDb: null }
  }

  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]
    if (firebaseConfig.projectId) {
      firestoreDb = getFirestore(app)
    }
    if (firebaseConfig.databaseURL) {
      realtimeDb = getDatabase(app)
    }
    isInitialized = true
    console.info('[Firebase] Successfully initialized with project:', firebaseConfig.projectId || firebaseConfig.databaseURL)
  } catch (err) {
    console.error('[Firebase] Failed to initialize:', err)
  }

  return { app, firestoreDb, realtimeDb }
}

/**
 * Push patient record update to Firebase Firestore and/or Realtime Database
 */
export async function savePatientRecordToFirebase(patientId: string, data: Shared) {
  if (!isFirebaseConfigured()) return
  const { firestoreDb, realtimeDb } = initFirebase()

  try {
    // Firestore
    if (firestoreDb) {
      const patientRef = doc(firestoreDb, 'patients', patientId)
      // JSON serialization ensures no undefined or prototype issues
      const cleanData = JSON.parse(JSON.stringify(data))
      await setDoc(patientRef, { ...cleanData, updatedAt: Date.now() }, { merge: true })
    }

    // Realtime Database (if configured)
    if (realtimeDb) {
      const patientDbRef = ref(realtimeDb, `patients/${patientId}`)
      const cleanData = JSON.parse(JSON.stringify(data))
      await set(patientDbRef, { ...cleanData, updatedAt: Date.now() })
    }
  } catch (err) {
    console.warn(`[Firebase] Could not sync patient ${patientId} to Firebase:`, err)
  }
}

/**
 * Subscribe to real-time changes for all patients or specific patient
 */
export function subscribeToPatientRecords(
  onUpdate: (patientId: string, data: Shared) => void
): () => void {
  if (!isFirebaseConfigured()) return () => {}
  const { firestoreDb, realtimeDb } = initFirebase()
  const unsubscribers: (() => void)[] = []

  try {
    // If Realtime Database is present
    if (realtimeDb) {
      const patientsRef = ref(realtimeDb, 'patients')
      const unsub = onValue(patientsRef, (snapshot) => {
        const val = snapshot.val()
        if (!val) return
        Object.keys(val).forEach((pId) => {
          const { updatedAt, ...sharedData } = val[pId]
          onUpdate(pId, sharedData as Shared)
        })
      })
      unsubscribers.push(() => unsub())
    }

    // If Firestore is present
    if (firestoreDb) {
      const patientsCollection = collection(firestoreDb, 'patients')
      const unsub = onSnapshot(patientsCollection, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' || change.type === 'modified') {
            const snapData = change.doc.data()
            const { updatedAt, ...sharedData } = snapData
            onUpdate(change.doc.id, sharedData as Shared)
          }
        })
      }, (err) => {
        console.warn('[Firebase Firestore] Snapshot error:', err)
      })
      unsubscribers.push(unsub)
    }
  } catch (err) {
    console.warn('[Firebase] Subscription setup error:', err)
  }

  return () => {
    unsubscribers.forEach((fn) => fn())
  }
}
