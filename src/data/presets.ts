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
  overrideThemeInDark: true,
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
  system: '正方' | '强智' | 'URP' | '树维' | '青果' | '自研';
  hint: string;
}

export const UNIVERSITY_PRESETS: SchoolPreset[] = [
  { name: '清华大学', system: '自研', hint: '登录 info 门户 -> 课程表 -> 导出/复制网页源码' },
  { name: '北京大学', system: '自研', hint: '登录选课系统 -> 我的课表 -> 复制课表区域文本或 HTML' },
  { name: '浙江大学', system: '正方', hint: '现代教务系统 -> 信息查询 -> 个人课表 -> 右键查看框架源码粘贴' },
  { name: '武汉大学', system: '自研', hint: '本科教务管理系统 -> 我的课表 -> 复制表格 HTML' },
  { name: '华中科技大学', system: '自研', hint: '智慧教务 -> 课表查询 -> 支持 HTML 表格或 Excel 导出导入' },
  { name: '四川大学', system: 'URP', hint: '综合教务 URP -> 本学期课表 -> 复制网页课表区域或源码' },
  { name: '中国科学技术大学', system: '树维', hint: '教务系统 -> 我的课表 -> 粘贴 HTML 源码即可解析' },
  { name: '北京邮电大学', system: '强智', hint: '强智教务 -> 学期理论课表 -> 右键检查复制 <table>' },
  { name: '中山大学', system: '树维', hint: '本科教务系统 -> 课表查询 -> 导出 Excel 或粘贴源码' },
  { name: '南京大学', system: '树维', hint: '教服平台 -> 我的课表 -> 粘贴课表 HTML' },
  { name: '西安交通大学', system: '树维', hint: '教学管理信息系统 -> 我的课表 -> 粘贴课表 HTML' },
  { name: '北京理工大学', system: '强智', hint: '教务系统 -> 个人课表 -> 复制课表表格源码' },
  { name: '哈尔滨工业大学', system: '正方', hint: '教务管理系统 -> 学生课表查询 -> 粘贴 HTML' },
  { name: '电子科技大学', system: '树维', hint: '教务系统 -> 我的课表 -> 复制 <table> HTML 或文本' },
  { name: '中南大学', system: '强智', hint: '强智教务 -> 学期理论课表 -> 复制源码' },
  { name: '厦门大学', system: '正方', hint: '教务系统 -> 个人课表查询 -> 粘贴 HTML' },
  { name: '山东大学', system: '强智', hint: '本科生院系统 -> 我的课表 -> 粘贴源码' },
  { name: '天津大学', system: '树维', hint: '教育教学信息管理系统 -> 粘贴课表 HTML' },
  { name: '同济大学', system: '自研', hint: '1.tongji.edu.cn -> 个人课表 -> 导出 Excel 或粘贴' },
  { name: '上海交通大学', system: '自研', hint: 'i.sjtu.edu.cn -> 课表查询 -> 粘贴源码或 CSV 导入' },
  { name: '东南大学', system: '自研', hint: 'ehall 教务 -> 我的课表 -> 粘贴 HTML 表格' },
  { name: '华南理工大学', system: '正方', hint: '正方教务 -> 课表查询 -> 右键复制表格 HTML' },
  { name: '吉林大学', system: '青果', hint: '教务系统 -> 个人课表 -> 粘贴网页源码' },
  { name: '湖南大学', system: '强智', hint: '强智教务 -> 理论课表 -> 粘贴 <table> HTML' },
  { name: '重庆大学', system: '正方', hint: '正方教务 -> 学生个人课表 -> 粘贴 HTML' },
  { name: '西北工业大学', system: '树维', hint: '翱翔教务 -> 我的课表 -> 粘贴 HTML' },
  { name: '大连理工大学', system: '树维', hint: '教务系统 -> 我的课表 -> 粘贴 HTML' },
  { name: '通用正方教务', system: '正方', hint: '兼容新版正方 V8/V9 与旧版正方表格结构' },
  { name: '通用强智教务', system: '强智', hint: '兼容强智科技标准课表网格' },
  { name: '通用 URP / 树维教务', system: 'URP', hint: '自动识别多行单元格与单双周标注' },
];
