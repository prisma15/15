export interface CalendarEventInput {
  title: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
  timezone?: string;
}

/**
 * Formats a Date into UTC iCalendar basic format: YYYYMMDDTHHMMSSZ
 */
export function formatIcsUtcDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO date for calendar export: ${isoDate}`);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Escapes reserved characters in RFC 5545 text fields.
 */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Builds a Google Calendar "Add Event" URL with UTC start/end timestamps.
 */
export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const start = formatIcsUtcDate(event.startIso);
  const end = formatIcsUtcDate(event.endIso);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details: event.description,
    location: event.location,
  });
  if (event.timezone) {
    params.set('ctz', event.timezone);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Builds an RFC 5545 .ics calendar payload compatible with iPhone / Apple Calendar,
 * macOS Calendar, Outlook, and Android calendar apps.
 */
export function buildIcsCalendarContent(
  event: CalendarEventInput,
  uid = 'mis-15-milena-2027@invitacion',
  stampIso = '2026-12-29T00:00:00Z',
): string {
  const dtStamp = formatIcsUtcDate(stampIso);
  const dtStart = formatIcsUtcDate(event.startIso);
  const dtEnd = formatIcsUtcDate(event.endIso);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mis 15 Anos Milena//Invitacion Digital//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Mañana es la fiesta: ${event.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Triggers a browser download / iOS Calendar sheet for an .ics file.
 */
export function downloadIcsCalendarFile(
  event: CalendarEventInput,
  filename = 'mis-15-milena.ics',
): void {
  const icsContent = buildIcsCalendarContent(event);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
