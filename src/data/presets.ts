import { AppearanceConfig, GlobalSettings, ReminderSettings, TimeTable } from '../types/schedule';

export const WAKEUP_COURSE_COLORS: string[] = [
  '#F5828E', // Coral Rose
  '#68B5F6', // Sky Blue
  '#6AD2B0', // Mint Jade
  '#F6B463', // Warm Apricot
  '#9D9BF6', // Soft Lavender
  '#F596B8', // Sakura Pink
  '#5AC8D8', // Aqua Teal
  '#B6D96B', // Matcha Lime
  '#E9967A', // Salmon
  '#7DA0FA', // Periwinkle
  '#C28CE8', // Wisteria
  '#F3A683', // Peach
  '#56B4E9', // Cerulean
  '#81C784', // Sage Green
  '#FFD166', // Honey Yellow
  '#8FA4B8', // Slate Mist
];

export interface AccentTheme {
  id: string;
  name: string;
  color: string;
  soft: string;
}

export const ACCENT_THEMES: AccentTheme[] = [
  { id: 'coral', name: 'WakeUp 珊瑚红', color: '#FF5C77', soft: 'rgba(255, 92, 119, 0.12)' },
  { id: 'blue', name: '晴空蓝', color: '#3B82F6', soft: 'rgba(59, 130, 246, 0.12)' },
  { id: 'teal', name: '薄荷青', color: '#10B981', soft: 'rgba(16, 185, 129, 0.12)' },
  { id: 'violet', name: '芋泥紫', color: '#8B5CF6', soft: 'rgba(139, 92, 246, 0.12)' },
  { id: 'amber', name: '落日橙', color: '#F59E0B', soft: 'rgba(245, 158, 11, 0.14)' },
  { id: 'slate', name: '极简石墨', color: '#475569', soft: 'rgba(71, 85, 105, 0.14)' },
];

export interface BackgroundGradientPreset {
  id: string;
  name: string;
  css: string;
  isDark?: boolean;
}

export const BACKGROUND_GRADIENTS: BackgroundGradientPreset[] = [
  {
    id: 'dawn-peach',
    name: '晨曦桃雾',
    css: 'linear-gradient(160deg, #fff1f2 0%, #ffe4e6 42%, #fef3c7 100%)',
  },
  {
    id: 'sky-breeze',
    name: '海盐蓝天',
    css: 'linear-gradient(160deg, #eff6ff 0%, #e0f2fe 50%, #f0f9ff 100%)',
  },
  {
    id: 'mint-tea',
    name: '青提气泡',
    css: 'linear-gradient(155deg, #ecfdf5 0%, #d1fae5 45%, #e0f2fe 100%)',
  },
  {
    id: 'lavender-milk',
    name: '芋泥牛乳',
    css: 'linear-gradient(160deg, #f5f3ff 0%, #fae8ff 52%, #fff1f2 100%)',
  },
  {
    id: 'sunset-amber',
    name: '橘子汽水',
    css: 'linear-gradient(160deg, #fff7ed 0%, #ffedd5 45%, #fee2e2 100%)',
  },
  {
    id: 'aurora-night',
    name: '极光午夜',
    css: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 50%, #134e4a 100%)',
    isDark: true,
  },
  {
    id: 'ink-violet',
    name: '星夜靛紫',
    css: 'linear-gradient(160deg, #111827 0%, #1f2937 45%, #312e81 100%)',
    isDark: true,
  },
  {
    id: 'rose-dusk',
    name: '暮色蔷薇',
    css: 'linear-gradient(160deg, #1c1917 0%, #3b1d2a 55%, #1e1b4b 100%)',
    isDark: true,
  },
];

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  themeMode: 'light',
  accentColor: '#FF5C77',
  backgroundType: 'none',
  backgroundColor: '#f8f9fb',
  backgroundGradient: BACKGROUND_GRADIENTS[0].css,
  backgroundImageId: '',
  backgroundPosition: 'center',
  backgroundBlur: 0,
  backgroundDim: 0,
  itemHeight: 62,
  itemRadius: 10,
  itemAlpha: 0.94,
  itemTextSize: 12,
  headerTextSize: 12,
  textColorMode: 'white',
  uiTextColorMode: 'auto',
  textAlignCenter: false,
  textVerticalCenter: false,
  tintTextWithCardColor: false,
  borderStyle: 'none',
  borderUseCardColor: false,
  borderColor: '#FFFFFF',
  otherWeekAlpha: 0.42,
  showGridLines: true,
  showTime: true,
  showDate: true,
  showRoom: true,
  showTeacher: true,
  showNote: false,
  showCourseTime: false,
  showRoomPrefix: true,
  showOtherWeekCourse: true,
  showSat: true,
  showSun: true,
  sundayFirst: false,
  bottomBlankSpace: true,
  showEmptyView: true,
  overrideThemeInDark: false,
  holidayDimLevel: 0.55,
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  minutesBefore: 15,
  soundEnabled: true,
  notifyNextDayPreview: false,
  classEndReminder: false,
  countdownReminder: false,
  holidayDnd: true,
  dismissAfterMinutes: 5,
};

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  autoCheckUpdate: true,
  hapticFeedback: true,
  uiMode: 'standard',
  holidayDndEnabled: true,
};

/**
 * Built-in China statutory holidays (2026-2027) for WakeUp's "节假日置灰显示 & 免打扰".
 */
