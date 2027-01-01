import { test, expect, type Page } from '@playwright/test'

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

async function openGame(page: Page) {
  await page.clock.install({ time: new Date('2026-01-10T11:00:00Z') })
  await page.goto('/')
  await page.clock.pauseAt(new Date('2026-01-10T12:00:00Z'))
}

async function countdown(page: Page) {
  for (const step of [3, 2, 1]) {
    await expect(page.locator('.countdown')).toHaveText(String(step))
    await page.clock.fastForward(850)
  }
  await expect(page.locator('.cell.lit')).toHaveCount(1)
}

async function readCue(page: Page) {
  const cells = page.locator('.board .cell')
  const position = await cells.evaluateAll(grid => grid.findIndex(cell => cell.classList.contains('lit')))
  expect(position).toBeGreaterThanOrEqual(0)
  const letter = await page.locator('.letter').innerText()
  expect(letter).toMatch(/^[BFKMQRST]$/)
  return { position, letter }
}

test.describe('Mobile play', () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })

  for (const { level, next, action } of [
    { level: 1, next: 2 },
    { level: 1, next: 1, action: 'Replay 1-Back' },
    { level: 1, next: 2, action: 'Level up to 2-Back' },
    { level: 12, next: 12 },
  ]) {
    test(`perfect ${level}-Back saves the result and supports ${action ?? `reloading at ${next}-Back`}`, async ({ page }) => {
      await openGame(page)
      const up = button(page, 'Increase level')
      for (let i = 1; i < level; i++) await up.tap()
      await page.reload()
      await expect(page.getByText(`${level}-Back`, { exact: true })).toBeVisible()
      await button(page, 'Mute sound and show letters').tap()
      await button(page, 'Settings').tap()
      await button(page, '10').tap()
      await button(page, '2 sec').tap()
      await button(page, 'Done').tap()
      await button(page, 'Start session').tap()
      await countdown(page)

      const position = button(page, 'Position')
      const letter = button(page, 'Letter')
      await expect(position).toBeInViewport({ ratio: 1 })
      await expect(letter).toBeInViewport({ ratio: 1 })
      // Read the board and captions independently of the engine, even when
      // the warm-up is longer than the scored part of the session.
      const cues = []
      for (let turn = 1; turn <= level; turn++) {
        await expect(page.getByText(`Warm-up ${turn} / ${level}`, { exact: true })).toBeVisible()
        await expect(position).toBeDisabled()
        await expect(letter).toBeDisabled()
        cues.push(await readCue(page))
        await page.clock.fastForward(2000)
      }
      for (let round = 1; round <= 10; round++) {
        await expect(page.getByText(`Round ${round} / 10`, { exact: true })).toBeVisible()
        const previous = cues[cues.length - level]!
        const current = await readCue(page)
        if (previous.position === current.position) await position.tap()
        if (previous.letter === current.letter) await letter.tap()
        cues.push(current)
        await page.clock.fastForward(2000)
      }
      const results = page.getByRole('dialog', { name: 'Session complete' })
      await expect(results).toContainText('100%')
      await expect(results).toContainText(`${level}-Back · 10 rounds`)
      const timestamp = await page.evaluate(() => new Date().toISOString())
      if (level === 1) {
        await expect(button(page, 'Level up to 2-Back')).toBeInViewport({ ratio: 1 })
        await expect(button(page, 'Replay 1-Back')).toBeInViewport({ ratio: 1 })
      } else {
        await expect(button(page, 'Play again · 12-Back')).toBeVisible()
        await expect(results.getByRole('button', { name: /Replay|Level up/ })).toHaveCount(0)
      }
      if (action) {
        await button(page, action).tap()
        await countdown(page)
        await expect(page.getByText(`Warm-up 1 / ${next}`, { exact: true })).toBeVisible()
      }
      await page.reload()
      await expect(page.getByText(`${next}-Back`, { exact: true })).toBeVisible()
      if (level === 12) await expect(up).toBeDisabled()
      await expect(button(page, 'Enable sound')).toBeVisible()
      await button(page, 'Settings').tap()
      await expect(page.getByRole('switch', { name: 'Adaptive difficulty' })).toBeChecked()
      await button(page, 'Done').tap()
      await button(page, 'Progress').tap()
      await expect(page.locator('summary')).toHaveCount(1)
      await expect(page.locator('summary time')).toHaveAttribute('datetime', timestamp)
      await expect(page.locator('summary').getByText(`${level}-Back`, { exact: true })).toBeVisible()
      await expect(page.locator('summary')).toContainText('100%')
      await page.locator('summary').tap()
      await expect(page.getByRole('table', { name: 'Session breakdown' })).toBeVisible()
      const download = page.waitForEvent('download')
      await button(page, 'Export CSV').tap()
      expect((await download).suggestedFilename()).toBe('echo-pond-history.csv')
    })
  }
})

test('help shows all four examples and manual level selection stops at 1 and 12', async ({ page }) => {
  await page.goto('/')
  const down = button(page, 'Decrease level')
  const up = button(page, 'Increase level')
  await expect(down).toBeDisabled()
  for (let i = 1; i < 12; i++) await up.click()
  await expect(up).toBeDisabled()
  await expect(page.getByText('12-Back', { exact: true })).toBeVisible()
  await down.click()
  await button(page, 'How to play').click()
  const rules = page.getByRole('dialog', { name: 'How to play' })
  await expect(rules).toContainText('11 rounds ago')
  for (const text of ['Only the position', 'Only the letter', 'Both repeat', 'Neither repeats']) {
    await expect(rules).toContainText(text)
    await rules.getByRole('button', { name: /Next example/ }).click()
  }
  await button(page, 'Got it').click()
  await expect(rules).toBeHidden()
})

test('sound preview cycles through all eight recordings', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  const preview = button(page, 'Test sound')
  for (const letter of 'BFKMQRSTB') {
    await preview.click()
    await expect(preview).toContainText('· ' + letter)
  }
})

test('offline reload preserves spoken cues with hidden letters and keyboard responses', async ({ page, context }) => {
  await openGame(page)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.reload()
  await button(page, 'Start session').click()
  await countdown(page)
  await expect(page.getByLabel('Listen')).toBeVisible()
  await expect(page.locator('.letter')).toHaveCount(0)
  await page.clock.fastForward(3000)
  await expect(button(page, 'Sound')).toBeEnabled()
  await page.keyboard.press('a')
  await page.keyboard.press('l')
  for (const name of ['Position', 'Sound']) {
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
})

test('missing audio falls back to captions, pause repeats the cue and exit discards the score', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }))
  await openGame(page)
  await button(page, 'Start session').click()
  await countdown(page)
  await expect(page.getByText(/Audio unavailable/)).toBeVisible()
  await page.clock.fastForward(3000)
  await expect(button(page, 'Letter')).toBeEnabled()
  const cue = await readCue(page)
  await button(page, 'Letter').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Session paused' })).toBeVisible()
  await page.clock.fastForward(90_000)
  await button(page, 'Resume').click()
  await countdown(page)
  await expect(page.getByText('Round 1 / 20')).toBeVisible()
  expect(await readCue(page)).toEqual(cue)
  await expect(button(page, 'Letter')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Pause').click()
  await button(page, 'End session').click()
  await button(page, 'Progress').click()
  await expect(page.getByRole('heading', { name: 'No sessions yet' })).toBeVisible()
})
