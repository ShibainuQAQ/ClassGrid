import { describe, expect, it } from 'vitest';
import {
  decodeShareToken,
  encodeShareToken,
  exportToWakeUpFormat,
  parseWakeUpFormat,
} from '../utils/wakeupFormat';
import { argbIntToHex, hexToArgbInt } from '../utils/colorUtils';
import { createInitialAppState } from '../data/demoSchedule';

describe('wakeupFormat & colorUtils', () => {
  it('converts ARGB signed 32-bit integers round-trip accurately', () => {
    expect(argbIntToHex(-1).hex).toBe('#FFFFFF');
    expect(argbIntToHex(-16777216).hex).toBe('#000000');
    const packed = hexToArgbInt('#FF5C77', 1);
    expect(argbIntToHex(packed).hex).toBe('#FF5C77');
    expect(argbIntToHex('#ff68b5f6').hex).toBe('#68B5F6');
  });

  it('exports and parses 5-line .wakeup_schedule format losslessly', () => {
    const state = createInitialAppState();
    const schedule = state.schedules[0];
    const tt = state.timeTables[0];

    const exported = exportToWakeUpFormat(schedule, tt);
    const lines = exported.split('\n');
    expect(lines).toHaveLength(5);

    const parsed = parseWakeUpFormat(exported);
    expect(parsed.tableName).toBe(schedule.tableName);
    expect(parsed.courses).toHaveLength(schedule.courses.length);
    expect(parsed.courseTimes).toHaveLength(schedule.courseTimes.length);
    expect(parsed.timeTable?.nodes).toHaveLength(tt.nodes.length);

    // Ensure customWeeks survived round-trip
    const customCt = parsed.courseTimes.find((ct) => ct.customWeeks && ct.customWeeks.length > 0);
    expect(customCt?.customWeeks).toEqual([3, 5, 7, 9, 11, 13, 15]);
  });

  it('round-trips offline share token cleanly', () => {
    const state = createInitialAppState();
    const schedule = state.schedules[0];
    const tt = state.timeTables[0];

    const token = encodeShareToken(schedule, tt);
    expect(token).toContain('#WakeUp课表#');
    expect(token).toContain('$WKP1:');

    const decoded = decodeShareToken(token);
    expect(decoded.tableName).toBe(schedule.tableName);
    expect(decoded.courses.length).toBe(schedule.courses.length);
    expect(decoded.courseTimes.length).toBe(schedule.courseTimes.length);
  });
});
