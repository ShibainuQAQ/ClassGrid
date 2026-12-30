import { Capacitor, registerPlugin } from '@capacitor/core';
import { DEFAULT_MAX_WEEK, DEFAULT_NODES_PER_DAY, WAKEUP_COURSE_COLORS } from '../data/presets';
import { Course, CourseTime, ImportedSchedulePayload } from '../types/schedule';
import { parseWeekExpression, ParsedWeekSpec } from './eduParser';

export interface OcrBox {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface OcrBlock extends OcrBox {
  lines: OcrBox[];
}

export interface OcrImageResult {
  width: number;
  height: number;
  fullText: string;
  blocks: OcrBlock[];
}

export type VisionAiPresetId = 'deepseek' | 'zhipu' | 'qwen' | 'siliconflow' | 'custom';

export interface VisionAiConfig {
  presetId: VisionAiPresetId;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface VisionAiPreset {
  id: VisionAiPresetId;
  name: string;
  baseUrl: string;
  model: string;
  hint: string;
}

export const VISION_AI_PRESETS: VisionAiPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek（默认）',
    baseUrl: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-chat',
    hint: '默认推荐 · Android 端自动结合离线 OCR 坐标 + DeepSeek 解析；若使用第三方视觉中转可填 DeepSeek-VL 模型名',
  },
  {
    id: 'zhipu',
    name: '智谱 GLM-4V-Flash',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: 'glm-4v-flash',
    hint: '免费视觉模型，国内直连速度快',
  },
  {
    id: 'qwen',
    name: '通义千问 Qwen-VL',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-vl-plus',
    hint: '阿里云 DashScope OpenAI 兼容接口',
  },
  {
    id: 'siliconflow',
    name: '硅基流动 Qwen2.5-VL',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-VL-72B-Instruct',
    hint: '高精度开源多模态模型',
  },
  {
    id: 'custom',
    name: '自定义接口',
    baseUrl: '',
    model: '',
    hint: '支持任意 OpenAI chat/completions 兼容服务',
  },
];

const VISION_AI_STORAGE_KEY = 'classgrid_vision_ai_config_v1';

export function loadVisionAiConfig(): VisionAiConfig {
  const def = VISION_AI_PRESETS[0];
  try {
    const raw = localStorage.getItem(VISION_AI_STORAGE_KEY);
    if (!raw) {
      return { presetId: def.id, baseUrl: def.baseUrl, apiKey: '', model: def.model };
    }
    const parsed = JSON.parse(raw) as Partial<VisionAiConfig>;
    // Migrate untouched legacy v1.2.2 default (zhipu with empty apiKey) to DeepSeek
    if (parsed.presetId === 'zhipu' && !parsed.apiKey?.trim()) {
      return { presetId: def.id, baseUrl: def.baseUrl, apiKey: '', model: def.model };
    }
    return {
      presetId: parsed.presetId || def.id,
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : def.baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : def.model,
    };
  } catch {
    return { presetId: def.id, baseUrl: def.baseUrl, apiKey: '', model: def.model };
  }
}

