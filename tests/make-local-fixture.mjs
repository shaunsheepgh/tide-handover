// Output a disposable LOCAL D1 fixture; never apply it to production.
import {seedState} from '../lib/core.mjs';
const s={...seedState(),version:2,members:[{id:'qa-owner',name:'QA Admin',email:'owner@example.test',role:'admin',owner:true,active:true,userId:'qa-owner-user'},...seedState().drivers.map(d=>({id:'qa-'+d.id,name:d.name,email:d.id+'@example.test',role:'driver',driverId:d.id,active:true,userId:'qa-'+d.id+'-user'}))],audit:[],commands:{}};
process.stdout.write("INSERT OR REPLACE INTO workspaces (id, revision, payload) VALUES ('main',0,'"+JSON.stringify(s).replaceAll("'","''")+"');\n");
