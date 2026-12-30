// Run from the repository root with Playwright and Chromium available.
// The page is synthetic. No game request leaves the browser.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')

async function test() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM})
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}})
    page.setDefaultTimeout(4000)
    await page.route('**/*', route => route.fulfill({contentType:'text/html',body:`
      <div class="st-shell" style="height:400px">
        <div class="st-rows" style="overflow:auto;height:300px;width:240px">
          <div style="height:1500px"></div>
        </div>
      </div>`}))
    await page.addInitScript(() => {
      const attach = Element.prototype.attachShadow
      Element.prototype.attachShadow = function(options) {
        window.panel = attach.call(this, options)
        return panel
      }
      window.calls = []
      window.cardChoice = 'auto'
      window.flickerFix = false
      window.__TAURI_INTERNALS__ = {invoke:async (command, {action, choice, flicker}) => {
        if (command !== 'graphics') {calls.push(action);return true}
        if (choice) window.cardChoice = choice
        if (typeof flicker === 'boolean') window.flickerFix = flicker
        return [[['0000:01:00.0','NVIDIA 01:00.0']], window.cardChoice, window.flickerFix]
      }}
    })
    await page.addInitScript({path:'src-tauri/src/overlay.js'})
    await page.goto('https://callofdurniti.com/')
    await page.evaluate(() => {
      window.count = 0
      addEventListener('wheel', event => {
        if (event.isTrusted) count++
        if (window.cancelWheel) event.preventDefault()
      }, {capture:true,passive:false})
    })
    const scroll = async (x,delta) => {
      await page.mouse.move(x,170)
      await page.mouse.wheel(0,delta)
      await page.waitForTimeout(160)
    }
    const listY = () => page.locator('.st-rows').evaluate(el=>el.scrollTop)
    const popupY = () => page.evaluate(()=>panel.querySelector('main').scrollTop)
    const hidden = () => page.evaluate(()=>panel.querySelector('#bar').hidden)
    await scroll(100,100)
    assert.equal(await listY(),100)
    await scroll(600,100)
    assert.equal(await listY(),200)
    await page.evaluate(()=>window.cancelWheel=true)
    await scroll(600,100)
    assert.equal(await listY(),200)
    assert.equal(await page.evaluate(()=>count),3)
    assert(await hidden())
    await page.mouse.move(90,1)
    assert(!await hidden())
    await page.mouse.move(90,100)
    assert(await hidden())
    await page.keyboard.press('F11')
    await page.mouse.move(100,2)
    await page.mouse.dblclick(100,14)
    await page.mouse.down()
    await page.mouse.move(140,15)
    await page.mouse.up()
    for (const action of ['normal','maximize','drag'])
      assert(await page.evaluate(a=>calls.includes(a),action),action)
    await page.keyboard.press('F2')
    await page.evaluate(()=>{
      const select = panel.querySelector('#gpu')
      select.value = '0000:01:00.0'
      select.dispatchEvent(new Event('change'))
    })
    assert.equal(await page.evaluate(()=>cardChoice),'0000:01:00.0')
    assert.match(await page.evaluate(()=>panel.querySelector('#gpuText').textContent),/restart/)
    await page.evaluate(()=>panel.querySelector('#flicker').click())
    assert.equal(await page.evaluate(()=>flickerFix),true)
    await page.setViewportSize({width:400,height:330})
    await scroll(200,200)
    assert(await popupY()>0)
    assert.equal(await page.evaluate(()=>count),3)
    assert.equal(await listY(),200)
    await page.keyboard.press('F2')
    await page.keyboard.press('F2')
    assert.equal(await popupY(),0)
    await page.evaluate(()=>panel.querySelector('[data-act=potato]').click())
    assert(await page.evaluate(()=>calls.includes('small')))
    console.log('Overlay checks passed')
  } finally {
    await browser.close()
  }
}
test().catch(error=>{ console.error(error); process.exitCode=1 })
