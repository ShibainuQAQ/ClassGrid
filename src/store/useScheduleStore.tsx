import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import {
  AppearanceConfig,
  AppState,
  CountdownItem,
  Course,
  CourseTime,
  DateAdjustment,
  GlobalSettings,
  HolidayOverride,
  ImportedSchedulePayload,
  ReminderSettings,
  ScheduleTable,
  TimeTable,
} from '../types/schedule';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_MAX_WEEK,
  DEFAULT_NODES_PER_DAY,
  WAKEUP_COURSE_COLORS,
} from '../data/presets';
import { createInitialAppState } from '../data/demoSchedule';
import { deleteWallpaperImage, getWallpaperImage, loadAppState, saveAppState } from '../utils/storage';
import {
  getCurrentSemesterWeek,
  removeSingleWeekFromCourseTime,
  shiftScheduleWeeks,
  swapScheduleWeeks,
} from '../utils/dateUtils';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  text: string;
  kind: ToastKind;
}

type Action =
  | { type: 'SET_ACTIVE_SCHEDULE'; id: number }
  | { type: 'CREATE_SCHEDULE'; tableName: string; startDate?: string; maxWeek?: number; nodes?: number }
  | { type: 'DUPLICATE_SCHEDULE'; id: number }
  | { type: 'UPDATE_SCHEDULE_META'; id: number; patch: Partial<Pick<ScheduleTable, 'tableName' | 'startDate' | 'maxWeek' | 'nodes' | 'timeTableId'>> }
  | { type: 'DELETE_SCHEDULE'; id: number }
  | { type: 'CLEAR_SCHEDULE_COURSES'; id: number }
  | { type: 'IMPORT_SCHEDULE'; payload: ImportedSchedulePayload; mode: 'new' | 'overwrite' }
  | { type: 'SAVE_COURSE'; course: Omit<Course, 'id'> & { id?: number }; courseTimes: Array<Omit<CourseTime, 'id' | 'courseId'>> }
  | { type: 'ADD_COURSE_SLOT'; courseId: number; slot: Omit<CourseTime, 'id' | 'courseId'> }
  | { type: 'DELETE_COURSE_SLOT'; courseTimeId: number }
  | { type: 'SPLIT_SINGLE_WEEK_DELETE'; courseTimeId: number; targetWeek: number }
  | {
      type: 'SPLIT_SINGLE_WEEK_UPDATE';
      courseTimeId: number;
      targetWeek: number;
      patch: Partial<Pick<CourseTime, 'day' | 'startNode' | 'step' | 'room' | 'teacher'>>;
    }
  | { type: 'DELETE_COURSE'; courseId: number }
  | { type: 'RANDOMIZE_COLORS' }
  | { type: 'UPDATE_APPEARANCE'; patch: Partial<AppearanceConfig> }
  | { type: 'RESET_APPEARANCE' }
  | { type: 'SAVE_APPEARANCE_AS_DEFAULT' }
  | { type: 'UPSERT_TIMETABLE'; timeTable: TimeTable }
  | { type: 'DELETE_TIMETABLE'; id: number }
  | { type: 'UPSERT_HOLIDAY'; item: HolidayOverride }
  | { type: 'DELETE_HOLIDAY'; id: string }
  | { type: 'UPSERT_DATE_ADJUSTMENT'; item: DateAdjustment }
  | { type: 'DELETE_DATE_ADJUSTMENT'; id: string }
  | { type: 'SWAP_WEEKS'; weekA: number; weekB: number }
  | { type: 'SHIFT_WEEKS'; fromWeek: number; deltaWeeks: number }
  | { type: 'UPSERT_COUNTDOWN'; item: CountdownItem }
  | { type: 'DELETE_COUNTDOWN'; id: string }
  | { type: 'UPDATE_REMINDERS'; patch: Partial<ReminderSettings> }
  | { type: 'UPDATE_GLOBAL_SETTINGS'; patch: Partial<GlobalSettings> }
  | { type: 'SET_ACTIVE_VIEW'; view: 'week' | 'today' }
  | { type: 'TOGGLE_MOBILE_FRAME' }
  | { type: 'RESTORE_FULL_STATE'; nextState: AppState };

function nextNumericId(items: Array<{ id: number }>): number {
  if (items.length === 0) return 1;
  return Math.max(...items.map((i) => i.id)) + 1;
}

