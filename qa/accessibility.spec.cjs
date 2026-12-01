const {test,expect}=require('@playwright/test');
const {AxeBuilder}=require('@axe-core/playwright');
const {routes,ready,mockSubmissions}=require('./helpers.cjs');
test.use({reducedMotion:'reduce'});
test.beforeEach(async({context})=>mockSubmissions(context));
for(const route of routes)for(const width of [375,1440])test(`closed page accessibility ${route} ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:960});await ready(page,route);
  const scan=await new AxeBuilder({page}).analyze();
  await info.attach('axe-results',{body:JSON.stringify(scan.violations,null,2),contentType:'application/json'});
  expect(scan.violations).toEqual([]);
});
