const { test, expect } = require('@playwright/test');
const { PNG } = require('pngjs');
const fs = require('node:fs');
const path = require('node:path');
const { routes,stableScreenshot } = require('./helpers.cjs');
test.use({ reducedMotion:'reduce' });
for(const route of routes)for(const width of [375,1440])test(`${route} approved appearance ${width}px`,async({browser},info)=>{
  const context=await browser.newContext({viewport:{width,height:960},isMobile:width===375,hasTouch:width===375,reducedMotion:'reduce'});
  try{
    const shots=[], expectedRegions=[];
    for(const port of [4177,4176]){
      const page=await context.newPage();
      await page.goto(`http://127.0.0.2:${port}${route}`);
      await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(async()=>{await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(async i=>{i.loading='eager';try{await i.decode()}catch{}}));});
      // These two approved headings already exceeded their text containers at
      // normal size. Permit only their corrected wrapping, never other pixels.
      const selector = route==='/' && width===1440 ? '#customer-spotlight-title' : route==='/areas-of-service/narragansett-concrete-overlay/' && width===375 ? '.page-hero h1' : null;
      if(selector) expectedRegions.push(await page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left-2,top:r.top+scrollY-2,right:r.left+Math.max(r.width,e.scrollWidth)+2,bottom:r.bottom+scrollY+2};}));
      shots.push(await stableScreenshot(page,{fullPage:true,animations:'disabled'}));
      await page.close();
    }
    const [approved,candidate]=shots.map(b=>PNG.sync.read(b));
    expect(candidate.width).toBe(approved.width);
    expect(candidate.height).toBe(approved.height);
    let pixels=0, outside=0;
    for(let i=0;i<approved.data.length;i+=4)if([0,1,2,3].some(n=>approved.data[i+n]!==candidate.data[i+n])){
      pixels++;const x=i/4%approved.width,y=Math.floor(i/4/approved.width);
      if(!expectedRegions.some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))outside++;
    }
    if(pixels){await info.attach('approved',{body:shots[0],contentType:'image/png'});await info.attach('candidate',{body:shots[1],contentType:'image/png'});}
    await info.attach('pixel-comparison',{body:JSON.stringify({pixels,outside,expectedRegions}),contentType:'application/json'});
    expect(outside,'Appearance outside the two documented overflowing headings must match the approved commit; never auto-update the reference.').toBe(0);
  }finally{await context.close();}
});
