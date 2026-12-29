// Turns the saved event into the wording and HTML on the home page.
// The server and the admin preview both use this file, so they always match.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const parts = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], weekday: DAYS[d.getUTCDay()], time: d.getTime() };
};

const daysBetween = (event) => (parts(event.endDate).time - parts(event.startDate).time) / 864e5;

/** "29 & 30 January", "29–31 January", "31 January & 1 February" */
export function dateText(event) {
  const a = parts(event.startDate);
  const b = parts(event.endDate);
  const gap = daysBetween(event);
  if (gap === 0) return `${a.day} ${a.month}`;
  if (a.month === b.month) return `${a.day}${gap === 1 ? ' & ' : '–'}${b.day} ${b.month}`;
  return `${a.day} ${a.month}${gap === 1 ? ' & ' : ' – '}${b.day} ${b.month}`;
}

const clock = (time) => {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}${m ? `.${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

/** "Friday and Saturday, 11 am to 9 pm" */
export function timeText(event) {
  const a = parts(event.startDate).weekday;
  const b = parts(event.endDate).weekday;
  const gap = daysBetween(event);
  const days = gap === 0 ? a : `${a} ${gap === 1 ? 'and' : 'to'} ${b}`;
  return `${days}, ${clock(event.opens)} to ${clock(event.closes)}`;
}

/** "80722 04909" */
export const phoneText = (phone) => `${phone.slice(0, 5)} ${phone.slice(5)}`;

/** Times are Indian Standard Time. */
export const hasEnded = (event, now = Date.now()) => now > Date.parse(`${event.endDate}T${event.closes}:00+05:30`);

export const isShowing = (event, now) => Boolean(event && event.visible && !hasEnded(event, now));

export function eventSection(event) {
  const e = escapeHtml;
  return `<section class="carnival" id="event">
    <div class="wrap">
      <h2>${e(event.name)}</h2>
      <p class="date">${e(dateText(event))}</p>
      <div class="detail">
        <p>${e(timeText(event))}<br>${e(event.venue)}</p>
        ${event.message ? `<p>${e(event.message)}</p>` : ''}
        <a class="btn dark" href="tel:+91${e(event.phone)}">${e(event.button)}: ${e(phoneText(event.phone))}</a>
      </div>
    </div>
  </section>`;
}
