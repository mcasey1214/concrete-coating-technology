const {test,expect}=require('@playwright/test');
const {routes,ready,enlarge,metrics,modalFits,mockSubmissions,noOverflow}=require('./helpers.cjs');
const profiles=[[320,568],[360,640],[375,667],[390,844],[414,896],[430,932],[568,320],[768,1024],[1440,960]];
test.use({isMobile:true,hasTouch:true,reducedMotion:'reduce'});
test.beforeEach(async({context})=>mockSubmissions(context));

async function inspectText(page){
  return page.evaluate(()=>{
    const failures=[],number=v=>parseFloat(v)||0;
    const visible=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&!e.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden';};
    const controls=[...document.querySelectorAll('.button,.nav-cta,.primary-nav a,.nav-drop-toggle,.gallery-filters button,.review-controls button')].filter(visible);
    for(const element of controls){
      const box=element.getBoundingClientRect(),style=getComputedStyle(element);
      const content={left:box.left+number(style.borderLeftWidth)+number(style.paddingLeft),right:box.right-number(style.borderRightWidth)-number(style.paddingRight),top:box.top+number(style.borderTopWidth)+number(style.paddingTop),bottom:box.bottom-number(style.borderBottomWidth)-number(style.paddingBottom)};
      const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
      for(let node;node=walker.nextNode();)if(node.textContent.trim()){
        const range=document.createRange();range.selectNodeContents(node);
        // Decorative arrows use line-height:1. Their font em box includes
        // unused ascender/descender space; measure the actual icon line box.
        const icon=node.parentElement.closest('[aria-hidden="true"]');
        for(const r of icon?[icon.getBoundingClientRect()]:range.getClientRects())if(r.width&&r.height&&(r.left<content.left-2||r.right>content.right+2||r.top<content.top-2||r.bottom>content.bottom+2))failures.push({kind:'button text outside padding',text:element.textContent.trim(),rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},content});
      }
    }
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    for(const element of [...document.querySelectorAll('h1,h2,h3,.button,.primary-nav a,.nav-drop-toggle')].filter(visible)){
      const box=element.getBoundingClientRect(),style=getComputedStyle(element),available=box.width-number(style.paddingLeft)-number(style.paddingRight)-2;
      const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
      for(let node;node=walker.nextNode();){
        if(node.parentElement.closest('[aria-hidden="true"]'))continue;
        const font=getComputedStyle(node.parentElement);
        context.font=`${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
        for(const word of node.textContent.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)){
          const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
          const rects=[...range.getClientRects()].filter(r=>r.width>.5),lines=new Set(rects.map(r=>Math.round(r.top)));
          const rendered=font.textTransform==='uppercase'?word[0].toUpperCase():font.textTransform==='lowercase'?word[0].toLowerCase():word[0];
          const width=context.measureText(rendered).width+(rendered.length-1)*number(font.letterSpacing);
          // Legitimately overlong words may need hyphenation at 200% text size.
          // A word that fits the component must never be fragmented anyway.
          if(lines.size>1&&width<=available)failures.push({kind:'unnecessary mid-word break',word:word[0],width,available,text:element.textContent.trim()});
          if(rects.some(r=>r.left<box.left-2||r.right>box.right+2))failures.push({kind:'heading/control text outside component',word:word[0],available});
        }
      }
    }
    return failures;
  });
}

for(const route of routes)for(const [width,height]of profiles)test(`text containment ${route} ${width}x${height}`,async({page},info)=>{
  await page.setViewportSize({width,height});await ready(page,route);
  const measurements=[];
  for(const percent of [100,125,150,200]){
    await enlarge(page,percent);await noOverflow(page,`${route} ${percent}%`);
    expect(await inspectText(page),`${route} ${percent}% closed`).toEqual([]);
    const header=await page.locator('.site-header').boundingBox();expect(header.x).toBeGreaterThanOrEqual(0);expect(header.x+header.width).toBeLessThanOrEqual(width+1);
    if(route==='/'&&width<=760){
      const boxes=await page.locator('.hero-actions .button').evaluateAll(es=>es.slice(0,2).map(e=>e.getBoundingClientRect().toJSON()));
      if(percent===200)expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);
      if(width===375&&percent===100)expect(Math.abs(boxes[0].top-boxes[1].top)).toBeLessThan(1);
    }
    if(route==='/contact-us/'&&width<=430&&percent===200){
      const ratio=await page.locator('.contact-methods>a[href^="mailto:"] strong').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)/parseFloat(getComputedStyle(document.body).fontSize));
      expect(ratio).toBeLessThanOrEqual(1.2);
    }
    await page.locator('.nav-cta').tap();await modalFits(page);
    await page.locator('[data-inquiry-dialog] form').evaluate(e=>e.scrollTop=e.scrollHeight);
    expect(await inspectText(page),`${route} ${percent}% modal`).toEqual([]);
    const submit=page.locator('[data-inquiry-dialog] button[type=submit]');
    await submit.scrollIntoViewIfNeeded();await expect(submit).toBeInViewport();
    await expect(page.locator('.inquiry-dialog-close')).toBeInViewport();
    if(width<=760){
      const ratio=await page.locator('#estimate-dialog-title').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)/parseFloat(getComputedStyle(document.body).fontSize));
      expect(ratio).toBeLessThanOrEqual(1.6);
    }
    measurements.push({percent,viewport:await metrics(page),submit:await submit.boundingBox()});
    await page.keyboard.press('Escape');
  }
  await info.attach('typography-measurements',{body:JSON.stringify(measurements),contentType:'application/json'});
});

for(const mode of ['computed','native'])test(`enlarged Gallery and About headline words fit without fragmentation ${mode}`,async({page,browserName})=>{
  test.skip(mode==='native'&&browserName!=='chromium','Desktop WebKit does not implement this CSS inflation instrumentation.');
  await page.setViewportSize({width:320,height:568});
  for(const [route,selector]of [['/gallery/','.gallery-hero h1'],['/about-us/','.final-cta h2']]){
    await ready(page,route);
    const originalBodyFont=await page.locator('body').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
    if(mode==='computed')await enlarge(page,200);
    else {
      await page.evaluate(()=>document.documentElement.style.webkitTextSizeAdjust='200%');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    }
    expect(await page.locator('body').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeCloseTo(originalBodyFont*2,1);
    const words=await page.locator(selector).evaluate(e=>{
      const results=[],walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
      for(let n;n=walker.nextNode();)for(const m of n.textContent.matchAll(/Concrete|character|concrete/g)){
        const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
        results.push({word:m[0],lines:new Set([...r.getClientRects()].filter(r=>r.width>.5).map(r=>Math.round(r.top))).size});
      }return results;
    });
    expect(words.length).toBeGreaterThan(0);for(const word of words)expect(word.lines,word.word).toBe(1);
    if(mode==='computed')await enlarge(page,100);
    else {
      await page.evaluate(()=>document.documentElement.style.webkitTextSizeAdjust='100%');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    }
    await expect(page.locator('body')).not.toHaveClass(/cct-text-reflow/);
    await noOverflow(page,'original text size restored');
  }
});
