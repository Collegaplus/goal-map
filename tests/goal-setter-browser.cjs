const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const mime = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2' };
const server = http.createServer((req,res)=>{
 const pathname = new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
const seed = () => {
 if(!localStorage.getItem('goalmap.v1')){
  localStorage.setItem('goalmap.fresh1','1');
  localStorage.setItem('goalmap.v1',JSON.stringify({words:'Keep this board',hidden:'private note',goals:[{id:'legacy',area:'Joy & learning',title:'Keep my old goal',why:'My old reason',finish:'My old finish',step:'An old step',stepDay:'2026-12-01',own:true,done:[{text:'A completed thing',day:'2026-12-01',note:'Old answer'}],draft:'Old unfinished answer',milestones:[{text:'A legacy milestone',date:'2027-03-01',done:false}]}]}));
 }
};
async function journey(browser,url,name,device) {
 const ctx=await browser.newContext({...device,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[],network=[];
 try {
  await ctx.route('**/*',r=>{if(r.request().url().startsWith(url))return r.continue();network.push(r.request().url());return r.abort()});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(seed);
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('goalmap.v1')));
  const dlg=page.locator('dialog'),click=(name)=>page.getByRole('button',{name,exact:true}).click();
  await page.goto(url);
  await click('2027');
  assert(await page.getByText('Make 2027 yours').isVisible());
  assert.equal(await page.locator('#annual').evaluate(e=>Array.from(e.childNodes).filter(n=>n.nodeType===3&&n.textContent.trim()==='null').length),0);
  await click('Start my 2027 journey');
  await dlg.locator('#a-proud').fill('Proud of an experiment');
  await dlg.locator('#a-more').fill('Creative time');
  await dlg.locator('#a-theme').fill('Curiosity');
  await click('Next: choose goals');
  await dlg.getByRole('checkbox').check();
  await click('Next: make a new goal');
  await dlg.locator('#a-area').selectOption({label:'Work'});
  await dlg.locator('#a-title').fill('Build a fictional pilot');
  await dlg.locator('#a-why').fill('Teach more clearly');
  await dlg.locator('#a-fin').fill('A team can use it alone');
  await click('+ Add milestone');
  await dlg.getByRole('textbox',{name:'Milestone name'}).fill('Test one lesson');
  await dlg.getByLabel('Milestone date').fill('2027-03-31');
  await click('Save to my board');
  await dlg.getByRole('heading',{name:'Plan: Build a fictional pilot'}).waitFor();
  await click('+ Add little step');
  await dlg.getByRole('textbox',{name:'Little step',exact:true}).fill('Draft the exercise');
  await dlg.getByLabel('Milestone this step supports').selectOption({label:'Test one lesson'});
  await dlg.getByRole('textbox',{name:'How this step helps'}).fill('Makes the pilot concrete');
  await dlg.getByLabel('Planned step date').fill('2027-01-03');
  await click('+ Add little step');
  await dlg.getByRole('textbox',{name:'Little step',exact:true}).last().fill('Try with a fictional trainee');
  await dlg.getByLabel('Milestone this step supports').last().selectOption({label:'Test one lesson'});
  await dlg.getByLabel('Planned step date').last().fill('2027-02-01');
  await click('Save plan');
  const before=await snapshot(),g=before.goals.find(x=>x.title==='Build a fictional pilot');
  assert.equal(before.plan2027.theme,'Curiosity');
  assert.equal(await page.locator('#annual').evaluate(e=>Array.from(e.childNodes).filter(n=>n.nodeType===3&&n.textContent.trim()==='null').length),0);
  assert.equal(g.planSteps.length,2);
  assert.equal(g.planSteps[0].milestoneId,g.milestones[0].id);
  assert.equal(before.goals.find(x=>x.id==='legacy').draft,'Old unfinished answer');
  assert.equal(before.goals.find(x=>x.id==='legacy').done[0].note,'Old answer');
  assert.equal(before.words,'Keep this board');
  assert(await page.locator('#annual .annual-path').getByText('0 of 2 little steps done').isVisible());
  console.log(name+': reflection, carry-forward, milestone and two steps created');
  await page.getByRole('button',{name:'Use in Today',exact:true}).first().click();
  await page.getByRole('button',{name:'My board'}).click();
  await page.getByRole('button',{name:'Build a fictional pilot',exact:true}).click();
  await dlg.getByRole('button',{name:'Done: Draft the exercise'}).click();
  const after=(await snapshot()).goals.find(x=>x.id===g.id);
  assert.equal(after.planSteps[0].doneOn.length,10);
  assert(after.done.some(d=>d.text==='Draft the exercise'));
  assert.equal(after.milestones[0].done,false);
  await dlg.getByRole('button',{name:'Back to my map'}).click();
  await click('2027');
  assert(await page.locator('#annual .annual-path').getByText('1 of 2 little steps done').isVisible());
  await page.reload();await click('2027');
  assert(await page.locator('#annual .annual-path').getByText('1 of 2 little steps done').isVisible());
  assert(await page.getByText('Your intention: Curiosity').isVisible());
  await click('Choose existing goals');
  await dlg.getByRole('checkbox',{name:/Keep my old goal/}).uncheck();
  await click('Save chosen goals');
  assert((await snapshot()).goals.some(x=>x.id==='legacy'));
  assert(!(await snapshot()).plan2027.ids.includes('legacy'));
  const cleaned=await page.evaluate(()=>clean(state));
  assert.equal(cleaned.goals.find(x=>x.id===g.id).planSteps[0].milestoneId,g.milestones[0].id);
  assert.equal(cleaned.plan2027.theme,'Curiosity');
  assert.equal(cleaned.goals.find(x=>x.id==='legacy').draft,'Old unfinished answer');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(network,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS '+name+': Today completion, no automatic milestone completion, reload, backup representation, existing history/draft, non-destructive selection, viewport fit, zero external requests or JS errors.');
 } finally {await ctx.close()}
}
async function planImport(browser,url) {
 const ctx=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'block'}),page=await ctx.newPage(),errors=[],network=[];
 try {
  await ctx.route('**/*',r=>{if(r.request().url().startsWith(url))return r.continue();network.push(r.request().url());return r.abort()});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(seed);
  await page.goto(url);
  const old=await page.evaluate(()=>JSON.parse(localStorage.getItem('goalmap.v1')));
  const dlg=page.locator('dialog'),click=(name)=>page.getByRole('button',{name,exact:true}).click();
  const fixture={type:'goalmap-2027-plan',version:1,year:2027,goals:[
   {id:'legacy',title:'Keep my old goal',milestones:[{text:'A new milestone',date:'2027-06-30'}],steps:[{text:'Try one experiment',milestone:'A legacy milestone',why:'Connect the old plan',date:'2027-01-03'},{text:'Review the experiment',milestone:'A new milestone',why:'Learn',date:''}]},
   {id:'not-found',title:'Unmatched fictional goal',milestones:[],steps:[]}]};
  await click('2027');
  const useFile=async()=>{
   await click('Import 2027 plan');
   await dlg.locator('input[type=file]').setInputFiles({name:'fictional.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
   await click('Review plan');
   await dlg.getByText(/Unmatched goals \(skipped\)/).waitFor();
  };
  await useFile();
  assert(await dlg.getByText('1 matching goals · 1 new milestones · 2 new little steps.',{exact:true}).isVisible());
  await click('Add to my 2027 plan');
  let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('goalmap.v1'))),g=saved.goals[0],prev=old.goals[0];
  assert.equal(saved.goals.length,1);assert.equal(saved.words,old.words);assert.equal(saved.hidden,old.hidden);assert.equal(g.title,prev.title);assert.equal(g.step,prev.step);assert.equal(g.draft,prev.draft);assert.deepEqual(g.done,prev.done);assert.equal(g.milestones[0].date,prev.milestones[0].date);assert.equal(g.milestones[0].done,prev.milestones[0].done);
  assert.deepEqual(saved.plan2027.ids,['legacy']);assert.equal(g.milestones.length,2);assert.equal(g.planSteps.length,2);assert.equal(g.planSteps[0].milestoneId,g.milestones[0].id);assert.equal(g.planSteps[1].milestoneId,g.milestones[1].id);
  await useFile();
  assert(await dlg.getByText('1 matching goals · 0 new milestones · 0 new little steps.',{exact:true}).isVisible());
  await click('Add to my 2027 plan');
  saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('goalmap.v1')));assert.equal(saved.goals[0].milestones.length,2);assert.equal(saved.goals[0].planSteps.length,2);
  await page.reload();await click('2027');assert(await page.locator('#annual .annual-path').getByText('0 of 1 little steps done').first().isVisible());
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS Android Chrome emulation: real file picker, review, ID-only import, existing map/history/draft retained, links correct, unmatched skipped, repeated import does not duplicate, reload persists, no external requests.');
 } finally {await ctx.close()}
}
async function offline(browser,url) {
 const ctx=await browser.newContext({...devices['Pixel 7'], serviceWorkers:'allow'}),page=await ctx.newPage();
 try {
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await page.addInitScript(seed);
  await page.goto(url);
  await page.waitForFunction(()=>navigator.serviceWorker && navigator.serviceWorker.controller,{},{timeout:20000});
  await page.getByRole('button',{name:'2027',exact:true}).click();
  await page.getByRole('button',{name:'Start my 2027 journey'}).click();
  await page.locator('#a-theme').fill('Offline continuity');
  await page.getByRole('button',{name:'Save & return'}).click();
  await ctx.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'2027',exact:true}).click();
  assert(await page.getByText('Your intention: Offline continuity').isVisible());
  console.log('PASS Android-sized Chromium: service-worker install, offline reload and saved yearly plan.');
 } finally {await ctx.close()}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true});
 try {
  await journey(browser,url,'Desktop Chrome',{viewport:{width:1280,height:850}});
  await journey(browser,url,'Android Chrome emulation',devices['Pixel 7']);
  await planImport(browser,url);
  await offline(browser,url);
 } finally {await browser.close();server.close()}
})().catch(err=>{console.error(err);server.close();process.exitCode=1});
