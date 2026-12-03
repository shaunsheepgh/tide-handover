import QRCode from 'qrcode';
import { session, noCache, failure } from '../../../lib/store';
import { AppError } from '../../../lib/domain.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {state,actor}=await session();const url=new URL(request.url);const id=url.searchParams.get('id')||actor.id;const member=state.members.find((m:any)=>m.id===id);if(!member||!member.active)throw new AppError('Active account not found.',404);if(actor.role!=='admin'&&id!==actor.id)throw new AppError('You can only view your own QR code.',403);const target=new URL('/',url.origin);target.searchParams.set('account',id);const svg=await QRCode.toString(target.href,{type:'svg',errorCorrectionLevel:'M',margin:3,width:280});return new Response(svg,{headers:{...noCache,'Content-Type':'image/svg+xml','Content-Disposition':`inline; filename="Tide-QR.svg"`}});}catch(e){return failure(e);}}
