const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { ready,enlarge,noOverflow,mockSubmissions } = require('./helpers.cjs');
test.use({isMobile:true,hasTouch:true,reducedMotion:'reduce'});
test.beforeEach(async({context})=>mockSubmissions(context));
for(const size of [{width:320,height:568},{width:430,height:932},{width:568,height:320}])test(`navigation and gallery ${size.width}x${size.height}`,async({page})=>{
  await page.setViewportSize(size);
  await ready(page,'/gallery/');
  for(const percent of [100,125,150,200]){
    await enlarge(page,percent);
    await page.locator('.nav-drop-toggle').tap();
    await noOverflow(page,`navigation open ${percent}%`);
    const menu=await page.locator('.nav-drop-menu').boundingBox();
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.x+menu.width).toBeLessThanOrEqual(size.width+1);
    await page.locator('.nav-drop-toggle').tap();
    await expect(page.locator('.nav-drop-toggle')).toHaveAttribute('aria-expanded','false');
    for(const filter of ['residential','commercial','all']){
      await page.locator(`[data-gallery-filter=${filter}]`).tap();
      expect(await page.locator('.project-card:visible').count()).toBe(filter==='all'?17:filter==='residential'?10:7);
    }
    await page.locator('.project-card-trigger').first().tap();
    await expect(page.locator('.project-viewer-close')).toBeInViewport();
    await page.locator('.project-viewer-next').tap();
    await page.locator('.project-viewer-previous').tap();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await noOverflow(page,`gallery close ${percent}%`);
  }
});

test('photo viewer, home controls and accessible keyboard operation',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await ready(page,'/gallery/');
  await page.locator('[data-lightbox]').first().tap();
  await page.locator('.project-lightbox img').evaluate(i=>i.decode());
  const zoom=page.locator('.project-lightbox-zoom');
  if(await zoom.isVisible()){await zoom.tap();await expect(zoom).toHaveAttribute('aria-pressed','true');await zoom.tap();}
  await page.keyboard.press('Escape');
  await ready(page);
  const slider=page.locator('.comparison-range');
  await slider.focus();const before=+await slider.inputValue();await page.keyboard.press('ArrowRight');
  expect(+await slider.inputValue()).toBe(before+1);
  const reviews=page.locator('[data-review-carousel]');
  await reviews.locator('[data-review-next]').tap();
  await reviews.locator('[data-review-previous]').tap();
  await page.locator('.nav-drop-toggle').focus();await page.keyboard.press('ArrowDown');
  await expect(page.locator('.nav-drop-menu a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
