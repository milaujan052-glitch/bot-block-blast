const {_electron} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const fs = require('node:fs')
const os = require('node:os')

async function test() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'blocpilot-test-'))
  const app = await _electron.launch({
    executablePath: process.env.ELECTRON,
    args: ['--user-data-dir='+profile, '--disable-gpu', path.resolve(process.env.BLOCPILOT_APP || 'desktop')],
    timeout: 12000
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(7500)
    page.on('console', msg => console.log(msg.text()))
    page.on('pageerror', console.error)
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()
    assert.equal(await page.isVisible('#piece'),false)
    await page.selectOption('#decor','travel')
    await page.waitForFunction(()=>lastFrame?.decor==='travel' && !!move)
    assert.deepEqual(await page.evaluate(()=>lastFrame.hand),['111/001/001','111/111/111','111'])
    await page.selectOption('#decor','third')
    await page.waitForFunction(()=>lastFrame?.decor==='third' && !!move)
    assert.deepEqual(await page.evaluate(()=>lastFrame.hand),['11/11','01/01/11','111/111/111'])
    assert.equal(await page.evaluate(()=>lastFrame.g.n),10)
    await page.selectOption('#decor','classic')
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()
    if (process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW})
    const panel = await app.browserWindow(page)
    for (const expected of [false, true]) {
      await page.click('#pin')
      await page.waitForSelector('#pin:enabled')
      assert.equal(await panel.evaluate(win => win.isAlwaysOnTop()), expected)
    }
    await page.click('#stop')
    assert.equal(await page.evaluate(() => preview.width), 0)
    await page.click('#stop')
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()

    // Use a real second native window so that the test exercises the OS capture path.
    const url = pathToFileURL(path.resolve('image.png')).href
    const opened = app.waitForEvent('window', {timeout: 7500})
    await app.evaluate(async ({BrowserWindow}, url) => {
      const fixture = new BrowserWindow({x:5, y:5, width:480, height:800, useContentSize:true})
      fixture.removeMenu()
      await fixture.loadURL(url)
      await fixture.webContents.executeJavaScript("document.title='Plateau témoin'")
    }, url)
    const fixture = await opened
    await page.click('#choose')
    await page.locator('#sources button').filter({hasText:'Plateau témoin'}).click()
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()
    assert.equal(await page.textContent('#mode'), 'Direct')
    assert.equal(await page.evaluate(() => lastFrame.g.n), 9)
    await fixture.evaluate(() => document.querySelector('img').style.visibility='hidden')
    await page.getByText('En attente',{exact:true}).waitFor()
    await fixture.evaluate(() => document.querySelector('img').style.visibility='visible')
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()
    // Make the position playable while keeping the same three tray shapes.
    await fixture.evaluate(() => {
      const img = document.querySelector('img')
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      ctx.fillStyle = '#153aa1'
      ctx.fillRect(346,620,58,58)
      img.src = canvas.toDataURL()
      window.fixtureCanvas = canvas
    })
    await page.click('#confirm')
    await page.waitForSelector('#piece:visible')
    assert.equal(await page.evaluate(() => historyList.length), 2)
    assert.equal(await page.evaluate(() => experience.outcomes[Rules.bucket([506,488,479,406,22,23,375,375,247])][1]),1)
    const first = await page.evaluate(() => move)
    assert.equal(first.s, '111/001')
    // Update the second window to show the suggested L placed by the player.
    await fixture.evaluate(({x,y}) => {
      const ctx = fixtureCanvas.getContext('2d')
      ctx.fillStyle = '#7cffde'
      ctx.fillRect(110+59*x,325+59*y,175,57)
      ctx.fillRect(110+59*(x+2),325+59*(y+1),57,57)
      ctx.fillStyle = '#3c4686'
      ctx.fillRect(175,1070,80,56)
      document.querySelector('img').src = fixtureCanvas.toDataURL()
    }, first)
    await page.waitForFunction(() => move && lastFrame.hand[0] === null)
    assert.equal(await page.evaluate(() => move.s), '11111')
    assert.equal(await page.evaluate(() => move.s === lastFrame.hand[move.i]), true)
    await page.evaluate(() => { window.track = document.querySelector('video').srcObject.getVideoTracks()[0] })
    await page.click('#stop')
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    assert.equal(await page.evaluate(() => worker === null && move === null), true)
    await page.reload()
    await page.getByText('Tirage bloqué',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>historyList.length),2)
    await page.selectOption('#decor','travel')
    await page.waitForFunction(()=>lastFrame?.decor==='travel' && !!move)
    assert.equal(await page.evaluate(()=>historyList.length),0)
    console.log('Fenêtre, épinglage, capture native, perte et reprise, arrêt OK')
  } finally { await app.close() }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
