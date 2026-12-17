import {createServer} from 'node:http';
import {openSync,closeSync,unlinkSync,statSync,readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {join,extname} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('.',import.meta.url)),dir=process.env.RUGBY_SAVE_DIR||join(homedir(),'RugbyManagerSaves');
const port=Number(process.env.RUGBY_PORT||4173),host='127.0.0.1:'+port;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
mkdirSync(dir,{recursive:true});
const server=createServer(async(req,res)=>{
 const reply=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
 try{
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return reply(403,{error:'Local access only'});
  const url=new URL(req.url,'http://'+host);
  if(url.pathname!=='/api/career'){
   const file=['/','/play'].includes(url.pathname)?'index.html':url.pathname.slice(1);
   if(!/^(index\.html|(?:assets|portraits)\/[\w./-]+)$/.test(file)||file.includes('..')||!types[extname(file)])return reply(404,{});
   const bytes=readFileSync(join(base,file));res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-cache'});return res.end(bytes);
  }
  const file=join(dir,'career.json'),backup=join(dir,'previous.json');
  const read=f=>existsSync(f)?JSON.parse(readFileSync(f,'utf8')):{career:null,revision:null};
  if(req.method==='GET'){
   const snapshot=url.searchParams.get('snapshot');
   const target=snapshot==='previous'?backup:snapshot==='older'?join(dir,'older.json'):file;
   const data=read(target);
   return reply(200,url.searchParams.has('envelope')?data:data.career);
  }
  if(req.method!=='PUT')return reply(405,{});
  const chunks=[];let size=0;
  for await(const c of req){size+=c.length;if(size>64000000)return reply(413,{error:'Save too large'});chunks.push(c)}
  const payload=Buffer.concat(chunks),career=JSON.parse(req.headers['content-type']==='application/gzip'?gunzipSync(payload,{maxOutputLength:128000000}):payload);
  if(career?.version!==6||!career.world||!career.teamId||!career.fixtures)return reply(400,{error:'Unrecognised career'});
  const lock=join(dir,'writing.lock');
  let fd;
  try{fd=openSync(lock,'wx')}catch(e){
   if(e.code==='EEXIST')return reply(409,{error:'A save is in progress. If interrupted, close all game servers before removing writing.lock from '+dir});
   throw e;
  }
  try{
  const old=read(file);
  if(old.revision?req.headers['x-career-revision']!==old.revision:req.headers['x-career-create']!=='1')return reply(409,{error:'Another tab saved this career. Review the conflict before replacing it.'});
  const revision=randomUUID(),savedAt=new Date().toISOString();
  function atomic(path,data){writeFileSync(path+'.tmp',JSON.stringify(data),{mode:0o600});renameSync(path+'.tmp',path)}
  if(old.career){
   // Keep a second recovery point without copying a large file on every autosave.
   const older=join(dir,'older.json');
   if(existsSync(backup)&&(!existsSync(older)||Date.now()-statSync(older).mtimeMs>600000)){
    try{const previous=read(backup);if(previous.career)atomic(older,previous)}catch(e){if(!(e instanceof SyntaxError))throw e}
   }
   atomic(backup,old);
  }
  atomic(file,{career,revision,savedAt});reply(200,{revision,savedAt});
  }finally{closeSync(fd);unlinkSync(lock)}
 }catch(e){reply(e.code==='ENOENT'?404:500,{error:'Could not read or write local game data. Check '+dir})}
});
server.on('error',e=>{
 console.error(e.code==='EADDRINUSE'?
  'Port '+port+' is already in use. If Rugby Manager is open, visit http://'+host+'/play. To switch versions, stop the old server with Ctrl+C and launch this one again.':
  'Unable to start Rugby Manager: '+e.message);
 process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>console.log('Play at http://'+host+'/play\nSaves: '+dir+'\nKeep this window open. Ctrl+C stops the game.'));
