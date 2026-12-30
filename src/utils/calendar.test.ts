import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleCalendarUrl,
  buildIcsCalendarContent,
  formatIcsUtcDate,
} from './calendar.ts';

const SAMPLE_EVENT = {
  title: 'Mis 15 Años — Milena Aylen Aguilar',
  description: '¡Te invito a festejar mis 15 años! Vestimenta: Sport elegante.',
  location: 'La Dominga Salón de Fiestas, San Isidro, Catamarca',
  startIso: '2027-01-16T22:00:00-03:00',
  endIso: '2027-01-17T05:00:00-03:00',
  timezone: 'America/Argentina/Catamarca',
};

test('formatIcsUtcDate converts Argentina -03:00 local time to UTC accurately', () => {
  assert.equal(formatIcsUtcDate('2027-01-16T22:00:00-03:00'), '20270117T010000Z');
  assert.equal(formatIcsUtcDate('2027-01-17T05:00:00-03:00'), '20270117T080000Z');
});

test('buildGoogleCalendarUrl builds valid Google Calendar template link', () => {
  const url = buildGoogleCalendarUrl(SAMPLE_EVENT);
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://calendar.google.com');
  assert.equal(parsed.searchParams.get('action'), 'TEMPLATE');
  assert.equal(parsed.searchParams.get('dates'), '20270117T010000Z/20270117T080000Z');
  assert.equal(parsed.searchParams.get('text'), SAMPLE_EVENT.title);
  assert.equal(parsed.searchParams.get('location'), SAMPLE_EVENT.location);
  assert.equal(parsed.searchParams.get('ctz'), 'America/Argentina/Catamarca');
});

test('buildIcsCalendarContent outputs CRLF RFC 5545 VCALENDAR with alarm and escaped commas', () => {
  const ics = buildIcsCalendarContent(SAMPLE_EVENT);
  assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20270117T010000Z\r\n'));
  assert.ok(ics.includes('DTEND:20270117T080000Z\r\n'));
  assert.ok(ics.includes('LOCATION:La Dominga Salón de Fiestas\\, San Isidro\\, Catamarca\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\nTRIGGER:-P1D\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});
