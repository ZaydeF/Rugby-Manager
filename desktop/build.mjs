import {build} from 'vite';
import {resolve} from 'node:path';
import {cpSync,copyFileSync} from 'node:fs';
await build({configFile:false,root:'desktop',publicDir:false,resolve:{alias:{'@':resolve('.')}},esbuild:{jsx:'automatic'},build:{outDir:resolve('local-game'),emptyOutDir:true}});
cpSync('public/portraits','local-game/portraits',{recursive:true});
copyFileSync('desktop/play.mjs','local-game/play.mjs');
for(const file of ['Play-Windows.cmd','README.txt'])copyFileSync('desktop/'+file,'local-game/'+file);
