const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { routes, ready, enlarge, noOverflow, modalFits, mockSubmissions, metrics } = require('./helpers.cjs');
const profiles = [[320,568], [360,640], [375,667], [390,844], [414,896], [430,932], [568,320], [768,1024], [1440,960]];
test.use({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
test.beforeEach(async ({ context }) => mockSubmissions(context));

for (const route of routes) for (const [width, height] of profiles) {
  test(`${route} reflow and modal ${width}x${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await ready(page, route);
    const results = [];
    for (const percent of [100,125,150,200]) {
      await enlarge(page, percent);
      results.push({ percent, before: await noOverflow(page, `${route} ${percent}% before`) });
      const opener = page.locator('.nav-cta');
      await opener.scrollIntoViewIfNeeded();
      const before = await metrics(page);
      await opener.tap();
      await expect(page.locator('#estimate-dialog-title')).toBeFocused();
      results.at(-1).open = await modalFits(page);
      await noOverflow(page, `${route} ${percent}% open`);
      await page.locator('[data-inquiry-dialog] form').evaluate(e => e.scrollTop = e.scrollHeight);
      await modalFits(page);
      await page.locator('[data-inquiry-dialog] button[type=submit]').scrollIntoViewIfNeeded();
      await expect(page.locator('[data-inquiry-dialog] button[type=submit]')).toBeInViewport();
      await expect(page.locator('.inquiry-dialog-close')).toBeInViewport();
      await page.locator('.inquiry-dialog-close').tap();
      await expect(opener).toBeFocused();
      await expect(page.locator('[data-inquiry-dialog]')).toBeHidden();
      const after = await noOverflow(page, `${route} ${percent}% closed`);
      expect(Math.abs(after.scrollY - before.scrollY)).toBeLessThanOrEqual(1);
      expect(await page.locator('body').evaluate(e => e.classList.contains('inquiry-dialog-open'))).toBe(false);
      expect(await page.locator('body > [inert]').count()).toBe(0);
    }
    await info.attach('viewport-measurements', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
  });
}

for (const route of routes) {
  test(`${route} every estimate entry point and accessibility`, async ({ page }) => {
    await page.setViewportSize({ width:375, height:667 });
    await ready(page, route);
    const indices = await page.locator('a[href]').evaluateAll(links => links.flatMap((link, index) => {
      const url = new URL(link.href, location.href);
      return url.pathname.replace(/\/$/,'') === '/contact-us' && (url.hash === '#inquiry-form' || link.classList.contains('nav-cta') || link.classList.contains('button') || /request|estimate|contact melissa|talk with melissa|project inquiry/i.test(link.innerText)) ? [index] : [];
    }));
    expect(indices.length).toBeGreaterThan(1);
    for (const index of indices) {
      const link = page.locator('a[href]').nth(index);
      await link.evaluate(e => { for (let parent = e.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true; });
      await link.tap();
      await modalFits(page);
      await page.keyboard.press('Tab');
      await expect(page.locator('.inquiry-dialog-close')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('[data-inquiry-dialog] button[type=submit]')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(link).toBeFocused();
    }
    await page.locator('.nav-cta').tap();
    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations).toEqual([]);
  });

  test(`${route} original Chromium text inflation`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Native CSS text-inflation is not implemented by this desktop WebKit build; computed-font stress runs in both engines.');
    await page.setViewportSize({ width:320, height:568 });
    await ready(page, route);
    for (const percent of [125,150,200]) {
      await page.evaluate(n => { document.documentElement.style.webkitTextSizeAdjust = n + '%'; }, percent);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await noOverflow(page, `${route} CSS inflation ${percent}%`);
      await page.locator('.nav-cta').tap();
      await modalFits(page);
      await page.locator('.inquiry-dialog-close').tap();
      await noOverflow(page, `${route} CSS inflation after close`);
    }
  });
}

test('modal remains bounded when unrelated content really overflows', async ({ page }) => {
  await page.setViewportSize({ width:320, height:568 });
  await ready(page);
  await page.evaluate(() => { const e=document.createElement('div');e.id='test-overflow';e.style.width='1800px';e.textContent='Diagnostic oversized content';document.body.append(e); });
  expect((await metrics(page)).scrollWidth).toBeGreaterThan(320);
  await page.locator('.nav-cta').evaluate(e=>e.click());
  await modalFits(page);
  await page.keyboard.press('Escape');
  expect((await metrics(page)).scrollWidth).toBeGreaterThan(320); // Do not conceal the underlying defect.
  await page.locator('#test-overflow').evaluate(e=>e.remove());
  await noOverflow(page, 'after diagnostic element removed');
});

test('viewport changes, repeated reopen and exact style/scroll restoration', async ({ page }) => {
  await page.setViewportSize({ width:390,height:844 });
  await ready(page);
  await page.evaluate(()=>{document.body.style.width='100%';document.body.style.left='0px';});
  const original = await page.locator('body').getAttribute('style');
  const opener = page.locator('footer a[href="/contact-us/#inquiry-form"]');
  for(let cycle=0;cycle<3;cycle++) {
    await opener.scrollIntoViewIfNeeded();
    const before=await metrics(page);
    await opener.tap();
    await page.setViewportSize({width:568,height:320});
    await modalFits(page);
    await page.setViewportSize({width:390,height:844});
    await modalFits(page);
    // Synthetic visual-only keyboard resize, not a real OS keyboard.
    await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>300});visualViewport.dispatchEvent(new Event('resize'));});
    await expect.poll(()=>page.locator('[data-inquiry-dialog]').evaluate(e=>Math.round(e.getBoundingClientRect().height))).toBe(300);
    await modalFits(page);
    await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
    await modalFits(page);
    await page.keyboard.press('Escape');
    expect(await page.locator('body').getAttribute('style')).toBe(original);
    const after=await metrics(page);
    const maxScroll=await page.evaluate(()=>document.documentElement.scrollHeight-document.documentElement.clientHeight);
    // Rotation can change WebKit's text layout and shorten the page. Browsers
    // clamp a saved position beyond the new bottom to the last valid position.
    expect(Math.abs(after.scrollY-Math.min(before.scrollY,maxScroll))).toBeLessThanOrEqual(1);
    await expect(opener).toBeFocused();
  }
});

test('user zoom is preserved across the modal lifecycle', async ({ page, context, browserName }) => {
  test.skip(browserName!=='chromium','CDP zoom instrumentation is Chromium-only.');
  await page.setViewportSize({width:390,height:844});
  await ready(page);
  await page.locator('.nav-cta').tap();
  const session=await context.newCDPSession(page);
  await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});
  await modalFits(page);
  await page.keyboard.press('Escape');
  expect((await metrics(page)).visual.scale).toBeCloseTo(1.5,1);
});
