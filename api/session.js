import { checkLogin, createPassword, endedCookie, loginState, sessionCookie } from '../lib/auth.js';
import { fromThisSite, guard, json, readJson } from '../lib/http.js';
import { getStore } from '../lib/store.js';

const limited = (handler) =>
  guard(async (request) => {
    if (!fromThisSite(request)) return json({ message: 'Please use the admin page.' }, 403);
    const ip = request.headers.get('x-real-ip') ?? 'local';
    if (!(await getStore().allowTry(ip))) return json({ message: 'Too many tries. Please wait 15 minutes.' }, 429);
    const refused = await handler((await readJson(request)) ?? {});
    if (refused) return refused;
    await getStore().clearTries(ip);
    return json({ ok: true }, 200, { 'set-cookie': await sessionCookie() });
  });

/** Which form to show: create password, or sign in. */
export const GET = guard(async () => json(await loginState()));

/** Sign in. */
export const POST = limited(async (body) => ((await checkLogin(body)) ? null : json({ message: 'Wrong email or password.' }, 401)));

/** First sign-in: create the password. */
export const PUT = limited(async (body) => {
  const message = await createPassword(body);
  return message ? json({ message }, 400) : null;
});

/** Sign out. */
export const DELETE = guard(async (request) => {
  if (!fromThisSite(request)) return json({ message: 'Not allowed.' }, 403);
  return json({ ok: true }, 200, { 'set-cookie': endedCookie() });
});
