import {readFile,writeFile,mkdir} from 'node:fs/promises';
const html=await readFile('index.html','utf8');
await writeFile('worker/page.mjs','export const html='+JSON.stringify(html)+';\n');
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const game=(await readFile('worker/game.mjs','utf8')).replace(/^export /gm,'');
const worker=(await readFile('worker/index.mjs','utf8')).replace(/^import .*;\n/gm,'');
await writeFile('dist/server/index.js','const html='+JSON.stringify(html)+';\n'+game+'\n'+worker);
await writeFile('dist/.openai/hosting.json',await readFile('.openai/hosting.json'));
console.log('Built Worker with embedded page and room engine.');