export function saveVisionAiConfig(config: VisionAiConfig): void {
  try {
    localStorage.setItem(VISION_AI_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

interface ScheduleOcrNativePlugin {
  isAvailable(): Promise<{ available: boolean; engine: string }>;
  recognizeImage(options: { imageBase64: string }): Promise<OcrImageResult>;
  consumePendingSharedImage(): Promise<{ dataUrl: string | null }>;
  addListener(
    eventName: 'sharedScreenshotReceived',
    listener: (data: { dataUrl: string }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const NativeScheduleOcr = registerPlugin<ScheduleOcrNativePlugin>('ScheduleOcr');

export async function isNativeOcrAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await NativeScheduleOcr.isAvailable();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

export async function runNativeScreenshotOcr(imageDataUrl: string): Promise<OcrImageResult> {
  return NativeScheduleOcr.recognizeImage({ imageBase64: imageDataUrl });
}

export async function consumePendingSharedScreenshot(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await NativeScheduleOcr.consumePendingSharedImage();
    return res?.dataUrl || null;
  } catch {
    return null;
  }
}

export function subscribeSharedScreenshot(
  onImage: (dataUrl: string) => void,
): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let removed = false;
  let handle: { remove: () => Promise<void> } | null = null;
  NativeScheduleOcr.addListener('sharedScreenshotReceived', (data) => {
    if (!removed && data?.dataUrl) {
      onImage(data.dataUrl);
    }
  })
    .then((h) => {
      if (removed) h.remove();
      else handle = h;
    })
    .catch(() => {});

  return () => {
    removed = true;
    handle?.remove().catch(() => {});
  };
}

// --- Pure spatial OCR grid parser ---

interface LineWithBlock extends OcrBox {
  blockIdx: number;
  cx: number;
  cy: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function matchWeekdayLabel(text: string): number | null {
  const s = text.replace(/\s+/g, '').trim();
  const map: Array<[RegExp, number]> = [
    [/^(?:星期一|周一|礼拜一|Mon(?:day)?|一)$/i, 1],
    [/^(?:星期二|周二|礼拜二|Tue(?:sday)?|二)$/i, 2],
    [/^(?:星期三|周三|礼拜三|Wed(?:nesday)?|三)$/i, 3],
    [/^(?:星期四|周四|礼拜四|Thu(?:rsday)?|四)$/i, 4],
    [/^(?:星期五|周五|礼拜五|Fri(?:day)?|五)$/i, 5],
    [/^(?:星期六|周六|礼拜六|Sat(?:urday)?|六)$/i, 6],
    [/^(?:星期日|星期天|周日|周天|礼拜日|礼拜天|Sun(?:day)?|日|天)$/i, 7],
  ];
  for (const [re, day] of map) {
    if (re.test(s)) return day;
  }
  // Allow embedded date suffix like "周一12/31" or "周二\n9/2"
  const prefix = /^(?:星期|周)([一二三四五六日天])/.exec(s);
  if (prefix && s.length <= 8) {
    const chMap: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };
    return chMap[prefix[1]] || null;
  }
  return null;
}

function isNoiseLine(text: string): boolean {
  const s = text.replace(/\s+/g, '').trim();
  if (!s) return true;
  if (/^[\[\(（【]?(?:非本周|休|补|调|节|假)[\]\)）】]?$/.test(s)) return true;
  if (/^[★☆●◆■·•\-_+~]+$/.test(s)) return true;
  if (/^\d{1,2}\/\d{1,2}$/.test(s)) return true;
  if (/^\d{1,2}[:：]\d{2}(?:[-—~]\d{1,2}[:：]\d{2})?$/.test(s)) return true;
  if (/^(上午|下午|晚上|午休|节次|时间|星期)$/.test(s)) return true;
  return false;
}

function cleanLineText(text: string): string {
  return text
    .replace(/^[\[\(（【]?(?:非本周|补|调|休)[\]\)）】]?\s*/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyRoom(line: string): boolean {
  const s = line.trim();
  if (!s) return false;
  if (s.startsWith('@') || s.startsWith('＠')) return true;
  if (/^(?:地点|教室|上课地点)[：:]/.test(s)) return true;
  // SWJTU classroom codes like X2215, X4351, J1201, X9204A
  if (/^[XJ]\d{3,4}[A-Za-z]?$/i.test(s)) return true;
  if (/(?:犀浦|九里|教[一二三四五六\d]|楼|馆|室|厅|实验|中心|机房|操场|体育|A\d{3}|B\d{3}|C\d{3}|D\d{3})/.test(s) && s.length <= 24) {
    return true;
  }
  return false;
}

function isLikelyTeacher(line: string): boolean {
  const s = line.trim();
  if (!s) return false;
  if (/^(?:教师|老师|任课教师)[：:]/.test(s)) return true;
  if (/^[\u4e00-\u9fa5]{1,3}老师$/.test(s)) return true;
  if (/^[\u4e00-\u9fa5]{2,4}(?:教授|副教授|讲师)?$/.test(s) && !/(课|学|论|法|导|史|语|体育|实验|设计|原理|基础|系统|工程)$/.test(s)) {
    return true;
  }
  return false;
}

function hasExplicitNodeRange(text: string): { startNode: number; endNode: number } | null {
  const m = /[(（第]?\s*(\d{1,2})\s*[-—~至到,]\s*(\d{1,2})\s*节[)）]?/.exec(text);
  if (!m) return null;
  const s = parseInt(m[1], 10);
  const e = parseInt(m[2], 10);
  if (s >= 1 && s <= 20 && e >= s && e <= 24) {
    return { startNode: s, endNode: e };
  }
  return null;
}

function hasWeekInfo(text: string): boolean {
  return (
    (/\d/.test(text) && /周/.test(text)) ||
    /\d+\s*[-—~至到]\s*\d+\s*[(（]?[单双][)）]?/.test(text) ||
    /^\d+[-—~]\d+[单双]?$/.test(text)
  );
}

/**
 * Sample the background color of each OCR block on an offscreen canvas and probe
 * downward to estimate the bottom pixel Y of colored schedule cards.
 */
export async function probeCardBottomsFromImage(
  imageDataUrl: string,
  ocr: OcrImageResult,
): Promise<Map<number, number>> {
  const hints = new Map<number, number>();
  if (typeof document === 'undefined' || !ocr.blocks.length) return hints;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('load failed'));
      el.src = imageDataUrl;
    });

    const w = ocr.width || img.naturalWidth;
    const h = ocr.height || img.naturalHeight;
    if (!w || !h) return hints;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return hints;
    ctx.drawImage(img, 0, 0, w, h);

    const sampleRgb = (x: number, y: number): [number, number, number] => {
      const cx = Math.min(w - 1, Math.max(0, Math.round(x)));
      const cy = Math.min(h - 1, Math.max(0, Math.round(y)));
      const d = ctx.getImageData(cx, cy, 1, 1).data;
      return [d[0], d[1], d[2]];
    };

    const colorDist = (a: [number, number, number], b: [number, number, number]) =>
      Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

    ocr.blocks.forEach((b, idx) => {
      if (b.bottom <= b.top || b.right <= b.left) return;
      const bw = b.right - b.left;
      // Sample two quiet spots inside the block corners just above/beside text
      const probeX = Math.min(w - 2, Math.max(1, b.left + Math.min(10, bw * 0.12)));
      const baseRgb = sampleRgb(probeX, Math.max(1, b.top - 4));
      // Ignore pure white / near-black page background
      const lum = 0.299 * baseRgb[0] + 0.587 * baseRgb[1] + 0.114 * baseRgb[2];
      if (lum > 248 || lum < 12) return;

      const maxProbe = Math.min(h - 1, b.bottom + Math.round(h * 0.35));
      let lastMatchingY = b.bottom;
      let missStreak = 0;

      for (let y = b.bottom + 2; y <= maxProbe; y += 3) {
        const px = sampleRgb(probeX, y);
        if (colorDist(px, baseRgb) <= 36) {
          lastMatchingY = y;
          missStreak = 0;
        } else {
          missStreak++;
          if (missStreak >= 3) break;
        }
      }

      if (lastMatchingY > b.bottom + 8) {
        hints.set(idx, lastMatchingY);
      }
    });
  } catch {
    // Graceful fallback: spatial text bounding boxes still work without canvas probing
  }

  return hints;
}

/**
 * Spatial grid parser converting OCR bounding boxes (ML Kit Chinese OCR or equivalent)
 * into a structured ImportedSchedulePayload.
 */
export function parseOcrGridToSchedule(
  ocr: OcrImageResult,
  options?: {
    tableName?: string;
    defaultMaxWeek?: number;
    defaultNodes?: number;
    cardBottomHints?: Map<number, number>;
  },
): ImportedSchedulePayload {
  const defaultMaxWeek = options?.defaultMaxWeek ?? DEFAULT_MAX_WEEK;
  const defaultNodes = options?.defaultNodes ?? DEFAULT_NODES_PER_DAY;
  const warnings: string[] = [];

  const allLines: LineWithBlock[] = [];
  ocr.blocks.forEach((block, blockIdx) => {
    const srcLines = block.lines && block.lines.length > 0 ? block.lines : [block];
    for (const line of srcLines) {
      const txt = line.text.trim();
      if (!txt) continue;
      allLines.push({
        ...line,
        text: txt,
        blockIdx,
        cx: (line.left + line.right) / 2,
        cy: (line.top + line.bottom) / 2,
      });
    }
  });

  if (allLines.length === 0) {
    throw new Error('未在截图中检测到任何文字，请尝试更清晰的课表截图或切换为 AI 视觉大模型识别');
  }

  const imgW = ocr.width > 0 ? ocr.width : Math.max(...allLines.map((l) => l.right));
  const imgH = ocr.height > 0 ? ocr.height : Math.max(...allLines.map((l) => l.bottom));

  // 1. Detect weekday header row in the top 38%
  const topLines = allLines.filter((l) => l.cy <= imgH * 0.38);
  const headerCandidates = topLines
    .map((l) => ({ line: l, day: matchWeekdayLabel(l.text) }))
    .filter((c): c is { line: LineWithBlock; day: number } => c.day !== null);

  if (headerCandidates.length < 3) {
    throw new Error(
      '未能识别到星期表头（周一~周日），请确认截图包含完整课表头部，或切换至「AI 视觉大模型」识别',
    );
  }

  // Group candidates by Y band and pick the band with the most distinct weekdays
  const bands: Array<Array<{ line: LineWithBlock; day: number }>> = [];
  for (const cand of headerCandidates.sort((a, b) => a.line.cy - b.line.cy)) {
    const existing = bands.find((band) => Math.abs(band[0].line.cy - cand.line.cy) <= imgH * 0.035);
    if (existing) existing.push(cand);
    else bands.push([cand]);
  }
  bands.sort((a, b) => {
    const distinctA = new Set(a.map((x) => x.day)).size;
    const distinctB = new Set(b.map((x) => x.day)).size;
    return distinctB - distinctA;
  });

  const bestHeader = bands[0];
  const dayCenterMap = new Map<number, number>();
  for (const item of bestHeader) {
    if (!dayCenterMap.has(item.day)) {
      dayCenterMap.set(item.day, item.line.cx);
    }
  }

  const sortedDays = [...dayCenterMap.entries()].sort((a, b) => a[1] - b[1]);
  const diffs: number[] = [];
  for (let i = 1; i < sortedDays.length; i++) {
    const dayGap = sortedDays[i][0] - sortedDays[i - 1][0];
    if (dayGap > 0) {
      diffs.push((sortedDays[i][1] - sortedDays[i - 1][1]) / dayGap);
    }
  }
  const colWidth = diffs.length > 0 ? median(diffs) : (imgW * 0.85) / 7;

  // Extrapolate missing columns (e.g. Saturday/Sunday or Monday)
  const firstDay = sortedDays[0];
  for (let d = 1; d <= 7; d++) {
    if (!dayCenterMap.has(d)) {
      const est = firstDay[1] + (d - firstDay[0]) * colWidth;
      if (est > 0 && est < imgW) {
        dayCenterMap.set(d, est);
      }
    }
  }

  const headerBottom = Math.max(...bestHeader.map((h) => h.line.bottom));
  const minDayCx = Math.min(...dayCenterMap.values());
  const gridLeft = Math.max(0, minDayCx - colWidth * 0.55);
  const gridTop = headerBottom + 4;

  // 2. Calibrate section rows from the left time axis
  const axisLines = allLines.filter((l) => l.cx < gridLeft + colWidth * 0.14 && l.cy > gridTop);
  const nodeSamples: Array<{ node: number; cy: number }> = [];
  for (const l of axisLines) {
    const m = /^(\d{1,2})$/.exec(l.text.trim());
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 16) {
        nodeSamples.push({ node: n, cy: l.cy });
      }
    }
  }
  nodeSamples.sort((a, b) => a.node - b.node);

  const rowDiffs: number[] = [];
  for (let i = 1; i < nodeSamples.length; i++) {
    const dn = nodeSamples[i].node - nodeSamples[i - 1].node;
    const dy = nodeSamples[i].cy - nodeSamples[i - 1].cy;
    if (dn > 0 && dy > 10) {
      rowDiffs.push(dy / dn);
    }
  }

  const gridBottom = Math.max(
    gridTop + 100,
    ...allLines.filter((l) => l.cy > gridTop).map((l) => l.bottom),
  );
  const rowHeight =
    rowDiffs.length > 0 ? median(rowDiffs) : (gridBottom - gridTop) / Math.max(1, defaultNodes);

  let row1CenterY = gridTop + rowHeight * 0.5;
  if (nodeSamples.length > 0) {
    const intercepts = nodeSamples.map((s) => s.cy - (s.node - 1) * rowHeight);
    row1CenterY = median(intercepts);
  }
  const gridOriginY = row1CenterY - rowHeight * 0.5;

  // Helper to convert Y pixel to 1-based section node
  const yToNode = (y: number, mode: 'start' | 'end'): number => {
    const pos = (y - gridOriginY) / rowHeight;
    if (mode === 'start') {
      return Math.max(1, Math.min(20, Math.floor(pos + 0.35) + 1));
    }
    return Math.max(1, Math.min(20, Math.ceil(pos - 0.25)));
  };

  // 3. Collect grid lines inside weekday columns and group into course cards
  const gridLines = allLines
    .filter((l) => l.cy > gridTop && l.cx >= gridLeft && !isNoiseLine(l.text))
    .map((l) => {
      let bestDay = 1;
      let bestDist = Infinity;
      dayCenterMap.forEach((cx, day) => {
        const dist = Math.abs(l.cx - cx);
        if (dist < bestDist) {
          bestDist = dist;
          bestDay = day;
        }
      });
      return { line: l, day: bestDay, dist: bestDist };
    })
    .filter((item) => item.dist <= colWidth * 0.65);

  // Group by weekday column, then cluster vertically into course cards
  interface CardCluster {
    day: number;
    lines: LineWithBlock[];
    top: number;
    bottom: number;
    blockIndices: Set<number>;
  }

  const clusters: CardCluster[] = [];
  const gapThreshold = rowHeight * 0.42;

  for (let d = 1; d <= 7; d++) {
    const colItems = gridLines
      .filter((x) => x.day === d)
      .map((x) => x.line)
      .sort((a, b) => a.top - b.top);

    let current: CardCluster | null = null;
    for (const line of colItems) {
      if (!current) {
        current = {
          day: d,
          lines: [line],
          top: line.top,
          bottom: line.bottom,
          blockIndices: new Set([line.blockIdx]),
        };
        continue;
      }

      const gap = line.top - current.bottom;
      const sameBlock = current.blockIndices.has(line.blockIdx);
      const shouldSplit =
        (!sameBlock && gap > gapThreshold * 0.65) ||
        gap > gapThreshold * 1.15 ||
        (hasExplicitNodeRange(line.text) !== null && current.lines.length >= 2 && gap > 4);

      if (shouldSplit) {
        clusters.push(current);
        current = {
          day: d,
          lines: [line],
          top: line.top,
          bottom: line.bottom,
          blockIndices: new Set([line.blockIdx]),
        };
      } else {
        current.lines.push(line);
        current.bottom = Math.max(current.bottom, line.bottom);
        current.blockIndices.add(line.blockIdx);
      }
    }
    if (current) clusters.push(current);
  }

  // 4. Parse each card cluster into Course + CourseTime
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

  for (const card of clusters) {
    const rawTexts = card.lines.map((l) => cleanLineText(l.text)).filter(Boolean);
    if (rawTexts.length === 0) continue;

    let explicitRange: { startNode: number; endNode: number } | null = null;
    let weekSpec: ParsedWeekSpec = { startWeek: 1, endWeek: defaultMaxWeek, type: 0 };
    let weekFound = false;
    let room = '';
    let teacher = '';
    const nameParts: string[] = [];

    for (const raw of rawTexts) {
      let piece = raw;

      const nodeRange = hasExplicitNodeRange(piece);
      if (nodeRange) {
        explicitRange = nodeRange;
        piece = piece.replace(/[(（第]?\s*\d{1,2}\s*[-—~至到,]\s*\d{1,2}\s*节[)）]?/g, '').trim();
      }

      if (hasWeekInfo(piece)) {
        weekSpec = parseWeekExpression(piece, defaultMaxWeek);
        weekFound = true;
        continue;
      }

      if (/^[@＠]/.test(piece)) {
        room = piece.replace(/^[@＠]\s*/, '').trim();
        continue;
      }

      if (/^(?:地点|教室|上课地点)[：:]/.test(piece)) {
        room = piece.replace(/^(?:地点|教室|上课地点)[：:]\s*/, '').trim();
        continue;
      }

      if (/^(?:教师|老师|任课教师)[：:]/.test(piece)) {
        teacher = piece.replace(/^(?:教师|老师|任课教师)[：:]\s*/, '').trim();
        continue;
      }

      // Inline "@room" appended to course name
      const inlineRoom = /[@＠]([^\s@＠]+)$/.exec(piece);
      if (inlineRoom) {
        room = room || inlineRoom[1].trim();
        piece = piece.slice(0, inlineRoom.index).trim();
        if (!piece) continue;
      }

      if (nameParts.length > 0 && !room && isLikelyRoom(piece)) {
        room = piece;
        continue;
      }

      if (nameParts.length > 0 && !teacher && isLikelyTeacher(piece)) {
        teacher = piece.replace(/老师$/, '').trim() || piece;
        continue;
      }

      if (nameParts.length === 0) {
        const cleaned = piece.replace(/\s*\((?:必修|选修|限选|公选)\)/g, '').trim();
        if (cleaned) nameParts.push(cleaned);
      } else if (!room && !teacher && piece.length <= 10 && !/[0-9]{3}/.test(piece)) {
        // Wrapped multi-line course title
        nameParts.push(piece);
      } else if (!room) {
        room = piece;
      } else if (!teacher) {
        teacher = piece;
      }
    }

    const courseName = nameParts.join('').trim();
    if (!courseName || courseName.length < 1) continue;

    // Determine startNode / step
    let startNode: number;
    let endNode: number;
    if (explicitRange) {
      startNode = explicitRange.startNode;
      endNode = explicitRange.endNode;
    } else {
      startNode = yToNode(card.top, 'start');
      let visualBottom = card.bottom;
      if (options?.cardBottomHints) {
        card.blockIndices.forEach((bi) => {
          const hint = options.cardBottomHints?.get(bi);
          if (hint && hint > visualBottom) visualBottom = hint;
        });
      }
      endNode = yToNode(visualBottom, 'end');
      if (endNode < startNode) endNode = startNode;
      // Avoid unreasonably tall single cards caused by OCR gaps
      if (endNode - startNode + 1 > 4) endNode = startNode + 3;
    }

    const courseId = ensureCourse(courseName);
    courseTimes.push({
      id: nextCtId++,
      courseId,
      day: card.day,
      startNode,
      step: Math.max(1, endNode - startNode + 1),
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

    if (!weekFound && !warnings.includes('部分课程未包含周次信息，已默认按第 1-17 周填充，请核对修改')) {
      warnings.push('部分课程未包含周次信息，已默认按第 1-17 周填充，请核对修改');
    }
  }

  // Deduplicate exact same courseTimes
  const seen = new Set<string>();
  const deduped = courseTimes.filter((ct) => {
    const key = `${ct.courseId}-${ct.day}-${ct.startNode}-${ct.step}-${ct.startWeek}-${ct.endWeek}-${ct.type}-${(ct.customWeeks || []).join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (deduped.length === 0) {
    throw new Error('已检测到星期表头，但未能提取到课程内容。请确保截图清晰，或切换至 AI 视觉大模型识别');
  }

  warnings.unshift('截图自动识别结果可能存在个别节次或周次偏差，请在下表核对并按需微调后导入');

  return {
    tableName: options?.tableName || '截图识别课表',
    maxWeek: Math.max(defaultMaxWeek, ...deduped.map((ct) => ct.endWeek)),
    nodes: Math.max(defaultNodes, ...deduped.map((ct) => ct.startNode + ct.step - 1)),
    courses: Array.from(courseMap.values()),
    courseTimes: deduped,
    warnings,
  };
}

// --- OpenAI-compatible Vision AI recognition ---

interface AiCourseEntry {
  courseName?: string;
  name?: string;
  day?: number | string;
  weekday?: number | string;
  startNode?: number;
  endNode?: number;
  step?: number;
  startWeek?: number;
  endWeek?: number;
  weekType?: number | string;
  type?: number | string;
  weeks?: string;
  customWeeks?: number[];
  room?: string;
  location?: string;
  teacher?: string;
}

function parseDayField(raw: number | string | undefined): number {
  if (typeof raw === 'number' && raw >= 1 && raw <= 7) return Math.round(raw);
  const s = String(raw ?? '').trim();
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

function parseWeekTypeField(raw: number | string | undefined): 0 | 1 | 2 {
  if (raw === 1 || raw === '1' || raw === 'odd' || raw === '单' || raw === '单周') return 1;
  if (raw === 2 || raw === '2' || raw === 'even' || raw === '双' || raw === '双周') return 2;
  return 0;
}

export function parseVisionAiResponse(
  rawText: string,
  tableName = '截图识别课表',
  defaultMaxWeek = DEFAULT_MAX_WEEK,
  defaultNodes = DEFAULT_NODES_PER_DAY,
): ImportedSchedulePayload {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(rawText);
  const candidate = (fenced ? fenced[1] : rawText).trim();

  const arrStart = candidate.indexOf('[');
  const arrEnd = candidate.lastIndexOf(']');
  if (arrStart === -1 || arrEnd === -1 || arrEnd <= arrStart) {
    throw new Error('AI 返回内容中未找到 JSON 课程数组，请重试');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate.slice(arrStart, arrEnd + 1));
  } catch (err) {
    throw new Error(`AI 返回 JSON 解析失败：${err instanceof Error ? err.message : '格式错误'}`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error('AI 返回数据不是数组');
  }

  const courseMap = new Map<string, Course>();
  const courseTimes: CourseTime[] = [];
  let nextCourseId = 1;
  let nextCtId = 1;

  for (const item of parsed as AiCourseEntry[]) {
    if (!item || typeof item !== 'object') continue;
    const courseName = String(item.courseName ?? item.name ?? '').trim();
    if (!courseName) continue;

    let course = courseMap.get(courseName);
    if (!course) {
      const id = nextCourseId++;
      course = {
        id,
        courseName,
        color: WAKEUP_COURSE_COLORS[(id - 1) % WAKEUP_COURSE_COLORS.length],
        credit: 0,
        note: '',
      };
      courseMap.set(courseName, course);
    }

    const day = parseDayField(item.day ?? item.weekday);
    const startNode = Math.max(1, Math.min(20, Math.round(Number(item.startNode ?? 1) || 1)));
    const rawStep =
      item.step !== undefined
        ? Number(item.step)
        : item.endNode !== undefined
          ? Number(item.endNode) - startNode + 1
          : 2;
    const step = Math.max(1, Math.min(8, Math.round(Number.isFinite(rawStep) ? rawStep : 2)));

    let startWeek = 1;
    let endWeek = defaultMaxWeek;
    let weekType: 0 | 1 | 2 = 0;
    let customWeeks: number[] | undefined;

    if (typeof item.weeks === 'string' && item.weeks.trim()) {
      const spec = parseWeekExpression(item.weeks, defaultMaxWeek);
      startWeek = spec.startWeek;
      endWeek = spec.endWeek;
      weekType = spec.type;
      customWeeks = spec.customWeeks;
    } else {
      startWeek = Math.max(1, Math.min(30, Math.round(Number(item.startWeek ?? 1) || 1)));
      endWeek = Math.max(startWeek, Math.min(30, Math.round(Number(item.endWeek ?? defaultMaxWeek) || defaultMaxWeek)));
      weekType = parseWeekTypeField(item.weekType ?? item.type);
      if (Array.isArray(item.customWeeks) && item.customWeeks.length > 0) {
        customWeeks = item.customWeeks.map(Number).filter((w) => Number.isFinite(w) && w >= 1 && w <= 30);
      }
    }

    courseTimes.push({
      id: nextCtId++,
      courseId: course.id,
      day,
      startNode,
      step,
      startWeek,
      endWeek,
      type: weekType,
      ...(customWeeks && customWeeks.length > 0 ? { customWeeks } : {}),
      room: String(item.room ?? item.location ?? '').replace(/^[@＠]/, '').trim(),
      teacher: String(item.teacher ?? '').trim(),
      ownTime: false,
      startTime: '',
      endTime: '',
    });
  }

  if (courseTimes.length === 0) {
    throw new Error('AI 未识别到有效课程，请上传更清晰的课表截图');
  }

  return {
    tableName,
    maxWeek: Math.max(defaultMaxWeek, ...courseTimes.map((ct) => ct.endWeek)),
    nodes: Math.max(defaultNodes, ...courseTimes.map((ct) => ct.startNode + ct.step - 1)),
    courses: Array.from(courseMap.values()),
    courseTimes,
    warnings: ['已通过 AI 视觉大模型解析完成，请核对周次、节次与教室后点击导入'],
  };
}

const VISION_SYSTEM_PROMPT = `你是一个精确的大学课程表截图识别助手。请提取图片中的所有课程，并仅返回一个合法的 JSON 数组（不要输出多余解释），数组中每个对象包含字段：
- courseName: 字符串，课程名称（去掉[非本周]、@教室等干扰标记）
- day: 数字 1-7（1=周一，7=周日）
- startNode: 数字，开始节次（从 1 开始）
- endNode: 数字，结束节次
- startWeek: 数字，起始周（若截图未标明则填 1）
- endWeek: 数字，结束周（若截图未标明则填 17）
- weekType: 0(全部周) | 1(单周) | 2(双周)
- customWeeks: 可选数组，仅在不连续周次时填写
- room: 字符串，上课教室/地点（没有则留空 ""）
- teacher: 字符串，授课老师（没有则留空 ""）

请尽量识别包括灰色「非本周」在内的全部课程，不要遗漏。`;

export function formatOcrForAiPrompt(ocr: OcrImageResult): string {
  const lines: OcrBox[] = [];
  for (const block of ocr.blocks) {
    if (block.lines && block.lines.length > 0) {
      lines.push(...block.lines);
    } else if (block.text.trim()) {
      lines.push(block);
    }
  }
  lines.sort((a, b) => (Math.abs(a.top - b.top) > 12 ? a.top - b.top : a.left - b.left));
  const formatted = lines
    .filter((l) => l.text.trim())
    .map(
      (l) =>
        `[${Math.round(l.left)},${Math.round(l.top)}-${Math.round(l.right)},${Math.round(l.bottom)}] ${l.text.trim()}`,
    )
    .join('\n');
  return `图片尺寸: ${ocr.width}x${ocr.height}\nOCR文字与坐标([left,top-right,bottom] 文本):\n${formatted || ocr.fullText}`;
}

export async function recognizeScheduleWithVisionAi(
  imageDataUrl: string,
  config: VisionAiConfig,
  tableName = '截图识别课表',
  options?: { ocrResult?: OcrImageResult },
): Promise<ImportedSchedulePayload> {
  const endpoint = config.baseUrl.trim();
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();
  if (!endpoint || !apiKey || !model) {
    throw new Error('请先填写完整的接口地址（Base URL）、API Key 和模型名称');
  }

  const callChatApi = async (messages: unknown[]) => {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages,
      }),
    });
    const textBody = await res.text().catch(() => '');
    return { res, textBody };
  };

  const extractContent = (jsonStr: string): string => {
    const data = JSON.parse(jsonStr) as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
    };
    const msgContent = data.choices?.[0]?.message?.content;
    return typeof msgContent === 'string'
      ? msgContent
      : Array.isArray(msgContent)
        ? msgContent.map((p) => p.text || '').join('\n')
        : '';
  };

  const runTextOcrMode = async (ocr: OcrImageResult) => {
    const promptText = `以下是课表截图经离线 OCR 提取的文字及像素坐标，请根据横纵坐标对应「星期」列与「节次」行还原所有课程，严格返回要求的 JSON 数组：\n\n${formatOcrForAiPrompt(ocr)}`;
    const { res, textBody } = await callChatApi([
      { role: 'system', content: VISION_SYSTEM_PROMPT },
      { role: 'user', content: promptText },
    ]);
    if (!res.ok) {
      throw new Error(`AI 接口请求失败 (HTTP ${res.status})${textBody ? `：${textBody.slice(0, 140)}` : ''}`);
    }
    const content = extractContent(textBody);
    if (!content) {
      throw new Error('AI 接口未返回有效文本内容');
    }
    return parseVisionAiResponse(content, tableName);
  };

  // Official DeepSeek endpoint is text-only: automatically pair with native OCR coordinates when available
  if (options?.ocrResult && endpoint.includes('api.deepseek.com')) {
    return runTextOcrMode(options.ocrResult);
  }

  const { res, textBody } = await callChatApi([
    { role: 'system', content: VISION_SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: '请识别这张课表截图中的所有课程，严格按要求的 JSON 数组返回。' },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ],
    },
  ]);

  if (!res.ok) {
    const isUnsupportedImage =
      (res.status === 400 || res.status === 422) &&
      /image_url|image|vision|multimodal|content|type/i.test(textBody);
    if (isUnsupportedImage && options?.ocrResult) {
      return runTextOcrMode(options.ocrResult);
    }
    if (isUnsupportedImage && endpoint.includes('api.deepseek.com')) {
      throw new Error(
        'DeepSeek 官方接口暂不支持网页端直接传图。请使用 Android APK（会自动结合离线 ML Kit OCR + DeepSeek 精确解析），或切换为支持视觉传图的预设（智谱 GLM-4V-Flash / 通义千问 Qwen-VL / 硅基流动 Qwen2.5-VL）。',
      );
    }
    throw new Error(`AI 接口请求失败 (HTTP ${res.status})${textBody ? `：${textBody.slice(0, 140)}` : ''}`);
  }

  const text = extractContent(textBody);
  if (!text) {
    throw new Error('AI 接口未返回有效文本内容');
  }

  return parseVisionAiResponse(text, tableName);
}
