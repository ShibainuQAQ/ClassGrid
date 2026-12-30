import { AppState, ScheduleTable } from '../types/schedule';
import { DEFAULT_APPEARANCE, DEFAULT_TIMETABLES } from './presets';
import { addDays, formatLocalDate, getIsoWeekday, getMondayOfWeek } from '../utils/dateUtils';

export function createInitialAppState(): AppState {
  const today = new Date();
  const thisMonday = getMondayOfWeek(today);
  // Anchor Week 1 to 4 weeks ago so today is always Week 5 of a 20-week semester
  const week1Monday = addDays(thisMonday, -28);
  const startDate = formatLocalDate(week1Monday);

  // Pick a holiday override on a Saturday in Week 5 or next week so it's easy to notice
  const week5Sat = formatLocalDate(addDays(thisMonday, 5));
  const todayIso = getIsoWeekday(today);
  const nextWeekWed = formatLocalDate(addDays(thisMonday, 9));

  const mainSchedule: ScheduleTable = {
    id: 1,
    tableName: '2026秋·主修课表',
    startDate,
    maxWeek: 20,
    nodes: 12,
    timeTableId: 1,
    appearance: {
      ...DEFAULT_APPEARANCE,
    },
    courses: [
      { id: 101, courseName: '数据结构与算法', color: '#F5828E', credit: 4, note: '必修课，期中上机考试' },
      { id: 102, courseName: '高等数学（上）', color: '#68B5F6', credit: 5, note: '习题课按单双周分开' },
      { id: 103, courseName: '大学英语 IV', color: '#6AD2B0', credit: 2, note: '带上听力耳机' },
      { id: 104, courseName: '操作系统原理', color: '#9D9BF6', credit: 3.5, note: '含 xv6 实验' },
      { id: 105, courseName: '计算机网络', color: '#F6B463', credit: 3, note: 'Wireshark 抓包实验' },
      { id: 106, courseName: '人工智能导论', color: '#5AC8D8', credit: 2.5, note: '第6周开始上课（用于演示非本周课程）' },
      { id: 107, courseName: '大学物理实验', color: '#B6D96B', credit: 1.5, note: '单周实验，穿实验服' },
      { id: 108, courseName: '形势与政策', color: '#F596B8', credit: 1, note: '双周授课' },
      { id: 109, courseName: '软件工程实践', color: '#7DA0FA', credit: 2, note: '小组项目答辩' },
      { id: 110, courseName: '体育（羽毛球）', color: '#E9967A', credit: 1, note: '自备球拍，与网络实验故意冲突用于演示冲突卡片' },
    ],
    courseTimes: [
      // 数据结构与算法
      {
        id: 1001, courseId: 101, day: 1, startNode: 1, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '林致远', room: '教一 302', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 1002, courseId: 101, day: 3, startNode: 3, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '林致远', room: '教一 302', ownTime: false, startTime: '', endTime: '',
      },
      // 高等数学（上）
      {
        id: 1003, courseId: 102, day: 2, startNode: 1, step: 2, startWeek: 1, endWeek: 18, type: 0,
        teacher: '陈思明', room: '理教 105', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 1004, courseId: 102, day: 4, startNode: 1, step: 2, startWeek: 1, endWeek: 18, type: 0,
        teacher: '陈思明', room: '理教 105', ownTime: false, startTime: '', endTime: '',
      },
      // 大学英语 IV
      {
        id: 1005, courseId: 103, day: 1, startNode: 3, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: 'Sarah Wu', room: '外语楼 208', ownTime: false, startTime: '', endTime: '',
      },
      // 操作系统原理
      {
        id: 1006, courseId: 104, day: 2, startNode: 5, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '周立衡', room: '信息楼 410', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 1007, courseId: 104, day: 5, startNode: 3, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '周立衡', room: '信息楼 410', ownTime: false, startTime: '', endTime: '',
      },
      // 计算机网络
      {
        id: 1008, courseId: 105, day: 3, startNode: 5, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '徐明辉', room: '实验楼 B203', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 1009, courseId: 105, day: 5, startNode: 5, step: 2, startWeek: 1, endWeek: 14, type: 0,
        teacher: '徐明辉', room: '信息楼 201', ownTime: false, startTime: '', endTime: '',
      },
      // 人工智能导论 (Week 6-18, non-current-week in Week 5!)
      {
        id: 1010, courseId: 106, day: 4, startNode: 5, step: 2, startWeek: 6, endWeek: 18, type: 0,
        teacher: '陆知行', room: 'AI 中心 101', ownTime: false, startTime: '', endTime: '',
      },
      // 大学物理实验 (Odd weeks, 3 nodes)
      {
        id: 1011, courseId: 107, day: 1, startNode: 5, step: 3, startWeek: 1, endWeek: 15, type: 1,
        teacher: '赵海峰', room: '物理实验楼 304', ownTime: false, startTime: '', endTime: '',
      },
      // 形势与政策 (Even weeks -> non-current-week in Week 5)
      {
        id: 1012, courseId: 108, day: 2, startNode: 9, step: 2, startWeek: 2, endWeek: 16, type: 2,
        teacher: '韩雪梅', room: '大礼堂报告厅', ownTime: false, startTime: '', endTime: '',
      },
      // 软件工程实践 (Custom weeks)
      {
        id: 1013, courseId: 109, day: 4, startNode: 9, step: 2, startWeek: 1, endWeek: 16, type: 0,
        customWeeks: [3, 5, 7, 9, 11, 13, 15],
        teacher: '宋雨晴', room: '创客空间 2F', ownTime: false, startTime: '', endTime: '',
      },
      // 体育（羽毛球） — intentional conflict on Wednesday 5-6 in Weeks 1-16
      {
        id: 1014, courseId: 110, day: 3, startNode: 5, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '李建军', room: '体育馆 2 号场', ownTime: false, startTime: '', endTime: '',
      },
    ],
  };

  // Ensure today always feels alive with at least 1 class even on weekends if user visits
  if (todayIso >= 6) {
    mainSchedule.courseTimes.push({
      id: 1015,
      courseId: 109,
      day: 6,
      startNode: 3,
      step: 2,
      startWeek: 1,
      endWeek: 16,
      type: 0,
      teacher: '宋雨晴',
      room: '创客空间 2F',
      ownTime: false,
      startTime: '',
      endTime: '',
    });
  }

  const minorSchedule: ScheduleTable = {
    id: 2,
    tableName: '辅修·经济学',
    startDate,
    maxWeek: 18,
    nodes: 12,
    timeTableId: 1,
    appearance: {
      ...DEFAULT_APPEARANCE,
      accentColor: '#3B82F6',
    },
    courses: [
      { id: 201, courseName: '微观经济学', color: '#5AC8D8', credit: 3, note: '辅修必修' },
      { id: 202, courseName: '计量经济学', color: '#9D9BF6', credit: 3, note: '需准备 Stata' },
      { id: 203, courseName: '金融市场学', color: '#F6B463', credit: 2, note: '案例讨论' },
    ],
    courseTimes: [
      {
        id: 2001, courseId: 201, day: 2, startNode: 9, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '吴雅婷', room: '经管楼 204', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 2002, courseId: 202, day: 4, startNode: 9, step: 2, startWeek: 1, endWeek: 16, type: 0,
        teacher: '沈景行', room: '经管楼 312', ownTime: false, startTime: '', endTime: '',
      },
      {
        id: 2003, courseId: 203, day: 6, startNode: 1, step: 2, startWeek: 1, endWeek: 12, type: 0,
        teacher: '方铭', room: '经管楼 108', ownTime: false, startTime: '', endTime: '',
      },
    ],
  };

  return {
    version: 1,
    activeScheduleId: 1,
    schedules: [mainSchedule, minorSchedule],
    timeTables: DEFAULT_TIMETABLES,
    holidayOverrides: [
      {
        id: 'ov-sample-1',
        date: nextWeekWed,
        mode: 'holiday',
        label: '校庆调休',
      },
      {
        id: 'ov-sample-2',
        date: week5Sat,
        mode: 'makeup',
        label: '补周一课',
        sourceDay: 1,
      },
    ],
    countdowns: [
      {
        id: 'cd-1',
        title: '数据结构期中上机',
        date: formatLocalDate(addDays(today, 12)),
        time: '14:00',
        category: 'exam',
        location: '计算中心 302',
        seat: 'A-18',
        courseName: '数据结构与算法',
        color: '#FF5C77',
        pinned: true,
      },
      {
        id: 'cd-2',
        title: '英语六级笔试',
        date: formatLocalDate(addDays(today, 38)),
        time: '15:00',
        category: 'exam',
        location: '外语楼 104',
        seat: '12 号',
        color: '#3B82F6',
        pinned: true,
      },
      {
        id: 'cd-3',
        title: 'OS xv6 实验提交',
        date: formatLocalDate(addDays(today, 5)),
        time: '23:59',
        category: 'deadline',
        courseName: '操作系统原理',
        color: '#8B5CF6',
        pinned: false,
      },
      {
        id: 'cd-4',
        title: '寒假开始',
        date: formatLocalDate(addDays(today, 75)),
        category: 'holiday',
        color: '#10B981',
        pinned: false,
      },
    ],
    reminders: {
      enabled: false,
      minutesBefore: 15,
      soundEnabled: true,
      notifyNextDayPreview: false,
    },
    activeView: 'week',
    compactMobileFrame: false,
  };
}
