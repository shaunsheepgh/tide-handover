import test from 'node:test';
import assert from 'node:assert/strict';
import {seedState,balance,total,createDispatch,confirmCollection,submitReturn,receiveReturn,availableToReturn,reviewDifference,dayKey} from '../lib/core.mjs';

test('planned dispatches do not change custody; confirmation is exactly once',()=>{
  const s=seedState();const before=balance(s,'ben');
  assert.equal(total(before),0);
  const receipt=confirmCollection(s,{driverId:'ben',dispatchId:'plan-2',lines:{'pp-open':8,epp:2,pallet:1}});
  assert.equal(receipt.status,'confirmed');assert.equal(total(balance(s,'ben')),11);
  assert.throws(()=>confirmCollection(s,{driverId:'ben',dispatchId:'plan-2',lines:{pallet:1}}),/already/);
  assert.equal(total(balance(s,'ben')),11);
});
test('a driver cannot acknowledge another driver’s plan',()=>{
  const s=seedState();assert.throws(()=>confirmCollection(s,{driverId:'ben',dispatchId:'plan-1',lines:{pallet:1}}),/already/);
  assert.equal(total(balance(s,'ben')),0);
});
test('quantity difference requires a reason and actual quantities define custody',()=>{
  const s=seedState();
  assert.throws(()=>confirmCollection(s,{driverId:'ben',dispatchId:'plan-2',lines:{'pp-open':7,epp:2,pallet:1}}),/explain/);
  const t=confirmCollection(s,{driverId:'ben',dispatchId:'plan-2',lines:{'pp-open':7,epp:2,pallet:1},reason:'One crate not loaded'});
  assert.equal(t.status,'difference');assert.equal(total(balance(s,'ben')),10);assert.equal(t.expected['pp-open'],8);
  reviewDifference(s,t.id);assert.equal(t.status,'reviewed');assert.equal(total(balance(s,'ben')),10);
});
test('return reservation prevents over-return; warehouse receipt reduces custody exactly once',()=>{
  const s=seedState();const before=total(balance(s,'daniel'));
  const t=submitReturn(s,{driverId:'daniel',lines:{'pp-open':5}});
  assert.equal(total(balance(s,'daniel')),before);assert.equal(availableToReturn(s,'daniel')['pp-open'],3);
  assert.throws(()=>submitReturn(s,{driverId:'daniel',lines:{'pp-open':4}}),/exceeds/);
  receiveReturn(s,t.id);assert.equal(total(balance(s,'daniel')),before-5);
  assert.throws(()=>receiveReturn(s,t.id),/already/);assert.equal(total(balance(s,'daniel')),before-5);
});
test('manual collections support newly added driver and asset types',()=>{
  const s=seedState();s.drivers.push({id:'new-driver',name:'Test Driver',active:true});s.assets.push({id:'new-asset',name:'Test asset',active:true});
  confirmCollection(s,{driverId:'new-driver',lines:{'new-asset':15}});
  assert.equal(balance(s,'new-driver')['new-asset'],15);
});
test('empty, fractional, negative, unknown and oversized quantities are rejected',()=>{
  for(const lines of [{},{pallet:1.5},{pallet:-1},{missing:1},{pallet:10000}])assert.throws(()=>confirmCollection(seedState(),{driverId:'ben',lines}));
});
test('dispatch references are unique; archived types cannot be planned',()=>{
  const s=seedState();const make=()=>createDispatch(s,{driverId:'ben',date:dayKey(),reference:'TEST-1',lines:{pallet:1}});
  make();assert.throws(make,/already in use/);
  s.assets.find(a=>a.id==='epp').active=false;
  assert.throws(()=>createDispatch(s,{driverId:'ben',date:dayKey(),reference:'TEST-2',lines:{epp:1}}),/Archived/);
});
test('returns remain possible for archived assets',()=>{
  const s=seedState();s.assets.find(a=>a.id==='epp').active=false;
  const t=submitReturn(s,{driverId:'daniel',lines:{epp:3}});receiveReturn(s,t.id);assert.equal(balance(s,'daniel').epp,0);
});
