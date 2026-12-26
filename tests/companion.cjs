const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const today=new Date().toISOString().slice(0,10);
(async()=>{
 const browser=await chromium.launch();
 for(const profile of [{name:"desktop",options:{viewport:{width:1024,height:900}}},{name:"Android",options:devices["Pixel 7"]}]){
  const ctx=await browser.newContext({...profile.options,serviceWorkers:"block"});const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let remote=null, calls=[],fail=false;
  await ctx.route("https://n8n.collegaplus.nl/**",async route=>{
   const req=route.request(),u=req.url(),b=req.postDataJSON()||{};
   if(u.endsWith("/goalmap-ale-companion")){
    assert.equal(req.headers()["x-goalmap-code"],"synthetic-test");
    calls.push(b);
    await new Promise(r=>setTimeout(r,150));
    return route.fulfill({status:200,json:fail?{ok:false,error:"Synthetic retry message"}:{ok:true,reply:"A specific response to "+b.question,followUp:"What would change your explanation?",conceptId:"core:example"}});
   }
   if(u.endsWith("/goalmap-save")){if(b.op==="get")return route.fulfill({json:remote?{ok:true,found:true,value:JSON.stringify(remote)}:{ok:true,found:false}});if(b.op==="putMap"){remote={rev:"r"+Date.now(),savedAt:new Date().toISOString(),map:b.map};return route.fulfill({json:{ok:true,rev:remote.rev}})}return route.fulfill({json:{ok:true}})}
   if(u.endsWith("/goalmap-guide"))return route.fulfill({json:b.kind==="guide"?{n:0,message:"A little exploration today."}:{steps:[]}});
   return route.fulfill({json:{ok:true}});
  });
  const seed={words:"My own board",layout:null,goals:[{id:"g-learn",title:"Learn something new",key:"learn",area:"Joy & learning",step:"Read one page",stepDay:today,own:true,done:[{text:"My earlier action",day:"2026-01-02",note:"My earlier note"}],draft:"Keep my draft",tdraft:"My practice notes",notes:"Keep private notes",milestones:[{id:"m1",text:"A milestone",done:false,date:""}],planSteps:[{id:"p1",text:"A planned step",milestoneId:"m1",date:"",why:"A reason",doneOn:""}]}],plan2027:{started:true,ids:["g-learn"]}};
  const lesson={title:"Turn a curiosity into a 3-question mini-quest",day:today,lesson:"Choose what, how and why questions.",example:"Imagine bees finding flowers.",try_it:"Write three questions.",past:[]};
  await page.addInitScript(({seed,lesson})=>{if(!localStorage.getItem("test-seeded")){localStorage.setItem("goalmap.v1",JSON.stringify(seed));localStorage.setItem("goalmap.lessons",JSON.stringify({"g-learn":lesson}));localStorage.setItem("goalmap.code","synthetic-test");localStorage.setItem("goalmap.fresh1","1");localStorage.setItem("test-seeded","yes");}},{seed,lesson});
  await page.goto("http://127.0.0.1:8123/");
  await page.getByRole("button",{name:"Learn something new",exact:true}).click();
  await page.getByText("🌱 Explore together",{exact:true}).click();
  let field=page.getByRole("textbox",{name:"Question for my learning companion"});
  await field.fill("How do bees navigate?");
  await page.waitForTimeout(750);assert.equal(calls.length,0);
  await page.getByRole("button",{name:"Send to companion",exact:true}).click();
  await page.getByText("A specific response to How do bees navigate?",{exact:true}).waitFor();assert.equal(calls.length,1);assert.equal(calls[0].lesson.title,lesson.title);assert.equal(calls[0].history.length,0);
  await page.getByRole("button",{name:"Explore that question",exact:true}).click();assert.equal(await field.inputValue(),"What would change your explanation?");
  await field.fill("Can you explain differently?");await page.getByRole("button",{name:"Send to companion",exact:true}).click();
  await page.getByText("A specific response to Can you explain differently?",{exact:true}).waitFor();assert.equal(calls.length,2);assert.equal(calls[1].history.length,2);
  fail=true;await field.fill("A draft to keep");await page.getByRole("button",{name:"Send to companion",exact:true}).click();
  await page.getByText("Synthetic retry message",{exact:true}).waitFor();assert.equal(await field.inputValue(),"A draft to keep");
  const check=await page.evaluate(()=>JSON.parse(localStorage.getItem("goalmap.v1")));
  const g=check.goals[0];assert.equal(g.notes,seed.goals[0].notes);assert.equal(g.tdraft,seed.goals[0].tdraft);assert.equal(g.done[0].note,seed.goals[0].done[0].note);assert.equal(g.planSteps[0].id,"p1");assert.equal(g.learningChats[0].messages.length,4);assert.equal(g.learningChats[0].draft,"A draft to keep");
  await page.reload();await page.getByRole("button",{name:"Learn something new",exact:true}).click();
  const summary=page.getByText("🌱 Explore together",{exact:true});if(!(await page.locator("details.companion").getAttribute("open")!==null))await summary.click();
  await page.getByText("A specific response to How do bees navigate?",{exact:true}).waitFor();
  assert.equal(await page.getByRole("textbox",{name:"Question for my learning companion"}).inputValue(),"A draft to keep");
  assert.deepEqual(errors,[]);
  console.log(profile.name+": saved dialogue, context, retry, reload, no unexpected errors");await ctx.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
