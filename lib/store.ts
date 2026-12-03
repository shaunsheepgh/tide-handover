import { headers } from 'next/headers';
import { readSessionCookie } from './account-auth';
import { env } from 'cloudflare:workers';
import { AppError, emptyState, findActor, applyCommand, publicState } from './domain.mjs';
export const noCache={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
function database(){if(!env.DB)throw new AppError('The shared database is not available yet.',503);return env.DB;}
export async function loadRow(){const db=database();let row=await db.prepare('SELECT revision, payload FROM workspaces WHERE id = ?').bind('main').first<{revision:number,payload:string}>();if(!row){await db.prepare('INSERT OR IGNORE INTO workspaces (id,revision,payload) VALUES (?,0,?)').bind('main',JSON.stringify(emptyState())).run();row=await db.prepare('SELECT revision, payload FROM workspaces WHERE id = ?').bind('main').first<{revision:number,payload:string}>();}return {revision:row!.revision,state:JSON.parse(row!.payload)};}
export async function updateState(fn:(s:any)=>any){for(let n=0;n<6;n++){const {revision,state}=await loadRow();const result=fn(state);const written=await database().prepare('UPDATE workspaces SET payload = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(JSON.stringify(state),'main',revision).run();if(written.meta.changes===1)return {result,state,revision:revision+1};}throw new AppError('Another update arrived at the same time. Please try again.',409);}
export async function session() {
  const accountId = await readSessionCookie((await headers()).get('cookie'));
  if (!accountId) throw new AppError('Sign in to continue.', 401);
  const row = await loadRow();
  const member = row.state.members.find((entry:any) => entry.userId === accountId && entry.loginMethod === 'password');
  if (!member) throw new AppError('Sign in to continue.', 401);
  const identity = {userId:accountId, email:member.email};
  return {identity, actor:findActor(row.state,identity), ...row};
}
export async function runCommand(command:any){const {identity}=await session();const out=await updateState(s=>applyCommand(s,identity,command));const actor=findActor(out.state,identity);return {result:out.result,state:publicState(out.state,actor),revision:out.revision};}
export function failure(error:any){const status=error instanceof AppError?error.status:400;return Response.json({error:status>=500?'The shared service is unavailable. Please try again.':error.message||'Unable to complete this action.'},{status,headers:noCache});}
export function sameOrigin(request:Request){const origin=request.headers.get('origin');const site=new URL(request.url).origin;if(origin&&origin!==site)throw new AppError('Open Tide directly to make changes.',403);if(request.headers.get('sec-fetch-site')==='cross-site')throw new AppError('Open Tide directly to make changes.',403);}
export async function boundedBody(request:Request,limit:number){const reader=request.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let length=0;while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw new AppError('The upload is too large.',413);}chunks.push(value);}const out=new Uint8Array(length);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;}
