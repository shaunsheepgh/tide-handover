import { env } from 'cloudflare:workers';
import { AppError } from '../../../lib/domain.mjs';
import { boundedBody, failure, loadRow, noCache, sameOrigin, updateState } from '../../../lib/store';
import { clearDriverCookie, createDriverCookie, equalDigest, limitAuth, passwordHash } from '../../../lib/driver-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 4096)));
    if (data.action === 'logout') {
      return Response.json({ok:true}, {headers:{...noCache, 'Set-Cookie':clearDriverCookie}});
    }
    if (data.action !== 'signup' && data.action !== 'login') throw new AppError('Choose sign in or create account.');
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Enter a valid email.');
    if (!password || password.length > 128) throw new AppError('Enter your password (up to 128 characters).');
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    await limitAuth(data.action + ':ip:' + ip, data.action === 'signup' ? 12 : 60);
    await limitAuth(data.action + ':email:' + email, 10);

    if (data.action === 'signup') {
      const name = typeof data.name === 'string' ? data.name.trim() : '';
      if (!name || name.length > 120) throw new AppError('Enter your name (up to 120 characters).');
      if (password.length < 10) throw new AppError('Use at least 10 characters for your password.');
      const salt = crypto.randomUUID();
      const digest = await passwordHash(password, salt);
      await updateState(state => {
        if (email === env.TIDE_OWNER_EMAIL?.trim().toLowerCase() || state.members.some((m:any) => m.email === email)) {
          throw new AppError('This email cannot be registered here. Try signing in or ask your administrator.',409);
        }
        const userId = 'local-' + crypto.randomUUID();
        const driverId = 'driver-' + crypto.randomUUID();
        state.driverCredentials ??= {};
        state.driverCredentials[userId] = {salt, digest};
        state.members.push({
          id:'member-' + crypto.randomUUID(), userId, driverId, email, name,
          role:'driver', active:false, pendingApproval:true, loginMethod:'password', createdAt:new Date().toISOString(),
        });
        state.drivers.push({id:driverId, name, carrier:'', vehicle:'', active:false});
      });
      return Response.json({ok:true}, {status:201, headers:noCache});
    }

    const {state} = await loadRow();
    const member = state.members.find((m:any) => m.email === email && m.loginMethod === 'password');
    const credential = member && state.driverCredentials?.[member.userId];
    const digest = await passwordHash(password, credential?.salt || 'tide-missing-account');
    if (!credential || !equalDigest(digest, credential.digest)) throw new AppError('Email or password is incorrect.',401);
    if (!member.active) throw new AppError(member.pendingApproval ? 'Your signup is waiting for the administrator to approve it.' : 'Your account has been paused.',403);
    return Response.json({ok:true}, {headers:{...noCache, 'Set-Cookie':await createDriverCookie(member.userId)}});
  } catch (error) { return failure(error); }
}
