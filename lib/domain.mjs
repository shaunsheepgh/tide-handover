import { seedState, id, createDispatch, confirmCollection, submitReturn, receiveReturn, reviewDifference } from './core.mjs';
export const MAX_PHOTO_BYTES = 1_000_000;
export class AppError extends Error { constructor(message,status=400){super(message);this.status=status;} }
const required=(v,label,max=120)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new AppError(`${label} is required (maximum ${max} characters).`);return v.trim();};
const optional=(v,max=400)=>typeof v==='string'?v.trim().slice(0,max):'';
const emailAddress=v=>{const s=required(v,'Email',254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))throw new AppError('Enter a valid email address.');return s;};
export function emptyState(){return {version:2,assets:seedState().assets.map(a=>({...a,photo:'/'+a.photo})),drivers:[],dispatches:[],transactions:[],members:[],audit:[],commands:{}};}
export function findActor(state,identity){
 if(!identity?.userId||!identity?.email)throw new AppError('Sign in with your ChatGPT account to continue.',401);
 const m=state.members.find(m=>m.userId===identity.userId);
 if(!m||!m.active)throw new AppError('Your account has not been added, or access has been paused. Ask the administrator to add your sign-in email.',403);
 return m;
}
// Only the configured owner may initialise. Invitations bind verified email to a stable site user ID once.
export function bindIdentity(state,identity,ownerEmail){
 if(!identity?.userId||!identity?.email)throw new AppError('Sign in to continue.',401);
 let m=state.members.find(m=>m.userId===identity.userId);
 if(m){if(!m.active)throw new AppError('Your access is paused.',403);return false;}
 const email=identity.email.trim().toLowerCase();
 if(!state.members.some(m=>m.owner)&&ownerEmail&&email===ownerEmail.trim().toLowerCase()){
  state.members.push({id:id('member'),userId:identity.userId,email,name:'Shaun',role:'admin',owner:true,active:true,createdAt:new Date().toISOString()});return true;
 }
 if(!state.members.length)throw new AppError('This account is not the workspace owner.',403);
 m=state.members.find(m=>m.email===email&&m.active&&m.loginMethod!=='password');
 if(!m)throw new AppError('Ask the administrator to add your sign-in email to Tide.',403);
 if(m.userId&&m.userId!==identity.userId)throw new AppError('This invitation is already linked to another account.',403);
 m.userId=identity.userId;return true;
}
export function publicState(state,actor){
 const members=actor.role==='admin'?state.members.map(({userId,...m})=>({...m,joined:!!userId})):[{id:actor.id,name:actor.name,role:actor.role,email:actor.email,driverId:actor.driverId,active:actor.active}];
 return {version:2,assets:state.assets,drivers:state.drivers.filter(d=>actor.role==='admin'||d.id===actor.driverId),dispatches:state.dispatches.filter(d=>actor.role==='admin'||d.driverId===actor.driverId),transactions:state.transactions.filter(t=>actor.role==='admin'||t.driverId===actor.driverId),members,audit:actor.role==='admin'?state.audit:[]};
}
function admin(actor){if(actor.role!=='admin')throw new AppError('Administrator access is required.',403);}
function driver(actor,p){if(actor.role!=='driver'||!actor.driverId)throw new AppError('Sign in with a driver account to confirm a collection or return.',403);if(p.driverId&&p.driverId!==actor.driverId)throw new AppError('You can only record your own movements.',403);return actor.driverId;}
function assetInput(p,old){
 const photo=required(p.photo,'Photo',300);
 if(!/^\/api\/photos\/[a-f0-9-]+$/.test(photo)&&!(old&&photo===old.photo))throw new AppError('Upload an asset photo first.');
 const dimensions=Array.isArray(p.dimensions)?p.dimensions.slice(0,3).map(v=>v==null||v===''?null:Number(v)):[];
 if(dimensions.some(v=>v!==null&&(!Number.isFinite(v)||v<=0||v>100000)))throw new AppError('Dimensions must be positive millimetres.');
 const load=p.load==null||p.load===''?null:Number(p.load);
 if(load!==null&&(!Number.isFinite(load)||load<=0||load>100000))throw new AppError('Recommended load must be a positive number.');
 return {name:required(p.name,'Asset name'),photo,material:optional(p.material,40),variant:optional(p.variant,120),dimensions,load};
}
export function applyCommand(state,identity,command){
 const actor=findActor(state,identity);
 if(!command||typeof command.type!=='string'||typeof command.id!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(command.id))throw new AppError('Invalid request. Refresh and try again.');
 const fingerprint=JSON.stringify({type:command.type,payload:command.payload||{}});
 const previous=state.commands[command.id];
 if(previous){if(previous.actorId!==actor.id||previous.fingerprint!==fingerprint)throw new AppError('This request ID has already been used.',409);return previous.result;}
 const p=command.payload||{};let result;const now=new Date().toISOString();
 switch(command.type){
  case 'saveAsset': {admin(actor);const old=p.id?state.assets.find(a=>a.id===p.id):null;if(p.id&&!old)throw new AppError('Asset not found.',404);const values=assetInput(p,old);if(old){if(old.photo!==values.photo){old.sample=false;delete old.source;delete old.sourceName;}Object.assign(old,values);result=old;}else{result={id:id('asset'),...values,active:true,sample:false};state.assets.push(result);}break;}
  case 'archiveAsset': {admin(actor);const a=state.assets.find(a=>a.id===p.id);if(!a)throw new AppError('Asset not found.',404);a.active=!a.active;result=a;break;}
  case 'addMember': {admin(actor);if(p.role!=='driver'&&p.role!=='admin')throw new AppError('Choose a role.');if(p.role==='admin'&&!actor.owner)throw new AppError('Only the owner can add an administrator.',403);const email=emailAddress(p.email);if(state.members.some(m=>m.email===email))throw new AppError('That email is already on the roster.');const name=required(p.name,'Name');result={id:id('member'),name,email,role:p.role,active:true,createdAt:now};if(p.role==='driver'){const d={id:id('driver'),name,carrier:optional(p.carrier,100),vehicle:optional(p.vehicle,60),active:true};state.drivers.push(d);result.driverId=d.id;}state.members.push(result);break;}
  case 'toggleMember': {admin(actor);const m=state.members.find(m=>m.id===p.id);if(!m)throw new AppError('Account not found.',404);if(m.owner||m.id===actor.id)throw new AppError('The owner and your own account cannot be paused.');if(m.role==='admin'&&!actor.owner)throw new AppError('Only the owner can manage administrators.',403);m.active=!m.active;const d=state.drivers.find(d=>d.id===m.driverId);if(d)d.active=m.active;if(m.active)delete m.pendingApproval;result=m;break;}
  case 'createDispatch': admin(actor);result=createDispatch(state,{...p,reference:required(p.reference,'Reference',100),notes:optional(p.notes)});break;
  case 'cancelDispatch': {admin(actor);const d=state.dispatches.find(d=>d.id===p.id);if(!d||d.status!=='pending')throw new AppError('Only an unconfirmed dispatch can be cancelled.');d.status='cancelled';d.cancelledAt=now;result=d;break;}
  case 'collection': {const driverId=driver(actor,p);if(!p.dispatchId&&Object.keys(p.lines||{}).some(a=>!state.assets.find(x=>x.id===a)?.active))throw new AppError('Archived assets cannot be collected manually.');result=confirmCollection(state,{...p,driverId,reason:optional(p.reason)});result.recordedBy=actor.id;break;}
  case 'return': result=submitReturn(state,{...p,driverId:driver(actor,p),notes:optional(p.notes)});result.recordedBy=actor.id;break;
  case 'receiveReturn': admin(actor);result=receiveReturn(state,p.id);result.receivedBy=actor.id;break;
  case 'reviewDifference': admin(actor);result=reviewDifference(state,p.id);result.reviewedBy=actor.id;break;
  default: throw new AppError('Unknown action.');
 }
 state.audit.unshift({id:id('audit'),actorId:actor.id,actorName:actor.name,action:command.type,reference:result?.reference||result?.name||result?.id,at:now});
 const safeResult=JSON.parse(JSON.stringify(result));delete safeResult.userId;
 state.commands[command.id]={actorId:actor.id,fingerprint,result:safeResult};return safeResult;
}
export function validatePhoto(bytes,type){
 if(bytes.byteLength===0||bytes.byteLength>MAX_PHOTO_BYTES)throw new AppError('Photo must be 1 MB (1,000,000 bytes) or smaller.',413);
 const u=new Uint8Array(bytes);
 const jpeg=u[0]===255&&u[1]===216&&u[2]===255;
 const png=[137,80,78,71,13,10,26,10].every((x,i)=>u[i]===x);
 const webp=String.fromCharCode(...u.slice(0,4))==='RIFF'&&String.fromCharCode(...u.slice(8,12))==='WEBP';
 if(!((type==='image/jpeg'&&jpeg)||(type==='image/png'&&png)||(type==='image/webp'&&webp)))throw new AppError('Use a JPEG, PNG or WebP photo.');
}
