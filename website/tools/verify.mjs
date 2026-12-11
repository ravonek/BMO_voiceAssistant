import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices, webkit } from 'playwright'

const url = process.env.BMO_TEST_URL ?? 'http://127.0.0.1:8084/'
const chrome = process.env.BMO_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const capture = process.argv.includes('--capture-cad')
const out = new URL('../qa-output/', import.meta.url)
await mkdir(out, { recursive: true })
const screenshot = (name) => fileURLToPath(new URL(name, out))
async function captureCanvas(page, panel, name) {
  const data = await page.locator(`#panel-${panel} canvas`).evaluate((canvas) => canvas.toDataURL('image/png'))
  await writeFile(screenshot(name), Buffer.from(data.split(',')[1], 'base64'))
}

async function checkHardwareLabels(page) {
  const labels = page.locator('#panel-exploded .cad-labels')
  const card = labels.locator('[data-anchor="sd"]')
  await card.waitFor({ state: 'visible' })
  // Let the canvas resize and the projected positions reach the painted layout.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.equal(await card.textContent(), 'Kingston microSD')
  for (const [a, b] of [['camera', 'mic'], ['camera', 'audio'], ['cooler', 'sd']]) {
    const first = await labels.locator(`[data-anchor="${a}"]`).boundingBox()
    const second = await labels.locator(`[data-anchor="${b}"]`).boundingBox()
    assert.ok(first && second, `Both labels must be visible: ${a}, ${b}`)
    const overlap = first.x < second.x + second.width && second.x < first.x + first.width &&
      first.y < second.y + second.height && second.y < first.y + first.height
    assert.equal(overlap, false, `Labels must not overlap: ${a}, ${b}`)
  }
}

