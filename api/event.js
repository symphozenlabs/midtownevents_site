import { isSignedIn } from '../lib/auth.js';
import { checkEvent } from '../lib/event.js';
import { fromThisSite, guard, json, readJson } from '../lib/http.js';
import { getStore } from '../lib/store.js';

export const GET = guard(async (request) => {
  if (!(await isSignedIn(request))) return json({ message: 'Please sign in.' }, 401);
  return json({ event: await getStore().getEvent() });
});

export const PUT = guard(async (request) => {
  if (!(await isSignedIn(request))) return json({ message: 'You have been signed out. Please sign in again.' }, 401);
  if (!fromThisSite(request)) return json({ message: 'Not allowed.' }, 403);
  const { event, errors } = checkEvent(await readJson(request));
  if (errors) return json({ message: 'Please fix the highlighted fields.', errors }, 422);
  await getStore().saveEvent(event);
  return json({ event });
});
