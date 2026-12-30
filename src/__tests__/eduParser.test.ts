import { describe, expect, it } from 'vitest';
import {
  parseEduHtml,
  parseEduPlainText,
  parseWeekExpression,
  SAMPLE_ZHENGFANG_HTML,
} from '../utils/eduParser';
import { UNIVERSITY_PRESETS } from '../data/presets';

describe('eduParser', () => {
  it('parses Chinese week expressions including odd, even, and disjoint ranges', () => {
    expect(parseWeekExpression('1-16周')).toEqual({ startWeek: 1, endWeek: 16, type: 0 });
    expect(parseWeekExpression('1-15周(单)')).toEqual({ startWeek: 1, endWeek: 15, type: 1 });
    expect(parseWeekExpression('2-16双周')).toEqual({ startWeek: 2, endWeek: 16, type: 2 });
    expect(parseWeekExpression('第1-4,6,8-10周')).toEqual({
      startWeek: 1,
      endWeek: 10,
      type: 0,
      customWeeks: [1, 2, 3, 4, 6, 8, 9, 10],
    });
  });

  it('parses Zhengfang HTML table with rowspan and multiple courses per cell', () => {
    const parsed = parseEduHtml(SAMPLE_ZHENGFANG_HTML, '示例课表');
    expect(parsed.courses.length).toBeGreaterThanOrEqual(6);
    expect(parsed.courseTimes.length).toBeGreaterThanOrEqual(7);

    const names = parsed.courses.map((c) => c.courseName);
    expect(names).toContain('编译原理');
    expect(names).toContain('机器学习');
    expect(names).toContain('学术写作');

    const mlCourse = parsed.courses.find((c) => c.courseName === '机器学习')!;
    const mlTime = parsed.courseTimes.find((ct) => ct.courseId === mlCourse.id)!;
    expect(mlTime.day).toBe(4);
    expect(mlTime.startNode).toBe(3);
    expect(mlTime.step).toBe(2);
    expect(mlTime.type).toBe(1); // odd week
  });

  it('parses plain text schedule lines', () => {
    const text = `高等数学 周一 1-2节 1-16周 陈老师 理教105\n大学英语 周三 3-4节 1-15单 李老师 外语楼208`;
    const parsed = parseEduPlainText(text, '文本课表');
    expect(parsed.courses).toHaveLength(2);
    expect(parsed.courseTimes[1].type).toBe(1);
    expect(parsed.courseTimes[1].day).toBe(3);
  });

  it('keeps ONLY 西南交通大学 in academic portal presets', () => {
    expect(UNIVERSITY_PRESETS).toHaveLength(1);
    expect(UNIVERSITY_PRESETS[0].name).toBe('西南交通大学');
    expect(UNIVERSITY_PRESETS[0].url).toBe('https://jwc.swjtu.edu.cn/');
    expect(UNIVERSITY_PRESETS.some((s) => s.name.includes('清华') || s.name.includes('北大') || s.name.includes('北京'))).toBe(false);
  });
});
