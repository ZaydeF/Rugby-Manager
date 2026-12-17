import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {newWorld} from '../lib/world/engine.ts';
const temp=mkdtempSync(join(tmpdir(),'rugby-check-')),port='4189',root='http://127.0.0.1:'+port;
let child;
async function start(){child=spawn(process.execPath,['local-game/play.mjs'],{env:{...process.env,RUGBY_PORT:port,RUGBY_SAVE_DIR:temp},stdio:['ignore','pipe','inherit']});await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Launch failed')})]);}
async function stop(){if(child.exitCode===null){child.kill();await once(child,'exit')}}
try{
 await start();
 const duplicate=spawn(process.execPath,['local-game/play.mjs'],{env:{...process.env,RUGBY_PORT:port,RUGBY_SAVE_DIR:temp}});
 let warning='';duplicate.stderr.on('data',c=>warning+=c);
 assert.equal((await once(duplicate,'close'))[0],1);assert.match(warning,/already in use/);assert.doesNotMatch(warning,/Unhandled/);
 const html=await (await fetch(root+'/play')).text();
 for(const file of html.matchAll(/(?:src|href)="([^"]+)"/g))assert.equal((await fetch(new URL(file[1],root))).status,200);
 const url=root+'/api/career',read=async()=>await (await fetch(url+'?envelope=1')).json();
 assert.equal((await read()).career,null);
 const s=newWorld('1',173),write=revision=>fetch(url,{method:'PUT',headers:{'content-type':'application/gzip',...(revision?{'x-career-revision':revision}:{'x-career-create':'1'})},body:gzipSync(JSON.stringify(s))});
 const originalFatigue=s.condition[s.selection[0]].fatigue;
 const first=await (await write()).json();assert(first.revision);assert.equal((await write()).status,409);
 s.condition[s.selection[0]].fatigue=17;assert.equal((await write(first.revision)).status,200);assert.equal((await write(first.revision)).status,409);
 const second=await read();s.condition[s.selection[0]].fatigue=33;
 assert.equal((await write(second.revision)).status,200);
 const older=await (await fetch(url+'?snapshot=older')).json();
 assert.equal(older.condition[s.selection[0]].fatigue,originalFatigue);
 assert.equal((await (await fetch(url+'?snapshot=previous')).json()).condition[s.selection[0]].fatigue,17);
 await stop();await start();assert.equal(JSON.stringify((await read()).career),JSON.stringify(s));
 assert.equal((await (await fetch(url+'?snapshot=previous')).json()).teamId,'1');
 assert.equal((await fetch(url,{headers:{Origin:'https://example.org'}})).status,403);
 console.log('Local launch, bundle assets, compressed saves, stale writes, cross-origin denial, previous version and restart passed');
}finally{await stop();rmSync(temp,{recursive:true,force:true})}
