import { expect, test } from '@playwright/test'
import type { Download, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Song } from '../../src/types/song'

const fixture = 'tests/fixtures/infinito-sonicaura.json'

async function importInfinito(page: Page) {
  await page.getByRole('button', { name: 'Importa brano', exact: true }).click()
  await page.getByLabel('File del brano').setInputFiles(fixture)
  const preview = page.getByRole('region', { name: 'Anteprima importazione' })
  await expect(preview.getByText('Sempre caro mi fu quest’ermo colle,')).toBeVisible()
  await expect(preview.getByText('F#m', { exact: true }).first()).toBeVisible()
  await preview.getByRole('button', { name: 'Apri nell’editor' }).click()
}

async function downloadFrom(page: Page, action: () => Promise<void>): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent('download'), action()])
  return download
}

test('importa Sonicaura, modifica e scarica i tre formati dopo il caricamento offline', async ({ page, context }) => {
  const foreignRequests: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) foreignRequests.push(request.url())
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready.then(() => true))
  await context.setOffline(true)

  await page.getByRole('button', { name: 'Importa brano', exact: true }).click()
  await page.getByLabel('File del brano').setInputFiles({ name: 'errore.json', mimeType: 'application/json', buffer: Buffer.from('[{') })
  await expect(page.getByRole('alert')).toContainText('non è un JSON valido')
  await expect(page.getByRole('button', { name: 'Apri nell’editor' })).toHaveCount(0)

  await importInfinito(page)
  const editor = page.getByRole('region', { name: 'Editor', exact: true })
  const details = page.getByRole('region', { name: 'Dettagli del brano' })
  const preview = page.getByRole('article', { name: 'Anteprima del canzoniere' })
  await expect(editor.getByLabel('Testo della riga 1', { exact: true })).toHaveValue('Sempre caro mi fu quest’ermo colle,')
  await expect(editor.getByLabel('Accordo 1 della riga 1', { exact: true })).toHaveValue('A')

  await details.getByLabel('Titolo', { exact: true }).fill('L’Infinito')
  await details.getByLabel('Autore', { exact: true }).fill('Giacomo Leopardi')
  await details.getByLabel('Tonalità', { exact: true }).fill('Am')
  await page.getByText('Altri dettagli', { exact: true }).click()
  await page.getByLabel('Capotasto', { exact: true }).fill('2')
  await editor.getByLabel('Accordo 1 della riga 1', { exact: true }).fill('Am')
  await editor.getByLabel('Battute della riga 1', { exact: true }).fill('2')
  await editor.getByRole('button', { name: 'Blocca accordo 1 della riga 1', exact: true }).click()
  await expect(preview.getByRole('heading', { name: 'L’Infinito', exact: true })).toBeVisible()
  await expect(preview.getByText('Giacomo Leopardi')).toBeVisible()
  await expect(preview.getByText('Capotasto', { exact: true })).toBeVisible()
  await editor.getByRole('button', { name: 'Testo originale' }).click()
  await expect(page.locator('.original-source')).toHaveText(await readFile(fixture, 'utf8'))

  await page.getByRole('button', { name: 'Esporta', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Esporta canzoniere' })
  await dialog.getByRole('button', { name: 'JSON Songbook', exact: true }).click()
  const json = await downloadFrom(page, () => dialog.getByRole('button', { name: 'Scarica JSON Songbook' }).click())
  const parsed: Song = JSON.parse(await readFile(await json.path(), 'utf8'))
  expect(parsed.source.text).toBe(await readFile(fixture, 'utf8'))
  expect(parsed.sections[0].lines[0]).toMatchObject({ bars: 2, chords: [{ symbol: 'Am', locked: true }] })

  await page.getByRole('button', { name: 'Esporta', exact: true }).click()
  await dialog.getByRole('button', { name: 'ChordPro', exact: true }).click()
  await dialog.getByLabel('Estensione').selectOption('cho')
  const chordPro = await downloadFrom(page, () => dialog.getByRole('button', { name: 'Scarica ChordPro' }).click())
  expect(chordPro.suggestedFilename()).toMatch(/\.cho$/)
  expect(await readFile(await chordPro.path(), 'utf8')).toContain('[Am]Sempre caro mi fu quest’ermo colle,')

  await page.getByRole('button', { name: 'Esporta', exact: true }).click()
  await dialog.getByText('Impostazioni di stampa avanzate').click()
  await dialog.getByLabel('Intestazione', { exact: true }).fill('Canzoniere di poesie')
  const pdf = await downloadFrom(page, () => dialog.getByRole('button', { name: 'Scarica PDF A4' }).click())
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/)
  expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe('%PDF-')
  expect(foreignRequests).toEqual([])
})

