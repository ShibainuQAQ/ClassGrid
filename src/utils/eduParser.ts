import { Course, CourseTime, ImportedSchedulePayload } from '../types/schedule';
import { WAKEUP_COURSE_COLORS } from '../data/presets';

export interface ParsedWeekSpec {
  startWeek: number;
  endWeek: number;
  type: 0 | 1 | 2;
  customWeeks?: number[];
}

/**
 * Parse Chinese week expressions such as:
 * - "1-16周" / "第1-16周"
 * - "1-15周(单)" / "1-15单周" / "1-15(单)"
 * - "2-16双周" / "2-16周(双)"
 * - "1-8,10,12-16周"
 * - "第5周"
 */
export function parseWeekExpression(expr: string, defaultMax = 16): ParsedWeekSpec {
  const clean = expr
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[—–~～至到]/g, '-')
    .replace(/[，、]/g, ',')
    .replace(/第/g, '')
    .trim();

  if (!clean) {
    return { startWeek: 1, endWeek: defaultMax, type: 0 };
  }

  const weeksSet = new Set<number>();
  const segments = clean.split(',').map((s) => s.trim()).filter(Boolean);

  for (const seg of segments) {
    const isOdd = seg.includes('单');
    const isEven = seg.includes('双');
    const numMatches = seg.match(/\d+/g);
    if (!numMatches || numMatches.length === 0) continue;

    if (seg.includes('-') && numMatches.length >= 2) {
      const s = Math.max(1, parseInt(numMatches[0], 10));
      const e = Math.min(30, parseInt(numMatches[1], 10));
      const lo = Math.min(s, e);
      const hi = Math.max(s, e);
      for (let w = lo; w <= hi; w++) {
        if (isOdd && w % 2 === 0) continue;
        if (isEven && w % 2 === 1) continue;
        weeksSet.add(w);
      }
    } else {
      const single = parseInt(numMatches[0], 10);
      if (single >= 1 && single <= 30) weeksSet.add(single);
    }
  }

  if (weeksSet.size === 0) {
    return { startWeek: 1, endWeek: defaultMax, type: 0 };
  }

  const sorted = [...weeksSet].sort((a, b) => a - b);
  const startWeek = sorted[0];
  const endWeek = sorted[sorted.length - 1];

  // Detect simple contiguous all / odd / even patterns
  if (sorted.length === endWeek - startWeek + 1) {
    return { startWeek, endWeek, type: 0 };
  }
  const allOdd = sorted.every((w) => w % 2 === 1);
  if (allOdd) {
    let expectedCount = 0;
    for (let w = startWeek; w <= endWeek; w++) if (w % 2 === 1) expectedCount++;
    if (expectedCount === sorted.length) return { startWeek, endWeek, type: 1 };
  }
  const allEven = sorted.every((w) => w % 2 === 0);
  if (allEven) {
    let expectedCount = 0;
    for (let w = startWeek; w <= endWeek; w++) if (w % 2 === 0) expectedCount++;
    if (expectedCount === sorted.length) return { startWeek, endWeek, type: 2 };
  }

  return { startWeek, endWeek, type: 0, customWeeks: sorted };
}

function parseDayNumber(text: string): number {
  const m = /(?:星期|周|礼拜)?([一二三四五六日天1-7])/.exec(text);
  if (!m) return 0;
  const map: Record<string, number> = {
    一: 1, '1': 1,
    二: 2, '2': 2,
    三: 3, '3': 3,
    四: 4, '4': 4,
    五: 5, '5': 5,
    六: 6, '6': 6,
    日: 7, 天: 7, '7': 7,
  };
  return map[m[1]] || 0;
}

/**
 * Parse a single cell text containing one or more course blocks (正方 / 强智 / URP / 树维).
 */
