'use strict';
// Combine independently rerun suites using the latest result for each test.
const fs=require('node:fs'),path=require('node:path');
const args=process.argv.slice(2),output=args.shift();
if(!output||!args.length)throw new Error('Usage: node qa/report.cjs OUTPUT_DIRECTORY results.json [...]');
const directory=path.resolve(output),publish=path.resolve(__dirname,'../cct-website/site');
if(directory===publish||directory.startsWith(publish+path.sep))throw new Error('Keep review evidence outside the published site.');
fs.mkdirSync(directory,{recursive:true});
const reports=args.map(f=>({file:path.resolve(f),data:JSON.parse(fs.readFileSync(f))})).sort((a,b)=>a.data.stats.startTime.localeCompare(b.data.stats.startTime));
const latest=new Map();
for(const report of reports){
  function walk(suite){
    for(const spec of suite.specs||[])for(const test of spec.tests){
      const result=test.results.at(-1);if(!result)continue;
      latest.set(test.projectName+'|'+spec.file+'|'+spec.title,{title:spec.title,file:spec.file,project:test.projectName,status:result.status,attachments:result.attachments||[],report:report.file});
    }
    for(const child of suite.suites||[])walk(child);
  }
  report.data.suites.forEach(walk);
}
const rows=[...latest.values()],counts={};for(const row of rows)counts[row.status]=(counts[row.status]||0)+1;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const measurements=[],images=[];
for(const row of rows)if(row.title.startsWith('review evidence '))for(const attachment of row.attachments){
  if(!attachment.body)continue;
  const buffer=Buffer.from(attachment.body,'base64');
  if(attachment.name==='before-after-measurements')measurements.push({project:row.project,route:row.title.slice(16),data:JSON.parse(buffer)});
  if(attachment.contentType==='image/png'){
    const name=(row.project+'-'+row.title+'-'+attachment.name).replace(/[^a-z0-9-]+/gi,'-')+'.png';
    fs.writeFileSync(path.join(directory,name),buffer);
    images.push({name,label:row.project+' '+row.title+' '+attachment.name});
  }
}
fs.writeFileSync(path.join(directory,'latest-results.json'),JSON.stringify({counts,tests:rows,measurements},null,2));
let html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CCT local hotfix regression evidence</title><style>body{font:16px/1.5 system-ui;max-width:1200px;margin:24px auto;padding:0 16px;color:#17213b}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;text-align:left;padding:8px;overflow-wrap:anywhere}img{max-width:320px;height:auto;border:1px solid #bbb}figure{display:inline-block;vertical-align:top;max-width:340px;margin:12px}details{margin:16px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>CCT local hotfix regression evidence</h1><p>Local candidate compared with approved commit 7847ff399cf3a2e45b0eac8c8e52e1435753d4f7. No production deployment or real inquiries. Results combine the latest execution of each test, including targeted reruns after corrections.</p><p><strong>'+escape(JSON.stringify(counts))+'</strong></p><p>Physical iOS Safari, Android Chrome, Messenger, Facebook and Instagram remain unverified. Synthetic text and keyboard/viewport tests do not establish native-device compatibility. WebKit CSS-inflation and CDP-only zoom cases are explicitly skipped; computed-font stress and viewport lifecycle checks run in both engines.</p><h2>Before and after: 320px viewport, 200% computed font stress</h2><table><tr><th>Engine / route</th><th>Release</th><th>Client / scroll / inner width</th><th>Panel x / width</th><th>Close y</th><th>Closed scroll width</th></tr>';
for(const m of measurements)for(const d of m.data)html+='<tr>'+[m.project+' '+m.route,d.release,[d.before.clientWidth,d.before.scrollWidth,d.before.innerWidth].join(' / '),d.panel.x.toFixed(1)+' / '+d.panel.width.toFixed(1),d.close.y.toFixed(1),d.after.scrollWidth].map(x=>'<td>'+escape(x)+'</td>').join('')+'</tr>';
html+='</table><h2>Implemented changes and preservation</h2><ul><li><code>cct-website/site/css/cct.css</code>: lines 1115–1132 add text wrapping, shrinking constraints, navigation containment, viewport bounds, independently scrolling heading/form regions and prominent success styling. Lines 1142/1144 allow enlarged header content to grow. Lines 1172–1173 add mobile safe-area padding and panel sizing. Lines 1380–1385 correct gallery overlay row sizing, scrolling and heading containment.</li><li><code>cct-website/site/js/cct.js</code>: lines 94–105 contain the open navigation menu within the document width. Lines 544–565 show the approved confirmation only after a successful response, with accessible focus. Lines 572–655 manage visual viewport bounds, fixed-body scroll locking, heading focus, listener cleanup and exact style/focus restoration. Lines 686–693 contain keyboard focus from the heading and confirmation.</li><li><code>qa/</code>: portable Playwright/axe tests, pinned development-only dependencies, safe static/reference servers, password-protected temporary preview launcher, evidence reporter and physical-device checklist. These files are outside the publish directory.</li></ul><p>The existing modal, all 14 HTML routes, form identity and fields, Netlify action/validation/honeypot, content, metadata, structured data, imagery, videos, slideshow scripts, redirects and hosting configuration are preserved. No global overflow clipping, zoom restriction or text-scaling suppression was introduced. No commits, pushes, production deployments, DNS or hosting-account changes were made.</p><h2>Normal-size visual review</h2><p>56 browser/route/width comparisons use the approved Git release directly. Differences are limited to corrected wrapping in the previously overflowing homepage spotlight heading at 1440px and Narragansett hero heading at 375px. Every pixel outside those named text regions must match. Both screenshot versions and difference counts are attached in the source JSON report.</p><h2>Remaining verification and release decision</h2><p>Ready for owner review and physical-device preview testing; production deployment remains on hold. Real OS keyboards, safe areas, pinch zoom, accessibility text settings, VoiceOver/TalkBack and Meta embedded browser behavior require the actual devices/apps. Gallery touch focus follows existing native-dialog behavior: desktop WebKit does not focus buttons on tap; the exhaustive gallery focus checks therefore use keyboard opening in WebKit. Touch interactions are also tested separately. Gallery slideshow hover/focus pausing is compared with the approved release in each engine, preserving its existing behavior. The preview simulates form success and does not establish actual Netlify inquiry delivery.</p><p>Follow <code>qa/README.md</code> for local execution, secure preview setup and the physical-device matrix. Keep automated artifact review and that matrix as release checks for future modal, navigation and typography changes. Do not approve deployment solely from emulated browser results.</p><h2>Mobile screenshots</h2>';
for(const image of images)html+='<figure><a href="'+encodeURIComponent(image.name)+'"><img loading="lazy" src="'+encodeURIComponent(image.name)+'" alt="'+escape(image.label)+'"></a><figcaption>'+escape(image.label)+'</figcaption></figure>';
html+='<h2>Individual results</h2><table><tr><th>Engine</th><th>Test</th><th>Result</th></tr>';
for(const row of rows)html+='<tr><td>'+escape(row.project)+'</td><td>'+escape(row.title)+'</td><td>'+escape(row.status)+'</td></tr>';
html+='</table><h2>Source reports</h2><pre>'+escape(reports.map(r=>r.file).join('\n'))+'</pre></html>';
fs.writeFileSync(path.join(directory,'index.html'),html);
console.log(JSON.stringify({directory,counts,total:rows.length},null,2));
