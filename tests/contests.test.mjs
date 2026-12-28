import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const dir = ".test-contests-" + randomUUID();
mkdirSync(dir, {mode:0o700});
process.env.DATA_DIR = dir;
const old = new DatabaseSync(dir+"/codeit.sqlite");
old.exec(readFileSync("database/001_initial_schema.sql","utf8"));
old.exec(readFileSync("database/002_recovery_and_evidence_tokens.sql","utf8"));
old.prepare("INSERT INTO records VALUES(?,?,?)").run("retained",1,'{"id":1,"value":"preserve"}');
const { catalog } = await import("../backend/problem-catalog.mjs");
for (const p of catalog()) old.prepare("INSERT INTO records VALUES(?,?,?)").run("problem",p.id,JSON.stringify(p));
old.close();
const { db, get, put, atomic } = await import("../backend/database.mjs");
const { contestDetail, createContest, joinContest, listContests, authorizeContestJob, recordContestJob } = await import("../backend/contests.mjs");
const port = 3494, url = "http://127.0.0.1:"+port+"/api/";
const start = () => spawn(process.execPath,["backend/server.mjs"],{
  stdio:"inherit",env:{...process.env,DATA_DIR:dir,PORT:String(port)},
});
async function up() {
  for (let i=0;i<100;i++) {
    try { if ((await fetch(url+"state")).ok) return; } catch { /* start */ }
    await sleep(100);
  }
  throw Error("server startup failed");
}
function client() {
  let cookie="";
  return async (path, data, status=200) => {
    const r=await fetch(url+path,{method:data===undefined?"GET":"POST",
      headers:{cookie,"x-codeit":"1","content-type":"application/json"},
      body: data===undefined?undefined:JSON.stringify(data)});
    if (r.headers.get("set-cookie")) cookie=r.headers.get("set-cookie").split(";")[0];
    const text=await r.text();
    assert.equal(r.status,status,path+" "+text.slice(0,300));
    return JSON.parse(text);
  };
}
const base = {problem:101,lang:"Python",code:"input()\nprint(len(set(input().split())))",run:false,own:true,reasoning:"Count each distinct input value only once"};
test("Practice contest migration and API",async t=>{
  let server = start();
  t.after(async ()=>{
    if (server.exitCode===null) {server.kill();await new Promise(r=>server.once("exit",r));}
    db.close();rmSync(dir,{recursive:true,force:true});
  });
  await up();
  assert.equal(db.prepare("PRAGMA user_version").get().user_version,3);
  assert.deepEqual(get("retained",1),{id:1,value:"preserve"});
  assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys,1);
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
  const admin=client(), student=client(), other=client(), guest=client(), reviewer=client();
  for (const [c,name] of [[admin,"test_admin"],[student,"test_student"],[other,"test_other"],[reviewer,"test_reviewer"]])
    await c("auth",{name,register:true,password:randomUUID()});
  put("user",{...get("user",1),role:"admin"});
  put("user",{...get("user",4),role:"reviewer"});
  const now=Date.now(), data={title:"Practice <script> sample",starts:now-3000,ends:now+120000,problems:[101,102]};
  let c;
  const detail = async (client=student)=>client("contests/"+c.id);
  const join = (client=student)=>client("contests/"+c.id+"/join",{consent:true});
  const submit = (client=student,extra={})=>client("job",{...base,contest:c.id,...extra});
  // Synthetic worker heartbeat and verdicts below are explicit fixtures for scoring contract only.
  put("worker",{id:1,time:Date.now()+600000,languages:[{name:"Python",version:"fixture"}]});
  const fixtureVerdict=(job, verdict="Passed",integrity="Clear",extra={})=>
    put("job",{...get("job",job.id),verdict,integrity,...extra});
  await t.test("Admin only, exact schema, invalid windows, missing and duplicate problem rejection",async()=>{
    await guest("contests",data,401);await student("contests",data,403);await reviewer("contests",data,403);
    await admin("contests",{...data,problems:[101,101]},400);
    await admin("contests",{...data,problems:[999]},404);
    await admin("contests",{...data,ends:now-1},400);
    await admin("contests",{...data,ends:now+31*86400000},400);
    await admin("contests",{...data,score:999},400);
    c=await admin("contests",data);
    assert.equal(c.phase,"Open");assert.equal(c.problems.length,2);
    assert.equal(c.entries,0);assert.ok(c.problems.every(p=>p.available));
  });
  await t.test("Authentication, explicit consent, pre-join submission and run rejection",async()=>{
    await guest("contests/"+c.id,undefined,401);
    await guest("contests/"+c.id+"/join",{consent:true},401);
    await student("contests/"+c.id+"/join",{},400);
    await student("job",{...base,contest:c.id},403);
    const [a,b]=await Promise.all([join(),join()]);
    assert.equal(a.alias,b.alias);assert.match(a.alias,/^Coder-[a-f0-9]{16}$/);
    assert.equal((await detail()).entries,1);
    await student("job",{...base,contest:c.id,run:true},400);
    await student("job",{...base,contest:c.id,problem:103},400);
    await student("job",{...base,contest:999},404);
    const joined=await join(other);assert.notEqual(joined.alias,a.alias);
    assert.equal((await detail()).entries,2);
  });
  await t.test("Server timestamps, accepted-only distinct points, practice exclusion, ties and private data",async()=>{
    const a=await submit(student,{score:10000,user:3,date:1});
    assert.equal(a.user,2);assert.ok(a.date>=now);assert.equal(a.verdict,"Queued");
    assert.equal((await detail()).standings.find(r=>r.mine).score,0);
    fixtureVerdict(a);
    fixtureVerdict(await submit(student));
    fixtureVerdict(await submit(student,{problem:102}),"Passed","Review");
    fixtureVerdict(await submit(other),"Wrong answer","Clear");
    fixtureVerdict(await student("job",{...base,problem:102}));
    let board=await detail();
    assert.equal(board.standings.find(r=>r.mine).score,100);
    assert.equal(board.standings[0].rank,1);
    fixtureVerdict(await submit(other));
    board=await detail();
    assert.ok(board.standings.every(r=>r.score===100&&r.rank===1));
    assert.deepEqual(Object.keys(board.standings[0]).sort(),["alias","mine","rank","score","solved"]);
    assert.ok(!JSON.stringify(await detail(reviewer)).includes("test_student"));
    assert.ok(!JSON.stringify(board).includes(base.code));
    assert.equal((await other("state")).jobs.every(j=>j.user===3),true);
    // Current integrity result changes credit, including when a previously clear attempt is flagged.
    fixtureVerdict(a,"Passed","AI confirmed");
    for (const j of db.prepare("SELECT job FROM contest_attempts WHERE contest=? AND user=2 AND problem=101").all(c.id))
      fixtureVerdict({id:j.job},"Passed","Copy confirmed");
    assert.equal((await detail()).standings.find(r=>r.mine).score,0);
  });
  await t.test("Problem version invalidates points, pending and closed boundaries, no late scoring",async()=>{
    const p=get("problem",101);
    put("problem",{...p,version:p.version+1});
    await student("job",{...base,contest:c.id},409);
    const board=await detail();
    assert.equal(board.problems.find(x=>x.id===101).available,false);
    assert.ok(board.standings.every(r=>r.score===0));
    const future=await admin("contests",{...data,starts:now+60000,ends:now+120000});
    await student("contests/"+future.id+"/join",{consent:true},409);
    const closed=await admin("contests",{...data,starts:Date.now()-3000,ends:Date.now()+350});
    assert.equal((await contestDetail(2,closed.id,closed.ends)).phase,"Closed");
    await sleep(400);
    await student("contests/"+closed.id+"/join",{consent:true},409);
    await student("job",{...base,contest:closed.id},409);
    assert.equal(contestDetail(2,c.id,c.starts-1).phase,"Upcoming");
    assert.equal(contestDetail(2,c.id,c.starts).phase,"Open");
    assert.equal(contestDetail(2,c.id,c.ends).phase,"Closed");
  });
  await t.test("Persistence across restart, separate aliases across contests, SQLite FK integrity",async()=>{
    const previous=await detail();
    const second=await admin("contests",{...data,title:"Another contest"});
    const joined=await student("contests/"+second.id+"/join",{consent:true});
    assert.notEqual(joined.alias,previous.alias);
    assert.throws(()=>db.prepare("INSERT INTO contest_attempts VALUES(?,?,?,?,?)").run(second.id,999,101,99999,now));
    server.kill();await new Promise(r=>server.once("exit",r));server=start();await up();
    assert.equal((await detail()).alias,previous.alias);
    assert.deepEqual((await detail()).standings,previous.standings);
    assert.equal(get("retained",1).value,"preserve");
    assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
    assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
  });
  await t.test("Bounded capacity and indexed leaderboard at 200 participants and 20,000 attempts",async()=>{
    const second=await admin("contests",{...data,title:"Capacity fixture"});
    atomic(()=>{
      const insert=db.prepare("INSERT INTO contest_entries VALUES(?,?,?,?)");
      const attempts=db.prepare("INSERT INTO contest_attempts VALUES(?,?,?,?,?)");
      const jobs=db.prepare("INSERT INTO records VALUES('job',?,?)");
      let jid=100000;
      for(let i=1000;i<1200;i++){
        insert.run(second.id,i,"Fixture-"+i,now);
        for(let k=0;k<100;k++){
          const problem=k%2===0?101:102;
          const version=get("problem",problem).version;
          jobs.run(jid,JSON.stringify({id:jid,user:i,problem,version,run:false,verdict:"Passed",integrity:"Clear",date:now,code:base.code}));
          attempts.run(second.id,i,problem,jid++,now);
        }
      }
    });
    // Synthetic capacity fixture does not represent real participant accounts.
    await student("contests/"+second.id+"/join",{consent:true},409);
    const begin=performance.now();
    const board=await student("contests/"+second.id);
    assert.equal(board.standings.length,200);
    assert.ok(board.standings.every(r=>r.rank===1&&r.score===200));
    const ms=performance.now()-begin;
    console.log("200-entrant / 20,000-attempt synthetic leaderboard response ms:",ms.toFixed(2));
    assert.ok(ms<2000,"bounded local fixture response");
    const full=await admin("contests",{...data,title:"Attempt limit fixture"});
    await student("contests/"+full.id+"/join",{consent:true});
    atomic(()=>{
      const insert=db.prepare("INSERT INTO contest_attempts VALUES(?,?,?,?,?)");
      for(let i=0;i<100;i++) insert.run(full.id,2,101,200000+i,now);
    });
    await student("job",{...base,contest:full.id},429);
  });
  await t.test("Prioritized open memberships and transactional rollback of rejected attempt",()=>{
    const actor=get("user",1), actual=Date.now();
    const user=4;
    const opts={title:"Direct module fixture",starts:actual-100,ends:actual+600000,problems:[102]};
    assert.throws(()=>createContest(get("user",2),opts),{status:403});
    const active=[];
    for(let i=0;i<20;i++){
      const row=createContest(actor,opts);
      const joined=joinContest(user,row.id);
      assert.equal(joined.phase,"Open");
      active.push(row.id);
    }
    const overflow=createContest(actor,opts);
    assert.throws(()=>joinContest(user,overflow.id),{status:409});
    assert.equal(joinContest(user,active[0]).alias,contestDetail(user,active[0]).alias);
    assert.equal(contestDetail(2,active[0]).alias,null);
    const first=listContests(user).slice(0,20);
    assert.deepEqual(new Set(first.map(r=>r.id)),new Set(active));
    // Written job must be rolled back if submission-link creation fails.
    const id=active[0];
    const saved=atomic(()=>{
      authorizeContestJob(user,id,102,false,Date.now());
      const job=put("job",{...base,user,problem:102,version:get("problem",102).version,date:Date.now(),verdict:"Queued",integrity:"Pending"});
      recordContestJob(id,job);
      return job;
    });
    const countBefore=db.prepare("SELECT count(*) AS n FROM records WHERE kind='job'").get().n;
    assert.throws(()=>atomic(()=>{
      authorizeContestJob(user,id,102,false,Date.now());
      const extra=put("job",{...saved,id:undefined});
      recordContestJob(id,{...extra,id:saved.id}); // duplicate job association forced by isolated test
    }));
    assert.equal(db.prepare("SELECT count(*) AS n FROM records WHERE kind='job'").get().n,countBefore);
    assert.equal(contestDetail(user,id).standings[0].score,0);
    assert.throws(()=>atomic(()=>authorizeContestJob(user,id,102,false,opts.ends)),{status:409});
  });

});
