import { session, noCache, failure } from '../../../lib/store';
import { publicState } from '../../../lib/domain.mjs';
import { buildWorkbook } from '../../../lib/xlsx.mjs';
import { dayKey } from '../../../lib/core.mjs';
export const dynamic='force-dynamic';
export async function GET(){try{const {state,actor}=await session();const bytes=buildWorkbook(publicState(state,actor));return new Response(bytes as unknown as BodyInit,{headers:{...noCache,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="Tide-${dayKey()}.xlsx"`}});}catch(e){return failure(e);}}
