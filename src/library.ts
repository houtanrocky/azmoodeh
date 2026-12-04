import type { FeynmanSession } from './feynman'
import type { RunData } from './App'
import type { DailyQuestion, DailySubject } from './daily'
import { readAttempt, readLectureSession, type LectureSession, type ReviewDate, type Workspace } from './workspace'

let connection: Promise<IDBDatabase> | undefined
const stores = ['attempts', 'lectures', 'reviewDates', 'dailySubjects', 'dailyQuestions', 'feynmanSessions']
const legacyAttemptKey = 'stillroom.active-run.v1'
const legacyLecturePrefix = 'stillroom.lecture.v1.'

function database() {
  if (!connection) connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('stillroom-library', 4)
    let blocked = false
    request.onupgradeneeded = () => {
      for (const name of stores) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onblocked = () => {
      blocked = true
      connection = undefined
      reject(new Error('Close any other Stillroom tabs and reload to upgrade the workspace.'))
    }
    request.onsuccess = () => {
      const db = request.result
      if (blocked) { db.close(); return }
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
    request.onerror = () => {
      if (!blocked) connection = undefined
      reject(request.error)
    }
  })
  return connection
}

function committed(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('The workspace transaction could not finish.'))
  })
}

function readResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function save(store: string, value: RunData | LectureSession | DailySubject | DailyQuestion | FeynmanSession, addOnly = false) {
  const db = await database()
  const tx = db.transaction(store, 'readwrite')
  const target = tx.objectStore(store)
  if (addOnly) target.add(value)
  else target.put(value)
  await committed(tx)
}

export const saveFeynmanSession = (session: FeynmanSession) => save('feynmanSessions', session)
export const saveAttempt = (attempt: RunData) => save('attempts', attempt)
export const saveLectureSession = (session: LectureSession) => save('lectures', session)
export const addDailySubject = (subject: DailySubject) => save('dailySubjects', subject, true)
export const addDailyQuestion = (question: DailyQuestion) => save('dailyQuestions', question, true)

export async function readWorkspace(): Promise<Workspace> {
  const db = await database()
  const tx = db.transaction(stores)
  const [attempts, lectures, reviewDates, dailySubjects, dailyQuestions, feynmanSessions] = await Promise.all([
    readResult<RunData[]>(tx.objectStore('attempts').getAll()),
    readResult<LectureSession[]>(tx.objectStore('lectures').getAll()),
    readResult<ReviewDate[]>(tx.objectStore('reviewDates').getAll()),
    readResult<DailySubject[]>(tx.objectStore('dailySubjects').getAll()),
    readResult<DailyQuestion[]>(tx.objectStore('dailyQuestions').getAll()),
    readResult<FeynmanSession[]>(tx.objectStore('feynmanSessions').getAll()),
    committed(tx),
  ])
  return {
    attempts: attempts.sort((a, b) => b.updated - a.updated),
    lectures: lectures.sort((a, b) => b.updated - a.updated),
    reviewDates,
    dailySubjects: dailySubjects.sort((a, b) => a.name.localeCompare(b.name)),
    dailyQuestions,
    feynmanSessions: feynmanSessions.sort((a, b) => b.updated - a.updated),
  }
}

export async function mergeWorkspace(workspace: Workspace) {
  const db = await database()
  const tx = db.transaction(stores, 'readwrite')
  const added = { exams: 0, lectures: 0, reviewDates: 0, dailySubjects: 0, dailyQuestions: 0, feynmanSessions: 0 }
  function addMissing(storeName: string, records: { id: string }[], bucket: keyof typeof added) {
    if (!records.length) return
    const store = tx.objectStore(storeName)
    const request = store.getAllKeys()
    request.onsuccess = () => {
      const existing = new Set(request.result)
      for (const record of records) {
        if (existing.has(record.id)) continue
        store.add(record)
        existing.add(record.id)
        added[bucket]++
      }
    }
  }
  addMissing('attempts', workspace.attempts, 'exams')
  addMissing('lectures', workspace.lectures, 'lectures')
  addMissing('reviewDates', workspace.reviewDates, 'reviewDates')
  addMissing('dailySubjects', workspace.dailySubjects, 'dailySubjects')
  addMissing('dailyQuestions', workspace.dailyQuestions, 'dailyQuestions')
  addMissing('feynmanSessions', workspace.feynmanSessions, 'feynmanSessions')
  await committed(tx)
  return added
}

export async function loadWorkspace() {
  const legacy: Workspace = { attempts: [], lectures: [], reviewDates: [], dailySubjects: [], dailyQuestions: [], feynmanSessions: [] }
  const candidates: { key: string; raw: string; item: RunData | LectureSession }[] = []
  try {
    const storage = window.localStorage
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (!key || (key !== legacyAttemptKey && !key.startsWith(legacyLecturePrefix))) continue
      const raw = storage.getItem(key)
      if (!raw) continue
      try {
        const saved = JSON.parse(raw)
        const item = key === legacyAttemptKey
          ? readAttempt({ ...saved, id: 'legacy-active', updated: saved?.updated ?? Date.now() }, 'Previous exam')
          : readLectureSession(saved, 'Previous lecture')
        if ('exam' in item) legacy.attempts.push(item)
        else legacy.lectures.push(item)
        candidates.push({ key, raw, item })
      } catch { /* Leave unreadable legacy data in place. */ }
    }
  } catch { /* IndexedDB can still be available. */ }

  if (candidates.length) await mergeWorkspace(legacy)
  const workspace = await readWorkspace()
  if (candidates.length) {
    try {
      for (const { key, raw, item } of candidates) {
        const records = 'exam' in item ? workspace.attempts : workspace.lectures
        const stored = records.find(record => record.id === item.id)
        if (stored && JSON.stringify(stored) === JSON.stringify(item) && localStorage.getItem(key) === raw) {
          localStorage.removeItem(key)
        }
      }
    } catch { /* A later load can retry cleanup. */ }
  }
  return workspace
}
