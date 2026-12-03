import { runCommand, noCache, failure, sameOrigin, boundedBody } from '../../../lib/store';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{sameOrigin(request);const bytes=await boundedBody(request,100000);const data=JSON.parse(new TextDecoder().decode(bytes));return Response.json(await runCommand(data),{headers:noCache});}catch(e){return failure(e);}}
