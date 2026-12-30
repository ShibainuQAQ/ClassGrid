import { describe, expect, it } from 'vitest';
import { getCsvTemplateString, parseCsvString, scheduleToCsvString } from '../utils/csvExcel';
import { DEFAULT_APPEARANCE } from '../data/presets';
import { ScheduleTable } from '../types/schedule';

const FIXTURE_SCHEDULE: ScheduleTable = {
  id: 1,
  tableName: 'CSV测试',
  startDate: '2026-09-07',
  maxWeek: 20,
  nodes: 12,
  timeTableId: 1,
  appearance: DEFAULT_APPEARANCE,
  courses: [
    { id: 1, courseName: '高等数学', color: '#68B5F6', credit: 4, note: '' },
    { id: 2, courseName: '大学英语', color: '#6AD2B0', credit: 2, note: '' },
  ],
  courseTimes: [
    {
      id: 1, courseId: 1, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 16, type: 0,
      teacher: '张老师', room: '教一 101', ownTime: false, startTime: '', endTime: '',
    },
    {
      id: 2, courseId: 2, day: 3, startNode: 3, step: 2, startWeek: 1, endWeek: 15, type: 1,
      teacher: '李老师', room: '外语楼 208', ownTime: false, startTime: '', endTime: '',
    },
  ],
};

describe('csvExcel', () => {
  it('includes UTF-8 BOM in template and round-trips CSV schedule export/import', () => {
    const tpl = getCsvTemplateString();
    expect(tpl.startsWith('\uFEFF')).toBe(true);

    const parsedTpl = parseCsvString(tpl, '模板测试');
    expect(parsedTpl.courses).toHaveLength(3);
    expect(parsedTpl.courseTimes[1].type).toBe(1);

    const csv = scheduleToCsvString(FIXTURE_SCHEDULE);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const reparsed = parseCsvString(csv, '往返测试');
    expect(reparsed.courseTimes.length).toBe(FIXTURE_SCHEDULE.courseTimes.length);
  });
});
