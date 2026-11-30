import type { Song } from '../types/song'
import { duplicateSongContent } from '../utils/song'
import { validateSong } from './jsonParser'

const databaseName = 'songbook-ai-studio'
const storeName = 'songs'
const backupFormat = 'songbook-studio-backup'
const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i

export interface SavedSong {
  song: Song
  updatedAt: string
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB non è disponibile in questo browser.'))
      return
    }

    const request = indexedDB.open(databaseName, 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'song.id' })
    request.onsuccess = () => {
      const database = request.result
      if (blocked) {
        database.close()
        return
      }
      database.onversionchange = () => database.close()
      resolve(database)
    }
    request.onerror = () => reject(new Error('Impossibile aprire la libreria locale.', { cause: request.error }))
    request.onblocked = () => {
      blocked = true
      reject(new Error('Chiudi le altre schede di Songbook per aggiornare la libreria locale.'))
    }
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('Operazione sulla libreria non riuscita.', { cause: request.error }))
  })
}

async function useStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, mode)
    const completion = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(new Error('Transazione della libreria interrotta.', { cause: transaction.error }))
    })

    try {
      const [result] = await Promise.all([operation(transaction.objectStore(storeName)), completion])
      return result
    } catch (error) {
      try {
        transaction.abort()
      } catch {
        // An IndexedDB request can already have aborted the transaction.
      }
      await completion.catch(() => undefined)
      throw error
    }
  } finally {
    database.close()
  }
}

export async function listSongs(): Promise<SavedSong[]> {
  const entries = await useStore('readonly', (store) => requestResult<SavedSong[]>(store.getAll()))
  return entries.sort((first, second) => second.updatedAt.localeCompare(first.updatedAt)
    || first.song.metadata.title.localeCompare(second.song.metadata.title, 'it'))
}

export async function saveSong(song: Song): Promise<SavedSong> {
  const entry = { song: structuredClone(validateSong(song)), updatedAt: new Date().toISOString() }
  await useStore('readwrite', (store) => requestResult(store.put(entry)))
  return entry
}

export async function deleteSong(id: string): Promise<void> {
  await useStore('readwrite', (store) => requestResult(store.delete(id)))
}

export function duplicateSong(id: string): Promise<SavedSong> {
  return useStore('readwrite', (store) => new Promise<SavedSong>((resolve, reject) => {
    const request: IDBRequest<SavedSong | undefined> = store.get(id)
    request.onerror = () => reject(new Error('Impossibile leggere il brano da duplicare.', { cause: request.error }))
    request.onsuccess = () => {
      if (!request.result) {
        reject(new Error('Il brano da duplicare non esiste nella libreria.'))
        return
      }

      try {
        const entry = { song: duplicateSongContent(request.result.song), updatedAt: new Date().toISOString() }
        requestResult(store.add(entry)).then(() => resolve(entry), reject)
      } catch (error) {
        reject(error)
      }
    }
  }))
}

export async function createBackup(): Promise<string> {
  return JSON.stringify({ format: backupFormat, version: '1.0', songs: await listSongs() }, null, 2)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readBackup(text: string): SavedSong[] {
  let payload: unknown
  try {
    payload = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch (error) {
    throw new Error('Il backup non contiene un JSON valido.', { cause: error })
  }
  if (!isRecord(payload) || payload.format !== backupFormat || payload.version !== '1.0' || !Array.isArray(payload.songs)) {
    throw new Error('Formato o versione del backup non supportati.')
  }

  const ids = new Set<string>()
  return payload.songs.map((entry: unknown, index: number) => {
    if (!isRecord(entry) || typeof entry.updatedAt !== 'string') {
      throw new Error(`Il record ${index + 1} del backup è incompleto.`)
    }
    const date = new Date(entry.updatedAt)
    if (!dateTimePattern.test(entry.updatedAt) || !Number.isFinite(date.getTime())) {
      throw new Error(`Il record ${index + 1} del backup contiene una data non valida.`)
    }

    const song = validateSong(entry.song)
    if (ids.has(song.id)) throw new Error(`Il record ${index + 1} contiene un ID di brano duplicato.`)
    ids.add(song.id)
    return { song, updatedAt: date.toISOString() }
  })
}

export async function restoreBackup(text: string): Promise<number> {
  const entries = readBackup(text)
  return useStore('readwrite', (store) => {
    for (const entry of entries) store.put(entry)
    return Promise.resolve(entries.length)
  })
}
