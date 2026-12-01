const fs = require('node:fs');
const path = require('node:path');
const { expect } = require('@playwright/test');
const site = path.resolve(__dirname, '../cct-website/site');
const routes = [];
function walk(dir, prefix = '/') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name), prefix + entry.name + '/');
    else if (entry.name === 'index.html') routes.push(prefix);
  }
}
walk(site);
routes.sort();
async function ready(page, route = '/') {
  await page.goto(route);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !!document.querySelector('.announce-track'));
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
}
async function enlarge(page, percent) {
  // Deterministic computed-font stress in both engines, not a claim about OS settings.
  await page.evaluate(percent => {
    if (!window.cctFontBaseline) window.cctFontBaseline = [...document.querySelectorAll('body, body *')].map(element => ({ element, size: parseFloat(getComputedStyle(element).fontSize), value: element.style.getPropertyValue('font-size'), priority: element.style.getPropertyPriority('font-size') }));
    for (const { element, size, value, priority } of window.cctFontBaseline) {
      if (percent === 100) {
        if (value) element.style.setProperty('font-size', value, priority);
        else element.style.removeProperty('font-size');
      } else element.style.setProperty('font-size', `${size * percent / 100}px`);
    }
  }, percent);
  // Text autosizing and responsive styles can settle on the next render frame.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function metrics(page) {
  return page.evaluate(() => ({ clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, innerWidth, innerHeight, scrollX, scrollY, visual: visualViewport ? { width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale, left: visualViewport.offsetLeft, top: visualViewport.offsetTop } : null }));
}
async function noOverflow(page, label) {
  const result = await metrics(page);
  if (result.scrollWidth > result.clientWidth + 1) result.offenders = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => {
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return r.width && r.height && s.display!=='none' && s.visibility!=='hidden' && !e.closest('[hidden],.announce') && (r.right>document.documentElement.clientWidth+1 || e.scrollWidth>e.clientWidth+2);
  }).map(e=>({tag:e.tagName,id:e.id,class:e.className,right:Math.round(e.getBoundingClientRect().right),width:e.clientWidth,scroll:e.scrollWidth,text:e.textContent.trim().slice(0,60)})).slice(-25));
  expect(result.scrollWidth, `${label}: ${JSON.stringify(result)}`).toBeLessThanOrEqual(result.clientWidth + 1);
  return result;
}
async function modalFits(page) {
  await expect.poll(() => page.locator('[data-inquiry-dialog]').evaluate(e => {
    const r = e.getBoundingClientRect(), v = visualViewport;
    return Math.abs(r.width - (v?.width || document.documentElement.clientWidth)) < 2 && Math.abs(r.height - (v?.height || innerHeight)) < 2;
  })).toBe(true);
  const result = await page.locator('.inquiry-dialog-panel').evaluate(e => {
    const r = e.getBoundingClientRect(), v = visualViewport;
    const c = document.querySelector('.inquiry-dialog-close').getBoundingClientRect();
    const form = e.querySelector('form');
    const heading=e.querySelector('.inquiry-dialog-heading'),copy=heading.firstElementChild;
    if(copy.getBoundingClientRect().bottom>heading.getBoundingClientRect().bottom+1 || heading.getBoundingClientRect().bottom>form.getBoundingClientRect().top+1)throw new Error('Modal heading and form overlap');
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, close: { left: c.left, right: c.right, top: c.top, bottom: c.bottom }, visible: { left: v?.offsetLeft || 0, top: v?.offsetTop || 0, right: (v?.offsetLeft || 0) + (v?.width || document.documentElement.clientWidth), bottom: (v?.offsetTop || 0) + (v?.height || innerHeight) }, formWidth: form.clientWidth, formScrollWidth: form.scrollWidth, formHeight: form.clientHeight };
  });
  expect(result.left).toBeGreaterThanOrEqual(result.visible.left - 1);
  expect(result.right).toBeLessThanOrEqual(result.visible.right + 1);
  expect(result.top).toBeGreaterThanOrEqual(result.visible.top - 1);
  expect(result.bottom).toBeLessThanOrEqual(result.visible.bottom + 1);
  expect(result.close.bottom).toBeLessThanOrEqual(result.visible.bottom + 1);
  expect(result.close.top).toBeGreaterThanOrEqual(result.visible.top - 1);
  expect(result.close.right).toBeLessThanOrEqual(result.visible.right + 1);
  expect(result.formScrollWidth).toBeLessThanOrEqual(result.formWidth + 1);
  expect(result.formHeight).toBeGreaterThan(30);
  return result;
}
async function mockSubmissions(context, handler) {
  await context.route('**/*', async route => {
    if (route.request().method() === 'POST') return handler ? handler(route) : route.abort();
    return route.continue();
  });
}
async function stableScreenshot(page, options) {
  let previous=await page.screenshot(options);
  for(let attempt=0;attempt<5;attempt++){
    await page.waitForTimeout(100);
    const current=await page.screenshot(options);
    if(current.equals(previous))return current;
    previous=current;
  }
  throw new Error('Rendered screenshot did not settle; inspect animation, fonts or layout.');
}
module.exports = { routes, ready, enlarge, metrics, noOverflow, modalFits, mockSubmissions, stableScreenshot };
