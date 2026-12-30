import {
  Course,
  CourseTime,
  DayResolvedInfo,
  HolidayOverride,
  ResolvedCourseSlot,
  ScheduleConflict,
  ScheduleTable,
  SlotCluster,
  TimeTable,
} from '../types/schedule';

export const WEEKDAY_NAMES_SHORT = ['一', '二', '三', '四', '五', '六', '日'] as const;
export const WEEKDAY_NAMES_FULL = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;

/**
 * Parse YYYY-MM-DD as a LOCAL calendar Date (avoids UTC off-by-one bugs).
 */
export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.trim().split(/[-/]/);
  const y = parseInt(parts[0] || '2026', 10);
  const m = parseInt(parts[1] || '1', 10);
  const d = parseInt(parts[2] || '1', 10);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Format a Date object into local YYYY-MM-DD string.
 */
export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayStr(): string {
  return formatLocalDate(new Date());
}

/**
 * Convert JS Date.getDay() (0=Sun..6=Sat) to ISO weekday (1=Mon..7=Sun).
 */
export function getIsoWeekday(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function diffDays(dateA: string, dateB: string): number {
  const a = parseLocalDate(dateA);
  const b = parseLocalDate(dateB);
  const ms = a.getTime() - b.getTime();
  return Math.round(ms / 86400000);
}

/**
 * Returns the Monday of the week containing `date`.
 */
export function getMondayOfWeek(date: Date): Date {
  const iso = getIsoWeekday(date);
  return addDays(date, -(iso - 1));
}

/**
 * Normalize WakeUp startDate (which may be any day in Week 1, e.g. Sunday or Monday)
 * into the Monday anchor of Week 1.
 */
export function getWeekOneMonday(startDateStr: string): Date {
  return getMondayOfWeek(parseLocalDate(startDateStr));
}

/**
 * Returns the current 1-based semester week.
 * May be < 1 (before semester starts) or > maxWeek (after semester ends).
 */
export function getCurrentSemesterWeek(startDateStr: string, today: Date = new Date()): number {
  const week1Mon = getWeekOneMonday(startDateStr);
  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const deltaDays = Math.round((todayLocal.getTime() - week1Mon.getTime()) / 86400000);
  return Math.floor(deltaDays / 7) + 1;
}

/**
 * Reverse-calculate a Monday Week-1 startDate given that `today` is in `currentWeek`.
 */
export function inferStartDateFromCurrentWeek(currentWeek: number, today: Date = new Date()): string {
  const thisMonday = getMondayOfWeek(today);
  const week1Monday = addDays(thisMonday, -(Math.max(1, currentWeek) - 1) * 7);
  return formatLocalDate(week1Monday);
}

export interface WeekDateItem {
  date: Date;
  dateStr: string;
  dayOfWeek: number; // 1=Mon..7=Sun
  month: number;
  dayOfMonth: number;
  isToday: boolean;
}

/**
 * Returns the 7 days of the given semester week, ordered by `sundayFirst`.
 * Note: when `sundayFirst` is true, Sunday is the day immediately preceding Monday of that week
 * (matching standard Chinese calendar convention).
 */
export function getWeekDates(
  startDateStr: string,
  week: number,
  sundayFirst = false,
  todayStr: string = getTodayStr(),
): WeekDateItem[] {
  const week1Mon = getWeekOneMonday(startDateStr);
  const weekMon = addDays(week1Mon, (week - 1) * 7);
  const start = sundayFirst ? addDays(weekMon, -1) : weekMon;

  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const dateStr = formatLocalDate(d);
    return {
      date: d,
      dateStr,
      dayOfWeek: getIsoWeekday(d),
      month: d.getMonth() + 1,
      dayOfMonth: d.getDate(),
      isToday: dateStr === todayStr,
    };
  });
}

/**
 * Check if a CourseTime is active during `week` (1-based).
 */
export function isCourseActiveInWeek(ct: CourseTime, week: number): boolean {
  if (week < 1) return false;
  if (ct.customWeeks && ct.customWeeks.length > 0) {
    return ct.customWeeks.includes(week);
  }
  if (week < ct.startWeek || week > ct.endWeek) return false;
  if (ct.type === 1) return week % 2 === 1;
  if (ct.type === 2) return week % 2 === 0;
  return true;
}

/**
 * Expand a CourseTime into a sorted list of active week numbers.
 */
