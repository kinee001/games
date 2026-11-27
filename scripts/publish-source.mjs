import {spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
process.stdin.setRawMode?.(false);
process.stdout.write('Ready for source workflow JSON on stdin (input is hidden).\n');
let input='';for await(const chunk of process.stdin){input+=chunk;if(input.includes('\n'))break;}
const {credential}=JSON.parse(input.trim());
const env={...process.env,GIT_TERMINAL_PROMPT:'0'};
if(credential.token){env.GIT_CONFIG_COUNT='1';env.GIT_CONFIG_KEY_0='http.'+credential.remote_url+'.extraHeader';env.GIT_CONFIG_VALUE_0='Authorization: Bearer '+credential.token;}
function git(args){const r=spawnSync('git',args,{env,encoding:'utf8'});if(r.status!==0)throw new Error(r.stderr.replaceAll(credential.token||'REDACT-MISSING','[redacted]'));return r.stdout.trim();}
git(['init','-b',credential.branch]);git(['config','user.name','Sites Builder']);git(['config','user.email','sites-builder@users.noreply.local']);git(['remote','add','origin',credential.remote_url]);git(['add','.']);git(['commit','-m','Build single-deck Shengji with friend rooms and practice bots']);git(['push','-u','origin',credential.branch]);const sha=git(['rev-parse','HEAD']);console.log(JSON.stringify({commit_sha:sha}));
