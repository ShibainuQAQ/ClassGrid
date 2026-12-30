import { describe, expect, it } from 'vitest';
import { generateIcsContent } from '../utils/icsExporter';
import { DEFAULT_APPEARANCE, DEFAULT_TIMETABLES } from '../data/presets';
import { ScheduleTable } from '../types/schedule';

describe('icsExporter', () => {
  it('generates valid RFC 5545 VCALENDAR respecting holiday skips and makeup swaps', () => {
    const schedule: ScheduleTable = {
      id: 1,
      tableName: 'ICS测试',
      startDate: '2026-09-07', // Monday
      maxWeek: 2,
      nodes: 12,
      timeTableId: 1,
      appearance: DEFAULT_APPEARANCE,
      courses: [{ id: 1, courseName: '线性代数', color: '#68B5F6', credit: 3, note: '必修' }],
      courseTimes: [
        {
          id: 1, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 2, type: 0,
          teacher: '张老师', room: '教一202', ownTime: false, startTime: '', endTime: '',
        },
      ],
    };

    const ics = generateIcsContent(
      schedule,
      DEFAULT_TIMETABLES[0],
      [
        { id: 'h', date: '2026-09-07', mode: 'holiday', label: '停课' },
        { id: 'm', date: '2026-09-12', mode: 'makeup', label: '补周一', sourceDay: 1 },
      ],
      { reminderMinutes: 20, respectHolidays: true },
    );

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    // Sep 7 skipped, Sep 12 added as makeup, Sep 14 normal => 2 VEVENTs
    const eventMatches = ics.match(/BEGIN:VEVENT/g) || [];
    expect(eventMatches).toHaveLength(2);
    expect(ics).not.toContain('20260907T080000');
    expect(ics).toContain('20260912T080000');
    expect(ics).toContain('20260914T080000');
    expect(ics).toContain('TRIGGER:-PT20M');
    expect(ics).toContain('SUMMARY:线性代数 (补课)');
  });
});
