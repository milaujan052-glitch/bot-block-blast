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
    await page.waitForSelector('#piece:visible')
    assert.match(await page.textContent('#move'), /L3 à 6 · C6/)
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
    await page.waitForSelector('#piece:visible')

    // Use a real second native window so that the test exercises the OS capture path.
    const url = pathToFileURL(path.resolve('image.png')).href
    await app.evaluate(async ({BrowserWindow}, url) => {
      const fixture = new BrowserWindow({x:5, y:5, width:480, height:800, useContentSize:true})
      fixture.removeMenu()
      await fixture.loadURL(url)
      await fixture.webContents.executeJavaScript("document.title='Plateau témoin'")
    }, url)
    const fixture = app.windows().find(win => win !== page)
    await page.click('#choose')
    await page.locator('#sources button').filter({hasText:'Plateau témoin'}).click()
    await page.waitForSelector('#piece:visible')
    assert.equal(await page.textContent('#mode'), 'Direct')
    assert.equal(await page.evaluate(() => lastFrame.g.n), 9)
    await fixture.evaluate(() => document.querySelector('img').style.visibility='hidden')
    await page.waitForSelector('#piece', {state:'hidden'})
    await fixture.evaluate(() => document.querySelector('img').style.visibility='visible')
    await page.waitForSelector('#piece:visible')
    await page.click('#remember')
    assert.equal(await page.evaluate(() => historyList.length), 1)
    // Show the board after rotating the middle piece and clearing row 3 and column 6.
    await fixture.evaluate(() => {
      const img = document.querySelector('img')
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      ctx.fillStyle = '#153aa1'
      ctx.fillRect(110, 443, 530, 57)
      ctx.fillRect(406, 325, 56, 529)
      ctx.fillStyle = '#3c4686'
      ctx.fillRect(323, 1080, 110, 40)
      img.src = canvas.toDataURL()
    })
    await page.waitForFunction(() => move && lastFrame.hand[1] === null)
    assert.equal(await page.evaluate(() => lastFrame.b[2]), 0)
    assert.equal(await page.evaluate(() => move.i !== 1), true)
    await page.evaluate(() => { window.track = document.querySelector('video').srcObject.getVideoTracks()[0] })
    await page.click('#stop')
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    assert.equal(await page.evaluate(() => worker === null && move === null), true)
    console.log('Fenêtre, épinglage, capture native, perte et reprise, arrêt OK')
  } finally { await app.close() }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
