import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
import {registry} from '../judge/docker-runner.mjs'
process.env.DATA_DIR='.test-'+randomUUID()
const {get,put,all}=await import('../backend/database.mjs')
process.env.REGISTRY=process.env.DATA_DIR+'/python.json'
writeFileSync(process.env.REGISTRY,JSON.stringify(registry.filter(l=>l[0]==='Python')))
const start=()=>spawn(process.execPath,['judge/worker.mjs'],{stdio:'inherit'})
async function until(fn){
 for(let i=0;i<240;i++){if(fn())return;await sleep(500)}
 throw Error('Recovery timeout')
}
let worker=start()
try{
 await until(()=>get('worker',1)?.languages.length)
 const job=put('job',{user:1,problem:101,run:true,lang:'Python',input:'739',code:'print(input())',integrity:'Run only',verdict:'Queued'})
 worker.kill()
 await new Promise(resolve=>worker.once('exit',resolve))
 assert.equal(get('job',job.id).verdict,'Queued')
 worker=start()
 await until(()=>get('job',job.id).verdict==='Passed')
 assert.equal(all('job').length,1)
 assert.equal(get('job',job.id).results[0].out.trim(),'739')
 console.log('Queued run recovered after worker termination')
}finally{worker.kill()}
