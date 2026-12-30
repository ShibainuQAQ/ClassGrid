import { describe, expect, it } from 'vitest';
import {
  detectAllScheduleConflicts,
  formatWeeksSummary,
  getCurrentSemesterWeek,
  getWeekDates,
  isCourseActiveInWeek,
  resolveDaySchedule,
} from '../utils/dateUtils';
import { DEFAULT_APPEARANCE, DEFAULT_TIMETABLES } from '../data/presets';
import { CourseTime, ScheduleTable } from '../types/schedule';

describe('dateUtils', () => {
  it('computes semester week accurately without UTC shift', () => {
    expect(getCurrentSemesterWeek('2026-09-07', new Date(2026, 8, 7))).toBe(1);
    expect(getCurrentSemesterWeek('2026-09-07', new Date(2026, 8, 13))).toBe(1);
    expect(getCurrentSemesterWeek('2026-09-07', new Date(2026, 8, 14))).toBe(2);
    expect(getCurrentSemesterWeek('2026-09-07', new Date(2026, 9, 5))).toBe(5);
    expect(getCurrentSemesterWeek('2026-09-07', new Date(2026, 8, 6))).toBe(0);
  });

  it('orders week dates correctly when sundayFirst is toggled', () => {
    const monFirst = getWeekDates('2026-09-07', 1, false, '2026-09-07');
    expect(monFirst[0].dateStr).toBe('2026-09-07');
    expect(monFirst[0].dayOfWeek).toBe(1);
    expect(monFirst[6].dayOfWeek).toBe(7);

    const sunFirst = getWeekDates('2026-09-07', 1, true, '2026-09-07');
    expect(sunFirst[0].dateStr).toBe('2026-09-06');
    expect(sunFirst[0].dayOfWeek).toBe(7);
    expect(sunFirst[1].dateStr).toBe('2026-09-07');
  });

  it('matches all / odd / even / custom weeks accurately', () => {
    const base: CourseTime = {
      id: 1,
      courseId: 1,
      day: 1,
      startNode: 1,
      step: 2,
      startWeek: 1,
      endWeek: 16,
      type: 0,
      teacher: '',
      room: '',
      ownTime: false,
      startTime: '',
      endTime: '',
    };
    expect(isCourseActiveInWeek(base, 5)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, type: 1 }, 5)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, type: 1 }, 6)).toBe(false);
    expect(isCourseActiveInWeek({ ...base, type: 2 }, 6)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, customWeeks: [2, 4, 7] }, 7)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, customWeeks: [2, 4, 7] }, 5)).toBe(false);
    expect(formatWeeksSummary({ ...base, customWeeks: [1, 2, 3, 5, 7, 8] })).toBe('第1-3,5,7-8周');
  });

  it('applies holiday skip and makeup day overrides and detects conflicts', () => {
    const schedule: ScheduleTable = {
      id: 1,
      tableName: 'Test',
      startDate: '2026-09-07',
      maxWeek: 4,
      nodes: 12,
      timeTableId: 1,
      appearance: DEFAULT_APPEARANCE,
      courses: [
        { id: 1, courseName: '高数', color: '#FF5C77', credit: 4, note: '' },
        { id: 2, courseName: '英语', color: '#68B5F6', credit: 2, note: '' },
      ],
      courseTimes: [
        {
          id: 10, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 4, type: 0,
          teacher: 'T1', room: 'R1', ownTime: false, startTime: '', endTime: '',
        },
        {
          id: 11, courseId: 2, day: 1, startNode: 2, step: 2, startWeek: 2, endWeek: 3, type: 0,
          teacher: 'T2', room: 'R2', ownTime: false, startTime: '', endTime: '',
        },
      ],
    };

    const holiday = resolveDaySchedule(
      schedule,
      DEFAULT_TIMETABLES[0],
      1,
      1,
      '2026-09-07',
      [{ id: 'h1', date: '2026-09-07', mode: 'holiday', label: '停课' }],
    );
    expect(holiday.slots).toHaveLength(0);

    const makeup = resolveDaySchedule(
      schedule,
      DEFAULT_TIMETABLES[0],
      1,
      6,
      '2026-09-12',
      [{ id: 'm1', date: '2026-09-12', mode: 'makeup', label: '补周一', sourceDay: 1 }],
    );
    expect(makeup.slots).toHaveLength(1);
    expect(makeup.slots[0].course.courseName).toBe('高数');
    expect(makeup.slots[0].isMakeup).toBe(true);

    const conflicts = detectAllScheduleConflicts(schedule);
    expect(conflicts).toHaveLength(2); // weeks 2 and 3
    expect(conflicts.map((c) => c.week)).toEqual([2, 3]);
  });
});
