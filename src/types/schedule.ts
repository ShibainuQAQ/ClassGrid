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
  backgroundPosition?: 'center' | 'top' | 'bottom'; // 背景图片对齐
  backgroundBlur: number;        // 0..24 px
  backgroundDim: number;         // -0.6 (brighten) .. +0.75 (darken)
  itemHeight: number;            // 44..96 px per node
  itemRadius: number;            // 0..20 px
  itemAlpha: number;             // 0.35..1
  itemTextSize: number;          // 10..15 px
  headerTextSize: number;        // 10..15 px (表头文字大小)
  textColorMode: 'auto' | 'white' | 'dark';
  uiTextColorMode: 'auto' | 'white' | 'dark'; // 界面文字颜色
  textAlignCenter: boolean;      // 格子文字水平居中
  textVerticalCenter: boolean;   // 格子文字竖直居中
  tintTextWithCardColor: boolean;// 课程文字颜色叠加格子颜色（清透模式）
  borderStyle: 'none' | 'solid' | 'dashed';
  borderUseCardColor: boolean;   // 边框使用格子颜色
  borderColor: string;           // 格子边框颜色
  otherWeekAlpha: number;        // 非本周课程不透明比 0.15..0.85
  showGridLines: boolean;
  showTime: boolean;
  showDate: boolean;
  showRoom: boolean;             // 在格子内显示上课地点
  showTeacher: boolean;          // 在格子内显示授课老师
  showNote: boolean;             // 在格子内显示备注
  showCourseTime: boolean;       // 在格子内显示上课时间
  showRoomPrefix: boolean;       // 上课地点前显示 @
  showOtherWeekCourse: boolean;  // 显示非本周课程
  showSat: boolean;
  showSun: boolean;
  sundayFirst: boolean;
  bottomBlankSpace: boolean;     // 课表下方增加留白区域
  showEmptyView: boolean;        // 显示空视图图片/引导
  overrideThemeInDark: boolean;  // 深色模式时覆盖课表主题
  holidayDimLevel: number;       // 法定节假日课程置灰程度 0.2..0.85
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

export interface DateAdjustment {
  id: string;
  fromDate: string; // YYYY-MM-DD (待移动课程的日期)
  toDate: string;   // YYYY-MM-DD (调整后的日期)
  mode: 'move' | 'swap'; // 移动课程 / 互换两天课程
  label: string;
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
  classEndReminder: boolean;    // 开启下课提醒
  countdownReminder: boolean;   // 倒计时提醒
  holidayDnd: boolean;          // 节假日免打扰
  dismissAfterMinutes: number;  // 开始后几分钟消失
}

export interface GlobalSettings {
  autoCheckUpdate: boolean;
  hapticFeedback: boolean;
  uiMode: 'standard' | 'concise';
  holidayDndEnabled: boolean; // 法定节假日课程置灰显示与免打扰
  defaultAppearance?: AppearanceConfig;
}

export interface AppState {
  version: number;
  activeScheduleId: number;
  schedules: ScheduleTable[];
  timeTables: TimeTable[];
  holidayOverrides: HolidayOverride[];
  dateAdjustments: DateAdjustment[];
  countdowns: CountdownItem[];
  reminders: ReminderSettings;
  globalSettings: GlobalSettings;
  activeView: 'week' | 'today';
  compactMobileFrame: boolean;
}

export interface ResolvedCourseSlot {
  course: Course;
  courseTime: CourseTime;
  isCurrentWeek: boolean;
  isMakeup?: boolean;
  isAdjusted?: boolean;
  isLegalHoliday?: boolean;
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
  isLegalHoliday?: boolean;
  legalHolidayName?: string;
  adjustedLabel?: string;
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
  | { type: 'appearance'; initialSection?: 'background' }
  | { type: 'import'; initialTab?: 'screenshot' | 'edu' | 'token' | 'file' | 'excel'; initialScreenshotDataUrl?: string }
  | { type: 'export'; initialTab?: 'share' | 'file' | 'ics' | 'image' | 'backup' }
  | { type: 'holiday'; initialTab?: 'dateAdjust' | 'weekAdjust' | 'holidays' }
  | { type: 'countdown' }
  | { type: 'widget' }
  | { type: 'reminders' }
  | { type: 'globalSettings' }
  | { type: 'welcomeStar' }
  | { type: 'update'; initialResult?: UpdateCheckResult };