function updateActiveSchedule(state: AppState, updater: (s: ScheduleTable) => ScheduleTable): AppState {
  return {
    ...state,
    schedules: state.schedules.map((s) => (s.id === state.activeScheduleId ? updater(s) : s)),
  };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_ACTIVE_SCHEDULE': {
      if (!state.schedules.some((s) => s.id === action.id)) return state;
      return { ...state, activeScheduleId: action.id };
    }

    case 'CREATE_SCHEDULE': {
      const current = state.schedules.find((s) => s.id === state.activeScheduleId) || state.schedules[0];
      const id = nextNumericId(state.schedules);
      const newSched: ScheduleTable = {
        id,
        tableName: action.tableName.trim() || `新课表 ${id}`,
        startDate: action.startDate || current.startDate,
        maxWeek: action.maxWeek ?? current.maxWeek,
        nodes: action.nodes ?? current.nodes,
        timeTableId: current.timeTableId,
        appearance: {
          ...(state.globalSettings.defaultAppearance ?? DEFAULT_APPEARANCE),
          themeMode: current.appearance.themeMode,
        },
        courses: [],
        courseTimes: [],
      };
      return {
        ...state,
        activeScheduleId: id,
        schedules: [...state.schedules, newSched],
      };
    }

    case 'DUPLICATE_SCHEDULE': {
      const src = state.schedules.find((s) => s.id === action.id);
      if (!src) return state;
      const id = nextNumericId(state.schedules);
      const copy: ScheduleTable = {
        ...JSON.parse(JSON.stringify(src)),
        id,
        tableName: `${src.tableName} (副本)`,
      };
      return {
        ...state,
        activeScheduleId: id,
        schedules: [...state.schedules, copy],
      };
    }

    case 'UPDATE_SCHEDULE_META': {
      return {
        ...state,
        schedules: state.schedules.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)),
      };
    }

    case 'DELETE_SCHEDULE': {
      if (state.schedules.length <= 1) return state;
      const remaining = state.schedules.filter((s) => s.id !== action.id);
      const activeId = state.activeScheduleId === action.id ? remaining[0].id : state.activeScheduleId;
      return {
        ...state,
        activeScheduleId: activeId,
        schedules: remaining,
      };
    }

    case 'CLEAR_SCHEDULE_COURSES': {
      return {
        ...state,
        schedules: state.schedules.map((s) =>
          s.id === action.id ? { ...s, courses: [], courseTimes: [] } : s,
        ),
      };
    }

    case 'IMPORT_SCHEDULE': {
      const { payload, mode } = action;
      let nextTimeTables = state.timeTables;
      let targetTimeTableId = (state.schedules.find((s) => s.id === state.activeScheduleId) || state.schedules[0]).timeTableId;

      if (payload.timeTable && payload.timeTable.nodes.length > 0) {
        const newTtId = nextNumericId(state.timeTables);
        nextTimeTables = [...state.timeTables, { ...payload.timeTable, id: newTtId }];
        targetTimeTableId = newTtId;
      }

      if (mode === 'overwrite') {
        return {
          ...state,
          timeTables: nextTimeTables,
          schedules: state.schedules.map((s) =>
            s.id === state.activeScheduleId
              ? {
                  ...s,
                  tableName: payload.tableName || s.tableName,
                  startDate: payload.startDate || s.startDate,
                  maxWeek: payload.maxWeek ?? s.maxWeek,
                  nodes: payload.nodes ?? s.nodes,
                  timeTableId: targetTimeTableId,
                  courses: payload.courses,
                  courseTimes: payload.courseTimes,
                }
              : s,
          ),
        };
      }

      const current = state.schedules.find((s) => s.id === state.activeScheduleId) || state.schedules[0];
      const newId = nextNumericId(state.schedules);
      const newSched: ScheduleTable = {
        id: newId,
        tableName: payload.tableName || `导入课表 ${newId}`,
        startDate: payload.startDate || current.startDate,
        maxWeek: payload.maxWeek ?? DEFAULT_MAX_WEEK,
        nodes: payload.nodes ?? DEFAULT_NODES_PER_DAY,
        timeTableId: targetTimeTableId,
        appearance: { ...DEFAULT_APPEARANCE, themeMode: current.appearance.themeMode, accentColor: current.appearance.accentColor },
        courses: payload.courses,
        courseTimes: payload.courseTimes,
      };
      return {
        ...state,
        timeTables: nextTimeTables,
        activeScheduleId: newId,
        schedules: [...state.schedules, newSched],
      };
    }

    case 'SAVE_COURSE': {
      return updateActiveSchedule(state, (s) => {
        const courseId = action.course.id ?? nextNumericId(s.courses);
        const courseObj: Course = {
          id: courseId,
          courseName: action.course.courseName.trim(),
          color: action.course.color,
          credit: action.course.credit,
          note: action.course.note,
        };

        const exists = s.courses.some((c) => c.id === courseId);
        const nextCourses = exists
          ? s.courses.map((c) => (c.id === courseId ? courseObj : c))
          : [...s.courses, courseObj];

        const otherTimes = s.courseTimes.filter((ct) => ct.courseId !== courseId);
        let nextCtId = nextNumericId(otherTimes);
        const newTimes: CourseTime[] = action.courseTimes.map((slot) => ({
          ...slot,
          id: nextCtId++,
          courseId,
        }));

        return {
          ...s,
          courses: nextCourses,
          courseTimes: [...otherTimes, ...newTimes],
        };
      });
    }

    case 'ADD_COURSE_SLOT': {
      return updateActiveSchedule(state, (s) => {
        const id = nextNumericId(s.courseTimes);
        return {
          ...s,
          courseTimes: [...s.courseTimes, { ...action.slot, id, courseId: action.courseId }],
        };
      });
    }

    case 'DELETE_COURSE_SLOT': {
      return updateActiveSchedule(state, (s) => {
        const remainingTimes = s.courseTimes.filter((ct) => ct.id !== action.courseTimeId);
        const usedCourseIds = new Set(remainingTimes.map((ct) => ct.courseId));
        return {
          ...s,
          courseTimes: remainingTimes,
          courses: s.courses.filter((c) => usedCourseIds.has(c.id)),
        };
      });
    }

    case 'SPLIT_SINGLE_WEEK_DELETE': {
      return updateActiveSchedule(state, (s) => {
        const nextTimes: CourseTime[] = [];
        for (const ct of s.courseTimes) {
          if (ct.id !== action.courseTimeId) {
            nextTimes.push(ct);
            continue;
          }
          const remaining = removeSingleWeekFromCourseTime(ct, action.targetWeek, s.maxWeek);
          if (remaining) nextTimes.push(remaining);
        }
        const usedCourseIds = new Set(nextTimes.map((ct) => ct.courseId));
        return {
          ...s,
          courseTimes: nextTimes,
          courses: s.courses.filter((c) => usedCourseIds.has(c.id)),
        };
      });
    }

    case 'SPLIT_SINGLE_WEEK_UPDATE': {
      return updateActiveSchedule(state, (s) => {
        const target = s.courseTimes.find((ct) => ct.id === action.courseTimeId);
        if (!target) return s;
        const remaining = removeSingleWeekFromCourseTime(target, action.targetWeek, s.maxWeek);
        const others = s.courseTimes.filter((ct) => ct.id !== action.courseTimeId);
        const nextTimes = remaining ? [...others, remaining] : others;
        const singleSlot: CourseTime = {
          ...target,
          ...action.patch,
          id: nextNumericId(nextTimes),
          startWeek: action.targetWeek,
          endWeek: action.targetWeek,
          type: 0,
          customWeeks: undefined,
        };
        return {
          ...s,
          courseTimes: [...nextTimes, singleSlot],
        };
      });
    }

    case 'DELETE_COURSE': {
      return updateActiveSchedule(state, (s) => ({
        ...s,
        courses: s.courses.filter((c) => c.id !== action.courseId),
        courseTimes: s.courseTimes.filter((ct) => ct.courseId !== action.courseId),
      }));
    }

    case 'RANDOMIZE_COLORS': {
      return updateActiveSchedule(state, (s) => {
        const palette = [...WAKEUP_COURSE_COLORS].sort(() => Math.random() - 0.5);
        return {
          ...s,
          courses: s.courses.map((c, idx) => ({
            ...c,
            color: palette[idx % palette.length],
          })),
        };
      });
    }

    case 'UPDATE_APPEARANCE': {
      return updateActiveSchedule(state, (s) => ({
        ...s,
        appearance: { ...s.appearance, ...action.patch },
      }));
    }

    case 'RESET_APPEARANCE': {
      return updateActiveSchedule(state, (s) => ({
        ...s,
        appearance: { ...DEFAULT_APPEARANCE, themeMode: s.appearance.themeMode },
      }));
    }

    case 'SAVE_APPEARANCE_AS_DEFAULT': {
      const current = state.schedules.find((s) => s.id === state.activeScheduleId) || state.schedules[0];
      return {
        ...state,
        globalSettings: {
          ...state.globalSettings,
          defaultAppearance: { ...current.appearance },
        },
      };
    }

    case 'UPSERT_TIMETABLE': {
      const exists = state.timeTables.some((t) => t.id === action.timeTable.id);
      return {
        ...state,
        timeTables: exists
          ? state.timeTables.map((t) => (t.id === action.timeTable.id ? action.timeTable : t))
          : [...state.timeTables, action.timeTable],
      };
    }

    case 'DELETE_TIMETABLE': {
      if (state.timeTables.length <= 1) return state;
      const remaining = state.timeTables.filter((t) => t.id !== action.id);
      const fallbackId = remaining[0].id;
      return {
        ...state,
        timeTables: remaining,
        schedules: state.schedules.map((s) =>
          s.timeTableId === action.id ? { ...s, timeTableId: fallbackId } : s,
        ),
      };
    }

    case 'UPSERT_HOLIDAY': {
      const exists = state.holidayOverrides.some((h) => h.id === action.item.id || h.date === action.item.date);
      const next = exists
        ? state.holidayOverrides.map((h) =>
            h.id === action.item.id || h.date === action.item.date ? action.item : h,
          )
        : [...state.holidayOverrides, action.item];
      next.sort((a, b) => a.date.localeCompare(b.date));
      return { ...state, holidayOverrides: next };
    }

    case 'DELETE_HOLIDAY': {
      return {
        ...state,
        holidayOverrides: state.holidayOverrides.filter((h) => h.id !== action.id),
      };
    }

    case 'UPSERT_DATE_ADJUSTMENT': {
      const next = state.dateAdjustments
        .filter((a) => a.id !== action.item.id)
        .concat(action.item)
        .sort((a, b) => a.fromDate.localeCompare(b.fromDate));
      return { ...state, dateAdjustments: next };
    }

    case 'DELETE_DATE_ADJUSTMENT': {
      return {
        ...state,
        dateAdjustments: state.dateAdjustments.filter((a) => a.id !== action.id),
      };
    }

    case 'SWAP_WEEKS': {
      return updateActiveSchedule(state, (s) => ({
        ...s,
        courseTimes: swapScheduleWeeks(s.courseTimes, action.weekA, action.weekB, s.maxWeek),
      }));
    }

    case 'SHIFT_WEEKS': {
      return updateActiveSchedule(state, (s) => ({
        ...s,
        courseTimes: shiftScheduleWeeks(s.courseTimes, action.fromWeek, action.deltaWeeks, s.maxWeek),
      }));
    }

    case 'UPSERT_COUNTDOWN': {
      const exists = state.countdowns.some((c) => c.id === action.item.id);
      const next = exists
        ? state.countdowns.map((c) => (c.id === action.item.id ? action.item : c))
        : [...state.countdowns, action.item];
      next.sort((a, b) => a.date.localeCompare(b.date));
      return { ...state, countdowns: next };
    }

    case 'DELETE_COUNTDOWN': {
      return {
        ...state,
        countdowns: state.countdowns.filter((c) => c.id !== action.id),
      };
    }

    case 'UPDATE_REMINDERS': {
      return { ...state, reminders: { ...state.reminders, ...action.patch } };
    }

    case 'UPDATE_GLOBAL_SETTINGS': {
      return { ...state, globalSettings: { ...state.globalSettings, ...action.patch } };
    }

    case 'SET_ACTIVE_VIEW': {
      return { ...state, activeView: action.view };
    }

    case 'TOGGLE_MOBILE_FRAME': {
      return { ...state, compactMobileFrame: !state.compactMobileFrame };
    }

    case 'RESTORE_FULL_STATE': {
      return action.nextState;
    }

    default:
      return state;
  }
}

