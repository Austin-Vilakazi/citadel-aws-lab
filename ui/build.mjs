import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const js=await build({entryPoints:['ui/lab.js'],bundle:true,minify:true,write:false,legalComments:'none'});
writeFileSync('dashboard.html',read('ui/template.html').replace('/*LAB*/',()=>js.outputFiles[0].text).replace('/*LICENCE*/',()=>read('node_modules/three/LICENSE')));
