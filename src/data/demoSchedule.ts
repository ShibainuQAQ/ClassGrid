import { AppState, ScheduleTable } from '../types/schedule';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_MAX_WEEK,
  DEFAULT_NODES_PER_DAY,
  DEFAULT_REMINDERS,
  DEFAULT_TIMETABLES,
} from './presets';
import { formatLocalDate, getMondayOfWeek } from '../utils/dateUtils';

/**
 * Clean empty initial state matching WakeUp 课程表 first-launch experience:
 * ZERO pre-populated demo courses, schedules, countdowns, or holiday overrides.
 */
export function createInitialAppState(): AppState {
  const startDate = formatLocalDate(getMondayOfWeek(new Date()));

  const emptySchedule: ScheduleTable = {
    id: 1,
    tableName: '我的课表',
    startDate,
    maxWeek: DEFAULT_MAX_WEEK,
    nodes: DEFAULT_NODES_PER_DAY,
    timeTableId: 1,
    appearance: {
      ...DEFAULT_APPEARANCE,
    },
    courses: [],
    courseTimes: [],
  };

  return {
    version: 3,
    activeScheduleId: 1,
    schedules: [emptySchedule],
    timeTables: DEFAULT_TIMETABLES.map((t) => ({
      ...t,
      nodes: t.nodes.map((n) => ({ ...n })),
    })),
    holidayOverrides: [],
    dateAdjustments: [],
    countdowns: [],
    reminders: { ...DEFAULT_REMINDERS },
    globalSettings: { ...DEFAULT_GLOBAL_SETTINGS },
    activeView: 'week',
    compactMobileFrame: false,
  };
}
