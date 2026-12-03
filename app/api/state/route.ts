import { session, noCache, failure } from '../../../lib/store';
import { publicState } from '../../../lib/domain.mjs';
export const dynamic='force-dynamic';
export async function GET(){try{const s=await session();return Response.json({state:publicState(s.state,s.actor),revision:s.revision,me:{id:s.actor.id,name:s.actor.name,email:s.identity.email,role:s.actor.role,driverId:s.actor.driverId,owner:!!s.actor.owner,loginMethod:s.actor.loginMethod}},{headers:noCache});}catch(e){return failure(e);}}
