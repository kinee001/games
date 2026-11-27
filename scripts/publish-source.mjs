import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
process.stdin.setRawMode?.(false);
process.stdout.write('Ready for source workflow JSON on stdin (input is hidden).\n');
let input='';for await(const chunk of process.stdin){input+=chunk;if(input.includes('\n'))break;}
const {credential}=JSON.parse(input.trim());
const env={...process.env,GIT_TERMINAL_PROMPT:'0'};
if(credential.token){env.GIT_CONFIG_COUNT='1';env.GIT_CONFIG_KEY_0='http.'+credential.remote_url+'.extraHeader';env.GIT_CONFIG_VALUE_0='Authorization: Bearer '+credential.token;}
function git(args){const r=spawnSync('git',args,{env,encoding:'utf8'});if(r.status!==0)throw new Error(r.stderr.replaceAll(credential.token||'REDACT-MISSING','[redacted]'));return r.stdout.trim();}
if(!existsSync('.git'))git(['init','-b',credential.branch]);git(['config','user.name','Sites Builder']);git(['config','user.email','sites-builder@users.noreply.local']);if(!git(['remote']).split('\n').includes('origin'))git(['remote','add','origin',credential.remote_url]);git(['add','.']);if(git(['status','--porcelain']))git(['commit','-m','Add trick review pauses, seat-aligned plays, public discards, uprising redeals and resilient polling']);git(['push','-u','origin',credential.branch]);const sha=git(['rev-parse','HEAD']);console.log(JSON.stringify({commit_sha:sha}));
