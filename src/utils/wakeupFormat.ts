import pako from 'pako';
import {
  Course,
  CourseTime,
  ImportedSchedulePayload,
  ScheduleTable,
  TimeNode,
  TimeTable,
} from '../types/schedule';
import { argbIntToHex, hexToArgbInt, normalizeHexColor, toWakeUpHexColor } from './colorUtils';
import { WAKEUP_COURSE_COLORS } from '../data/presets';

/**
 * Serialize a ScheduleTable + TimeTable into the official WakeUp 5-line NDJSON
 * `.wakeup_schedule` format.
 *
 * Line 1: TimeTable meta
 * Line 2: TimeNode[]
 * Line 3: Schedule config + appearance
 * Line 4: Course[]
 * Line 5: CourseTime[]
 */
export function exportToWakeUpFormat(schedule: ScheduleTable, timeTable: TimeTable): string {
  const line1 = {
    courseLen: timeTable.courseLen,
    id: timeTable.id,
    name: timeTable.name,
    sameBreakLen: timeTable.sameBreakLen,
    sameLen: timeTable.sameLen,
    theBreakLen: timeTable.theBreakLen,
  };

  const line2 = timeTable.nodes.map((n) => ({
    endTime: n.endTime,
    node: n.node,
    startTime: n.startTime,
    timeTable: timeTable.id,
  }));

  const app = schedule.appearance;
  const bgColorInt =
    app.backgroundType === 'solid' ? hexToArgbInt(app.backgroundColor, 1) : -1;

  const line3 = {
    background: '',
    courseTextColor: app.textColorMode === 'dark' ? -16777216 : -1,
    id: schedule.id,
    itemAlpha: Math.round(app.itemAlpha * 100),
    itemHeight: Math.round(app.itemHeight),
    itemTextSize: Math.round(app.itemTextSize),
    maxWeek: schedule.maxWeek,
    nodes: schedule.nodes,
    showOtherWeekCourse: app.showOtherWeekCourse,
    showSat: app.showSat,
    showSun: app.showSun,
    showTime: app.showTime,
    startDate: schedule.startDate,
    strokeColor: app.borderStyle === 'none' ? 0 : -2130706433,
    sundayFirst: app.sundayFirst,
    tableName: schedule.tableName,
    textColor: bgColorInt === -1 ? -16777216 : -1,
    timeTable: timeTable.id,
    type: 0,
    widgetCourseTextColor: -1,
    widgetItemAlpha: 80,
    widgetItemHeight: 56,
    widgetItemTextSize: 12,
    widgetStrokeColor: -2130706433,
    widgetTextColor: -16777216,
  };

  const line4 = schedule.courses.map((c) => ({
    color: toWakeUpHexColor(c.color, 1),
    courseName: c.courseName,
    credit: c.credit,
    id: c.id,
    note: c.note,
    tableId: schedule.id,
  }));

  const line5 = schedule.courseTimes.map((ct) => ({
    day: ct.day,
    endTime: ct.ownTime ? ct.endTime : '',
    endWeek: ct.endWeek,
    id: ct.courseId,
    level: 0,
    ownTime: ct.ownTime,
    room: ct.room,
    startNode: ct.startNode,
    startTime: ct.ownTime ? ct.startTime : '',
    startWeek: ct.startWeek,
    step: ct.step,
    teacher: ct.teacher,
    type: ct.type,
    ...(ct.customWeeks && ct.customWeeks.length > 0 ? { customWeeks: ct.customWeeks } : {}),
  }));

  return [
    JSON.stringify(line1),
    JSON.stringify(line2),
    JSON.stringify(line3),
    JSON.stringify(line4),
    JSON.stringify(line5),
  ].join('\n');
}

/**
 * Parse a `.wakeup_schedule` 5-line NDJSON string (also tolerant of trailing blank lines / BOM).
 */
