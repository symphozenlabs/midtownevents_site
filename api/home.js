import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { escapeHtml, eventSection, isShowing, phoneText } from '../public/event-view.js';
import { getStore } from '../lib/store.js';

export async function GET() {
  const template = await readFile(join(process.cwd(), 'src/home.html'), 'utf8');

  // If the database can't be reached, the rest of the site still loads, without the event.
  let event = null;
  try {
    event = await getStore().getEvent();
  } catch (error) {
    console.error('Event could not be loaded', error);
  }

  const showing = isShowing(event);
  const slots = {
    event: showing ? eventSection(event) : '',
    eventButton: showing ? `<a class="btn line" href="#event">${escapeHtml(event.button)}</a>` : '',
    eventContact: showing
      ? `<div><dt>${escapeHtml(event.button)}</dt><dd><a href="tel:+91${event.phone}">+91 ${phoneText(event.phone)}</a></dd></div>`
      : ''
  };
  const html = template.replace(/<!-- slot:(\w+) -->/g, (_, name) => slots[name]);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
}
