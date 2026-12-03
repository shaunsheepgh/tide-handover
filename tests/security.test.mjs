import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,createPasswordAccount,findActor,publicState,applyCommand,validatePhoto,MAX_PHOTO_BYTES} from '../lib/domain.mjs';
import {balance,total,dayKey} from '../lib/core.mjs';
const owner={userId:'site-owner',email:'owner@example.com'};
const dan={userId:'dan-site-id',email:'dan@example.com'};
const ben={userId:'ben-site-id',email:'ben@example.com'};
let count=0;
const cmd=(s,who,type,payload,id='test-command-'+String(++count).padStart(8,'0'))=>applyCommand(s,who,{id,type,payload});
function fixture(){
 const state=emptyState();
 for(const [name,identity,role] of [['Owner',owner,'admin'],['Dan',dan,'driver'],['Ben',ben,'driver']]){
  const member=createPasswordAccount(state,{name,email:identity.email,role,owner:role==='admin',credentials:{salt:'test',digest:'test'}});
  identity.userId=member.userId;
  if(role==='driver')cmd(state,owner,'toggleMember',{id:member.id});
 }
 return state;
}
test('only one owner can be created',()=>{
 const state=fixture();
 assert.throws(()=>createPasswordAccount(state,{name:'Other',email:'other@example.com',role:'admin',owner:true,credentials:{}}),/already has an owner/);
 assert.equal(state.members.filter(member=>member.owner).length,1);
});
test('account credentials are never part of the public state',()=>{
 const state=fixture();
 assert.equal(publicState(state,findActor(state,owner)).driverCredentials,undefined);
 assert.equal(publicState(state,findActor(state,dan)).driverCredentials,undefined);
});
test('drivers cannot create admins, assets, dispatches or acknowledge warehouse receipt',()=>{const s=fixture();for(const type of ['saveAsset','createDispatch','receiveReturn','toggleMember'])assert.throws(()=>cmd(s,dan,type,{}),/Administrator/);});
test('driver data is filtered server-side and cannot be selected by changing driver ID',()=>{const s=fixture();const d=findActor(s,dan).driverId,b=findActor(s,ben).driverId;cmd(s,owner,'createDispatch',{driverId:b,date:dayKey(),reference:'BEN-1',lines:{pallet:4}});cmd(s,ben,'collection',{driverId:b,lines:{pallet:2}});assert.throws(()=>cmd(s,dan,'collection',{driverId:b,lines:{pallet:1}}),/own/);const view=publicState(s,findActor(s,dan));assert.deepEqual(view.drivers.map(d=>d.id),[d]);assert.equal(view.transactions.length,0);assert.equal(view.dispatches.length,0);assert.equal(view.members.length,1);assert.equal('commands' in view,false);assert.equal('userId' in view.members[0],false);});
test('shared collection and return lifecycle is idempotent across retries',()=>{const s=fixture(),d=findActor(s,dan).driverId;const plan=cmd(s,owner,'createDispatch',{driverId:d,date:dayKey(),reference:'D-1',lines:{pallet:4}});const commandId='same-command-0000000001';const receipt=cmd(s,dan,'collection',{dispatchId:plan.id,lines:{pallet:3},reason:'One not loaded'},commandId);assert.equal(receipt.status,'difference');const again=cmd(s,dan,'collection',{dispatchId:plan.id,lines:{pallet:3},reason:'One not loaded'},commandId);assert.equal(receipt.id,again.id);assert.equal(s.transactions.length,1);assert.throws(()=>cmd(s,dan,'collection',{lines:{pallet:4}},commandId),/already/);const ret=cmd(s,dan,'return',{lines:{pallet:2}});assert.equal(total(balance(s,d)),3);assert.throws(()=>cmd(s,dan,'return',{lines:{pallet:2}}),/exceeds/);cmd(s,owner,'receiveReturn',{id:ret.id});assert.equal(total(balance(s,d)),1);assert.throws(()=>cmd(s,owner,'receiveReturn',{id:ret.id}),/already/);});
test('paused accounts lose access and keep their record history',()=>{const s=fixture(),m=findActor(s,dan);cmd(s,dan,'collection',{lines:{pallet:2}});cmd(s,owner,'toggleMember',{id:m.id});assert.throws(()=>findActor(s,dan),/paused/);assert.throws(()=>cmd(s,dan,'collection',{lines:{pallet:1}}),/paused/);assert.equal(total(balance(s,m.driverId)),2);assert.throws(()=>cmd(s,owner,'toggleMember',{id:findActor(s,owner).id}),/owner/);});
test('asset name/photo, numeric specifications and image path are validated',()=>{const s=fixture();const photo='/api/photos/12345678-abcd-4321-abcd-123456789abc';assert.throws(()=>cmd(s,owner,'saveAsset',{name:'New',photo:''}),/Photo/);assert.throws(()=>cmd(s,owner,'saveAsset',{name:'',photo}),/name/);assert.throws(()=>cmd(s,owner,'saveAsset',{name:'New',photo:'https://outside.example/photo'}),/Upload/);assert.throws(()=>cmd(s,owner,'saveAsset',{name:'New',photo,load:-2}),/positive/);const a=cmd(s,owner,'saveAsset',{name:'New',photo,dimensions:[600,400,300],load:20});assert.equal(a.load,20);assert.equal(a.active,true);});
test('photo byte ceiling and type signatures are enforced server-side',()=>{const valid=new Uint8Array(MAX_PHOTO_BYTES);valid.set([255,216,255]);assert.doesNotThrow(()=>validatePhoto(valid,'image/jpeg'));assert.throws(()=>validatePhoto(new Uint8Array(MAX_PHOTO_BYTES+1),'image/jpeg'),/1 MB/);assert.throws(()=>validatePhoto(new TextEncoder().encode('<svg onload="alert(1)"/>'),'image/jpeg'),/JPEG/);assert.throws(()=>validatePhoto(valid,'image/svg+xml'),/JPEG/);});
