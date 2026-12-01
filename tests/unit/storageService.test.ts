import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseSongJson } from '../../src/services/jsonParser'
import { createBackup, deleteSong, duplicateSong, listSongs, restoreBackup, saveSong } from '../../src/services/storageService'
import { duplicateSongContent } from '../../src/utils/song'
import sonicaura from '../fixtures/lorem-ipsum-sonicaura.json'

function loremIpsumSong() {
  const { song } = parseSongJson(JSON.stringify(sonicaura))
  return {
    ...song,
    metadata: { ...song.metadata, title: 'Lorem Ipsum', author: 'Dolor Sit Amet', collection: 'Esempi' },
  }
}

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => vi.unstubAllGlobals())

describe('libreria IndexedDB', () => {
  it('commits save, update, duplication and deletion, preserving the original Lorem Ipsum input', async () => {
    const song = loremIpsumSong()
    const saved = await saveSong(song)
    expect(await listSongs()).toEqual([saved])

    song.metadata.author = 'D. Sit'
    await saveSong(song)
    expect((await listSongs())[0].song.metadata.author).toBe('D. Sit')
    expect(saved.song.metadata.author).toBe('Dolor Sit Amet')

    const { song: copy } = await duplicateSong(song.id)
    expect(copy.metadata).toEqual({ ...song.metadata, title: 'Lorem Ipsum (copia)' })
    expect(copy.id).not.toBe(song.id)
    expect(copy.sections[0].lines[0].id).not.toBe(song.sections[0].lines[0].id)
    expect(copy.sections[0].lines[0].chords[0].symbol).toEqual('A')
    expect(copy.source).toEqual(song.source)

    await deleteSong(song.id)
    expect((await listSongs()).map(({ song }) => song.id)).toEqual([copy.id])
    await expect(duplicateSong(song.id)).rejects.toThrow('Il brano da duplicare non esiste')
  })

  it('restores deleted songs and saved versions while retaining unrelated library records', async () => {
    const song = loremIpsumSong()
    const second = duplicateSongContent(song)
    const saved = await saveSong(song)
    const secondSaved = await saveSong(second)
    const backup = await createBackup()
    expect(JSON.parse(backup)).toMatchObject({ format: 'songbook-studio-backup', version: '1.0' })

    const other = await duplicateSong(song.id)
    await saveSong({ ...song, metadata: { ...song.metadata, collection: 'Altra raccolta' } })
    await deleteSong(second.id)

    expect(await restoreBackup(`\uFEFF${backup}`)).toBe(2)
    expect(await listSongs()).toEqual(expect.arrayContaining([saved, secondSaved, other]))
    expect(await listSongs()).toHaveLength(3)
  })

  it('validates every record before restoring and leaves the library intact on invalid input', async () => {
    const song = loremIpsumSong()
    const existing = await saveSong(song)
    const valid = { ...existing, song: duplicateSongContent(song) }
    const invalid = {
      ...existing,
      song: { ...song, metadata: { ...song.metadata, tempo: 1 } },
    }
    const envelope = { format: 'songbook-studio-backup', version: '1.0', songs: [valid, invalid] }
    await expect(restoreBackup(JSON.stringify(envelope))).rejects.toThrow('metadata.tempo')
    await expect(restoreBackup('bad JSON')).rejects.toThrow('JSON valido')
    expect(await listSongs()).toEqual([existing])
  })
})
