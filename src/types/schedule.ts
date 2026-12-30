export interface TimeNode {
  node: number;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export interface TimeTable {
  id: number;
  name: string;
  courseLen: number;
  sameLen: boolean;
  sameBreakLen: boolean;
  theBreakLen: number;
  nodes: TimeNode[];
}

export interface Course {
  id: number;
  courseName: string;
  color: string; // #RRGGBB
  credit: number;
  note: string;
}

export interface CourseTime {
  id: number;
  courseId: number;
  day: number; // 1 = Mon .. 7 = Sun
  startNode: number; // 1-based
  step: number; // number of consecutive nodes
  startWeek: number;
  endWeek: number;
  type: 0 | 1 | 2; // 0 = all, 1 = odd, 2 = even
  customWeeks?: number[]; // if non-empty, takes precedence over startWeek/endWeek/type
  teacher: string;
  room: string;
  ownTime: boolean;
  startTime: string; // HH:mm (used when ownTime === true)
  endTime: string;   // HH:mm (used when ownTime === true)
}

export interface AppearanceConfig {
  themeMode: 'light' | 'dark' | 'system';
  accentColor: string;
  backgroundType: 'none' | 'solid' | 'gradient' | 'image';
  backgroundColor: string;
  backgroundGradient: string;
  backgroundImageId: string;
  backgroundBlur: number; // 0..24 px
  backgroundDim: number;  // -0.6 (brighten) .. +0.75 (darken)
  itemHeight: number;     // 44..96 px per node
  itemRadius: number;     // 0..20 px
  itemAlpha: number;      // 0.35..1
  itemTextSize: number;   // 10..15 px
  textColorMode: 'auto' | 'white' | 'dark';
  borderStyle: 'none' | 'solid' | 'dashed';
  showGridLines: boolean;
  showTime: boolean;
  showDate: boolean;
  showTeacher: boolean;
  showRoomPrefix: boolean;
  showOtherWeekCourse: boolean;
  showSat: boolean;
  showSun: boolean;
  sundayFirst: boolean;
}

export interface ScheduleTable {
  id: number;
  tableName: string;
  startDate: string; // YYYY-MM-DD (Monday of Week 1)
  maxWeek: number;
  nodes: number;
  timeTableId: number;
  appearance: AppearanceConfig;
  courses: Course[];
  courseTimes: CourseTime[];
}

export interface HolidayOverride {
  id: string;
  date: string; // YYYY-MM-DD
  mode: 'holiday' | 'makeup';
  label: string;
  sourceDay?: number;  // 1..7 (used when mode === 'makeup')
  sourceWeek?: number; // optional fixed week to pull classes from
}

export interface CountdownItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  category: 'exam' | 'deadline' | 'holiday' | 'custom';
  location?: string;
  seat?: string;
  courseName?: string;
  color: string;
  pinned?: boolean;
}

export interface ReminderSettings {
  enabled: boolean;
  minutesBefore: number;
  soundEnabled: boolean;
  notifyNextDayPreview: boolean;
}

export interface AppState {
  version: number;
  activeScheduleId: number;
  schedules: ScheduleTable[];
  timeTables: TimeTable[];
  holidayOverrides: HolidayOverride[];
  countdowns: CountdownItem[];
  reminders: ReminderSettings;
  activeView: 'week' | 'today';
  compactMobileFrame: boolean;
}

export interface ResolvedCourseSlot {
  course: Course;
  courseTime: CourseTime;
  isCurrentWeek: boolean;
  isMakeup?: boolean;
  startTimeText: string;
  endTimeText: string;
}

export interface SlotCluster {
  day: number;
  startNode: number;
  endNode: number;
  items: ResolvedCourseSlot[];
  hasConflict: boolean;
  isAllOtherWeek: boolean;
}

export interface DayResolvedInfo {
  dateStr: string;
  dayOfWeek: number; // 1..7
  month: number;
  dayOfMonth: number;
  isToday: boolean;
  override?: HolidayOverride;
  slots: ResolvedCourseSlot[];
  clusters: SlotCluster[];
}

export interface ScheduleConflict {
  week: number;
  day: number;
  startNode: number;
  endNode: number;
  entries: Array<{ course: Course; courseTime: CourseTime }>;
}

export interface ImportedSchedulePayload {
  tableName: string;
  startDate?: string;
  maxWeek?: number;
  nodes?: number;
  timeTable?: TimeTable;
  courses: Course[];
  courseTimes: CourseTime[];
  warnings?: string[];
}

export interface UpdateApkAsset {
  name: string;
  downloadUrl: string;
  size: number;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  publishedAt: string;
  htmlUrl: string;
  apkAsset?: UpdateApkAsset;
  hasUpdate: boolean;
}

export type ActiveModal =
  | null
  | { type: 'courseDetail'; slots: ResolvedCourseSlot[]; day: number; week: number; dateStr: string }
  | { type: 'courseEditor'; courseId?: number; prefillDay?: number; prefillNode?: number; addSlotOnly?: boolean }
  | { type: 'courseList'; initialTab?: 'all' | 'conflicts' }
  | { type: 'scheduleManager' }
  | { type: 'timeTable' }
  | { type: 'appearance' }
  | { type: 'import'; initialTab?: 'edu' | 'token' | 'file' | 'excel' }
  | { type: 'export'; initialTab?: 'share' | 'file' | 'ics' | 'image' | 'backup' }
  | { type: 'holiday' }
  | { type: 'countdown' }
  | { type: 'widget' }
  | { type: 'reminders' }
  | { type: 'update'; initialResult?: UpdateCheckResult };
