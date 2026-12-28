import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { rmSync,mkdirSync } from "node:fs";

const dir=".test-contest-ui-"+randomUUID(), port=3495, base="http://127.0.0.1:"+port;
process.env.DATA_DIR=dir;
const {db,put,get}=await import("../backend/database.mjs");
const server=spawn(process.execPath,["backend/server.mjs"],{stdio:"inherit",env:{...process.env,PORT:String(port)}});
let browser;
const out=process.env.SHOT_DIR||"tests/.shots";
mkdirSync(out,{recursive:true});
try {
  let ready=false;
  for(let i=0;i<100;i++){
    try{if((await fetch(base+"/api/state")).ok){ready=true;break;}}catch{/* start */}
    await sleep(100);
  }
  assert.ok(ready);
  const pass=randomUUID()+"a1!";
  for(const name of ["contest_admin","contest_student"]){
    const r=await fetch(base+"/api/auth",{method:"POST",headers:{"content-type":"application/json","x-codeit":"1"},body:JSON.stringify({name,password:pass,register:true})});
    assert.equal(r.status,200);
  }
  put("user",{...get("user",1),role:"admin"});
  // Explicit UI-only worker status fixture. Actual Docker judge covered separately in hosted tests.
  put("worker",{id:1,time:Date.now()+600000,languages:[{name:"Python",version:"UI fixture"}]});
  browser=await chromium.launch(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{});
  const errors=[];
  const desktop=await browser.newPage({viewport:{width:1440,height:980},timezoneId:"UTC"});
  const mobile=await browser.newPage({viewport:{width:390,height:844},timezoneId:"UTC",isMobile:true,hasTouch:true,deviceScaleFactor:1});
  desktop.on("pageerror",e=>errors.push(e.message));mobile.on("pageerror",e=>errors.push(e.message));
  async function login(page,name) {
    await page.goto(base+"/signin");
    await page.locator('input[name="name"]').fill(name);
    await page.locator('input[name="password"]').fill(pass);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/home|\/$/);
  }
  await login(desktop,"contest_admin");
  await desktop.getByRole("link",{name:"Contests",exact:true}).filter({visible:true}).click();
  await desktop.getByRole("heading",{name:"Practice contests"}).waitFor();
  const form=desktop.locator("#create-contest");
  await form.locator('input[name="title"]').fill("Real UI <img src=x onerror=alert(1)>");
  await form.locator('input[name="problem"][value="101"]').check();
  const now=Date.now();
  await form.locator('input[name="starts"]').fill(new Date(now).toISOString().slice(0,16));
  await form.locator('input[name="ends"]').fill(new Date(now+3600000).toISOString().slice(0,16));
  await form.getByRole("button",{name:"Create contest"}).click();
  await desktop.waitForURL(/\/contests\/\d+$/);
  await desktop.getByRole("heading",{name:"Leaderboard"}).waitFor();
  assert.equal(await desktop.locator('img[src="x"]').count(),0);
  await desktop.getByRole("link",{name:"All contests"}).click();
  await form.waitFor();
  await form.locator('input[name="title"]').fill("Algorithm sprint");
  await form.locator('input[name="problem"][value="101"]').check();
  const start=Date.now();
  await form.locator('input[name="starts"]').fill(new Date(start).toISOString().slice(0,16));
  await form.locator('input[name="ends"]').fill(new Date(start+3600000).toISOString().slice(0,16));
  await form.getByRole("button",{name:"Create contest"}).click();
  await desktop.waitForURL(/\/contests\/\d+$/);
  await desktop.getByRole("heading",{name:"Algorithm sprint"}).waitFor();
  const url=desktop.url(), cid=Number(url.split("/").at(-1));
  await desktop.screenshot({path:out+"/contest-admin-desktop.png",fullPage:true});
  await login(mobile,"contest_student");
  await mobile.getByRole("link",{name:"Contests",exact:true}).filter({visible:true}).click();
  await mobile.getByRole("heading",{name:"Practice contests"}).waitFor();
  assert.equal(await mobile.locator("#create-contest").count(),0);
  await mobile.locator("article").filter({hasText:"Algorithm sprint"}).getByRole("link",{name:"View contest"}).click();
  await mobile.locator("#join-contest").waitFor();
  assert.equal(await mobile.locator('input[name="consent"]').isChecked(),false);
  await mobile.locator('input[name="consent"]').check();
  await mobile.getByRole("button",{name:"Join contest"}).click();
  await mobile.getByText(/Your contest alias:/).waitFor();
  assert.ok((await mobile.locator("body").innerText()).includes("Coder-"));
  await mobile.screenshot({path:out+"/contest-student-mobile.png",fullPage:true});
  await mobile.getByRole("link",{name:"Solve Distinct Signals"}).click();
  await mobile.locator(".cm-content").waitFor();
  await mobile.locator(".cm-content").fill("input()\nprint(len(set(input().split())))");
  await mobile.getByRole("button",{name:"Submit solution"}).click();
  await mobile.locator("#submit-solution-form").waitFor();
  assert.equal(await mobile.locator('select[name="contest"]').inputValue(),"");
  await mobile.locator('select[name="contest"]').selectOption(String(cid));
  await mobile.locator('textarea[name="reasoning"]').fill("Use set membership to count distinct values once.");
  await mobile.locator('input[name="own"]').check();
  await mobile.getByRole("button",{name:"Confirm & submit"}).click();
  await mobile.waitForURL(/\/workspace\/101\/submission\/\d+$/);
  const jid=Number(mobile.url().split("/").at(-1)), job=get("job",jid);
  assert.equal(job.contest,cid);assert.equal(job.user,2);assert.equal(job.verdict,"Queued");
  assert.equal(db.prepare("SELECT job FROM contest_attempts WHERE job=?").get(jid).job,jid);
  // Explicit synthetic verdict only: actual worker execution is separate REAL_JUDGE gate.
  put("job",{...job,verdict:"Passed",integrity:"Clear"});
  await mobile.goto(url);
  await mobile.getByRole("heading",{name:"Leaderboard"}).waitFor();
  await mobile.getByRole("cell",{name:"100",exact:true}).waitFor();
  await desktop.getByRole("link",{name:"Refresh scores"}).click();
  await desktop.getByRole("cell",{name:"100",exact:true}).waitFor();
  await desktop.screenshot({path:out+"/contest-leaderboard-desktop.png",fullPage:true});
  await mobile.screenshot({path:out+"/contest-leaderboard-mobile.png",fullPage:true});
  for(const page of [desktop,mobile]){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"No whole-page horizontal overflow");
  }
  assert.deepEqual(errors,[]);
  console.log("Contest UI browser PASS: actual admin creation, mobile opt-in, CodeMirror submission, queued attempt and synthetic accepted leaderboard; desktop/mobile no overflow or uncaught errors.");
} finally {
  await browser?.close();
  if(server.exitCode===null){server.kill();await new Promise(r=>server.once("exit",r));}
  db.close();rmSync(dir,{recursive:true,force:true});
}
