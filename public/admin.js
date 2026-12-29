import { eventSection, hasEnded } from '/event-view.js';

const $ = (id) => document.getElementById(id);
const login = $('login');
const editor = $('editor');
const form = $('event-form');
let saved = null;
let setup = false;

async function call(path, method = 'GET', body) {
  try {
    const response = await fetch(path, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, ...(await response.json()) };
  } catch {
    return { status: 0, message: 'No connection. Check your internet and try again.' };
  }
}

function note(where, text, bad = false) {
  const el = where.querySelector('.note');
  el.textContent = text;
  el.classList.toggle('bad', bad);
}

function values() {
  const data = Object.fromEntries(new FormData(form));
  return { ...data, visible: form.elements.visible.checked };
}
const changed = () => saved && Object.keys(saved).some((key) => String(saved[key]) !== String(values()[key]));

function preview() {
  const event = values();
  const complete = event.startDate && event.endDate >= event.startDate && event.opens && event.closes;
  if (!complete) return;
  $('preview').innerHTML = eventSection({ ...event, phone: event.phone.replace(/\D/g, '').slice(-10) });
  $('preview').classList.toggle('off', !event.visible);
}

function showStatus() {
  $('status').textContent = !saved.visible
    ? 'Not on the website now: it is switched off.'
    : hasEnded(saved)
      ? 'Not on the website now: this event is over. Enter the next one below.'
      : 'On the website now. It comes off by itself when the event ends.';
}

function showErrors(errors = {}) {
  form.querySelectorAll('.error').forEach((el) => el.remove());
  for (const field of form.elements) {
    if (!field.name) continue;
    const message = errors[field.name];
    field.toggleAttribute('aria-invalid', false);
    field.removeAttribute('aria-describedby');
    if (!message) continue;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', `${field.name}-error`);
    const el = Object.assign(document.createElement('span'), { className: 'error', id: `${field.name}-error`, textContent: message });
    field.after(el);
  }
  form.querySelector('[aria-invalid=true]')?.focus();
}

function fill(event) {
  for (const [key, value] of Object.entries(event)) {
    const field = form.elements[key];
    if (key === 'visible') field.checked = value;
    else field.value = value;
  }
  saved = event;
  showStatus();
  preview();
}

// First visit asks for a new password; after that, a normal sign-in.
async function showLogin() {
  const { state, needsCode, message } = await call('/api/session');
  setup = state === 'setup';
  $('intro').hidden = $('repeat').hidden = !setup;
  $('code').hidden = !(setup && needsCode);
  login.querySelector('h1').textContent = setup ? 'Create your password' : 'Admin sign in';
  login.querySelector('button').textContent = setup ? 'Create password' : 'Sign in';
  login.elements.password.autocomplete = setup ? 'new-password' : 'current-password';
  if (state === 'blocked') note(login, 'This login is not set up yet. Add SETUP_CODE in Vercel and redeploy.', true);
  else if (!state) note(login, message, true);
  login.elements.email.focus();
}

async function open() {
  const result = await call('/api/event');
  const signedIn = result.status === 200;
  login.hidden = signedIn;
  editor.hidden = $('signout').hidden = !signedIn;
  if (signedIn) fill(result.event);
  else {
    if (result.status !== 401) note(login, result.message, true);
    await showLogin();
  }
}

login.addEventListener('submit', async (e) => {
  e.preventDefault();
  const { email, password, repeat, code } = Object.fromEntries(new FormData(login));
  if (setup && password !== repeat) return note(login, 'The two passwords don’t match.', true);
  const button = login.querySelector('button');
  button.disabled = true;
  note(login, '');
  const result = await call('/api/session', setup ? 'PUT' : 'POST', { email, password, code });
  button.disabled = false;
  if (result.status !== 200) return note(login, result.message, true);
  login.reset();
  await open();
});

form.addEventListener('input', () => {
  note(form, changed() ? 'Changes not saved yet' : '');
  preview();
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  const result = await call('/api/event', 'PUT', values());
  button.disabled = false;
  showErrors(result.errors);
  if (result.status !== 200) return note(form, result.message, true);
  fill(result.event);
  note(form, 'Saved');
});

$('signout').addEventListener('click', async () => {
  if (changed() && !confirm('Sign out without saving your changes?')) return;
  const result = await call('/api/session', 'DELETE');
  if (result.status !== 200) return note(form, result.message, true);
  saved = null;
  location.reload();
});

addEventListener('beforeunload', (e) => {
  if (changed()) e.preventDefault();
});

open();
