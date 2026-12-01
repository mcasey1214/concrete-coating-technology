const {test,expect}=require('@playwright/test');
const {ready,enlarge,mockSubmissions,noOverflow}=require('./helpers.cjs');
test.use({isMobile:true,hasTouch:true,reducedMotion:'reduce'});
test.beforeEach(async({context})=>mockSubmissions(context));
for(const [width,height]of [[320,568],[568,320]])for(const percent of [100,200])test(`all 17 project overlays ${width}x${height} ${percent}%`,async({page,browserName})=>{
  await page.setViewportSize({width,height});await ready(page,'/gallery/');await enlarge(page,percent);
  const triggers=page.locator('.project-card-trigger');expect(await triggers.count()).toBe(17);
  for(let i=0;i<17;i++){
    const opener=triggers.nth(i);
    // Native dialog returns to the previously focused element. Desktop WebKit
    // does not focus buttons on touch, so establish keyboard focus explicitly.
    await opener.focus();
    if(browserName==='webkit')await page.keyboard.press('Enter');else await opener.tap();
    const close=page.locator('.project-viewer-close'),next=page.locator('.project-viewer-next');
    await expect(close).toBeInViewport();
    if(await next.isVisible()){
      await next.tap();await page.locator('.project-viewer-previous').tap();
    }
    await close.tap();await expect(opener).toBeFocused();
    await noOverflow(page,`project ${i+1} after close ${percent}%`);
  }
});
