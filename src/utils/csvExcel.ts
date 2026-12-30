import * as XLSX from 'xlsx';
import { Course, CourseTime, ImportedSchedulePayload, ScheduleTable } from '../types/schedule';
import { WAKEUP_COURSE_COLORS } from '../data/presets';
import { parseWeekExpression } from './eduParser';
import { formatWeeksSummary } from './dateUtils';
import { triggerDownload } from './storage';

const CSV_HEADERS = ['课程名称', '星期', '开始节数', '结束节数', '老师', '地点', '周数'] as const;

export interface ParsedSheetRow {
  课程名称?: string;
  星期?: string | number;
  开始节数?: string | number;
  结束节数?: string | number;
  老师?: string;
  地点?: string;
  周数?: string;
  学分?: string | number;
  备注?: string;
}

function parseWeekdayCell(val: unknown): number {
  const s = String(val ?? '').trim();
  const map: Record<string, number> = {
    '1': 1, 一: 1, 周一: 1, 星期一: 1,
    '2': 2, 二: 2, 周二: 2, 星期二: 2,
    '3': 3, 三: 3, 周三: 3, 星期三: 3,
    '4': 4, 四: 4, 周四: 4, 星期四: 4,
    '5': 5, 五: 5, 周五: 5, 星期五: 5,
    '6': 6, 六: 6, 周六: 6, 星期六: 6,
    '7': 7, 日: 7, 天: 7, 周日: 7, 周天: 7, 星期日: 7, 星期天: 7,
  };
  return map[s] || Math.min(7, Math.max(1, parseInt(s, 10) || 1));
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Convert a ScheduleTable into UTF-8 CSV rows matching the WakeUp standard template.
 */
export function scheduleToCsvString(schedule: ScheduleTable): string {
  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const lines: string[] = [CSV_HEADERS.join(',')];

  for (const ct of schedule.courseTimes) {
    const course = courseMap.get(ct.courseId);
    if (!course) continue;
    const endNode = ct.startNode + Math.max(1, ct.step) - 1;
    const weekStr = formatWeeksSummary(ct).replace(/^第/, '').replace(/周$/, '');
    lines.push(
      [
        course.courseName,
        ct.day,
        ct.startNode,
        endNode,
        ct.teacher,
        ct.room,
        weekStr,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function getCsvTemplateString(): string {
  const rows = [
    CSV_HEADERS.join(','),
    '高等数学,1,1,2,张老师,教一 101,1-16',
    '大学英语,3,3,4,李老师,外语楼 208,1-15单',
    '数据结构实验,5,5,7,王老师,实验楼 302,"2,4,6-10"',
  ];
  return '\uFEFF' + rows.join('\r\n');
}

export function downloadCsvTemplate(): void {
  const blob = new Blob([getCsvTemplateString()], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'WakeUp课表导入模板.csv');
}

export function downloadXlsxTemplate(): void {
  const data = [
    [...CSV_HEADERS],
    ['高等数学', 1, 1, 2, '张老师', '教一 101', '1-16'],
    ['大学英语', 3, 3, 4, '李老师', '外语楼 208', '1-15单'],
    ['数据结构实验', 5, 5, 7, '王老师', '实验楼 302', '2,4,6-10'],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 18 }, { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws, '课表导入');
  XLSX.writeFile(wb, 'WakeUp课表导入模板.xlsx');
}

export function exportScheduleToCsv(schedule: ScheduleTable): void {
  const csv = scheduleToCsvString(schedule);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${schedule.tableName}.csv`);
}

export function exportScheduleToXlsx(schedule: ScheduleTable): void {
  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const rows: Array<Array<string | number>> = [[...CSV_HEADERS, '学分', '备注']];

  for (const ct of schedule.courseTimes) {
    const course = courseMap.get(ct.courseId);
    if (!course) continue;
    const endNode = ct.startNode + Math.max(1, ct.step) - 1;
    const weekStr = formatWeeksSummary(ct).replace(/^第/, '').replace(/周$/, '');
    rows.push([
      course.courseName,
      ct.day,
      ct.startNode,
      endNode,
      ct.teacher,
      ct.room,
      weekStr,
      course.credit,
      course.note,
    ]);
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 18 }, { wch: 8 }, { wch: 10 }, { wch: 10 },
    { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 8 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, schedule.tableName.slice(0, 31) || '课表');
  XLSX.writeFile(wb, `${schedule.tableName}.xlsx`);
}

/**
 * Parse rows array (from CSV or XLSX) into an ImportedSchedulePayload.
 */
export function parseSpreadsheetRows(
  rows: Array<Record<string, unknown>>,
  tableName = '表格导入课表',
): ImportedSchedulePayload {
  const courseMap = new Map<string, Course>();
  const courseTimes: CourseTime[] = [];
  const warnings: string[] = [];
  let nextCourseId = 1;
  let nextCtId = 1;

  rows.forEach((row, idx) => {
    const name = String(row['课程名称'] ?? row['courseName'] ?? row['课程'] ?? '').trim();
    if (!name) return;

    let course = courseMap.get(name);
    if (!course) {
      const id = nextCourseId++;
      course = {
        id,
        courseName: name,
        color: WAKEUP_COURSE_COLORS[(id - 1) % WAKEUP_COURSE_COLORS.length],
        credit: Number(row['学分'] ?? row['credit'] ?? 0) || 0,
        note: String(row['备注'] ?? row['note'] ?? ''),
      };
      courseMap.set(name, course);
    }

    const day = parseWeekdayCell(row['星期'] ?? row['day'] ?? 1);
    const startNode = Math.max(1, parseInt(String(row['开始节数'] ?? row['起始节次'] ?? row['startNode'] ?? 1), 10) || 1);
    const rawEnd = parseInt(String(row['结束节数'] ?? row['结束节次'] ?? row['endNode'] ?? startNode), 10);
    const step = Math.max(1, Number.isFinite(rawEnd) && rawEnd >= startNode ? rawEnd - startNode + 1 : 1);
    const teacher = String(row['老师'] ?? row['教师'] ?? row['teacher'] ?? '').trim();
    const room = String(row['地点'] ?? row['教室'] ?? row['room'] ?? '').trim();
    const weekRaw = String(row['周数'] ?? row['周次'] ?? row['weeks'] ?? '1-16').trim();
    const weekSpec = parseWeekExpression(weekRaw);

    if (day < 1 || day > 7) {
      warnings.push(`第 ${idx + 2} 行星期无效，已默认设为周一`);
    }

    courseTimes.push({
      id: nextCtId++,
      courseId: course.id,
      day,
      startNode,
      step,
      startWeek: weekSpec.startWeek,
      endWeek: weekSpec.endWeek,
      type: weekSpec.type,
      ...(weekSpec.customWeeks ? { customWeeks: weekSpec.customWeeks } : {}),
      teacher,
      room,
      ownTime: false,
      startTime: '',
      endTime: '',
    });
  });

  if (courseTimes.length === 0) {
    throw new Error('未在表格中找到有效课程数据，请确保表头包含「课程名称、星期、开始节数、结束节数、周数」');
  }

  return {
    tableName,
    maxWeek: Math.max(16, ...courseTimes.map((ct) => ct.endWeek)),
    nodes: Math.max(12, ...courseTimes.map((ct) => ct.startNode + ct.step - 1)),
    courses: Array.from(courseMap.values()),
    courseTimes,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Parse an ArrayBuffer (.xlsx / .xls / .csv) using SheetJS.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  tableName = '表格导入课表',
): ImportedSchedulePayload {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('文件中没有找到工作表');
  }
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return parseSpreadsheetRows(rows, tableName);
}

/**
 * Parse a UTF-8 CSV string directly (convenient for testing and pasted CSV).
 */
export function parseCsvString(csvText: string, tableName = 'CSV导入课表'): ImportedSchedulePayload {
  const clean = csvText.replace(/^\uFEFF/, '');
  const wb = XLSX.read(clean, { type: 'string' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return parseSpreadsheetRows(rows, tableName);
}