export function parseWakeUpFormat(raw: string): ImportedSchedulePayload {
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 5) {
    throw new Error(`文件格式不完整：需要 5 行 JSON 数据，当前仅检测到 ${lines.length} 行`);
  }

  let l1: Record<string, unknown>;
  let l2: Array<Record<string, unknown>>;
  let l3: Record<string, unknown>;
  let l4: Array<Record<string, unknown>>;
  let l5: Array<Record<string, unknown>>;

  try {
    l1 = JSON.parse(lines[0]);
    l2 = JSON.parse(lines[1]);
    l3 = JSON.parse(lines[2]);
    l4 = JSON.parse(lines[3]);
    l5 = JSON.parse(lines[4]);
  } catch (err) {
    throw new Error(`JSON 解析失败：${err instanceof Error ? err.message : '语法错误'}`);
  }

  if (!Array.isArray(l2) || !Array.isArray(l4) || !Array.isArray(l5)) {
    throw new Error('数据结构异常：第 2、4、5 行必须为 JSON 数组');
  }

  const warnings: string[] = [];

  const nodes: TimeNode[] = l2
    .map((item, idx) => ({
      node: Number(item.node ?? idx + 1),
      startTime: String(item.startTime ?? '08:00'),
      endTime: String(item.endTime ?? '08:45'),
    }))
    .sort((a, b) => a.node - b.node);

  const timeTable: TimeTable = {
    id: Number(l1.id ?? Date.now()),
    name: String(l1.name ?? '导入的作息表'),
    courseLen: Number(l1.courseLen ?? 45),
    sameLen: Boolean(l1.sameLen ?? true),
    sameBreakLen: Boolean(l1.sameBreakLen ?? false),
    theBreakLen: Number(l1.theBreakLen ?? 10),
    nodes,
  };

  // Keep course ID remap stable
  const idMap = new Map<number, number>();
  const courses: Course[] = l4.map((item, idx) => {
    const oldId = Number(item.id ?? idx + 1);
    const newId = idx + 1;
    idMap.set(oldId, newId);

    const rawColor = item.color;
    let color = WAKEUP_COURSE_COLORS[idx % WAKEUP_COURSE_COLORS.length];
    if (typeof rawColor === 'string' && rawColor.trim()) {
      color = normalizeHexColor(rawColor, color);
    } else if (typeof rawColor === 'number') {
      color = argbIntToHex(rawColor).hex;
    }

    return {
      id: newId,
      courseName: String(item.courseName ?? '未命名课程').trim() || '未命名课程',
      color,
      credit: Number(item.credit ?? 0) || 0,
      note: String(item.note ?? ''),
    };
  });

  const courseTimes: CourseTime[] = [];
  l5.forEach((item, idx) => {
    const rawCourseId = Number(item.id ?? item.courseId ?? 0);
    const mappedCourseId = idMap.get(rawCourseId);
    if (!mappedCourseId) {
      warnings.push(`第 ${idx + 1} 条排课记录找不到对应课程 ID (${rawCourseId})，已跳过`);
      return;
    }

    const rawType = Number(item.type ?? 0);
    const weekType: 0 | 1 | 2 = rawType === 1 ? 1 : rawType === 2 ? 2 : 0;
    const customWeeks = Array.isArray(item.customWeeks)
      ? item.customWeeks.map(Number).filter((w) => Number.isFinite(w) && w >= 1)
      : undefined;

    courseTimes.push({
      id: idx + 1,
      courseId: mappedCourseId,
      day: Math.min(7, Math.max(1, Number(item.day ?? 1))),
      startNode: Math.max(1, Number(item.startNode ?? 1)),
      step: Math.max(1, Number(item.step ?? 1)),
      startWeek: Math.max(1, Number(item.startWeek ?? 1)),
      endWeek: Math.max(1, Number(item.endWeek ?? l3.maxWeek ?? 17)),
      type: weekType,
      ...(customWeeks && customWeeks.length > 0 ? { customWeeks } : {}),
      teacher: String(item.teacher ?? ''),
      room: String(item.room ?? ''),
      ownTime: Boolean(item.ownTime ?? false),
      startTime: String(item.startTime ?? ''),
      endTime: String(item.endTime ?? ''),
    });
  });

  // Format startDate cleanly (some old exports use 2026-9-1 instead of 2026-09-01)
  let startDate = typeof l3.startDate === 'string' ? l3.startDate.trim() : '';
  const dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(startDate);
  if (dm) {
    startDate = `${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}`;
  } else {
    startDate = '';
  }

  return {
    tableName: String(l3.tableName ?? '导入的课表').trim() || '导入的课表',
    startDate: startDate || undefined,
    maxWeek: Math.min(30, Math.max(1, Number(l3.maxWeek ?? 17))),
    nodes: Math.min(24, Math.max(6, Number(l3.nodes ?? Math.max(nodes.length, 11)))),
    timeTable: nodes.length > 0 ? timeTable : undefined,
    courses,
    courseTimes,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

// --- Offline WakeUp Share Token ($WKP1:...) ---

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generate a compact, offline-decodable WakeUp-style share token.
 */
export function encodeShareToken(schedule: ScheduleTable, timeTable: TimeTable): string {
  const wakeupStr = exportToWakeUpFormat(schedule, timeTable);
  const utf8 = new TextEncoder().encode(wakeupStr);
  const compressed = pako.deflate(utf8, { level: 6 });
  const encoded = bytesToBase64Url(compressed);
  return `#WakeUp课表#「${schedule.tableName}」复制整段文字打开本应用即可导入：$WKP1:${encoded}$`;
}

/**
 * Decode a share token created by `encodeShareToken` OR accept raw 5-line `.wakeup_schedule` text directly.
 */
export function decodeShareToken(input: string): ImportedSchedulePayload {
  const text = input.trim();
  if (!text) {
    throw new Error('请粘贴分享口令或课表数据');
  }

  const match = /\$WKP1:([A-Za-z0-9\-_]+)\$/.exec(text);
  if (match) {
    try {
      const bytes = base64UrlToBytes(match[1]);
      const inflated = pako.inflate(bytes);
      const rawWakeup = new TextDecoder().decode(inflated);
      return parseWakeUpFormat(rawWakeup);
    } catch (err) {
      throw new Error(`分享口令解压失败：${err instanceof Error ? err.message : '口令可能已损坏'}`);
    }
  }

  // Fallback: raw 5-line NDJSON pasted directly
  const nonEmptyLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (nonEmptyLines.length >= 5 && nonEmptyLines[0].trim().startsWith('{')) {
    return parseWakeUpFormat(text);
  }

  throw new Error('未识别到有效的分享口令（应包含 $WKP1:...$，或直接粘贴 5 行 .wakeup_schedule 内容）');
}
