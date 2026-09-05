import { EventFields } from '../types/database';

export interface EventDraft {
  title: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string;
  timezone: string;
}

export function emptyEvent(): EventDraft {
  return { title: '', date: '', time: '18:00', durationMinutes: 60, location: '', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' };
}

export function isEventDraft(value: any): value is EventDraft {
  return Boolean(value && ['title', 'date', 'time', 'location', 'timezone'].every(key => typeof value[key] === 'string') &&
    Number.isInteger(value.durationMinutes) && value.durationMinutes > 0 && value.durationMinutes <= 1440);
}

function dateParts(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant);
  const get = (type: string) => parts.find(part => part.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

// Preserve the draft's timezone even when it is reopened while travelling.
// For the autumn repeated hour use the first occurrence; reject nonexistent spring times.
export function eventInstant(date: string, time: string, timezone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new Error('Choose an event date and time.');
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(wall)) throw new Error('Choose a valid event date and time.');
  const offsets = new Set<number>();
  for (const hours of [-24, 0, 24]) {
    const instant = new Date(wall + hours * 3600000);
    const parts = dateParts(instant, timezone);
    offsets.add(Date.parse(`${parts.date}T${parts.time}:00Z`) - instant.getTime());
  }
  const matches = [...offsets].map(offset => new Date(wall - offset)).filter(instant => {
    const parts = dateParts(instant, timezone);
    return parts.date === date && parts.time === time;
  }).sort((a, b) => a.getTime() - b.getTime());
  if (!matches.length) throw new Error('That time doesn’t exist in this timezone. Choose a different time.');
  return matches[0].toISOString();
}

export function eventFields(draft: EventDraft, now = Date.now()): Required<EventFields> {
  if (!draft.title.trim()) throw new Error('Give your event a name.');
  if (draft.title.trim().length > 100) throw new Error('Keep the event name under 100 characters.');
  if (draft.location.trim().length > 240) throw new Error('Keep the location under 240 characters.');
  if (!Number.isInteger(draft.durationMinutes) || draft.durationMinutes < 15 || draft.durationMinutes > 1440) throw new Error('Choose a duration between 15 minutes and one day.');
  const starts = eventInstant(draft.date, draft.time, draft.timezone);
  if (Date.parse(starts) <= now) throw new Error('Choose a time in the future.');
  return { event_title: draft.title.trim(), event_starts_at: starts,
    event_ends_at: new Date(Date.parse(starts) + draft.durationMinutes * 60000).toISOString(),
    event_timezone: draft.timezone, event_location: draft.location.trim(), event_cancelled: false };
}

export function eventToDraft(event: EventFields): EventDraft {
  const timezone = event.event_timezone || 'UTC';
  const parts = dateParts(new Date(event.event_starts_at!), timezone);
  return { title: event.event_title || '', ...parts, timezone, location: event.event_location || '',
    durationMinutes: Math.round((Date.parse(event.event_ends_at!) - Date.parse(event.event_starts_at!)) / 60000) };
}

export function formatEventTime(event: EventFields) {
  const timezone = event.event_timezone || 'UTC';
  const date = new Date(event.event_starts_at!);
  const end = new Date(event.event_ends_at!);
  const endDay = dateParts(date, timezone).date !== dateParts(end, timezone).date
    ? `${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: timezone })}, ` : '';
  return {
    month: date.toLocaleDateString(undefined, { month: 'short', timeZone: timezone }),
    day: date.toLocaleDateString(undefined, { day: 'numeric', timeZone: timezone }),
    date: date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: timezone }),
    time: `${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone })} – ${endDay}${end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone, timeZoneName: 'short' })}`,
  };
}

const calendarText = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
const calendarDate = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

function foldCalendarLine(line: string) {
  let out = '', width = 0;
  for (const character of line) {
    const cp = character.codePointAt(0)!;
    const bytes = cp <= 127 ? 1 : cp <= 2047 ? 2 : cp <= 65535 ? 3 : 4;
    if (width + bytes > 75) { out += '\r\n '; width = 1; }
    out += character; width += bytes;
  }
  return out;
}

export function eventCalendar(event: EventFields & { id: string }, now = new Date()): string {
  if (!event.event_title || !event.event_starts_at || !event.event_ends_at || event.event_cancelled) throw new Error('This event is not available to add to your calendar.');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pond//Events//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${event.id}@pond`, `DTSTAMP:${calendarDate(now.toISOString())}`, `DTSTART:${calendarDate(event.event_starts_at)}`,
    `DTEND:${calendarDate(event.event_ends_at)}`, `SUMMARY:${calendarText(event.event_title)}`,
    `LOCATION:${calendarText(event.event_location || '')}`, 'DESCRIPTION:An event shared with friends on Pond.',
    'END:VEVENT', 'END:VCALENDAR'].map(foldCalendarLine).join('\r\n') + '\r\n';
}
