import { env } from 'cloudflare:workers';
import { AppError, createPasswordAccount, findActor } from '../../../lib/domain.mjs';
import { boundedBody, failure, loadRow, noCache, sameOrigin, session, updateState } from '../../../lib/store';
import { clearSessionCookie, createSessionCookie, equalDigest, limitAuth, passwordHash } from '../../../lib/account-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 4096)));
    const action = data.action;
    if (action === 'logout') {
      return Response.json({ok:true}, {headers:{...noCache, 'Set-Cookie':clearSessionCookie}});
    }
    if (!['signup','login','setup','addAdmin'].includes(action)) throw new AppError('Choose a valid account action.');
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Enter a valid email.');
    if (!password || password.length > 128) throw new AppError('Enter a password of up to 128 characters.');
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    await limitAuth(action + ':ip:' + ip, action === 'login' ? 60 : 12);
    await limitAuth(action + ':email:' + email, 10);

    if (action === 'login') {
      const {state} = await loadRow();
      const member = state.members.find((entry:any) => entry.email === email && entry.loginMethod === 'password');
      const credential = member && state.driverCredentials?.[member.userId];
      const digest = await passwordHash(password, credential?.salt || 'tide-missing-account');
      if (!credential || !equalDigest(digest, credential.digest)) throw new AppError('Email or password is incorrect.',401);
      if (!member.active) throw new AppError(member.pendingApproval ? 'Your signup is waiting for administrator approval.' : 'Your account has been paused.',403);
      return Response.json({ok:true}, {headers:{...noCache, 'Set-Cookie':await createSessionCookie(member.userId)}});
    }

    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!name || name.length > 120) throw new AppError('Enter a name of up to 120 characters.');
    if (password.length < 10) throw new AppError('Use at least 10 characters for the password.');
    const ownerEmail = env.TIDE_OWNER_EMAIL?.trim().toLowerCase();

    if (action === 'setup') {
      const token = typeof data.setupCode === 'string' ? data.setupCode : '';
      if (!env.TIDE_SETUP_TOKEN || env.TIDE_SETUP_TOKEN.length < 32 || email !== ownerEmail || !equalDigest(token, env.TIDE_SETUP_TOKEN)) {
        throw new AppError('The owner email or setup code is incorrect.',403);
      }
    }
    if (action === 'signup' && email === ownerEmail) throw new AppError('Use the administrator setup or sign-in page for this email.',409);
    const requester = action === 'addAdmin' ? (await session()).identity : null;
    const salt = crypto.randomUUID();
    const credentials = {salt,digest:await passwordHash(password,salt)};
    await updateState(state => {
      if (action === 'signup' && !state.members.some((member:any) => member.owner)) {
        throw new AppError('Driver signup opens after the owner sets up Tide.',403);
      }
      if (requester && !findActor(state,requester).owner) throw new AppError('Only the owner can add administrators.',403);
      createPasswordAccount(state,{name,email,role:action==='signup'?'driver':'admin',credentials,owner:action==='setup'});
    });
    return Response.json({ok:true}, {status:201, headers:noCache});
  } catch (error) {
    return failure(error);
  }
}
