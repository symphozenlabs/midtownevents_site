// The event shown until the admin saves one.
export const firstEvent = {
  visible: true,
  name: 'Midtown Carnival 2027',
  startDate: '2027-01-29',
  endDate: '2027-01-30',
  opens: '11:00',
  closes: '21:00',
  venue: 'Hotel Cenneys Gateway, Salem',
  message: 'Stall bookings are open. Bring your brand and meet the city’s shoppers in person.',
  button: 'Book a stall',
  phone: '8072204909'
};

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Checks what the admin sent. Only the fields listed here are ever kept. */
export function checkEvent(input) {
  const errors = {};
  const source = input && typeof input === 'object' ? input : {};
  const text = (key, label, max, required = true) => {
    const value = typeof source[key] === 'string' ? source[key].trim().replace(/\s+/g, ' ') : '';
    if (required && !value) errors[key] = `Enter the ${label}.`;
    else if (value.length > max) errors[key] = `Keep the ${label} under ${max} characters.`;
    return value;
  };

  const event = {
    visible: source.visible === true,
    name: text('name', 'event name', 60),
    startDate: String(source.startDate ?? ''),
    endDate: String(source.endDate ?? ''),
    opens: String(source.opens ?? ''),
    closes: String(source.closes ?? ''),
    venue: text('venue', 'venue', 100),
    message: text('message', 'message', 200, false),
    button: text('button', 'button text', 30),
    phone: String(source.phone ?? '').replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '')
  };

  if (!isDate(event.startDate)) errors.startDate = 'Choose the first day.';
  if (!isDate(event.endDate)) errors.endDate = 'Choose the last day.';
  else if (!errors.startDate && event.endDate < event.startDate) errors.endDate = 'The last day can’t be before the first day.';
  if (!isTime(event.opens)) errors.opens = 'Choose the opening time.';
  if (!isTime(event.closes)) errors.closes = 'Choose the closing time.';
  else if (!errors.opens && event.closes <= event.opens) errors.closes = 'Closing time must be after opening time.';
  if (!/^[6-9]\d{9}$/.test(event.phone)) errors.phone = 'Enter a 10-digit mobile number.';

  return { event, errors: Object.keys(errors).length ? errors : null };
}
