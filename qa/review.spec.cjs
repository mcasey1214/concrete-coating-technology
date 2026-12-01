const { test, expect } = require('@playwright/test');
const { enlarge, metrics, modalFits, mockSubmissions } = require('./helpers.cjs');
test.use({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
for (const route of ['/', '/services/', '/gallery/', '/contact-us/']) test(`review evidence ${route}`, async ({browser}, info) => {
  const context = await browser.newContext({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
  await mockSubmissions(context);
  const measurements=[];
  try {
    for (const [release,port] of [['approved',4177],['candidate',4176]]) {
      const page=await context.newPage();
      await page.goto(`http://127.0.0.2:${port}${route}`);
      await page.evaluate(()=>document.fonts.ready);
      if(release==='candidate') {
        await info.attach('candidate-normal-page',{body:await page.screenshot(),contentType:'image/png'});
        await page.locator('.nav-cta').click();await modalFits(page);
        await info.attach('candidate-normal-modal',{body:await page.screenshot(),contentType:'image/png'});
        await page.keyboard.press('Escape');
      }
      await enlarge(page,200);
      const before=await metrics(page);
      await page.locator('.nav-cta').evaluate(e=>e.click());
      await page.locator('[data-inquiry-dialog]').waitFor({state:'visible'});
      if(release==='candidate') await modalFits(page);
      const open=await metrics(page);
      const panel=await page.locator('.inquiry-dialog-panel').boundingBox();
      const close=await page.locator('.inquiry-dialog-close').boundingBox();
      await info.attach(`${release}-200-text-modal`,{body:await page.screenshot(),contentType:'image/png'});
      await page.keyboard.press('Escape');
      const after=await metrics(page);
      await page.evaluate(()=>scrollTo(0,0));
      await info.attach(`${release}-200-text-page`,{body:await page.screenshot(),contentType:'image/png'});
      measurements.push({release,before,open,panel,close,after});
      if(release==='candidate')expect(after.scrollWidth).toBe(after.clientWidth);
      await page.close();
    }
    await info.attach('before-after-measurements',{body:JSON.stringify(measurements,null,2),contentType:'application/json'});
  } finally {await context.close();}
});
