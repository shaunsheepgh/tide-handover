export const VERSION = 1;
export const MAX_QTY = 9999;
export const dayKey = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Singapore',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const id = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
export const total = lines => Object.values(lines || {}).reduce((n,q) => n + q, 0);
export const cleanLines = lines => Object.fromEntries(Object.entries(lines).filter(([,q])=>q>0));
export function validateLines(state, lines, {allowZero=false}={}) {
  for (const [assetId,q] of Object.entries(lines || {})) {
    if (!state.assets.some(a=>a.id===assetId)) throw Error('An item is no longer available. Refresh and try again.');
    if (!Number.isInteger(q) || q<0 || q>MAX_QTY) throw Error('Use whole quantities from 0 to 9,999.');
  }
  if (!allowZero && total(lines)===0) throw Error('Add at least one item to continue.');
}
export function balance(state,driverId) {
  const result=Object.fromEntries(state.assets.map(a=>[a.id,0]));
  for(const t of state.transactions.filter(t=>t.driverId===driverId)) {
    if(t.kind==='collection' || (t.kind==='return' && t.status==='received')) {
      for(const [a,q] of Object.entries(t.lines)) result[a]=(result[a]||0)+(t.kind==='return'?-q:q);
    }
  }
  return result;
}
export function pendingReturn(state,driverId) {
  const result={};
  state.transactions.filter(t=>t.driverId===driverId&&t.kind==='return'&&t.status==='pending').forEach(t=>Object.entries(t.lines).forEach(([a,q])=>result[a]=(result[a]||0)+q));
  return result;
}
export function availableToReturn(state,driverId) {
  const b=balance(state,driverId), p=pendingReturn(state,driverId);
  return Object.fromEntries(Object.entries(b).map(([a,q])=>[a,q-(p[a]||0)]));
}
export function createDispatch(state, {driverId,date,reference,lines,notes=''}) {
  if(!state.drivers.some(d=>d.id===driverId&&d.active)) throw Error('Choose an active driver.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Choose a dispatch date.');
  if(!reference.trim()) throw Error('Enter a shipment or dispatch reference.');
  if(state.dispatches.some(d=>d.status!=='cancelled'&&d.reference.toLowerCase()===reference.trim().toLowerCase())) throw Error('This shipment reference is already in use.');
  validateLines(state,lines);
  if(Object.entries(lines).some(([a,q])=>q>0&&!state.assets.find(x=>x.id===a).active)) throw Error('Archived items cannot be added to a new dispatch.');
  const result={id:id('dispatch'),driverId,date,reference:reference.trim(),lines:cleanLines(lines),notes:notes.trim(),status:'pending',createdAt:new Date().toISOString()};
  state.dispatches.unshift(result); return result;
}
export function confirmCollection(state,{driverId,dispatchId=null,lines,reason=''}) {
  if(!state.drivers.some(d=>d.id===driverId&&d.active)) throw Error('Choose an active driver.');
  const dispatch=dispatchId?state.dispatches.find(d=>d.id===dispatchId):null;
  if(dispatchId&&(!dispatch||dispatch.driverId!==driverId||dispatch.status!=='pending')) throw Error('This dispatch has already been confirmed or cancelled.');
  validateLines(state,lines,{allowZero:!!dispatch});
  if(!dispatch&&Object.entries(lines).some(([a,q])=>q>0&&!state.assets.find(x=>x.id===a).active))throw Error('Archived items cannot be collected manually.');
  const expected=dispatch?.lines||{};
  const mismatch=!!dispatch&&[...new Set([...Object.keys(expected),...Object.keys(lines)])].some(a=>(expected[a]||0)!==(lines[a]||0));
  if(mismatch&&!reason.trim()) throw Error('Please explain the quantity difference before confirming.');
  const result={id:id('receipt'),driverId,kind:'collection',lines:cleanLines(lines),expected:dispatch?{...expected}:null,dispatchId,reference:dispatch?.reference||`MAN-${String(state.transactions.length+1).padStart(4,'0')}`,status:mismatch?'difference':'confirmed',reason:reason.trim(),createdAt:new Date().toISOString()};
  state.transactions.unshift(result);
  if(dispatch) {dispatch.status=mismatch?'difference':'confirmed';dispatch.receiptId=result.id;}
  return result;
}
export function submitReturn(state,{driverId,lines,notes=''}) {
  if(!state.drivers.some(d=>d.id===driverId&&d.active)) throw Error('Choose an active driver.');
  validateLines(state,lines);
  const available=availableToReturn(state,driverId);
  for(const [a,q] of Object.entries(lines)) if(q>(available[a]||0)) throw Error('Return quantity exceeds the balance available to return.');
  const result={id:id('return'),driverId,kind:'return',reference:`RET-${String(state.transactions.length+1).padStart(4,'0')}`,lines:cleanLines(lines),status:'pending',notes:notes.trim(),createdAt:new Date().toISOString()};
  state.transactions.unshift(result); return result;
}
export function receiveReturn(state,transactionId) {
  const t=state.transactions.find(t=>t.id===transactionId&&t.kind==='return');
  if(!t||t.status!=='pending') throw Error('This return has already been received.');
  const held=balance(state,t.driverId);
  for(const [a,q] of Object.entries(t.lines)) if(q>(held[a]||0)) throw Error('The driver balance has changed. Please review this return.');
  t.status='received';t.receivedAt=new Date().toISOString();return t;
}
export function reviewDifference(state,transactionId) {
  const t=state.transactions.find(t=>t.id===transactionId&&t.status==='difference');
  if(!t) throw Error('This difference has already been reviewed.');
  t.status='reviewed';t.reviewedAt=new Date().toISOString();
  const d=state.dispatches.find(d=>d.id===t.dispatchId);if(d)d.status='reviewed';
  return t;
}
export function seedState() {
  const today=dayKey();
  const time=(days,hour)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-days);d.setUTCHours(hour,0,0,0);return d.toISOString();};
  const assets=[
    {id:'pp-open',name:'Blue fish crate',material:'PP',variant:'Without lid',photo:'assets/pp-open.png',dimensions:[713,442,222],load:null,active:true,source:'https://aplusplastics.com.au/products/fish-crate',sourceName:'A Plus Plastics',sample:true},
    {id:'pp-lid',name:'Blue box with lid',material:'PP',variant:'With lid',photo:'assets/pp-lid.png',dimensions:[600,400,250],load:null,active:true,source:'https://www.congost.com/EN/pr/6025-attached-lid-container.html',sourceName:'Congost Plastic',sample:true},
    {id:'epp',name:'EPP insulated box',material:'EPP',variant:'Reusable insulated box',photo:'assets/epp-single.jpg',dimensions:[800,600,330],load:null,active:true,source:'https://thermo-future-box.com/Box-Euronorm-2-1_1',sourceName:'Thermo Future Box',sample:true},
    {id:'pallet',name:'Blue plastic pallet',material:'HDPE',variant:'Transport pallet',photo:'assets/pallet.jpg',dimensions:[1200,1000,null],load:null,active:true,source:'https://www.hdpeplasticpallet.com/sale-14042651-1200-x-1000-polyethylene-plastic-pallets-heavy-duty-1t-dynamic-load.html',sourceName:'Weitian',sample:true},
    {id:'eps',name:'EPS foam box',material:'EPS',variant:'White insulated box',photo:'assets/eps.png',dimensions:[],load:null,active:true,source:'https://kasseriet.no/vare-produkter/avrenningsfri-kasse-20kg',sourceName:'Kasseriet',sample:true}
  ];
  const drivers=[
    {id:'daniel',name:'Daniel Tan',carrier:'Harbour Transport',vehicle:'V13',active:true},
    {id:'arif',name:'Arif Rahman',carrier:'Eastlink Logistics',vehicle:'V15',active:true},
    {id:'ben',name:'Ben Lim',carrier:'Harbour Transport',vehicle:'V21',active:true},
    {id:'mei',name:'Mei Lin',carrier:'Coastline Delivery',vehicle:'V08',active:true},
    {id:'ravi',name:'Ravi Kumar',carrier:'Eastlink Logistics',vehicle:'V06',active:true}
  ];
  const transactions=[
    {id:'seed-6',driverId:'daniel',kind:'return',reference:'RET-0018',lines:{'pp-open':4,pallet:1},status:'received',createdAt:time(0,1),receivedAt:time(0,1)},
    {id:'seed-5',driverId:'arif',kind:'return',reference:'RET-0017',lines:{'pp-open':5},status:'received',createdAt:time(0,0),receivedAt:time(0,0)},
    {id:'seed-4',driverId:'ravi',kind:'collection',reference:'DSP-0016',lines:{'pp-lid':10,eps:4,pallet:1},status:'confirmed',createdAt:time(1,12)},
    {id:'seed-3',driverId:'mei',kind:'collection',reference:'DSP-0015',lines:{epp:6,'pp-lid':3},status:'confirmed',createdAt:time(1,11)},
    {id:'seed-2',driverId:'arif',kind:'collection',reference:'DSP-0014',lines:{'pp-open':15,'pp-lid':5,pallet:2},status:'confirmed',createdAt:time(1,10)},
    {id:'seed-1',driverId:'daniel',kind:'collection',reference:'DSP-0013',lines:{'pp-open':12,pallet:2,epp:3},status:'confirmed',createdAt:time(1,9)}
  ];
  const dispatches=[
    {id:'plan-1',reference:'DSP-0021',date:today,driverId:'daniel',lines:{'pp-open':10,'pp-lid':4,pallet:2},notes:'Loading bay 02 · Evening dispatch',status:'pending',createdAt:time(0,2)},
    {id:'plan-2',reference:'DSP-0022',date:today,driverId:'ben',lines:{'pp-open':8,epp:2,pallet:1},notes:'Loading bay 01',status:'pending',createdAt:time(0,2)},
    {id:'plan-3',reference:'DSP-0023',date:today,driverId:'arif',lines:{'pp-open':6,pallet:1},notes:'Loading bay 03',status:'pending',createdAt:time(0,2)}
  ];
  return {version:VERSION,assets,drivers,transactions,dispatches};
}
