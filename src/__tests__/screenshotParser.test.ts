import { describe, expect, it } from 'vitest';
import {
  formatOcrForAiPrompt,
  OcrImageResult,
  parseOcrGridToSchedule,
  parseVisionAiResponse,
  VISION_AI_PRESETS,
} from '../utils/screenshotParser';

describe('screenshotParser', () => {
  it('parses multi-column OCR bounding boxes with SWJTU rooms, odd/even weeks, explicit ranges, and noise filtering', () => {
    // 1000 x 1400 mock screenshot with 7 weekday headers and 11 rows (y0=160, rowH=100)
    const dayCenters = [140, 265, 390, 515, 640, 765, 890];
    const dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

    const headerLines = dayLabels.map((lbl, idx) => ({
      text: lbl,
      left: dayCenters[idx] - 24,
      top: 100,
      right: dayCenters[idx] + 24,
      bottom: 128,
    }));

    const axisLines = Array.from({ length: 11 }, (_, i) => ({
      text: String(i + 1),
      left: 20,
      top: 195 + i * 100,
      right: 50,
      bottom: 225 + i * 100,
    }));

    const ocr: OcrImageResult = {
      width: 1000,
      height: 1400,
      fullText: '',
      blocks: [
        {
          text: dayLabels.join(' '),
          left: 110,
          top: 100,
          right: 920,
          bottom: 128,
          lines: headerLines,
        },
        {
          text: '1..11',
          left: 20,
          top: 195,
          right: 50,
          bottom: 1225,
          lines: axisLines,
        },
        // Monday 1-2: 高等数学, @X2215, 1-17周
        {
          text: '高等数学\n@X2215\n1-17周',
          left: 92,
          top: 175,
          right: 190,
          bottom: 330,
          lines: [
            { text: '高等数学', left: 95, top: 175, right: 185, bottom: 205 },
            { text: '@X2215', left: 95, top: 215, right: 175, bottom: 240 },
            { text: '1-17周', left: 95, top: 250, right: 170, bottom: 275 },
          ],
        },
        // Wednesday 3-4 with noise badge "非本周" and teacher
        {
          text: '非本周\n大学英语\nX4351\n王老师\n1-15周(单)',
          left: 340,
          top: 375,
          right: 440,
          bottom: 530,
          lines: [
            { text: '非本周', left: 345, top: 375, right: 395, bottom: 395 },
            { text: '大学英语', left: 345, top: 400, right: 430, bottom: 425 },
            { text: 'X4351', left: 345, top: 432, right: 410, bottom: 455 },
            { text: '王老师', left: 345, top: 460, right: 415, bottom: 485 },
            { text: '1-15周(单)', left: 345, top: 492, right: 435, bottom: 515 },
          ],
        },
        // Friday explicit (6-7节)
        {
          text: '数据结构\n(6-7节)2-16双周\nJ1201',
          left: 590,
          top: 675,
          right: 690,
          bottom: 785,
          lines: [
            { text: '数据结构', left: 595, top: 675, right: 680, bottom: 702 },
            { text: '(6-7节)2-16双周', left: 595, top: 710, right: 690, bottom: 735 },
            { text: 'J1201', left: 595, top: 742, right: 655, bottom: 768 },
          ],
        },
      ],
    };

    const result = parseOcrGridToSchedule(ocr, { tableName: '交大截图测试' });
    expect(result.tableName).toBe('交大截图测试');
    expect(result.courses).toHaveLength(3);
    expect(result.courseTimes).toHaveLength(3);

    const math = result.courses.find((c) => c.courseName === '高等数学')!;
    const mathTime = result.courseTimes.find((ct) => ct.courseId === math.id)!;
    expect(mathTime.day).toBe(1);
    expect(mathTime.startNode).toBe(1);
    expect(mathTime.room).toBe('X2215');
    expect(mathTime.startWeek).toBe(1);
    expect(mathTime.endWeek).toBe(17);

    const eng = result.courses.find((c) => c.courseName === '大学英语')!;
    const engTime = result.courseTimes.find((ct) => ct.courseId === eng.id)!;
    expect(engTime.day).toBe(3);
    expect(engTime.startNode).toBe(3);
    expect(engTime.room).toBe('X4351');
    expect(engTime.teacher).toBe('王');
    expect(engTime.type).toBe(1);

    const ds = result.courses.find((c) => c.courseName === '数据结构')!;
    const dsTime = result.courseTimes.find((ct) => ct.courseId === ds.id)!;
    expect(dsTime.day).toBe(5);
    expect(dsTime.startNode).toBe(6);
    expect(dsTime.step).toBe(2);
    expect(dsTime.type).toBe(2);
    expect(dsTime.room).toBe('J1201');
  });

  it('parses fenced Vision AI JSON responses and ignores malformed entries', () => {
    const raw = [
      '识别结果如下：',
      '```json',
      JSON.stringify([
        {
          courseName: '计算机网络',
          day: 2,
          startNode: 6,
          endNode: 7,
          startWeek: 1,
          endWeek: 17,
          weekType: 'all',
          room: 'X2301',
          teacher: '李华',
        },
        {
          courseName: '概率论',
          day: '周四',
          startNode: 1,
          step: 2,
          weeks: '1-15单',
          location: '@X4102',
        },
        {
          courseName: '',
          day: 1,
        },
      ]),
      '```',
    ].join('\n');

    const res = parseVisionAiResponse(raw, 'AI课表');
    expect(res.tableName).toBe('AI课表');
    expect(res.courses).toHaveLength(2);
    expect(res.courseTimes).toHaveLength(2);

    expect(res.courseTimes[0].day).toBe(2);
    expect(res.courseTimes[0].startNode).toBe(6);
    expect(res.courseTimes[0].step).toBe(2);
    expect(res.courseTimes[0].room).toBe('X2301');

    expect(res.courseTimes[1].day).toBe(4);
    expect(res.courseTimes[1].type).toBe(1);
    expect(res.courseTimes[1].room).toBe('X4102');
  });

  it('defaults AI preset to DeepSeek and formats OCR coordinates cleanly for DeepSeek text parsing', () => {
    expect(VISION_AI_PRESETS[0].id).toBe('deepseek');
    expect(VISION_AI_PRESETS[0].baseUrl).toBe('https://api.deepseek.com/chat/completions');
    expect(VISION_AI_PRESETS[0].model).toBe('deepseek-chat');

    const ocr: OcrImageResult = {
      width: 1080,
      height: 1920,
      fullText: '高等数学 X2215',
      blocks: [
        {
          text: '高等数学',
          left: 120,
          top: 300,
          right: 260,
          bottom: 340,
          lines: [
            { text: '高等数学', left: 120, top: 300, right: 260, bottom: 340 },
            { text: 'X2215', left: 120, top: 350, right: 220, bottom: 380 },
          ],
        },
      ],
    };
    const formatted = formatOcrForAiPrompt(ocr);
    expect(formatted).toContain('图片尺寸: 1080x1920');
    expect(formatted).toContain('[120,300-260,340] 高等数学');
    expect(formatted).toContain('[120,350-220,380] X2215');
  });
});
