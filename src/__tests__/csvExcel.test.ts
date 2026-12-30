import { describe, expect, it } from 'vitest';
import { getCsvTemplateString, parseCsvString, scheduleToCsvString } from '../utils/csvExcel';
import { createInitialAppState } from '../data/demoSchedule';

describe('csvExcel', () => {
  it('includes UTF-8 BOM in template and round-trips CSV schedule export/import', () => {
    const tpl = getCsvTemplateString();
    expect(tpl.startsWith('\uFEFF')).toBe(true);

    const parsedTpl = parseCsvString(tpl, '模板测试');
    expect(parsedTpl.courses).toHaveLength(3);
    expect(parsedTpl.courseTimes[1].type).toBe(1); // 1-15单

    const state = createInitialAppState();
    const csv = scheduleToCsvString(state.schedules[0]);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const reparsed = parseCsvString(csv, '往返测试');
    expect(reparsed.courseTimes.length).toBe(state.schedules[0].courseTimes.length);
  });
});
