import { describe, expect, it } from 'vitest';
import {
  decodeShareToken,
  encodeShareToken,
  exportToWakeUpFormat,
  parseWakeUpFormat,
} from '../utils/wakeupFormat';
import { argbIntToHex, hexToArgbInt } from '../utils/colorUtils';
import { DEFAULT_APPEARANCE, DEFAULT_TIMETABLES } from '../data/presets';
import { ScheduleTable } from '../types/schedule';

const FIXTURE_SCHEDULE: ScheduleTable = {
  id: 1,
  tableName: '测试课表',
  startDate: '2026-09-07',
  maxWeek: 20,
  nodes: 12,
  timeTableId: 1,
  appearance: DEFAULT_APPEARANCE,
  courses: [
    { id: 1, courseName: '数据结构', color: '#F5828E', credit: 4, note: '必修' },
    { id: 2, courseName: '软件工程实践', color: '#7DA0FA', credit: 2, note: '自定义周' },
  ],
  courseTimes: [
    {
      id: 10, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 16, type: 0,
      teacher: '林老师', room: '教一 302', ownTime: false, startTime: '', endTime: '',
    },
    {
      id: 11, courseId: 2, day: 4, startNode: 9, step: 2, startWeek: 1, endWeek: 16, type: 0,
      customWeeks: [3, 5, 7, 9, 11, 13, 15],
      teacher: '宋老师', room: '创客空间', ownTime: false, startTime: '', endTime: '',
    },
  ],
};

describe('wakeupFormat & colorUtils', () => {
  it('converts ARGB signed 32-bit integers round-trip accurately', () => {
    expect(argbIntToHex(-1).hex).toBe('#FFFFFF');
    expect(argbIntToHex(-16777216).hex).toBe('#000000');
    const packed = hexToArgbInt('#FF5C77', 1);
    expect(argbIntToHex(packed).hex).toBe('#FF5C77');
    expect(argbIntToHex('#ff68b5f6').hex).toBe('#68B5F6');
  });

  it('exports and parses 5-line .wakeup_schedule format losslessly', () => {
    const tt = DEFAULT_TIMETABLES[0];
    const exported = exportToWakeUpFormat(FIXTURE_SCHEDULE, tt);
    const lines = exported.split('\n');
    expect(lines).toHaveLength(5);

    const parsed = parseWakeUpFormat(exported);
    expect(parsed.tableName).toBe(FIXTURE_SCHEDULE.tableName);
    expect(parsed.courses).toHaveLength(FIXTURE_SCHEDULE.courses.length);
    expect(parsed.courseTimes).toHaveLength(FIXTURE_SCHEDULE.courseTimes.length);
    expect(parsed.timeTable?.nodes).toHaveLength(tt.nodes.length);

    const customCt = parsed.courseTimes.find((ct) => ct.customWeeks && ct.customWeeks.length > 0);
    expect(customCt?.customWeeks).toEqual([3, 5, 7, 9, 11, 13, 15]);
  });

  it('round-trips offline share token cleanly', () => {
    const tt = DEFAULT_TIMETABLES[0];
    const token = encodeShareToken(FIXTURE_SCHEDULE, tt);
    expect(token).toContain('#WakeUp课表#');
    expect(token).toContain('$WKP1:');

    const decoded = decodeShareToken(token);
    expect(decoded.tableName).toBe(FIXTURE_SCHEDULE.tableName);
    expect(decoded.courses.length).toBe(FIXTURE_SCHEDULE.courses.length);
    expect(decoded.courseTimes.length).toBe(FIXTURE_SCHEDULE.courseTimes.length);
  });
});
