import { describe, expect, it } from 'vitest';
import {
  detectAllScheduleConflicts,
  formatWeeksSummary,
  getCurrentSemesterWeek,
  getWeekDates,
  isCourseActiveInWeek,
  removeSingleWeekFromCourseTime,
  resolveDaySchedule,
  resolveLegalHoliday,
  shiftScheduleWeeks,
  swapScheduleWeeks,
  validateTimeTable,
} from '../utils/dateUtils';
import { DEFAULT_APPEARANCE, DEFAULT_TIMETABLES } from '../data/presets';
import { createInitialAppState } from '../data/demoSchedule';
import { CourseTime, ScheduleTable } from '../types/schedule';

describe('initial empty state', () => {
  it('starts with ZERO default courses, 17 weeks, 11 nodes, 50dp cell height, and 1 default timetable', () => {
    const state = createInitialAppState();
    expect(state.version).toBe(3);
    expect(state.schedules).toHaveLength(1);
    expect(state.schedules[0].tableName).toBe('我的课表');
    expect(state.schedules[0].maxWeek).toBe(17);
    expect(state.schedules[0].nodes).toBe(11);
    expect(state.schedules[0].appearance.itemHeight).toBe(50);
    expect(state.schedules[0].courses).toHaveLength(0);
    expect(state.schedules[0].courseTimes).toHaveLength(0);
    expect(state.holidayOverrides).toHaveLength(0);
    expect(state.dateAdjustments).toHaveLength(0);
    expect(state.countdowns).toHaveLength(0);

    expect(DEFAULT_TIMETABLES).toHaveLength(1);
    const tt = DEFAULT_TIMETABLES[0];
    expect(tt.nodes).toHaveLength(11);
    expect(tt.nodes.map((n) => `${n.startTime}-${n.endTime}`)).toEqual([
      '08:00-08:45',
      '08:50-09:35',
      '09:50-10:35',
      '10:40-11:25',
      '11:30-12:15',
      '14:00-14:45',
      '14:50-15:35',
      '15:40-16:25',
      '16:40-17:25',
      '17:30-18:15',
      '19:30-21:45',
    ]);
    expect(validateTimeTable(tt)).toHaveLength(0);
  });
});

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
      id: 1, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 16, type: 0,
      teacher: '', room: '', ownTime: false, startTime: '', endTime: '',
    };
    expect(isCourseActiveInWeek(base, 5)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, type: 1 }, 5)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, type: 1 }, 6)).toBe(false);
    expect(isCourseActiveInWeek({ ...base, type: 2 }, 6)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, customWeeks: [2, 4, 7] }, 7)).toBe(true);
    expect(isCourseActiveInWeek({ ...base, customWeeks: [2, 4, 7] }, 5)).toBe(false);
    expect(formatWeeksSummary({ ...base, customWeeks: [1, 2, 3, 5, 7, 8] })).toBe('第1-3,5,7-8周');
  });

  it('applies holiday skip, makeup day overrides, date adjustments, and legal holidays', () => {
    const schedule: ScheduleTable = {
      id: 1,
      tableName: 'Test',
      startDate: '2026-09-07',
      maxWeek: 6,
      nodes: 12,
      timeTableId: 1,
      appearance: DEFAULT_APPEARANCE,
      courses: [
        { id: 1, courseName: '高数', color: '#FF5C77', credit: 4, note: '' },
        { id: 2, courseName: '英语', color: '#68B5F6', credit: 2, note: '' },
      ],
      courseTimes: [
        {
          id: 10, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 6, type: 0,
          teacher: 'T1', room: 'R1', ownTime: false, startTime: '', endTime: '',
        },
        {
          id: 11, courseId: 2, day: 2, startNode: 3, step: 2, startWeek: 1, endWeek: 6, type: 0,
          teacher: 'T2', room: 'R2', ownTime: false, startTime: '', endTime: '',
        },
      ],
    };

    // Date-to-date move: Mon 2026-09-07 -> Wed 2026-09-09
    const movedFrom = resolveDaySchedule(schedule, DEFAULT_TIMETABLES[0], 1, 1, '2026-09-07', [], {
      dateAdjustments: [{ id: 'a1', fromDate: '2026-09-07', toDate: '2026-09-09', mode: 'move', label: '调课' }],
    });
    expect(movedFrom.slots).toHaveLength(0);
    const movedTo = resolveDaySchedule(schedule, DEFAULT_TIMETABLES[0], 1, 3, '2026-09-09', [], {
      dateAdjustments: [{ id: 'a1', fromDate: '2026-09-07', toDate: '2026-09-09', mode: 'move', label: '调课' }],
    });
    expect(movedTo.slots).toHaveLength(1);
    expect(movedTo.slots[0].course.courseName).toBe('高数');
    expect(movedTo.slots[0].isAdjusted).toBe(true);

    // Date-to-date swap: Mon 2026-09-07 <-> Tue 2026-09-08
    const swappedMon = resolveDaySchedule(schedule, DEFAULT_TIMETABLES[0], 1, 1, '2026-09-07', [], {
      dateAdjustments: [{ id: 's1', fromDate: '2026-09-07', toDate: '2026-09-08', mode: 'swap', label: '互换' }],
    });
    expect(swappedMon.slots[0].course.courseName).toBe('英语');

    // Legal holiday dimming
    expect(resolveLegalHoliday('2026-10-01')).toBe('国庆节');
    const holidayDay = resolveDaySchedule(schedule, DEFAULT_TIMETABLES[0], 4, 4, '2026-10-01', [], {
      holidayDndEnabled: true,
    });
    expect(holidayDay.isLegalHoliday).toBe(true);
    expect(holidayDay.legalHolidayName).toBe('国庆节');

    // Conflicts check
    const conflictSched: ScheduleTable = {
      ...schedule,
      courseTimes: [
        schedule.courseTimes[0],
        { ...schedule.courseTimes[1], day: 1, startNode: 2, startWeek: 2, endWeek: 3 },
      ],
    };
    const conflicts = detectAllScheduleConflicts(conflictSched);
    expect(conflicts.map((c) => c.week)).toEqual([2, 3]);
  });

  it('splits single week, swaps weeks, shifts weeks, and validates timetables', () => {
    const ct: CourseTime = {
      id: 1, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 4, type: 0,
      teacher: '', room: '', ownTime: false, startTime: '', endTime: '',
    };
    const afterRemove = removeSingleWeekFromCourseTime(ct, 2, 10)!;
    expect(afterRemove.customWeeks).toEqual([1, 3, 4]);
    expect(removeSingleWeekFromCourseTime({ ...ct, startWeek: 2, endWeek: 2 }, 2, 10)).toBeNull();

    const swapped = swapScheduleWeeks([{ ...ct, startWeek: 1, endWeek: 1 }], 1, 5, 10);
    expect(swapped[0].startWeek).toBe(5);
    expect(swapped[0].endWeek).toBe(5);

    const shifted = shiftScheduleWeeks([{ ...ct, startWeek: 2, endWeek: 3 }], 2, 1, 10);
    expect(shifted[0].startWeek).toBe(3);
    expect(shifted[0].endWeek).toBe(4);

    const badTt = {
      ...DEFAULT_TIMETABLES[0],
      nodes: [
        { node: 1, startTime: '08:00', endTime: '08:50' },
        { node: 2, startTime: '08:40', endTime: '08:30' },
      ],
    };
    const issues = validateTimeTable(badTt);
    expect(issues.length).toBeGreaterThanOrEqual(2);
  });
});