export function parseEduCellText(
  cellText: string,
  day: number,
  defaultStartNode: number,
  defaultStep: number,
): Array<{
  courseName: string;
  teacher: string;
  room: string;
  startNode: number;
  step: number;
  weekSpec: ParsedWeekSpec;
}> {
  const normalized = cellText
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .trim();

  if (!normalized || normalized.length < 2) return [];

  // Split multiple courses inside one cell (separated by blank line or dashed divider)
  const rawBlocks = normalized
    .split(/\n\s*\n+|-{4,}/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 2);

  const results: Array<{
    courseName: string;
    teacher: string;
    room: string;
    startNode: number;
    step: number;
    weekSpec: ParsedWeekSpec;
  }> = [];

  for (const block of rawBlocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^[★☆●◆■]+$/.test(l));

    if (lines.length === 0) continue;

    let courseName = lines[0]
      .replace(/^\[.*?\]\s*/, '')
      .replace(/\s*\(必修\)|\s*\(选修\)|\s*\(限选\)|\s*\(公选\)/g, '')
      .trim();

    if (!courseName || /^(上午|下午|晚上|节次|时间|星期)/.test(courseName)) continue;

    let startNode = defaultStartNode;
    let step = defaultStep;
    let weekSpec: ParsedWeekSpec = { startWeek: 1, endWeek: 16, type: 0 };
    let teacher = '';
    let room = '';

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      // Node range e.g. (1-2节) or 第3-4节
      const nodeMatch = /[(（第]?\s*(\d{1,2})\s*[-—~至,]\s*(\d{1,2})\s*节[)）]?/.exec(line);
      if (nodeMatch) {
        const s = parseInt(nodeMatch[1], 10);
        const e = parseInt(nodeMatch[2], 10);
        if (s >= 1 && s <= 20 && e >= s && e <= 24) {
          startNode = s;
          step = e - s + 1;
        }
      }

      // Week expression
      if (/周/.test(line) && /\d/.test(line)) {
        // Strip node part so digits don't mix
        const stripped = line.replace(/[(（第]?\s*\d{1,2}\s*[-—~至,]\s*\d{1,2}\s*节[)）]?/g, '');
        const weekPartMatch = /([\d,\-—~～单双周第()（）\s]+周(?:\s*[(（][单双][)）])?)/.exec(stripped);
        if (weekPartMatch) {
          weekSpec = parseWeekExpression(weekPartMatch[1]);
        } else if (/\d+\s*[-—~]\s*\d+/.test(stripped)) {
          weekSpec = parseWeekExpression(stripped);
        }
        // Check if teacher/room also inline
        const afterLabel = line.replace(/^(时间|周次)[：:]/, '').trim();
        if (afterLabel.includes('地点') || afterLabel.includes('教室')) {
          const rm = /(?:地点|教室)[：:]\s*([^\s/]+)/.exec(afterLabel);
          if (rm) room = rm[1].trim();
        }
        continue;
      }

      if (/^(教师|老师|任课教师)[：:]/.test(line)) {
        teacher = line.replace(/^(教师|老师|任课教师)[：:]/, '').trim();
        continue;
      }

      if (/^(地点|教室|上课地点)[：:]/.test(line)) {
        room = line.replace(/^(地点|教室|上课地点)[：:]/, '').trim();
        continue;
      }

      // Positional fallback matching typical Zhengfang / Qiangzhi layout
      if (!room && /(教|楼|馆|室|厅|中心|实验|院|场|区|A|B|C|D|[0-9]{3})/.test(line) && line.length <= 24) {
        room = line.replace(/^@/, '').trim();
        continue;
      }

      if (!teacher && line.length <= 16) {
        teacher = line;
        continue;
      }

      if (!room) {
        room = line;
      }
    }

    // Handle day prefix inside the block if caller passed day === 0
    if (day >= 1 && day <= 7) {
      results.push({ courseName, teacher, room, startNode, step, weekSpec });
    }
  }

  return results;
}

/**
 * Parse HTML timetable string (supports Zhengfang, Qiangzhi, URP, Shuwey <table> layouts).
 * Works cleanly in browsers (DOMParser) AND falls back to regex table extraction in Node/Vitest.
 */