export function expandCourseWeeks(ct: CourseTime, maxWeek = 30): number[] {
  if (ct.customWeeks && ct.customWeeks.length > 0) {
    return [...new Set(ct.customWeeks)]
      .filter((w) => w >= 1 && w <= maxWeek)
      .sort((a, b) => a - b);
  }
  const weeks: number[] = [];
  const start = Math.max(1, ct.startWeek);
  const end = Math.min(maxWeek, ct.endWeek);
  for (let w = start; w <= end; w++) {
    if (ct.type === 1 && w % 2 === 0) continue;
    if (ct.type === 2 && w % 2 === 1) continue;
    weeks.push(w);
  }
  return weeks;
}

/**
 * Compress a sorted list of week numbers into readable Chinese ranges.
 * e.g. [1,2,3,4,6,8,10] -> "第1-4,6,8,10周"
 */
export function formatWeeksSummary(ct: CourseTime): string {
  if (ct.customWeeks && ct.customWeeks.length > 0) {
    const sorted = [...new Set(ct.customWeeks)].sort((a, b) => a - b);
    if (sorted.length === 0) return '未选周次';
    if (sorted.length === 1) return `第${sorted[0]}周`;

    // Check if strictly arithmetic odd/even over a single range
    const isContiguous = sorted.every((w, i) => i === 0 || w === sorted[i - 1] + 1);
    if (isContiguous) {
      return `第${sorted[0]}-${sorted[sorted.length - 1]}周`;
    }
    const isStep2 = sorted.length >= 2 && sorted.every((w, i) => i === 0 || w === sorted[i - 1] + 2);
    if (isStep2) {
      const parity = sorted[0] % 2 === 1 ? '单' : '双';
      return `第${sorted[0]}-${sorted[sorted.length - 1]}周(${parity})`;
    }

    const parts: string[] = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === prev + 1) {
        prev = sorted[i];
      } else {
        parts.push(start === prev ? `${start}` : `${start}-${prev}`);
        start = sorted[i];
        prev = sorted[i];
      }
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    return `第${parts.join(',')}周`;
  }

  if (ct.startWeek === ct.endWeek) {
    return `第${ct.startWeek}周`;
  }
  const suffix = ct.type === 1 ? '(单)' : ct.type === 2 ? '(双)' : '';
  return `第${ct.startWeek}-${ct.endWeek}周${suffix}`;
}

export function getSlotClockTimes(
  ct: CourseTime,
  timeTable: TimeTable | undefined,
): { startTimeText: string; endTimeText: string } {
  if (ct.ownTime && ct.startTime && ct.endTime) {
    return { startTimeText: ct.startTime, endTimeText: ct.endTime };
  }
  const startNodeObj = timeTable?.nodes.find((n) => n.node === ct.startNode);
  const endNodeNum = ct.startNode + Math.max(1, ct.step) - 1;
  const endNodeObj = timeTable?.nodes.find((n) => n.node === endNodeNum);
  return {
    startTimeText: startNodeObj?.startTime || '--:--',
    endTimeText: endNodeObj?.endTime || startNodeObj?.endTime || '--:--',
  };
}

/**
 * Group overlapping slots into clusters so conflict badges & stacks render cleanly.
 */
export function buildSlotClusters(day: number, slots: ResolvedCourseSlot[]): SlotCluster[] {
  if (slots.length === 0) return [];
  // Prioritize active (current week) slots first, then by startNode and descending step
  const sorted = [...slots].sort((a, b) => {
    if (a.courseTime.startNode !== b.courseTime.startNode) {
      return a.courseTime.startNode - b.courseTime.startNode;
    }
    if (a.isCurrentWeek !== b.isCurrentWeek) {
      return a.isCurrentWeek ? -1 : 1;
    }
    return b.courseTime.step - a.courseTime.step;
  });

  const clusters: SlotCluster[] = [];
  for (const slot of sorted) {
    const sStart = slot.courseTime.startNode;
    const sEnd = slot.courseTime.startNode + Math.max(1, slot.courseTime.step) - 1;

    const overlapping = clusters.find((c) => !(sEnd < c.startNode || sStart > c.endNode));
    if (overlapping) {
      overlapping.items.push(slot);
      overlapping.startNode = Math.min(overlapping.startNode, sStart);
      overlapping.endNode = Math.max(overlapping.endNode, sEnd);
    } else {
      clusters.push({
        day,
        startNode: sStart,
        endNode: sEnd,
        items: [slot],
        hasConflict: false,
        isAllOtherWeek: false,
      });
    }
  }

  for (const c of clusters) {
    // Re-sort items inside each cluster so current-week items sit on top
    c.items.sort((a, b) => {
      if (a.isCurrentWeek !== b.isCurrentWeek) return a.isCurrentWeek ? -1 : 1;
      if (a.courseTime.startNode !== b.courseTime.startNode) {
        return a.courseTime.startNode - b.courseTime.startNode;
      }
      return b.courseTime.step - a.courseTime.step;
    });
    const activeCount = c.items.filter((it) => it.isCurrentWeek).length;
    c.hasConflict = activeCount > 1;
    c.isAllOtherWeek = activeCount === 0;
  }

  return clusters;
}

