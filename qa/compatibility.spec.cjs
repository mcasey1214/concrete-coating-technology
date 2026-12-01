const {test,expect}=require('@playwright/test');
const {routes,ready,modalFits,mockSubmissions,noOverflow}=require('./helpers.cjs');
test.beforeEach(async({context})=>mockSubmissions(context));
for(const route of routes)test(`desktop pointer and keyboard ${route}`,async({page})=>{
  await page.setViewportSize({width:1440,height:960});await ready(page,route);
  const opener=page.locator('.nav-cta'),close=page.locator('.inquiry-dialog-close');
  await opener.click();await modalFits(page);
  await expect(page.locator('main')).toHaveAttribute('inert','');
  await page.keyboard.press('Escape');await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');await modalFits(page);
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('[data-inquiry-dialog] button[type=submit]')).toBeFocused();
  await page.keyboard.press('Tab');await expect(close).toBeFocused();
  await page.locator('#estimate-dialog-title').focus();
  await page.keyboard.press('Tab');await expect(close).toBeFocused();
  expect(await close.evaluate(e=>getComputedStyle(e).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Space');await expect(opener).toBeFocused();
  await expect(page.locator('main')).not.toHaveAttribute('inert','');
  await noOverflow(page,'desktop after keyboard close');
});

test('fallback without VisualViewport or dynamic viewport units',async({page,context})=>{
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(()=>Object.defineProperty(window,'visualViewport',{value:undefined}));
  await context.route('**/css/cct.css',async route=>{
    const response=await route.fetch();
    // Remove declarations an older engine would reject, retaining vh fallbacks.
    const css=(await response.text()).replace(/[^{};]*:[^{};]*\bdvh\b[^{};]*(?:;|(?=\}))/g,'');
    await route.fulfill({response,body:css});
  });
  await ready(page);await page.locator('.nav-cta').click();await modalFits(page);
  await page.keyboard.press('Escape');await noOverflow(page,'fallback closed');
});

for(const route of ['/','/gallery/'])test(`slideshow pointer touch keyboard and reduced motion ${route}`,async({browser},info)=>{
  const results=[];
  for(const port of [4177,4176]){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
    await mockSubmissions(context);const page=await context.newPage();
    try{
      await page.goto('http://127.0.0.2:'+port+route);await page.evaluate(()=>document.fonts.ready);
      const button=page.locator(route==='/'?'[data-hero-toggle]':'[data-gallery-showcase-toggle]');
      const states=[];const record=async()=>{
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        states.push(await button.getAttribute('aria-pressed'));
      };
      await expect(button).toHaveAttribute('aria-pressed','false');await record();
      await button.click();await record();await page.mouse.move(0,0);await record();
      await button.tap();await record();await page.locator('.site-header').tap({position:{x:2,y:2}});await record();
      await button.focus();await page.keyboard.press('Space');await record();
      expect(await button.evaluate(e=>getComputedStyle(e).outlineStyle)).not.toBe('none');
      await page.keyboard.press('Space');await record();
      await page.emulateMedia({reducedMotion:'reduce'});
      if(route==='/')await expect(button).toBeHidden();
      else await expect(button).toHaveAttribute('aria-pressed','true');
      results.push(states);
    }finally{
      // Release test media resources before closing its context.
      if(!page.isClosed())await page.evaluate(()=>document.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.querySelectorAll('source').forEach(s=>s.remove());v.load();}));
      await context.close();
    }
  }
  // Hover and focus pause behavior differs between desktop browser engines.
  // Require candidate parity with the approved release in the same engine.
  expect(results[1]).toEqual(results[0]);
  await info.attach('approved-and-candidate-control-states',{body:JSON.stringify(results),contentType:'application/json'});
});
