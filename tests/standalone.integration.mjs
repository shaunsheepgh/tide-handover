import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {Miniflare}=createRequire(createRequire(import.meta.url).resolve('wrangler/package.json'))('miniflare');
const modules=['index.js',...(await readdir('dist/server',{recursive:true})).filter(p=>p.endsWith('.js')&&p!=='index.js')].map(path=>({type:'ESModule',path:'dist/server/'+path}));
const setupCode='a-local-test-secret-of-at-least-32-characters';
const mf=new Miniflare({modules,modulesRoot:'dist/server',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],bindings:{TIDE_SETUP_TOKEN:setupCode,TIDE_OWNER_EMAIL:'owner@example.test',TIDE_SESSION_KEY:'local-test-session-key'}});
try {
 const db=await mf.getD1Database('DB');
 for(const path of (await readdir('drizzle')).filter(p=>p.endsWith('.sql')).sort()){const sql=await readFile('drizzle/'+path,'utf8');await db.prepare(sql.trim().replace(/;$/,'')).run();}
 const origin='https://tide.example.test', auth='/api/auth';
 const send=(path,data,extra={})=>mf.dispatchFetch(origin+path,{method:data?'POST':'GET',headers:{origin,'Content-Type':'application/json',...extra},...(data?{body:JSON.stringify(data)}:{})});
 async function status(r,n){assert.equal(r.status,n,await r.clone().text());return r;}
 async function login(account){return (await status(await send(auth,{action:'login',...account}),200)).headers.get('Set-Cookie').split(';')[0];}
 const owner={name:'Owner',email:'owner@example.test',password:'local-only password'};
 const driver={...owner,name:'Driver',email:'driver@example.test'};
 const admin={...owner,name:'Manager',email:'manager@example.test'};
 await status(await send('/api/state',null,{'oai-authenticated-user-email':owner.email,'oai-authenticated-user-id':'fake-owner'}),401);
 await status(await send(auth,{action:'signup',...driver}),403);
 await status(await send(auth,{action:'setup',...owner,setupCode:'incorrect'}),403);
 await status(await send(auth,{action:'setup',...owner,setupCode}),201);
 await status(await send(auth,{action:'setup',...owner,setupCode}),409);
 const ownerCookie={cookie:await login(owner)};
 await status(await send(auth,{action:'signup',...driver}),201);
 await status(await send(auth,{action:'login',...driver}),403);
 const user=(await (await send('/api/state',null,ownerCookie)).json()).state.members.find(m=>m.email===driver.email);
 await status(await send('/api/command',{type:'toggleMember',id:crypto.randomUUID(),payload:{id:user.id}},ownerCookie),200);
 const driverCookie={cookie:await login(driver)};
 const scope=await (await send('/api/state',null,driverCookie)).json();
 assert.equal(scope.me.role,'driver');assert.equal(scope.state.members.length,1);
 await status(await send(auth,{action:'addAdmin',...admin},driverCookie),403);
 await status(await send(auth,{action:'addAdmin',...admin},ownerCookie),201);
 const newAdmin=await (await send('/api/state',null,{cookie:await login(admin)})).json();assert.equal(newAdmin.me.role,'admin');assert.equal(newAdmin.me.owner,false);
 const photo=new Uint8Array([255,216,255,217]);
 const uploaded=await status(await mf.dispatchFetch(origin+'/api/photos',{method:'POST',headers:{origin,...ownerCookie,'Content-Type':'image/jpeg'},body:photo}),200);
 const url=(await uploaded.json()).photo;
 await status(await send(url),401);
 const downloaded=await status(await send(url,null,driverCookie),200);
 assert.deepEqual(new Uint8Array(await downloaded.arrayBuffer()),photo);
 assert.equal((await status(await send('/api/export',null,ownerCookie),200)).headers.get('content-type'),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 console.log('Standalone owner setup, role isolation, admin creation, driver approval, D1 photo round trip and Excel export passed.');
} finally { await mf.dispose(); }
