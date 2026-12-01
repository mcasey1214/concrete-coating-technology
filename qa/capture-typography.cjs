'use strict';
// Usage: node qa/capture-typography.cjs OUTPUT_DIR BEFORE_CSS [BASE_URL]
// BEFORE_CSS is a local snapshot of the previous preview, never production.
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {PNG}=require('pngjs');
const {enlarge,mockSubmissions,metrics}=require('./helpers.cjs');
const [directory,beforeCss,base='http://127.0.0.2:4176']=process.argv.slice(2);
if(!directory||!beforeCss)throw new Error('Provide an output directory and previous-preview CSS snapshot.');
fs.mkdirSync(directory,{recursive:true});
const scenes=[['home','/','.hero-actions'],['gallery','/gallery/','.gallery-hero h1'],['about','/about-us/','.final-cta'],['contact','/contact-us/','.contact-methods']];
const results=[];
async function crop(page,selector,file){
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  const box=await page.locator(selector).boundingBox();
  const full=PNG.sync.read(await page.screenshot({fullPage:true,animations:'disabled'}));
  const x=Math.max(0,Math.floor(box.x)),y=Math.max(0,Math.floor(box.y));
  const width=Math.min(Math.ceil(box.width),full.width-x),height=Math.min(Math.ceil(box.height),full.height-y);
  const cropped=new PNG({width,height});PNG.bitblt(full,cropped,x,y,width,height,0,0);
  fs.writeFileSync(path.join(directory,file),PNG.sync.write(cropped));
}
(async()=>{
  for(const [engine,type]of [['chromium',chromium],['webkit',webkit]]){
    const browser=await type.launch();
    try{for(const percent of [100,200])for(const [release,css]of [['before',fs.readFileSync(beforeCss,'utf8')],['after',null]]){
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      await mockSubmissions(context);
      if(css)await context.route('**/css/cct.css',r=>r.fulfill({status:200,contentType:'text/css',body:css}));
      try{for(const [scene,route,selector]of scenes){
        const page=await context.newPage();await page.goto(base+route,{waitUntil:'domcontentloaded'});await page.waitForSelector('.announce-track');await page.evaluate(()=>document.fonts.ready);await enlarge(page,percent);
        await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(async i=>{i.loading='eager';try{await i.decode()}catch{}})));
        const stem=`${engine}-${scene}-${percent}-${release}`;
        await crop(page,selector,stem+'.png');
        const fontSelector=scene==='home'?'.hero-actions .button':scene==='about'?'.final-cta h2':scene==='contact'?'.contact-methods>a[href^="mailto:"] strong':selector;
        results.push({engine,scene,percent,release,viewport:await metrics(page),font:await page.locator(fontSelector).first().evaluate(e=>getComputedStyle(e).fontSize),file:stem+'.png'});
        if(scene==='home'){
          await page.locator('.nav-cta').evaluate(e=>e.click());
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          await page.screenshot({path:path.join(directory,`${engine}-modal-top-${percent}-${release}.png`)});
          await page.locator('[data-inquiry-dialog] form').evaluate(e=>e.scrollTop=e.scrollHeight);
          await page.screenshot({path:path.join(directory,`${engine}-modal-submit-${percent}-${release}.png`)});
          results.at(-1).modal={headingFont:await page.locator('#estimate-dialog-title').evaluate(e=>getComputedStyle(e).fontSize),submit:await page.locator('[data-inquiry-dialog] button[type=submit]').boundingBox()};
        }
        await page.close();
      }}finally{await context.close();}
    }}finally{await browser.close();}
  }
  fs.writeFileSync(path.join(directory,'screenshots.json'),JSON.stringify(results,null,2));
  console.log(`Saved ${results.length+16} comparison screenshots to ${directory}`);
})().catch(e=>{console.error(e);process.exitCode=1});
