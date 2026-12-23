import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'

const root = fileURLToPath(new URL('../..',import.meta.url))
const server = await createServer({
  root, cacheDir:root+'/artifacts/.combat-vite', configFile:false,
  server:{watch:null,hmr:false,host:'127.0.0.1',port:5183,strictPort:true,preTransformRequests:false},
  optimizeDeps:{entries:['prototypes/combat-01/index.html'], include:['three','three/addons/utils/BufferGeometryUtils.js']}
})
await server.listen()
let browser
try {
  browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
  const errors = []
  async function load(width,height,hasTouch) {
    const page = await browser.newPage({viewport:{width,height},hasTouch})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:5183/prototypes/combat-01/?debug')
    await page.waitForFunction(()=>window.duel?.renderer.info.render.frame>1)
    return page
  }
  const snap = (page,name)=>page.screenshot({path:root+'/artifacts/combat-'+name+'.png'})
  const page = await load(1366,768,false)
  await snap(page,'yard')
  await page.mouse.click(658,367)
  await page.waitForFunction(()=>duel.game.log.hits===1)
  await page.keyboard.down('k')
  const frame = await page.evaluate(()=>{
    // Capture the current pose before the next browser composite.
    duel.render()
    return duel.renderer.domElement.toDataURL()
  })
  await writeFile(root+'/artifacts/combat-hit.png',Buffer.from(frame.split(',')[1],'base64'))
  await page.waitForFunction(()=>duel.game.log.blocks===1)
  await page.keyboard.up('k')
  assert.equal(await page.locator('#player').evaluate(el=>el.value),100)
  await page.keyboard.press('Escape')
  assert(await page.evaluate(()=>duel.paused))
  await page.keyboard.press('Escape')
  await page.locator('#arc').click()
  await page.keyboard.press('r')
  assert.equal(await page.evaluate(()=>duel.game.mode),'arc')
  await page.keyboard.press('t')
  assert.equal(await page.evaluate(()=>duel.game.p.lock),false)
  await page.keyboard.press('t')
  await page.locator('#blade').click()
  await page.close()
  const phone = await load(390,844,true)
  await snap(phone,'phone')
  await phone.locator('#strike').tap()
  await phone.waitForFunction(()=>duel.game.log.hits===1)
  await phone.setViewportSize({width:844,height:390})
  await snap(phone,'landscape')
  assert.equal(await phone.evaluate(()=>duel.game.log.hits),1)
  await phone.locator('#repeat').tap()
  assert.equal(await phone.evaluate(()=>duel.game.log.swings),0)
  await phone.locator('#dodge').tap()
  await phone.waitForFunction(()=>duel.game.p.x>.5)
  await phone.locator('#pause').tap()
  await snap(phone,'paused')
  await phone.locator('#resume').tap()
  assert.equal(await phone.evaluate(()=>duel.paused),false)
  assert.deepEqual(errors,[])
  console.log('Passed desktop spar, block, pause, mode, tracking, touch spar, resize, repeat and dodge')
} finally {
  await browser?.close()
  await server.close()
}