export function parseEduHtml(html: string, tableName = '教务导入课表'): ImportedSchedulePayload {
  const courseMap = new Map<string, Course>();
  const courseTimes: CourseTime[] = [];
  const warnings: string[] = [];
  let nextCourseId = 1;
  let nextCtId = 1;

  const ensureCourse = (name: string): number => {
    const key = name.trim();
    const existing = courseMap.get(key);
    if (existing) return existing.id;
    const id = nextCourseId++;
    courseMap.set(key, {
      id,
      courseName: key,
      color: WAKEUP_COURSE_COLORS[(id - 1) % WAKEUP_COURSE_COLORS.length],
      credit: 0,
      note: '',
    });
    return id;
  };

  // Extract rows into a 2D grid respecting rowspan
  const rowsData = extractTableRows(html);
  if (rowsData.length === 0) {
    throw new Error('未在内容中检测到有效课表表格，请确认粘贴了完整的 <table> 源码或使用文本导入模式');
  }

  // Locate header row mapping column index -> dayOfWeek (1..7)
  let headerRowIdx = -1;
  const colToDay = new Map<number, number>();
  for (let r = 0; r < Math.min(rowsData.length, 5); r++) {
    const row = rowsData[r];
    const tmpMap = new Map<number, number>();
    row.forEach((cell, cIdx) => {
      const d = parseDayNumber(cell.text);
      if (d >= 1 && d <= 7 && !Array.from(tmpMap.values()).includes(d)) {
        tmpMap.set(cIdx, d);
      }
    });
    if (tmpMap.size >= 5) {
      headerRowIdx = r;
      tmpMap.forEach((v, k) => colToDay.set(k, v));
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error('未能识别星期表头（周一~周日），请确认包含完整的课表表头行');
  }

  // Build occupied grid for rowspan handling
  const occupied = new Map<string, boolean>();
  let currentNodeCounter = 1;

  for (let r = headerRowIdx + 1; r < rowsData.length; r++) {
    const rawRow = rowsData[r];
    let colCursor = 0;
    let detectedNodeInRow = 0;
    let rowMaxSpan = 1;

    for (const cell of rawRow) {
      while (occupied.get(`${r},${colCursor}`)) {
        colCursor++;
      }

      const rowspan = Math.max(1, cell.rowspan || 1);
      const colspan = Math.max(1, cell.colspan || 1);

      for (let dr = 0; dr < rowspan; dr++) {
        for (let dc = 0; dc < colspan; dc++) {
          if (dr > 0 || dc > 0) {
            occupied.set(`${r + dr},${colCursor + dc}`, true);
          }
        }
      }

      // Check if this cell is the row label indicating node number
      if (!colToDay.has(colCursor)) {
        const nodeNumMatch = /(?:第)?\s*(\d{1,2})\s*(?:节|$)/.exec(cell.text.replace(/\s+/g, ' '));
        if (nodeNumMatch) {
          const parsedN = parseInt(nodeNumMatch[1], 10);
          if (parsedN >= 1 && parsedN <= 20 && detectedNodeInRow === 0) {
            detectedNodeInRow = parsedN;
          }
        }
      } else {
        const day = colToDay.get(colCursor)!;
        const text = cell.text.trim();
        if (text && text !== '&nbsp;' && !/^(上午|下午|晚上|午休)$/.test(text)) {
          const defaultNode = detectedNodeInRow > 0 ? detectedNodeInRow : currentNodeCounter;
          const entries = parseEduCellText(text, day, defaultNode, rowspan);
          for (const e of entries) {
            const cid = ensureCourse(e.courseName);
            courseTimes.push({
              id: nextCtId++,
              courseId: cid,
              day,
              startNode: e.startNode,
              step: e.step,
              startWeek: e.weekSpec.startWeek,
              endWeek: e.weekSpec.endWeek,
              type: e.weekSpec.type,
              ...(e.weekSpec.customWeeks ? { customWeeks: e.weekSpec.customWeeks } : {}),
              teacher: e.teacher,
              room: e.room,
              ownTime: false,
              startTime: '',
              endTime: '',
            });
          }
          if (rowspan > rowMaxSpan) rowMaxSpan = rowspan;
        }
      }

      colCursor += colspan;
    }

    if (detectedNodeInRow > 0) {
      currentNodeCounter = detectedNodeInRow + rowMaxSpan;
    } else if (rawRow.length > 1) {
      currentNodeCounter += 1;
    }
  }

  // Deduplicate exact same courseTimes
  const seen = new Set<string>();
  const deduped = courseTimes.filter((ct) => {
    const k = `${ct.courseId}-${ct.day}-${ct.startNode}-${ct.step}-${ct.startWeek}-${ct.endWeek}-${ct.type}-${(ct.customWeeks || []).join(',')}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  if (deduped.length === 0) {
    warnings.push('表格已识别，但未提取到课程记录，请检查单元格是否包含周次和课程名');
  }

  const maxWeek = Math.max(
    16,
    ...deduped.map((ct) => ct.endWeek),
  );
  const maxNode = Math.max(
    12,
    ...deduped.map((ct) => ct.startNode + ct.step - 1),
  );

  return {
    tableName,
    maxWeek: Math.min(30, maxWeek),
    nodes: Math.min(24, maxNode),
    courses: Array.from(courseMap.values()),
    courseTimes: deduped,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Parse plain multi-line text pasted from a school portal or chat message.
 * Example line: "高等数学 周一 1-2节 1-16周 李老师 教一101"
 */
export function parseEduPlainText(text: string, tableName = '文本导入课表'): ImportedSchedulePayload {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const courseMap = new Map<string, Course>();
  const courseTimes: CourseTime[] = [];
  let nextCourseId = 1;
  let nextCtId = 1;

  const ensureCourse = (name: string): number => {
    const key = name.trim();
    const existing = courseMap.get(key);
    if (existing) return existing.id;
    const id = nextCourseId++;
    courseMap.set(key, {
      id,
      courseName: key,
      color: WAKEUP_COURSE_COLORS[(id - 1) % WAKEUP_COURSE_COLORS.length],
      credit: 0,
      note: '',
    });
    return id;
  };

  for (const line of lines) {
    const dayMatch = /(星期|周)([一二三四五六日天1-7])/.exec(line);
    const nodeMatch = /(\d{1,2})\s*[-—~至到]\s*(\d{1,2})\s*节/.exec(line);
    if (!dayMatch || !nodeMatch) continue;

    const day = parseDayNumber(dayMatch[0]);
    const startNode = parseInt(nodeMatch[1], 10);
    const endNode = parseInt(nodeMatch[2], 10);
    const step = Math.max(1, endNode - startNode + 1);

    const tokens = line.split(/\s+/).filter(Boolean);
    const courseName = tokens[0] || '未命名课程';
    const weekToken =
      tokens.find(
        (t) =>
          !t.includes('节') &&
          !/^(星期|周)[一二三四五六日天]$/.test(t) &&
          ((/周/.test(t) && /\d/.test(t)) || /^\d+[-—~至到,]\d+(?:[单双]周?|[(（][单双][)）])?$/.test(t) || /^\d+[单双]$/.test(t)),
      ) || '1-16周';
    const weekSpec = parseWeekExpression(weekToken);

    const usedTokens = new Set([courseName, dayMatch[0], nodeMatch[0], weekToken]);
    const remaining = tokens.filter((t) => !usedTokens.has(t) && !/^\d+-\d+节$/.test(t) && !/^(星期|周)[一二三四五六日天]/.test(t));

    let teacher = '';
    let room = '';
    if (remaining.length === 1) {
      if (/(教|楼|馆|室|厅|实验|中心|\d{3})/.test(remaining[0])) room = remaining[0];
      else teacher = remaining[0];
    } else if (remaining.length >= 2) {
      teacher = remaining[0];
      room = remaining.slice(1).join(' ');
    }

    const cid = ensureCourse(courseName);
    courseTimes.push({
      id: nextCtId++,
      courseId: cid,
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
  }

  if (courseTimes.length === 0) {
    throw new Error('未识别到有效课程行，请参考示例格式：「课程名 周一 1-2节 1-16周 教师 教室」');
  }

  return {
    tableName,
    maxWeek: Math.max(16, ...courseTimes.map((ct) => ct.endWeek)),
    nodes: Math.max(12, ...courseTimes.map((ct) => ct.startNode + ct.step - 1)),
    courses: Array.from(courseMap.values()),
    courseTimes,
  };
}

interface RawCell {
  text: string;
  rowspan: number;
  colspan: number;
}

function htmlToPlainText(htmlFrag: string): string {
  return htmlFrag
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr)>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

function extractTableRows(html: string): RawCell[][] {
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    if (tables.length === 0) return [];
    // Pick table with most td/th cells
    tables.sort((a, b) => b.querySelectorAll('td,th').length - a.querySelectorAll('td,th').length);
    const target = tables[0];
    return Array.from(target.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.children)
        .filter((el) => el.tagName === 'TD' || el.tagName === 'TH')
        .map((el) => ({
          text: htmlToPlainText(el.innerHTML),
          rowspan: parseInt(el.getAttribute('rowspan') || '1', 10) || 1,
          colspan: parseInt(el.getAttribute('colspan') || '1', 10) || 1,
        })),
    );
  }

  // Fallback regex parser for Node/Vitest environment
  const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi);
  if (!tableMatches || tableMatches.length === 0) return [];
  const bestTable = tableMatches.sort((a, b) => b.length - a.length)[0];
  const trMatches = bestTable.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  return trMatches.map((tr) => {
    const cellRegex = /<(td|th)([^>]*)>([\s\S]*?)<\/\1>/gi;
    const cells: RawCell[] = [];
    let m: RegExpExecArray | null;
    while ((m = cellRegex.exec(tr)) !== null) {
      const attrs = m[2];
      const rs = /rowspan=["']?(\d+)/i.exec(attrs);
      const cs = /colspan=["']?(\d+)/i.exec(attrs);
      cells.push({
        text: htmlToPlainText(m[3]),
        rowspan: rs ? parseInt(rs[1], 10) : 1,
        colspan: cs ? parseInt(cs[1], 10) : 1,
      });
    }
    return cells;
  });
}

export const SAMPLE_ZHENGFANG_HTML = `<table>
  <tr>
    <th>时间</th>
    <th>节次</th>
    <th>星期一</th>
    <th>星期二</th>
    <th>星期三</th>
    <th>星期四</th>
    <th>星期五</th>
  </tr>
  <tr>
    <td rowspan="4">上午</td>
    <td>第1节</td>
    <td rowspan="2">编译原理<br>(1-2节)1-16周<br>教师：张明远<br>教室：教二 205</td>
    <td></td>
    <td rowspan="2">概率论与数理统计<br>(1-2节)1-16周<br>教师：王建华<br>教室：理教 301</td>
    <td></td>
    <td rowspan="2">编译原理<br>(1-2节)1-16周<br>教师：张明远<br>教室：教二 205</td>
  </tr>
  <tr>
    <td>第2节</td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td>第3节</td>
    <td></td>
    <td rowspan="2">数据库系统<br>(3-4节)1-16周<br>教师：刘思雨<br>教室：信息楼 308</td>
    <td></td>
    <td rowspan="2">机器学习<br>(3-4节)1-15周(单)<br>教师：陈浩然<br>教室：AI中心 204<br><br>学术写作<br>(3-4节)2-16周(双)<br>教师：林珊<br>教室：人文楼 102</td>
    <td></td>
  </tr>
  <tr>
    <td>第4节</td>
    <td></td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td rowspan="2">下午</td>
    <td>第5节</td>
    <td rowspan="2">数据库实验<br>(5-6节)3-14周<br>教师：刘思雨<br>教室：机房 B402</td>
    <td></td>
    <td rowspan="2">马克思主义基本原理<br>(5-6节)1-16周<br>教师：周文斌<br>教室：阶梯教室 101</td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td>第6节</td>
    <td></td>
    <td></td>
    <td></td>
  </tr>
</table>`;