interface ScheduleContextValue {
  state: AppState;
  activeSchedule: ScheduleTable;
  activeTimeTable: TimeTable;
  currentSemesterWeek: number;
  displayWeek: number;
  setDisplayWeek: (week: number) => void;
  goToCurrentWeek: () => void;
  isDark: boolean;
  wallpaperDataUrl: string | null;
  refreshWallpaper: (imageId: string) => Promise<void>;
  clearWallpaper: () => Promise<void>;
  dispatch: React.Dispatch<Action>;
  toast: (text: string, kind?: ToastKind) => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null);

export const ScheduleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, () => loadAppState() ?? createInitialAppState());

  const activeSchedule = useMemo(
    () => state.schedules.find((s) => s.id === state.activeScheduleId) || state.schedules[0],
    [state.schedules, state.activeScheduleId],
  );

  const activeTimeTable = useMemo(
    () => state.timeTables.find((t) => t.id === activeSchedule.timeTableId) || state.timeTables[0],
    [state.timeTables, activeSchedule.timeTableId],
  );

  const currentSemesterWeek = useMemo(
    () => getCurrentSemesterWeek(activeSchedule.startDate),
    [activeSchedule.startDate],
  );

  const [displayWeek, setDisplayWeekRaw] = useState<number>(() => {
    const w = getCurrentSemesterWeek(activeSchedule.startDate);
    return Math.min(Math.max(1, w), activeSchedule.maxWeek);
  });

  // Reset displayWeek when switching schedules
  useEffect(() => {
    const w = getCurrentSemesterWeek(activeSchedule.startDate);
    setDisplayWeekRaw(Math.min(Math.max(1, w), activeSchedule.maxWeek));
  }, [activeSchedule.id, activeSchedule.startDate, activeSchedule.maxWeek]);

  const setDisplayWeek = useCallback(
    (week: number) => {
      setDisplayWeekRaw(Math.min(Math.max(1, week), activeSchedule.maxWeek));
    },
    [activeSchedule.maxWeek],
  );

  const goToCurrentWeek = useCallback(() => {
    const w = getCurrentSemesterWeek(activeSchedule.startDate);
    setDisplayWeekRaw(Math.min(Math.max(1, w), activeSchedule.maxWeek));
  }, [activeSchedule.startDate, activeSchedule.maxWeek]);

  // Persist to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Resolve dark mode
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark =
    activeSchedule.appearance.themeMode === 'dark'
      ? true
      : activeSchedule.appearance.themeMode === 'light'
        ? false
        : systemDark;

  // Apply theme class & accent CSS variables to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    const accent = activeSchedule.appearance.accentColor || '#FF5C77';
    root.style.setProperty('--accent', accent);
    const m = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(accent);
    if (m) {
      const r = parseInt(m[1], 16);
      const g = parseInt(m[2], 16);
      const b = parseInt(m[3], 16);
      root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#171a21' : accent);
  }, [isDark, activeSchedule.appearance.accentColor]);

  // Load wallpaper from IndexedDB when activeSchedule changes
  const [wallpaperDataUrl, setWallpaperDataUrl] = useState<string | null>(null);

  const refreshWallpaper = useCallback(async (imageId: string) => {
    if (!imageId) {
      setWallpaperDataUrl(null);
      return;
    }
    const data = await getWallpaperImage(imageId);
    setWallpaperDataUrl(data);
  }, []);

  useEffect(() => {
    if (activeSchedule.appearance.backgroundType === 'image' && activeSchedule.appearance.backgroundImageId) {
      refreshWallpaper(activeSchedule.appearance.backgroundImageId);
    } else {
      setWallpaperDataUrl(null);
    }
  }, [activeSchedule.appearance.backgroundType, activeSchedule.appearance.backgroundImageId, refreshWallpaper]);

  const clearWallpaper = useCallback(async () => {
    const oldId = activeSchedule.appearance.backgroundImageId;
    if (oldId) await deleteWallpaperImage(oldId);
    setWallpaperDataUrl(null);
    dispatch({
      type: 'UPDATE_APPEARANCE',
      patch: { backgroundImageId: '', backgroundType: 'none' },
    });
  }, [activeSchedule.appearance.backgroundImageId]);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const value: ScheduleContextValue = {
    state,
    activeSchedule,
    activeTimeTable,
    currentSemesterWeek,
    displayWeek,
    setDisplayWeek,
    goToCurrentWeek,
    isDark,
    wallpaperDataUrl,
    refreshWallpaper,
    clearWallpaper,
    dispatch,
    toast,
    toasts,
    dismissToast,
  };

  return <ScheduleContext.Provider value={value}>{children}</ScheduleContext.Provider>;
};

export function useScheduleStore(): ScheduleContextValue {
  const ctx = useContext(ScheduleContext);
  if (!ctx) throw new Error('useScheduleStore must be used inside ScheduleProvider');
  return ctx;
}
