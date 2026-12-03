import { env } from 'cloudflare:workers';
import { session, noCache, failure } from '../../../../lib/store';
import { AppError } from '../../../../lib/domain.mjs';
export const dynamic='force-dynamic';
export async function GET(_:Request,{params}:{params:Promise<{key:string}>}){try{await session();const {key}=await params;if(!/^[a-f0-9-]{36}$/.test(key))throw new AppError('Photo not found.',404);const obj=await env.DB.prepare('SELECT content_type, content FROM asset_photos WHERE id = ?').bind(key).first<{content_type:string,content:number[]}>();if(!obj)throw new AppError('Photo not found.',404);return new Response(Uint8Array.from(obj.content),{headers:{...noCache,'Content-Type':obj.content_type,'Content-Disposition':'inline'}});}catch(e){return failure(e);}}
