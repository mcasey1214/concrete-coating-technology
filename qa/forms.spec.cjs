const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { ready, mockSubmissions, modalFits } = require('./helpers.cjs');
const success = "Thank you! Your estimate request has been received. We'll be in touch soon to discuss your project.";
test.use({ viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce' });
for(const modal of [false,true]) test(`${modal?'modal':'inline'} form validation and server response states`,async({page,context})=>{
  let response='pending',release,posts=[];
  await mockSubmissions(context,async route=>{
    posts.push(new URLSearchParams(route.request().postData()));
    if(response==='pending') await new Promise(resolve=>release=resolve);
    if(response==='network') return route.abort('failed');
    return route.fulfill({status:response==='error'?500:200,contentType:'application/json',body:'{"test":true}'});
  });
  await ready(page,'/contact-us/');
  if(modal)await page.locator('.nav-cta').tap();
  const form=page.locator(modal?'[data-inquiry-dialog] form':'main form'),status=form.locator('[data-form-status]'),submit=form.locator('[type=submit]');
  expect(await form.getAttribute('name')).toBe('cct-inquiry');
  expect(await form.getAttribute('netlify-honeypot')).toBe('bot-field');
  expect(await form.locator('[required]').evaluateAll(es=>es.map(e=>e.name))).toEqual(['name','phone','email','city_state','message']);
  await submit.tap();
  expect(posts).toHaveLength(0);
  const values={name:'Synthetic regression test',phone:'4015550100',email:'test@example.invalid',city_state:'West Warwick, RI',message:'Intercepted test only; never transmitted.'};
  async function fill(){for(const [name,value]of Object.entries(values))await form.locator(`[name="${name}"]`).fill(value);}
  await fill();
  await form.locator('[name=city_state]').fill('Warwick RI');
  await submit.tap();expect(posts).toHaveLength(0);
  await form.locator('[name=city_state]').fill(values.city_state);
  await form.locator('[name=email]').fill('invalid');
  await submit.tap();expect(posts).toHaveLength(0);
  await form.locator('[name=email]').fill(values.email);
  await submit.tap();
  await expect(submit).toBeDisabled();
  await expect(status).toHaveText('Sending your inquiry...');
  await expect(status).not.toHaveText(success);
  await expect.poll(()=>!!release).toBe(true);
  response='success';release();
  await expect(status).toHaveText(success);
  await expect(status).toBeFocused();
  await expect(status).toBeInViewport();
  if(modal){
    await page.keyboard.press('Tab');
    await expect(page.locator('.inquiry-dialog-close')).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(submit).toBeFocused();
  }
  await expect(submit).toBeEnabled();
  expect(posts[0].get('city_state')).toBe(values.city_state);
  expect(posts[0].has('bot-field')).toBe(true);
  expect(await form.locator('[name=name]').inputValue()).toBe('');
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  for(const failure of ['error','network']){
    response=failure;await fill();await submit.tap();
    await expect(status).toContainText('We could not send your inquiry.');
    await expect(status).not.toHaveText(success);
    await expect(submit).toBeEnabled();
    expect(await form.locator('[name=message]').inputValue()).toBe(values.message);
  }
  if(modal)await modalFits(page);
});