/**
 * Resolve all classes for a single calendar date inside a schedule,
 * applying holiday & makeup overrides.
 */
export function resolveDaySchedule(
  schedule: ScheduleTable,
  timeTable: TimeTable | undefined,
  week: number,
  dayOfWeek: number,
  dateStr: string,
  holidayOverrides: HolidayOverride[],
  options?: { includeOtherWeek?: boolean; todayStr?: string },
): DayResolvedInfo {
  const includeOtherWeek = options?.includeOtherWeek ?? schedule.appearance.showOtherWeekCourse;
  const todayStr = options?.todayStr ?? getTodayStr();
  const parsed = parseLocalDate(dateStr);
  const override = holidayOverrides.find((o) => o.date === dateStr);
  const courseMap = new Map<number, Course>(schedule.courses.map((c) => [c.id, c]));

  let slots: ResolvedCourseSlot[] = [];

  if (override?.mode === 'holiday') {
    slots = [];
  } else if (override?.mode === 'makeup' && override.sourceDay) {
    const srcDay = override.sourceDay;
    const srcWeek = override.sourceWeek ?? week;
    slots = schedule.courseTimes
      .filter((ct) => ct.day === srcDay && isCourseActiveInWeek(ct, srcWeek))
      .map((ct) => {
        const course = courseMap.get(ct.courseId);
        if (!course) return null;
        const times = getSlotClockTimes(ct, timeTable);
        return {
          course,
          courseTime: ct,
          isCurrentWeek: true,
          isMakeup: true,
          ...times,
        } as ResolvedCourseSlot;
      })
      .filter((x): x is ResolvedCourseSlot => x !== null);
  } else {
    slots = schedule.courseTimes
      .filter((ct) => ct.day === dayOfWeek)
      .map((ct) => {
        const course = courseMap.get(ct.courseId);
        if (!course) return null;
        const active = isCourseActiveInWeek(ct, week);
        if (!active && !includeOtherWeek) return null;
        const times = getSlotClockTimes(ct, timeTable);
        return {
          course,
          courseTime: ct,
          isCurrentWeek: active,
          isMakeup: false,
          ...times,
        } as ResolvedCourseSlot;
      })
      .filter((x): x is ResolvedCourseSlot => x !== null);
  }

  return {
    dateStr,
    dayOfWeek,
    month: parsed.getMonth() + 1,
    dayOfMonth: parsed.getDate(),
    isToday: dateStr === todayStr,
    override,
    slots,
    clusters: buildSlotClusters(dayOfWeek, slots),
  };
}

/**
 * Scan the entire semester to find all true time conflicts between active courses.
 */
export function detectAllScheduleConflicts(schedule: ScheduleTable): ScheduleConflict[] {
  const courseMap = new Map<number, Course>(schedule.courses.map((c) => [c.id, c]));
  const conflicts: ScheduleConflict[] = [];

  for (let week = 1; week <= schedule.maxWeek; week++) {
    for (let day = 1; day <= 7; day++) {
      const active = schedule.courseTimes.filter(
        (ct) => ct.day === day && isCourseActiveInWeek(ct, week) && courseMap.has(ct.courseId),
      );
      if (active.length < 2) continue;

      const sorted = [...active].sort((a, b) => a.startNode - b.startNode);
      let group: CourseTime[] = [];
      let gStart = -1;
      let gEnd = -1;

      const flush = () => {
        if (group.length >= 2) {
          conflicts.push({
            week,
            day,
            startNode: gStart,
            endNode: gEnd,
            entries: group.map((ct) => ({
              course: courseMap.get(ct.courseId)!,
              courseTime: ct,
            })),
          });
        }
      };

      for (const ct of sorted) {
        const s = ct.startNode;
        const e = ct.startNode + Math.max(1, ct.step) - 1;
        if (group.length === 0) {
          group = [ct];
          gStart = s;
          gEnd = e;
        } else if (s <= gEnd) {
          group.push(ct);
          gEnd = Math.max(gEnd, e);
        } else {
          flush();
          group = [ct];
          gStart = s;
          gEnd = e;
        }
      }
      flush();
    }
  }

  return conflicts;
}

/**
 * Parse "HH:mm" to minutes since midnight.
 */
export function timeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return -1;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

/**
 * Format minutes since midnight back to "HH:mm".
 */
export function minutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
