import assert from 'node:assert/strict';
import test from 'node:test';
import { checkEvent, firstEvent } from '../lib/event.js';
import { dateText, eventSection, isShowing, timeText } from '../public/event-view.js';

const on = (startDate, endDate) => ({ ...firstEvent, startDate, endDate });

test('dates and times read naturally', () => {
  assert.equal(dateText(firstEvent), '29 & 30 January');
  assert.equal(timeText(firstEvent), 'Friday and Saturday, 11 am to 9 pm');
  assert.equal(dateText(on('2027-03-05', '2027-03-05')), '5 March');
  assert.equal(dateText(on('2027-03-05', '2027-03-07')), '5–7 March');
  assert.equal(dateText(on('2027-01-31', '2027-02-01')), '31 January & 1 February');
  assert.equal(timeText({ ...on('2027-03-05', '2027-03-07'), opens: '00:30', closes: '12:00' }), 'Friday to Sunday, 12.30 am to 12 pm');
});

test('the event comes off at closing time, India time', () => {
  assert.equal(isShowing(firstEvent, Date.parse('2027-01-30T15:29:00Z')), true);
  assert.equal(isShowing(firstEvent, Date.parse('2027-01-30T15:31:00Z')), false);
  assert.equal(isShowing({ ...firstEvent, visible: false }, 0), false);
});

test('bad input is refused and unknown fields are dropped', () => {
  assert.equal(checkEvent(firstEvent).errors, null);
  assert.equal(checkEvent({ ...firstEvent, phone: '+91 80722 04909' }).event.phone, '8072204909');
  assert.deepEqual(Object.keys(checkEvent({ ...firstEvent, extra: 1 }).event), Object.keys(firstEvent));
  assert.deepEqual(Object.keys(checkEvent(null).errors).sort(), ['button', 'closes', 'endDate', 'name', 'opens', 'phone', 'startDate', 'venue']);
  assert.ok(checkEvent(on('2027-02-30', '2027-03-01')).errors.startDate);
  assert.ok(checkEvent(on('2027-03-02', '2027-03-01')).errors.endDate);
});

test('typed text cannot become HTML', () => {
  assert.ok(!eventSection({ ...firstEvent, name: '<script>x</script>' }).includes('<script>'));
});