test('mantiene i brani dopo il ricaricamento e ripristina un backup reale', async ({ page }) => {
  await page.goto('/')
  await importInfinito(page)
  await page.getByRole('textbox', { name: 'Titolo', exact: true }).fill('Poesia in musica')
  await page.getByText('Altri dettagli', { exact: true }).click()
  await page.getByLabel('Raccolta', { exact: true }).fill('Poesie')
  await page.getByRole('button', { name: 'Salva brano' }).click()
  await expect(page.getByRole('status')).toContainText('Brano salvato')

  await page.reload()
  await page.getByRole('button', { name: 'I miei canzonieri', exact: true }).click()
  await page.getByLabel('Filtra per raccolta').selectOption('Poesie')
  await page.getByRole('searchbox', { name: 'Cerca brani' }).fill('musica')
  await expect(page.getByRole('button', { name: 'Poesia in musica', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Duplica Poesia in musica', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Poesia in musica (copia)', exact: true })).toBeVisible()

  const backup = await downloadFrom(page, () => page.getByRole('button', { name: 'Scarica backup JSON' }).click())
  const path = await backup.path()
  expect(JSON.parse(await readFile(path, 'utf8')).songs).toHaveLength(2)

  for (const title of ['Poesia in musica', 'Poesia in musica (copia)']) {
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: `Elimina ${title}`, exact: true }).click()
    await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(0)
  }
  await expect(page.getByRole('heading', { name: 'La tua libreria è vuota' })).toBeVisible()
  await page.getByLabel('File di backup').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: await readFile(path) })
  await expect(page.getByRole('status')).toContainText('Ripristinati 2 brani')
  await page.getByRole('button', { name: 'Poesia in musica', exact: true }).click()
  await expect(page.getByRole('article').getByText('Sempre caro mi fu quest’ermo colle,')).toBeVisible()
})