export const CHINA_LEGAL_HOLIDAYS_2026_2027: Record<string, string> = {
  // 2026
  '2026-01-01': '元旦',
  '2026-01-02': '元旦',
  '2026-01-03': '元旦',
  '2026-02-15': '春节',
  '2026-02-16': '除夕',
  '2026-02-17': '春节',
  '2026-02-18': '春节',
  '2026-02-19': '春节',
  '2026-02-20': '春节',
  '2026-02-21': '春节',
  '2026-02-22': '春节',
  '2026-02-23': '春节',
  '2026-04-04': '清明节',
  '2026-04-05': '清明节',
  '2026-04-06': '清明节',
  '2026-05-01': '劳动节',
  '2026-05-02': '劳动节',
  '2026-05-03': '劳动节',
  '2026-05-04': '劳动节',
  '2026-05-05': '劳动节',
  '2026-06-19': '端午节',
  '2026-06-20': '端午节',
  '2026-06-21': '端午节',
  '2026-09-25': '中秋节',
  '2026-09-26': '中秋节',
  '2026-09-27': '中秋节',
  '2026-10-01': '国庆节',
  '2026-10-02': '国庆节',
  '2026-10-03': '国庆节',
  '2026-10-04': '国庆节',
  '2026-10-05': '国庆节',
  '2026-10-06': '国庆节',
  '2026-10-07': '国庆节',
  // 2027
  '2027-01-01': '元旦',
  '2027-01-02': '元旦',
  '2027-01-03': '元旦',
  '2027-02-05': '除夕',
  '2027-02-06': '春节',
  '2027-02-07': '春节',
  '2027-02-08': '春节',
  '2027-02-09': '春节',
  '2027-02-10': '春节',
  '2027-02-11': '春节',
  '2027-04-04': '清明节',
  '2027-04-05': '清明节',
  '2027-04-06': '清明节',
  '2027-05-01': '劳动节',
  '2027-05-02': '劳动节',
  '2027-05-03': '劳动节',
  '2027-05-04': '劳动节',
  '2027-05-05': '劳动节',
  '2027-06-09': '端午节',
  '2027-06-10': '端午节',
  '2027-06-11': '端午节',
  '2027-09-15': '中秋节',
  '2027-09-16': '中秋节',
  '2027-09-17': '中秋节',
  '2027-10-01': '国庆节',
  '2027-10-02': '国庆节',
  '2027-10-03': '国庆节',
  '2027-10-04': '国庆节',
  '2027-10-05': '国庆节',
  '2027-10-06': '国庆节',
  '2027-10-07': '国庆节',
};

export const DEFAULT_TIMETABLES: TimeTable[] = [
  {
    id: 1,
    name: '默认作息表（冬令时）',
    courseLen: 45,
    sameLen: true,
    sameBreakLen: false,
    theBreakLen: 10,
    nodes: [
      { node: 1, startTime: '08:00', endTime: '08:45' },
      { node: 2, startTime: '08:55', endTime: '09:40' },
      { node: 3, startTime: '10:00', endTime: '10:45' },
      { node: 4, startTime: '10:55', endTime: '11:40' },
      { node: 5, startTime: '14:00', endTime: '14:45' },
      { node: 6, startTime: '14:55', endTime: '15:40' },
      { node: 7, startTime: '16:00', endTime: '16:45' },
      { node: 8, startTime: '16:55', endTime: '17:40' },
      { node: 9, startTime: '18:30', endTime: '19:15' },
      { node: 10, startTime: '19:25', endTime: '20:10' },
      { node: 11, startTime: '20:20', endTime: '21:05' },
      { node: 12, startTime: '21:15', endTime: '22:00' },
    ],
  },
  {
    id: 2,
    name: '夏令时作息表',
    courseLen: 45,
    sameLen: true,
    sameBreakLen: false,
    theBreakLen: 10,
    nodes: [
      { node: 1, startTime: '08:00', endTime: '08:45' },
      { node: 2, startTime: '08:55', endTime: '09:40' },
      { node: 3, startTime: '10:00', endTime: '10:45' },
      { node: 4, startTime: '10:55', endTime: '11:40' },
      { node: 5, startTime: '14:30', endTime: '15:15' },
      { node: 6, startTime: '15:25', endTime: '16:10' },
      { node: 7, startTime: '16:30', endTime: '17:15' },
      { node: 8, startTime: '17:25', endTime: '18:10' },
      { node: 9, startTime: '19:00', endTime: '19:45' },
      { node: 10, startTime: '19:55', endTime: '20:40' },
      { node: 11, startTime: '20:50', endTime: '21:35' },
      { node: 12, startTime: '21:45', endTime: '22:30' },
    ],
  },
];

export interface SchoolPreset {
  name: string;
  system: string;
  url: string;
  hint: string;
}

export const UNIVERSITY_PRESETS: SchoolPreset[] = [
  {
    name: '西南交通大学',
    system: '教务网',
    url: 'https://jwc.swjtu.edu.cn/',
    hint: '登录西南交通大学教务网（jwc.swjtu.edu.cn，校外访问需连接校园 VPN）→ 进入「本学期课程表」→ 右键保存为 .html 网页文件上传，或复制 <table> HTML 源码 / 课表文本粘贴到下方即可本地解析导入',
  },
];
