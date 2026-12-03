import { env } from 'cloudflare:workers';
import { session, noCache, failure, sameOrigin, boundedBody } from '../../../lib/store';
import { AppError, MAX_PHOTO_BYTES, validatePhoto } from '../../../lib/domain.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{sameOrigin(request);const {actor}=await session();if(actor.role!=='admin')throw new AppError('Administrator access is required.',403);const type=request.headers.get('content-type')?.split(';')[0]||'';if(Number(request.headers.get('content-length'))>MAX_PHOTO_BYTES)throw new AppError('Photo must be 1 MB or smaller.',413);const bytes=await boundedBody(request,MAX_PHOTO_BYTES);validatePhoto(bytes,type);const key=crypto.randomUUID();await env.DB.prepare('INSERT INTO asset_photos (id,content_type,content) VALUES (?,?,?)').bind(key,type,bytes).run();return Response.json({photo:'/api/photos/'+key,bytes:bytes.byteLength},{headers:noCache});}catch(e){return failure(e);}}
