import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getStore } from './store.js';

const scryptAsync = promisify(scrypt);
const ADMIN_EMAIL = 'admin@midtownevents.in';
const COOKIE = 'midtown_admin';
const HOURS = 8;
const MIN_PASSWORD = 10;
const MIN_CODE = 12;

const digest = (text) => createHash('sha256').update(text).digest('hex');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const isAdmin = (email) => typeof email === 'string' && email.trim().toLowerCase() === ADMIN_EMAIL;

/**
 * What the admin page should ask for:
 *  - setup: no password yet, or SETUP_CODE has been changed to reset it. Each code works once.
 *  - signin: the password exists.
 *  - blocked: live site without a usable SETUP_CODE. Without it, any visitor could claim the login.
 */
export async function loginState() {
  const login = await getStore().getLogin();
  const code = process.env.SETUP_CODE?.trim() ?? '';
  if (code.length >= MIN_CODE && login?.usedCode !== digest(code)) return { state: 'setup', needsCode: true };
  if (login) return { state: 'signin' };
  return process.env.VERCEL || code ? { state: 'blocked' } : { state: 'setup', needsCode: false };
}

/** Creates the password. Returns a message if it was refused, otherwise null. */
export async function createPassword({ email, password, code } = {}) {
  const { state, needsCode } = await loginState();
  if (state === 'blocked') return 'This login is not set up yet.';
  if (state !== 'setup') return 'The password is already set. Reload the page to sign in.';
  const expected = needsCode ? digest(process.env.SETUP_CODE.trim()) : '';
  const codeOk = !needsCode || (typeof code === 'string' && same(digest(code.trim()), expected));
  if (!isAdmin(email) || !codeOk) return needsCode ? 'Wrong email or setup code.' : 'Wrong email.';
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200)
    return `Use at least ${MIN_PASSWORD} characters for the password.`;

  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  // A new session secret signs out anyone using the old password.
  const created = await getStore().createLogin({
    passwordHash: `${salt.toString('hex')}:${key.toString('hex')}`,
    sessionSecret: randomBytes(32).toString('hex'),
    usedCode: expected
  });
  return created ? null : 'The password is already set. Reload the page to sign in.';
}

export async function checkLogin({ email, password } = {}) {
  const login = await getStore().getLogin();
  if (!login || typeof password !== 'string' || password.length > 200) return false;
  const [salt, key] = login.passwordHash.split(':');
  const given = await scryptAsync(password, Buffer.from(salt, 'hex'), 64);
  return same(given.toString('hex'), key) && isAdmin(email);
}

const sign = (value, secret) => createHmac('sha256', secret).update(value).digest('hex');

const cookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.VERCEL ? '; Secure' : ''}`;

export async function sessionCookie() {
  const { sessionSecret } = await getStore().getLogin();
  const expires = String(Date.now() + HOURS * 3600e3);
  return cookie(`${expires}.${sign(expires, sessionSecret)}`, HOURS * 3600);
}

export const endedCookie = () => cookie('', 0);

export async function isSignedIn(request) {
  const match = (request.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`));
  if (!match || Number(match[1]) <= Date.now()) return false;
  const login = await getStore().getLogin();
  return Boolean(login && same(match[2], sign(match[1], login.sessionSecret)));
}
