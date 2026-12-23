import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startServer} from '../desktop/play.mjs';

test('desktop sessions isolate slots, enforce revisions and expose damaged saves for recovery', async t=>{
 const dir=mkdtempSync(join(tmpdir(),'rugby14-'));
 const a=await startServer({dir,port:0}), b=await startServer({dir,port:0});
 t.after(()=>{a.server.close();b.server.close();rmSync(dir,{recursive:true,force:true})});
 assert.notEqual(a.url,b.url);
 const request=(path,init,instance=a)=>fetch(new URL('/api/'+path,instance.url),init);
 const slot=randomUUID(), url='career?slot='+slot;
 const save=(path,round,revision,instance)=>request(path,{method:'PUT',
   headers:revision?{'x-career-revision':revision}:{'x-career-create':'1'},
   body:JSON.stringify({version:6,world:{phase:'SR'},fixtures:[],year:2026,teamId:'1',round})
 },instance);
 const legacy=await (await save('career',3)).json();
 const first=await (await save(url,4)).json();
 assert.equal((await save(url,5,legacy.revision)).status,409);
 assert.equal((await save(url,6,first.revision,b)).status,200);
 assert.equal((await save(url,7,first.revision)).status,409);
 assert.equal((await (await request(url+'&snapshot=previous')).json()).round,4);
 assert.equal((await (await request('career?slot=legacy')).json()).round,3);
 assert.equal((await request('career?slot=../')).status,400);
 writeFileSync(join(dir,slot,'career.json'),'{');
 const slots=await (await request('library')).json();
 assert.equal(slots.length,2);
 assert.ok(slots.find(s=>s.id===slot).damaged);
 assert.deepEqual(slots.find(s=>s.id===slot).copies,['previous']);
 const prefs={scale:110,compact:true,motion:false,sounds:false};
 await request('preferences',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(prefs)});
 assert.deepEqual(await (await request('preferences',{},b)).json(),prefs);
});