test('importa ChordPro e offre lettura e tema scuro su tablet', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Il tuo studio musicale' })).toBeVisible()
  await page.getByRole('button', { name: /Importa un brano/ }).click()
  const contents = [
    '{title: L’Infinito}', '{subtitle: Giacomo Leopardi}', '{key: Am}', '{capo: 1}',
    '{soc: Ritornello}', '[Am]Sempre caro [F]mi fu quest’ermo colle,', '{eoc}',
  ].join('\n')
  await page.getByLabel('File del brano').setInputFiles({ name: 'infinito.chopro', mimeType: 'text/plain', buffer: Buffer.from(contents) })
  await expect(page.getByRole('region', { name: 'Anteprima importazione' }).getByRole('heading', { name: 'Ritornello' })).toBeVisible()
  await page.getByRole('button', { name: 'Apri nell’editor' }).click()
  await page.getByRole('button', { name: 'Modalità lettura' }).click()
  await expect(page.getByRole('region', { name: 'Editor', exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Modalità lettura' }).getByText('mi fu quest’ermo colle,')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Torna alla modifica' }).click()
  await expect(page.getByRole('region', { name: 'Editor', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('button', { name: 'Scuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('rende disponibile il menu da tastiera su uno schermo stretto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const opener = page.getByRole('button', { name: 'Apri menu' })
  await opener.focus()
  await page.keyboard.press('Enter')
  const navigation = page.getByRole('dialog', { name: 'Menu dello studio' })
  await expect(navigation.getByRole('button', { name: 'Area di lavoro', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(navigation).toHaveCount(0)
  await expect(opener).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('traspone tonalità e accordi senza alterare la poesia', async ({ page }) => {
  await page.goto('/')
  const firstVerse = page.getByRole('region', { name: 'Strofa 1', exact: true })
  const raise = page.getByRole('button', { name: 'Alza di un semitono' })
  await raise.click()
  await raise.click()

  await expect(page.getByRole('textbox', { name: 'Tonalità', exact: true })).toHaveValue('Bm')
  for (const [index, chord] of ['Bm', 'G', 'D', 'A'].entries()) {
    await expect(firstVerse.getByLabel(`Accordo 1 della riga ${index + 1}`, { exact: true })).toHaveValue(chord)
  }
  await expect(firstVerse.getByLabel('Testo della riga 1', { exact: true })).toHaveValue('Sempre caro mi fu quest’ermo colle,')
})

test('da una poesia genera alternative offline, apre il canzoniere e rigenera rispettando i blocchi', async ({ page, context }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Accordi da testo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Genera accordi da testo' })).toBeVisible()
  const text = [
    '[Strofa]', 'Sempre caro mi fu quest’ermo colle,', 'e questa siepe, che da tanta parte',
    'dell’ultimo orizzonte il guardo esclude.', '', '[Ritornello]',
    'e il naufragar m’è dolce in questo mare.', 'immensità s’annega il pensier mio:',
  ].join('\n')
  await page.getByRole('textbox', { name: 'Testo', exact: true }).fill(text)
  await page.getByRole('textbox', { name: 'Titolo', exact: true }).fill('L’Infinito')
  await page.getByLabel('Atmosfera', { exact: true }).selectOption('malinconico')
  await page.getByLabel('Genere musicale', { exact: true }).selectOption('valzer')
  await page.getByText('Impostazioni avanzate', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Distribuzione degli accordi', exact: true }).selectOption('per-bar')
  await page.getByRole('spinbutton', { name: 'Battute per riga', exact: true }).fill('2')
  await page.getByRole('button', { name: 'Genera accordi', exact: true }).click()

  const options = page.getByRole('group', { name: 'Proposte armoniche' }).getByRole('button')
  await expect(options).toHaveCount(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await expect(options.first()).toHaveAttribute('aria-pressed', 'true')
  await options.nth(1).click()
  await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'true')
  const key = await options.nth(1).getByText(/^[A-G][#b]?m?$/u).innerText()
  await page.getByRole('button', { name: 'Apri nell’editor' }).click()

  const verse = page.getByRole('region', { name: 'Strofa 1', exact: true })
  const chorus = page.getByRole('region', { name: 'Ritornello', exact: true })
  const firstChord = verse.getByLabel('Accordo 1 della riga 1', { exact: true })
  const chorusChord = chorus.getByLabel('Accordo 1 della riga 1', { exact: true })
  const originalChorusChord = await chorusChord.inputValue()
  await expect(page.getByRole('textbox', { name: 'Tonalità', exact: true })).toHaveValue(key)
  await expect(verse.getByRole('spinbutton', { name: 'Battute della riga 1', exact: true })).toHaveValue('2')
  await expect(verse.getByLabel('Accordo 2 della riga 1', { exact: true })).not.toHaveValue('')
  await firstChord.fill('Am7')
  await verse.getByRole('button', { name: 'Blocca accordo 1 della riga 1', exact: true }).click()
  await verse.getByRole('button', { name: 'Rigenera Strofa 1', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Nuovi accordi per la sezione.')
  await expect(firstChord).toHaveValue('Am7')
  await expect(chorusChord).toHaveValue(originalChorusChord)

  await page.getByRole('button', { name: 'Rigenera accordi', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Nuovi accordi per il brano.')
  await expect(firstChord).toHaveValue('Am7')
  await page.getByRole('button', { name: 'Esporta', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Esporta canzoniere' })
  await dialog.getByRole('button', { name: 'JSON Songbook', exact: true }).click()
  const json = await downloadFrom(page, () => dialog.getByRole('button', { name: 'Scarica JSON Songbook' }).click())
  const song: Song = JSON.parse(await readFile(await json.path(), 'utf8'))
  expect(song.source.text).toBe(text)
  expect(song.metadata).toMatchObject({ key, mood: 'malinconico', genre: 'valzer', timeSignature: '3/4' })
  expect(song.sections[0].lines[0]).toMatchObject({ bars: 2, chords: [{ symbol: 'Am7', beat: 0, locked: true }, { beat: 3 }] })
})
