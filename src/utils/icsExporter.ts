import { DateAdjustment, HolidayOverride, ScheduleTable, TimeTable } from '../types/schedule';
import { addDays, formatLocalDate, getWeekOneMonday, resolveDaySchedule } from './dateUtils';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Fold ICS lines to max 75 octets/chars safely per RFC 5545 guidance.
 */
function foldIcsLine(line: string): string {
  if (line.length <= 72) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 72 : 71;
    parts.push((cursor === 0 ? '' : ' ') + line.slice(cursor, cursor + chunkLen));
    cursor += chunkLen;
  }
  return parts.join('\r\n');
}

function toIcsDateTime(dateStr: string, hhmm: string): string {
  const d = dateStr.replace(/-/g, '');
  const [h = '08', m = '00'] = hhmm.split(':');
  return `${d}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export interface IcsExportOptions {
  reminderMinutes?: number; // 0 = no VALARM
  respectHolidays?: boolean;
  dateAdjustments?: DateAdjustment[];
}

/**
 * Generate a standard RFC 5545 `.ics` calendar file for the entire semester.
 * Accurately expands every active class date, including holiday skips and makeup swaps.
 */
export function generateIcsContent(
  schedule: ScheduleTable,
  timeTable: TimeTable,
  holidayOverrides: HolidayOverride[] = [],
  options: IcsExportOptions = {},
): string {
  const reminderMinutes = options.reminderMinutes ?? 15;
  const overrides = options.respectHolidays === false ? [] : holidayOverrides;
  const week1Mon = getWeekOneMonday(schedule.startDate);
  const dtStamp = formatUtcStamp(new Date());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WakeUp Schedule Replica//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(schedule.tableName)}`,
    'X-WR-TIMEZONE:Asia/Shanghai',
  ];

  let eventCount = 0;

  for (let week = 1; week <= schedule.maxWeek; week++) {
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const dateObj = addDays(week1Mon, (week - 1) * 7 + dayOffset);
      const dateStr = formatLocalDate(dateObj);
      const dayOfWeek = dayOffset + 1;

      const resolved = resolveDaySchedule(schedule, timeTable, week, dayOfWeek, dateStr, overrides, {
        includeOtherWeek: false,
        dateAdjustments: options.respectHolidays === false ? [] : options.dateAdjustments,
      });

      for (const slot of resolved.slots) {
        if (!slot.isCurrentWeek) continue;
        const startHHMM = slot.startTimeText !== '--:--' ? slot.startTimeText : '08:00';
        const endHHMM = slot.endTimeText !== '--:--' ? slot.endTimeText : '09:40';
        const dtStart = toIcsDateTime(dateStr, startHHMM);
        const dtEnd = toIcsDateTime(dateStr, endHHMM);

        const summary = slot.isMakeup
          ? `${slot.course.courseName} (补课)`
          : slot.course.courseName;
        const descParts: string[] = [
          `第 ${week} 周 · 第 ${slot.courseTime.startNode}-${slot.courseTime.startNode + slot.courseTime.step - 1} 节`,
        ];
        if (slot.courseTime.teacher) descParts.push(`教师：${slot.courseTime.teacher}`);
        if (slot.courseTime.room) descParts.push(`教室：${slot.courseTime.room}`);
        if (slot.course.note) descParts.push(`备注：${slot.course.note}`);
        if (slot.isMakeup && resolved.override?.label) {
          descParts.push(`调休：${resolved.override.label}`);
        }

        eventCount++;
        const uid = `wakeup-${schedule.id}-${slot.courseTime.id}-${dateStr}-${eventCount}@wakeup.local`;

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${uid}`);
        lines.push(`DTSTAMP:${dtStamp}`);
        lines.push(`DTSTART;TZID=Asia/Shanghai:${dtStart}`);
        lines.push(`DTEND;TZID=Asia/Shanghai:${dtEnd}`);
        lines.push(`SUMMARY:${escapeIcsText(summary)}`);
        if (slot.courseTime.room) {
          lines.push(`LOCATION:${escapeIcsText(slot.courseTime.room)}`);
        }
        lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
        if (reminderMinutes > 0) {
          lines.push('BEGIN:VALARM');
          lines.push('ACTION:DISPLAY');
          lines.push(`TRIGGER:-PT${reminderMinutes}M`);
          lines.push(`DESCRIPTION:${escapeIcsText(`即将上课：${slot.course.courseName}${slot.courseTime.room ? ' @ ' + slot.courseTime.room : ''}`)}`);
          lines.push('END:VALARM');
        }
        lines.push('END:VEVENT');
      }
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}