const browser = await chromium.launch({
  executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' })
  const external = []
  await context.route('**/*', async (route) => {
    const to = new URL(route.request().url())
    // Netlify injects its own badge in public HTML. Verify the application's requests separately.
    if (to.origin === new URL(url).origin && to.pathname === '/.netlify/scripts/hud') {
      await route.fulfill({ contentType: 'application/javascript', body: '' })
      return
    }
    if (to.origin === new URL(url).origin) await route.continue()
    else { external.push(to.href); await route.abort() }
  })
  const page = await context.newPage()
  const errors = []
  const media = []
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`) })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => { if (/\.(glb|mp4)$/.test(new URL(request.url()).pathname)) media.push(request.url()) })
  await page.goto(url)
  assert.match(await page.title(), /BMO.*Robot English Tutor/)
  const defenceSections = ['overview', 'architecture', 'code', 'build', 'interaction', 'applications']
  assert.deepEqual(await page.locator('#site-nav a').evaluateAll(links => links.map(link => link.hash.slice(1))), defenceSections)
  for (const id of defenceSections) {
    assert.equal(await page.locator(`section#${id} h2`).isVisible(), true)
  }
  assert.deepEqual(await page.locator('#team li strong').allTextContents(), ['Kozhaniyaz Mariyam', 'Kanat Nuray', 'Aubekerov Anuar', 'Zhangyrbay Baurzhan'])
  assert.equal(await page.locator('#team .team-lead').textContent(), 'Team Lead')
  assert.equal(await page.locator('.defence-timing').count(), 0)
  assert.equal(await page.locator('.architecture-diagram .architecture-node').count(), 3)
  assert.equal(await page.locator('.turn-flow li').count(), 6)
  assert.equal(await page.locator('.code-excerpts pre').count(), 2)
  assert.equal(await page.locator('.hero-display .hero-lcd canvas').isVisible(), true)
  await page.locator('.site-header .brand-icon').evaluate(img => img.decode())
  assert.deepEqual(media, [], 'Heavy media should load on interaction')
  await page.screenshot({ path: screenshot('desktop.png') })
  const avatar = page.getByRole('button', { name: 'Change BMO’s expression' })
  const facePixels = () => avatar.locator('canvas').evaluate(canvas => canvas.toDataURL())
  await page.waitForFunction(() => document.querySelector('#hero-face canvas').getContext('2d').getImageData(222, 192, 1, 1).data[3] > 0)
  const idleFrame = await facePixels()
  assert.equal(await avatar.getAttribute('data-motion'), 'off', 'Reduced motion should disable autoplay')
  await avatar.focus()
  for (const mood of ['happy', 'confused', 'surprised', 'love', 'sleeping', 'idle']) {
    await page.keyboard.press('Enter')
    assert.equal(await avatar.getAttribute('data-mood'), mood)
    if (mood === 'happy') assert.notEqual(await facePixels(), idleFrame)
  }
  await page.getByRole('button', { name: 'Play animation' }).click()
  assert.equal(await avatar.getAttribute('data-motion'), 'on')
  await page.getByRole('button', { name: 'Pause animation' }).click()
  assert.equal(await avatar.getAttribute('data-motion'), 'off')
  const expressive = await context.newPage()
  await expressive.emulateMedia({ reducedMotion: 'no-preference' })
  await expressive.clock.install()
  await expressive.goto(url)
  const activeFace = expressive.locator('#hero-face')
  const heroTitle = await expressive.locator('#hero-title').boundingBox()
  const display = await activeFace.boundingBox()
  await expressive.clock.fastForward(15000)
  assert.equal(await activeFace.getAttribute('data-mood'), 'sleeping')
  await expressive.mouse.move(heroTitle.x + 20, heroTitle.y + 20)
  assert.equal(await activeFace.getAttribute('data-mood'), 'happy', 'Cursor over the text wakes BMO')
  assert.ok(await activeFace.evaluate((face) => parseFloat(face.style.getPropertyValue('--look-x')) < 0))
  await expressive.clock.fastForward(16000)
  assert.equal(await activeFace.getAttribute('data-mood'), 'idle', 'BMO stays awake while the cursor is in the hero')
  await expressive.mouse.move(display.x + display.width * .8, display.y + display.height / 2)
  assert.equal(await activeFace.getAttribute('data-mood'), 'happy')
  assert.ok(await activeFace.evaluate((face) => parseFloat(face.style.getPropertyValue('--look-x')) > 0))
  await expressive.mouse.move(8, 12)
  assert.equal(await activeFace.evaluate((face) => face.style.getPropertyValue('--look-x')), '')
  await expressive.clock.resume()
  const architectureLink = expressive.locator('#site-nav a[href="#architecture"]')
  await architectureLink.click()
  assert.equal(new URL(expressive.url()).hash, '#architecture')
  await expressive.waitForFunction(() => document.querySelector('#architecture .section-intro')?.classList.contains('section-enter'))
  await expressive.waitForFunction(() => document.querySelector('#site-nav [aria-current="location"]')?.hash === '#architecture')
  assert.ok(await expressive.locator('.site-header').evaluate(header => parseFloat(header.style.getPropertyValue('--reading-progress')) > 0))
  await expressive.locator('#lesson-next').click()
  const skipDuringTyping = await expressive.waitForFunction(() => {
    const partial = document.querySelector('.message[data-typing="writing"] .message-typed')?.textContent
    if (!partial || partial.length >= 50) return false
    const progress = document.querySelector('#lesson-progress').value
    document.querySelector('#lesson-next').click()
    return { progress }
  })
  assert.deepEqual(await skipDuringTyping.jsonValue(), { progress: 0 })
  assert.equal(await expressive.locator('[data-typing]').count(), 0)
  assert.match(await expressive.locator('#lesson-announcement').textContent(), /What would you like to order/)
  await expressive.locator('#lesson-next').click()
  await expressive.locator('#lesson-reset').click()
  assert.equal(await expressive.locator('#chat .message').count(), 0)
  assert.equal(await expressive.locator('#lesson-progress').evaluate(progress => progress.value), 0)
  await expressive.close()
  await page.locator('#site-nav a[href="#code"]').click()
  await page.waitForFunction(() => document.querySelector('#site-nav [aria-current="location"]')?.hash === '#code')
  assert.equal(await page.locator('#code .section-intro').evaluate(heading => getComputedStyle(heading).animationName), 'none')
  await page.goto(url)
  await page.getByRole('link', { name: 'Try an English lesson' }).click()
  assert.equal(new URL(page.url()).hash, '#practice')
  assert.equal(await page.locator('#lesson-next').textContent(), 'Start the lesson')
  await page.goto(url)
  await page.getByRole('link', { name: 'Explore the build' }).click()
  await page.locator('#panel-model .ready canvas').waitFor()
  await page.locator('#panel-model').getByRole('button', { name: 'Rotate right' }).click()
  await page.locator('#panel-model').getByRole('button', { name: 'Zoom in' }).click()
  await page.locator('#panel-model').getByRole('button', { name: 'Reset view' }).click()
  if (capture) await captureCanvas(page, 'model', 'assembled.png')
  await page.getByRole('tab', { name: '3D Model' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.locator('#panel-exploded .ready canvas').waitFor()
  await checkHardwareLabels(page)
  if (capture) await captureCanvas(page, 'exploded', 'exploded.png')
  const shellToggle = page.getByRole('checkbox', { name: 'Transparent shell' })
  const modelPixels = () => page.locator('#panel-exploded canvas').evaluate(canvas => canvas.toDataURL())
  const solid = await modelPixels()
  await shellToggle.check()
  assert.notEqual(await modelPixels(), solid)
  await shellToggle.uncheck()
  assert.equal(await modelPixels(), solid)
  await page.locator('#build').getByRole('button', { name: 'Camera', exact: true }).click()
  assert.match(await page.locator('#view-description').textContent(), /Ø17/)
  const componentModels = ['body', 'pi', 'cooler', 'display', 'sd', 'camera', 'audio', 'mic', 'speaker', 'power', 'magnets']
  const renderedComponents = new Set()
  const decorations = ['arm-left', 'arm-right', 'leg-left', 'leg-right', 'text-left', 'text-right']
  for (const part of [...componentModels, ...decorations]) {
    const button = page.locator(`[data-part="${part}"]`)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    const canvas = page.locator('#panel-exploded canvas')
    const pixels = await canvas.evaluate((element) => {
      const copy = document.createElement('canvas')
      copy.width = 96
      copy.height = 64
      const ctx = copy.getContext('2d')
      ctx.drawImage(element, 0, 0, copy.width, copy.height)
      const rgba = ctx.getImageData(0, 0, copy.width, copy.height).data
      return {
        filled: rgba.filter((value, index) => index % 4 === 3 && value > 127).length,
        preview: copy.toDataURL(),
      }
    })
    assert.ok(pixels.filled > 160, `Component should be visible: ${part}`)
    renderedComponents.add(pixels.preview)
    if (['pi', 'cooler', 'sd', 'speaker', 'magnets'].includes(part)) {
      await page.locator('#panel-exploded').screenshot({
        path: screenshot(`detail-${part}.png`),
        style: '.site-header, .skip { visibility: hidden !important; }',
      })
    }
  }
  assert.equal(renderedComponents.size, componentModels.length + decorations.length, 'Each listed component must render a distinct model')
  const materials = page.locator('#bom [data-inspect]')
  assert.equal(await materials.count(), componentModels.length)
  await materials.filter({ hasText: 'Storage' }).click()
  assert.equal(await page.locator('[data-part="sd"]').getAttribute('aria-pressed'), 'true')
  await page.getByRole('button', { name: 'Full assembly' }).click()
  const spacing = page.getByRole('slider', { name: 'Assembly spacing' })
  await spacing.focus()
  await spacing.press('Home')
  assert.equal(await spacing.inputValue(), '0')
  assert.equal(await spacing.getAttribute('aria-valuetext'), 'Assembled')
  assert.equal(await page.locator('.cad-labels').isVisible(), false)
  const assembled = await modelPixels()
  await spacing.press('End')
  assert.equal(await spacing.inputValue(), '100')
  assert.equal(await page.locator('.cad-labels').isVisible(), true)
  assert.notEqual(await modelPixels(), assembled)
  await page.locator('#build-title').scrollIntoViewIfNeeded()
  await page.locator('#build').screenshot({
    path: screenshot('build.png'),
    style: '.site-header, .skip { visibility: hidden !important; } :focus-visible { outline: none !important; }',
  })

  await page.getByRole('tab', { name: 'Prototype' }).click()
  await page.getByRole('button', { name: 'Play physical prototype footage' }).click()
  await page.waitForFunction(() => document.querySelector('video').currentTime > .15)
  assert.equal(await page.locator('video').evaluate((v) => v.muted), true)
  await page.locator('video').evaluate((v) => v.pause())
  const steps = page.locator('#flow-steps')
  await steps.getByRole('button', { name: 'AI response' }).focus()
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('#face-state').textContent(), 'Thinking')
  await page.getByRole('button', { name: 'Play sequence' }).click()
  await page.waitForFunction(() => document.querySelector('#face-state').textContent === 'Listening')
  await page.locator('#flow-reset').click()
  assert.equal(await page.locator('#face-state').textContent(), 'Idle')
  await page.getByRole('button', { name: 'Sleep', exact: true }).click()
  assert.equal(await page.locator('#face-state').textContent(), 'Sleeping')
  await page.getByRole('button', { name: 'Sleep', exact: true }).click()
  assert.equal(await page.locator('#face-state').textContent(), 'Idle')
  await page.getByRole('tab', { name: 'Exploded View' }).click()
  await page.getByRole('link', { name: 'Play the prototype footage' }).click()
  assert.equal(await page.getByRole('tab', { name: 'Prototype' }).getAttribute('aria-selected'), 'true')
  await page.locator('#lesson-next').focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter')
  assert.equal(await page.locator('#chat .message').count(), 5)
  assert.match(await page.locator('#chat').textContent(), /You made a polite request/)
  await page.locator('#lesson-reset').click()
  assert.equal(await page.locator('#chat .message').count(), 0)
  await page.getByRole('link', { name: 'Explore the admin panel' }).click()
  const controlCenter = page.locator('#control-center')
  const tutorView = controlCenter.getByRole('group', { name: 'Choose a Control Center screen' }).getByRole('button', { name: /English Tutor/ })
  await tutorView.click()
  assert.equal(await tutorView.getAttribute('aria-pressed'), 'true')
  await controlCenter.locator('#control-image').evaluate(image => image.decode())
  assert.match(await controlCenter.locator('#control-description').textContent(), /CEFR/)
  const tutorScreenshot = controlCenter.getByRole('button', { name: 'Enlarge English Tutor screenshot' })
  await tutorScreenshot.click()
  await page.locator('dialog[open]').waitFor()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('#photo-caption').textContent(), /face preview/)
  await page.getByRole('button', { name: 'Close screenshot' }).click()
  await page.waitForFunction(() => document.activeElement?.id === 'control-screenshot')
  await page.locator('#practice a[href="#learning-center"]').click()
  const learningCenter = page.locator('#learning-center')
  const learningMenu = learningCenter.getByRole('group', { name: 'Explore BMO’s learning modes' })
  assert.equal(await learningMenu.getByRole('button').count(), 8)
  const stage = learningCenter.locator('#learning-stage')
  const clickLearning = (name) => stage.getByRole('button', { name, exact: true }).click()
  const backToLearning = () => learningCenter.locator('#learning-back').click()
  const grammar = learningMenu.getByRole('button', { name: /^Grammar/ })
  await grammar.focus()
  await page.keyboard.press('Enter')
  await clickLearning('Present Continuous')
  await clickLearning('is reading')
  assert.match(await stage.locator('.learning-feedback').textContent(), /Try again/)
  await clickLearning('am reading')
  assert.match(await stage.locator('.learning-feedback').textContent(), /Correct/)
  await learningCenter.getByRole('button', { name: 'Robot screenshots' }).click()
  await page.locator('dialog[open] #lightbox-photo').evaluate(image => image.decode())
  assert.match(await page.locator('dialog[open] #photo-caption').textContent(), /Grammar topic picker/)
  await page.keyboard.press('Escape')
  await backToLearning()
  assert.ok(await grammar.evaluate(button => document.activeElement === button))
  await learningMenu.getByRole('button', { name: /^Speaking/ }).click()
  await clickLearning('Accuracy')
  assert.match(await stage.textContent(), /smaller details/)
  const audioResponse = page.waitForResponse(result => result.url().endsWith('tutor-bmo-speaking.mp3') && result.ok())
  await clickLearning('Start dialogue')
  await audioResponse
  assert.equal(await stage.locator('.learning-transcript[data-typing]').count(), 0)
  await clickLearning('Play slower')
  await clickLearning('Show example reply')
  assert.match(await stage.locator('.learning-feedback').textContent(), /Could I have a coffee/)
  await clickLearning('End dialogue')
  await backToLearning()
  await learningMenu.getByRole('button', { name: /^Vocabulary/ }).click()
  await clickLearning('Next word →')
  assert.equal(await stage.locator('.learning-word strong').textContent(), 'Cup')
  await clickLearning('Save word')
  await backToLearning()
  await learningMenu.getByRole('button', { name: /^Camera/ }).click()
  await clickLearning('Read text')
  await clickLearning('Show sample result')
  assert.match(await stage.locator('.learning-feedback').textContent(), /закройте дверь/)
  await backToLearning()
  await learningMenu.getByRole('button', { name: /^Reading/ }).click()
  await clickLearning('Next text →')
  await clickLearning('Show translation')
  assert.match(await stage.locator('.learning-feedback[lang="ru"]').textContent(), /минут/)
  await clickLearning('Ten minutes')
  assert.match(await stage.locator('[role="status"]').textContent(), /Correct/)
  await backToLearning()
  await learningMenu.getByRole('button', { name: /^Homework/ }).click()
  await clickLearning('Show hint')
  await clickLearning('Show correction')
  assert.match(await stage.locator('.learning-feedback').textContent(), /She doesn’t like tea/)
  await clickLearning('Reset example')
  await backToLearning()
  await learningMenu.getByRole('button', { name: /^Quiz/ }).click()
  await clickLearning('She doesn’t like tea.')
  await clickLearning('Next question →')
  await clickLearning('an')
  await clickLearning('Next question →')
  await clickLearning('I am reading now.')
  await clickLearning('View progress →')
  assert.deepEqual(await stage.locator('.learning-stats dd').allTextContents(), ['1', '1', '3 / 3'])
  assert.match(await stage.locator('.learning-feedback').textContent(), /Cup/)
  await backToLearning()
  assert.equal(await page.locator('#game-select button').count(), 10)
  const launchGame = async (name, ui) => {
    await page.locator('#game-select').getByRole('button', { name }).click()
    await page.locator('#game-launch').click()
    await page.locator(ui).first().waitFor()
  }
  await launchGame('Tic-tac-toe Strategy', '#board button')
  await page.locator('#board button').nth(0).click()
  assert.equal(await page.locator('#board button').filter({ hasText: 'O' }).count(), 1)
  await page.locator('#game-reset').click()
  await page.locator('#board button').first().waitFor()
  assert.equal(await page.locator('#board button').filter({ hasText: /[XO]/ }).count(), 0)
  await page.getByRole('button', { name: 'Close game' }).click()
  for (const name of ['Pong Arcade', 'Snake Arcade', 'Breakout Arcade', 'Flappy BMO Arcade', 'Space Invaders Action']) {
    await launchGame(name, '#game-screen canvas')
    await page.locator('#game-screen').getByRole('button', { name: 'Start', exact: true }).click()
    await page.locator('#game-screen').getByRole('button', { name: 'Pause', exact: true }).waitFor()
    await page.locator('#game-screen').getByRole('button', { name: 'Pause', exact: true }).click()
    await page.locator('#game-screen').getByRole('button', { name: 'Resume', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Close game' }).click()
  }
  await launchGame('Memory Game Memory', '.memory button')
  assert.equal(await page.locator('.memory button').count(), 16)
  await page.getByRole('button', { name: 'Reveal card 1', exact: true }).click()
  assert.equal(await page.locator('.memory button').first().getAttribute('aria-pressed'), 'true')
  await page.getByRole('button', { name: 'Close game' }).click()
  await launchGame('2048 Puzzle', '.tiles button')
  const tiles = page.locator('.tiles button')
  const originalTiles = await tiles.allTextContents()
  for (const direction of ['Move Left', 'Move Up', 'Move Down', 'Move Right']) {
    await page.getByRole('button', { name: direction, exact: true }).click()
    if (await page.getByRole('button', { name: 'Undo', exact: true }).isEnabled()) break
  }
  assert.notDeepEqual(await tiles.allTextContents(), originalTiles)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  assert.deepEqual(await tiles.allTextContents(), originalTiles)
  await page.getByRole('button', { name: 'Close game' }).click()
  await launchGame('BMO Says Memory', '.says button')
  await page.locator('.says').evaluate((board) => {
    const observer = new MutationObserver((records) => {
      const lit = records.find(record => record.target.hasAttribute('data-lit') || record.oldValue !== null)
      if (lit && !board.dataset.firstPad) board.dataset.firstPad = lit.target.getAttribute('aria-label')
    })
    observer.observe(board, { attributes: true, subtree: true, attributeOldValue: true, attributeFilter: ['data-lit'] })
  })
  await page.getByRole('button', { name: 'Start sequence', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('#game-status').textContent.includes('Repeat'))
  const pad = await page.locator('.says').getAttribute('data-first-pad')
  assert.ok(pad, 'BMO Says should show its first pad')
  await page.locator('.says').getByRole('button', { name: pad, exact: true }).click()
  await page.waitForFunction(() => document.querySelector('#game-status').textContent.includes('Round 2'))
  await page.getByRole('button', { name: 'Close game' }).click()
  await launchGame('Chess Strategy', '.chess button')
  await page.getByRole('button', { name: 'e2, white pawn', exact: true }).click()
  await page.getByRole('button', { name: 'e4', exact: true }).click()
  await page.getByRole('button', { name: 'e4, white pawn', exact: true }).waitFor()
  await page.waitForFunction(() => document.querySelector('#game-status').textContent.startsWith('White to move'))
  await page.getByRole('button', { name: 'Close game' }).click()
  await page.locator('#open-enclosure-photo').click()
  await page.waitForFunction(() => document.querySelector('#lightbox-photo').naturalWidth === 960)
  assert.match(await page.locator('#photo-caption').textContent(), /display cassette/)
  await page.getByRole('button', { name: 'Close photograph' }).click()
  assert.equal(await page.locator('#validation .validation-list > div').count(), 5)
  const firstImage = page.locator('#gallery button').first()
  await firstImage.focus()
  await page.keyboard.press('Enter')
  await page.locator('dialog[open]').waitFor()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('#photo-caption').textContent(), /Three-quarter/)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement === document.querySelector('#gallery button'))
  await page.screenshot({ path: screenshot('page.png'), fullPage: true })
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 870 })
    await page.goto(url)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}px`)
    if (width === 360) {
      await avatar.click()
      assert.equal(await avatar.getAttribute('data-mood'), 'happy')
      await page.getByRole('button', { name: 'Menu' }).click()
      await page.getByRole('link', { name: 'The build', exact: true }).click()
      assert.equal(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded'), 'false')
      await page.waitForFunction(() => document.querySelector('#site-nav [aria-current="location"]')?.hash === '#build')
      await page.getByRole('tab', { name: 'Exploded View' }).click()
      await page.locator('#panel-exploded .ready canvas').waitFor()
      await checkHardwareLabels(page)
      assert.equal(await page.locator('#panel-exploded canvas').evaluate((canvas) => getComputedStyle(canvas).touchAction), 'pan-y')
      const picker = page.getByRole('combobox', { name: 'Component' })
      await picker.selectOption('camera')
      assert.equal(await page.locator('#view-title').textContent(), 'Camera')
      assert.equal(await picker.inputValue(), 'camera')
      await picker.selectOption('all')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile model must fit')
      await page.locator('#panel-exploded').screenshot({ path: screenshot('build-mobile.png'), style: '.site-header { visibility: hidden !important; }' })
      await page.goto(url)
      await page.screenshot({ path: screenshot('mobile.png'), fullPage: true })
    }
  }
  assert.equal(external.length, 0, 'Application should make no external requests')
  assert.deepEqual(capture ? errors.filter((e) => !/\b(?:assembled|exploded)\.webp/.test(e)) : errors, [])
  console.log('Chrome: 320/360/390/430/768/1440, local-only requests, video, 3D views, keyboard, chat, game and gallery passed.')

  if (!capture) {
    const noGraphics = await context.newPage()
    await noGraphics.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (name, ...rest) {
        if (name.includes('webgl')) return null
        return original.call(this, name, ...rest)
      }
    })
    await noGraphics.goto(url)
    for (const name of ['model', 'exploded']) {
      await noGraphics.locator(`#tab-${name}`).click()
      await noGraphics.waitForFunction((id) => document.getElementById(id)?.textContent === 'Static CAD view', `${name}-state`)
      await noGraphics.waitForFunction((id) => document.querySelector(`#panel-${id} img`).naturalWidth > 0, name)
    }
    assert.equal(await noGraphics.getByRole('slider', { name: 'Assembly spacing' }).isVisible(), false)
    console.log('Chrome: both CAD poster fallbacks passed with WebGL blocked.')
  }
} finally {
  await browser.close()
}

if (!capture) {
  const safariEngine = await webkit.launch()
  try {
    const page = await safariEngine.newPage({ ...devices['iPhone 13'], reducedMotion: 'reduce' })
    await page.goto(url)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'iPhone layout must fit')
    await page.locator('#hero-face').tap()
    assert.equal(await page.locator('#hero-face').getAttribute('data-mood'), 'happy')
    await page.screenshot({ path: screenshot('iphone-hero.png') })
    await page.getByRole('button', { name: 'Menu' }).tap()
    await page.getByRole('link', { name: 'The build', exact: true }).tap()
    await page.getByRole('button', { name: 'Play physical prototype footage' }).tap()
    await page.waitForFunction(() => document.querySelector('video').currentTime > .15)
    await page.locator('#lesson-next').tap()
    assert.match(await page.locator('#chat').textContent(), /like to order/)
    console.log('WebKit iPhone emulation: layout, touch, menu, H.264 video playback and lesson passed.')
  } finally {
    await safariEngine.close()
  }
}
