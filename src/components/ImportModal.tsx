import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  ImagePlus,
  KeyRound,
  Loader2,
  Plus,
  ScanSearch,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Modal } from './Modal';
import { Course, CourseTime, ImportedSchedulePayload } from '../types/schedule';
import {
  DEFAULT_MAX_WEEK,
  DEFAULT_NODES_PER_DAY,
  UNIVERSITY_PRESETS,
  WAKEUP_COURSE_COLORS,
} from '../data/presets';
import {
  parseEduHtml,
  parseEduPlainText,
  parseWeekExpression,
  SAMPLE_ZHENGFANG_HTML,
} from '../utils/eduParser';
import { decodeShareToken, parseWakeUpFormat } from '../utils/wakeupFormat';
import {
  downloadCsvTemplate,
  downloadXlsxTemplate,
  parseCsvString,
  parseSpreadsheetBuffer,
} from '../utils/csvExcel';
import {
  isNativeOcrAvailable,
  loadVisionAiConfig,
  parseOcrGridToSchedule,
  probeCardBottomsFromImage,
  recognizeScheduleWithVisionAi,
  runNativeScreenshotOcr,
  saveVisionAiConfig,
  VISION_AI_PRESETS,
  VisionAiConfig,
} from '../utils/screenshotParser';
import { compressImageFile } from '../utils/storage';
import { formatWeeksSummary, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';
import { useScheduleStore } from '../store/useScheduleStore';

type ImportTab = 'screenshot' | 'edu' | 'token' | 'file' | 'excel';

interface ImportModalProps {
  initialTab?: ImportTab;
  initialScreenshotDataUrl?: string;
  onClose: () => void;
}

interface EditablePreviewRow {
  rowKey: string;
  courseName: string;
  color: string;
  day: number;
  startNode: number;
  endNode: number;
  weeksText: string;
  room: string;
  teacher: string;
}

function payloadToEditableRows(payload: ImportedSchedulePayload): EditablePreviewRow[] {
  const courseMap = new Map(payload.courses.map((c) => [c.id, c]));
  return payload.courseTimes.map((ct, idx) => {
    const course = courseMap.get(ct.courseId);
    const weeksText = formatWeeksSummary(ct).replace(/^第/, '').replace(/周$/, '');
    return {
      rowKey: `${idx}-${ct.courseId}-${ct.day}-${ct.startNode}`,
      courseName: course?.courseName || '未命名课程',
      color: course?.color || WAKEUP_COURSE_COLORS[idx % WAKEUP_COURSE_COLORS.length],
      day: ct.day,
      startNode: ct.startNode,
      endNode: ct.startNode + Math.max(1, ct.step) - 1,
      weeksText,
      room: ct.room,
      teacher: ct.teacher,
    };
  });
}

function editableRowsToPayload(
  rows: EditablePreviewRow[],
  basePreview: ImportedSchedulePayload,
  targetName: string,
): ImportedSchedulePayload {
  const courseMap = new Map<string, Course>();
  const courseTimes: CourseTime[] = [];
  let nextCourseId = 1;
  let nextCtId = 1;

  for (const row of rows) {
    const name = row.courseName.trim();
    if (!name) continue;
    let course = courseMap.get(name);
    if (!course) {
      const id = nextCourseId++;
      course = {
        id,
        courseName: name,
        color: row.color || WAKEUP_COURSE_COLORS[(id - 1) % WAKEUP_COURSE_COLORS.length],
        credit: 0,
        note: '',
      };
      courseMap.set(name, course);
    }

    const day = Math.min(7, Math.max(1, Math.round(row.day) || 1));
    const startNode = Math.max(1, Math.min(20, Math.round(row.startNode) || 1));
    const endNode = Math.max(startNode, Math.min(24, Math.round(row.endNode) || startNode));
    const weekSpec = parseWeekExpression(row.weeksText || `1-${DEFAULT_MAX_WEEK}`, DEFAULT_MAX_WEEK);

    courseTimes.push({
      id: nextCtId++,
      courseId: course.id,
      day,
      startNode,
      step: endNode - startNode + 1,
      startWeek: weekSpec.startWeek,
      endWeek: weekSpec.endWeek,
      type: weekSpec.type,
      ...(weekSpec.customWeeks ? { customWeeks: weekSpec.customWeeks } : {}),
      teacher: row.teacher.trim(),
      room: row.room.trim(),
      ownTime: false,
      startTime: '',
      endTime: '',
    });
  }

  return {
    ...basePreview,
    tableName: targetName.trim() || basePreview.tableName,
    maxWeek: Math.max(basePreview.maxWeek ?? DEFAULT_MAX_WEEK, ...courseTimes.map((ct) => ct.endWeek)),
    nodes: Math.max(basePreview.nodes ?? DEFAULT_NODES_PER_DAY, ...courseTimes.map((ct) => ct.startNode + ct.step - 1)),
    courses: Array.from(courseMap.values()),
    courseTimes,
  };
}

export const ImportModal: React.FC<ImportModalProps> = ({
  initialTab = 'edu',
  initialScreenshotDataUrl,
  onClose,
}) => {
  const { activeSchedule, dispatch, toast } = useScheduleStore();
  const [tab, setTab] = useState<ImportTab>(initialScreenshotDataUrl ? 'screenshot' : initialTab);
  const swjtu = UNIVERSITY_PRESETS[0];
  const [eduInput, setEduInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [targetName, setTargetName] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<ImportedSchedulePayload | null>(null);
  const [previewRows, setPreviewRows] = useState<EditablePreviewRow[]>([]);

  // Screenshot recognition state
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(
    initialScreenshotDataUrl || null,
  );
  const [ocrEngine, setOcrEngine] = useState<'local' | 'ai'>('local');
  const [nativeOcrReady, setNativeOcrReady] = useState<boolean | null>(null);
  const [recognizing, setRecognizing] = useState(false);
  const [isDraggingImg, setIsDraggingImg] = useState(false);
  const [aiConfig, setAiConfig] = useState<VisionAiConfig>(() => loadVisionAiConfig());
  const [ocrTextFallback, setOcrTextFallback] = useState('');

  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const eduHtmlFileRef = useRef<HTMLInputElement>(null);
  const wakeupFileRef = useRef<HTMLInputElement>(null);
  const sheetFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    isNativeOcrAvailable().then((ready) => {
      if (mounted) setNativeOcrReady(ready);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    saveVisionAiConfig(aiConfig);
  }, [aiConfig]);

  // Support Ctrl+V pasting screenshots directly when on screenshot tab
  useEffect(() => {
    if (tab !== 'screenshot' || preview) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleScreenshotFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, preview]);

  const setLoadedPreview = (payload: ImportedSchedulePayload) => {
    setPreview(payload);
    setPreviewRows(payloadToEditableRows(payload));
  };

  const clearState = (nextTab: ImportTab) => {
    setTab(nextTab);
    setError('');
    setPreview(null);
    setPreviewRows([]);
  };

  const handleScreenshotFile = async (file: File) => {
    setError('');
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|bmp|gif|avif)$/i.test(file.name)) {
      setError('请选择图片格式的课表截图（JPG / PNG / WebP）');
      return;
    }
    try {
      const dataUrl = await compressImageFile(file, 1920, 0.9);
      setScreenshotDataUrl(dataUrl);
      toast('已载入课表截图，点击「开始自动识别课表」即可解析', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取截图失败');
    } finally {
      if (screenshotInputRef.current) screenshotInputRef.current.value = '';
    }
  };

  const handleRecognizeScreenshot = async () => {
    setError('');
    const name = targetName.trim() || '截图识别课表';

    if (ocrEngine === 'ai') {
      if (!screenshotDataUrl) {
        setError('请先上传或粘贴课表截图');
        return;
      }
      if (!aiConfig.apiKey.trim()) {
        setError('使用 AI 视觉大模型前，请先填写 API Key（默认 DeepSeek，亦可选智谱 / 千问 / 硅基流动）');
        return;
      }
      setRecognizing(true);
      try {
        let ocrResult;
        if (nativeOcrReady && aiConfig.baseUrl.includes('api.deepseek.com')) {
          ocrResult = await runNativeScreenshotOcr(screenshotDataUrl);
        }
        const result = await recognizeScheduleWithVisionAi(screenshotDataUrl, aiConfig, name, {
          ocrResult,
        });
        setLoadedPreview(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'AI 识别失败');
      } finally {
        setRecognizing(false);
      }
      return;
    }

    // Local offline OCR mode
    if (!nativeOcrReady) {
      if (ocrTextFallback.trim()) {
        try {
          const result = parseEduPlainText(ocrTextFallback.trim(), name);
          setLoadedPreview(result);
          return;
        } catch (err) {
          setError(err instanceof Error ? err.message : '文本解析失败');
          return;
        }
      }
      setError(
        '当前为浏览器网页端，不支持调用手机本地离线 ML Kit OCR。请安装 Android APK 使用全离线识别，或切换到上方「AI 视觉大模型」直接识别截图。',
      );
      return;
    }

    if (!screenshotDataUrl) {
      setError('请先上传或粘贴课表截图');
      return;
    }

    setRecognizing(true);
    try {
      const ocr = await runNativeScreenshotOcr(screenshotDataUrl);
      const cardBottomHints = await probeCardBottomsFromImage(screenshotDataUrl, ocr);
      const result = parseOcrGridToSchedule(ocr, {
        tableName: name,
        defaultMaxWeek: activeSchedule.maxWeek || DEFAULT_MAX_WEEK,
        defaultNodes: activeSchedule.nodes || DEFAULT_NODES_PER_DAY,
        cardBottomHints,
      });
      setLoadedPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '本地离线识别失败');
    } finally {
      setRecognizing(false);
    }
  };

  const handleEduHtmlFile = async (file: File) => {
    setError('');
    try {
      const text = await file.text();
      setEduInput(text);
      handleParseEdu(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取 HTML 文件失败');
    }
  };

  const handleParseEdu = (rawOverride?: string) => {
    setError('');
    const raw = (rawOverride ?? eduInput).trim();
    if (!raw) {
      setError('请粘贴教务系统课表 HTML 表格源码或纯文本课程列表');
      return;
    }
    try {
      const name = targetName.trim() || `${swjtu.name}课表`;
      const result = /<table|<tr|<td/i.test(raw)
        ? parseEduHtml(raw, name)
        : parseEduPlainText(raw, name);
      setLoadedPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析失败');
    }
  };

  const handleParseToken = () => {
    setError('');
    try {
      const result = decodeShareToken(tokenInput);
      if (targetName.trim()) result.tableName = targetName.trim();
      setLoadedPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '口令解析失败');
    }
  };

  const handleWakeUpFile = async (file: File) => {
    setError('');
    try {
      const text = await file.text();
      const result = parseWakeUpFormat(text);
      if (targetName.trim()) result.tableName = targetName.trim();
      setLoadedPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '文件解析失败');
    }
  };

  const handleSpreadsheetFile = async (file: File) => {
    setError('');
    try {
      const baseName = file.name.replace(/\.(xlsx|xls|csv)$/i, '');
      let result: ImportedSchedulePayload;
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        result = parseCsvString(text, targetName.trim() || baseName);
      } else {
        const buffer = await file.arrayBuffer();
        result = parseSpreadsheetBuffer(buffer, targetName.trim() || baseName);
      }
      setLoadedPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '表格解析失败');
    }
  };

  const updatePreviewRow = (key: string, patch: Partial<EditablePreviewRow>) => {
    setPreviewRows((prev) => prev.map((r) => (r.rowKey === key ? { ...r, ...patch } : r)));
  };

  const addPreviewRow = () => {
    setPreviewRows((prev) => [
      ...prev,
      {
        rowKey: `manual-${Date.now()}-${Math.random()}`,
        courseName: '',
        color: WAKEUP_COURSE_COLORS[prev.length % WAKEUP_COURSE_COLORS.length],
        day: 1,
        startNode: 1,
        endNode: 2,
        weeksText: `1-${DEFAULT_MAX_WEEK}`,
        room: '',
        teacher: '',
      },
    ]);
  };

  const deletePreviewRow = (key: string) => {
    setPreviewRows((prev) => prev.filter((r) => r.rowKey !== key));
  };

  const commitImport = (mode: 'new' | 'overwrite') => {
    if (!preview) return;
    const validRows = previewRows.filter((r) => r.courseName.trim().length > 0);
    if (validRows.length === 0) {
      setError('请至少保留一门有效课程');
      return;
    }
    const finalPayload = editableRowsToPayload(validRows, preview, targetName);
    if (
      mode === 'overwrite' &&
      !window.confirm('覆盖当前课表将替换当前课表中的全部课程与时段，确定继续吗？')
    ) {
      return;
    }
    dispatch({ type: 'IMPORT_SCHEDULE', payload: finalPayload, mode });
    toast(
      mode === 'new'
        ? `已新建并导入「${finalPayload.tableName}」（${finalPayload.courses.length} 门课）`
        : `已覆盖导入「${finalPayload.tableName}」（${finalPayload.courses.length} 门课）`,
    );
    onClose();
  };

  return (
    <Modal
      title="导入课表"
      subtitle="支持课表截图自动识别、西南交大教务网 HTML/文本、分享口令、WakeUp 文件及 Excel/CSV"
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      footer={
        preview ? (
          <div className="flex flex-wrap items-center justify-between w-full gap-2">
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setPreviewRows([]);
                setError('');
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--text-secondary)' }}
            >
              重新解析
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => commitImport('overwrite')}
                className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
              >
                覆盖当前课表
              </button>
              <button
                type="button"
                onClick={() => commitImport('new')}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                导入为新课表
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 rounded-2xl"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              ['screenshot', '截图识别', <ScanSearch key="sc" className="w-4 h-4" />],
              ['edu', '教务导入', <GraduationCap key="g" className="w-4 h-4" />],
              ['token', '分享口令', <KeyRound key="k" className="w-4 h-4" />],
              ['file', 'WakeUp文件', <FileUp key="f" className="w-4 h-4" />],
              ['excel', 'Excel / CSV', <FileSpreadsheet key="e" className="w-4 h-4" />],
            ] as const
          ).map(([id, lbl, icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => clearState(id)}
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {icon}
                <span>{lbl}</span>
              </button>
            );
          })}
        </div>

        {/* Error banner */}
        {error && (
          <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Editable Preview Stage */}
        {preview ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  已识别 {previewRows.length} 个课程时段，可直接点击表格微调课程名、节次、周次与教室
                </span>
              </div>
              <button
                type="button"
                onClick={addPreviewRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-200 text-[11px] font-semibold cursor-pointer sm:ml-auto shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                补充一节
              </button>
            </div>

            {preview.warnings && preview.warnings.length > 0 && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs space-y-0.5">
                {preview.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div
              className="max-h-80 overflow-auto rounded-2xl border"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <table className="w-full min-w-[680px] text-xs text-left">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <tr>
                    <th className="px-2.5 py-2 font-bold">课程名称</th>
                    <th className="px-2 py-2 font-bold w-24">星期</th>
                    <th className="px-2 py-2 font-bold w-32">节次（起-止）</th>
                    <th className="px-2 py-2 font-bold w-28">周次</th>
                    <th className="px-2 py-2 font-bold w-28">教室</th>
                    <th className="px-2 py-2 font-bold w-24">老师</th>
                    <th className="px-2 py-2 font-bold w-10 text-center">删</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                  {previewRows.map((row) => (
                    <tr key={row.rowKey}>
                      <td className="px-2 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <input
                            type="text"
                            value={row.courseName}
                            onChange={(e) =>
                              updatePreviewRow(row.rowKey, { courseName: e.target.value })
                            }
                            placeholder="课程名"
                            className="w-full px-2 py-1 rounded-lg outline-none font-semibold"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          />
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <select
                          value={row.day}
                          onChange={(e) =>
                            updatePreviewRow(row.rowKey, { day: Number(e.target.value) })
                          }
                          className="w-full px-1.5 py-1 rounded-lg outline-none"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          {WEEKDAY_NAMES_FULL.map((name, i) => (
                            <option key={i} value={i + 1}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <div className="flex items-center gap-1 tabular-nums">
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={row.startNode}
                            onChange={(e) => {
                              const nextStart = Math.max(1, Number(e.target.value) || 1);
                              updatePreviewRow(row.rowKey, {
                                startNode: nextStart,
                                endNode: Math.max(nextStart, row.endNode),
                              });
                            }}
                            className="w-11 px-1.5 py-1 rounded-lg text-center outline-none"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          />
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                          <input
                            type="number"
                            min={row.startNode}
                            max={24}
                            value={row.endNode}
                            onChange={(e) =>
                              updatePreviewRow(row.rowKey, {
                                endNode: Math.max(row.startNode, Number(e.target.value) || row.startNode),
                              })
                            }
                            className="w-11 px-1.5 py-1 rounded-lg text-center outline-none"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          />
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="text"
                          value={row.weeksText}
                          onChange={(e) =>
                            updatePreviewRow(row.rowKey, { weeksText: e.target.value })
                          }
                          placeholder="1-17"
                          className="w-full px-2 py-1 rounded-lg outline-none tabular-nums"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="text"
                          value={row.room}
                          onChange={(e) =>
                            updatePreviewRow(row.rowKey, { room: e.target.value })
                          }
                          placeholder="教室"
                          className="w-full px-2 py-1 rounded-lg outline-none"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="text"
                          value={row.teacher}
                          onChange={(e) =>
                            updatePreviewRow(row.rowKey, { teacher: e.target.value })
                          }
                          placeholder="老师"
                          className="w-full px-2 py-1 rounded-lg outline-none"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        />
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => deletePreviewRow(row.rowKey)}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="删除此条"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <>
            <label className="block">
              <span className="text-xs font-semibold block mb-1" style={{ color: 'var(--text-secondary)' }}>
                导入后的课表名称（选填）
              </span>
              <input
                type="text"
                value={targetName}
                onChange={(e) => setTargetName(e.target.value)}
                placeholder="留空则使用源文件或默认名称"
                className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
              />
            </label>

            {tab === 'screenshot' && (
              <div className="space-y-3.5">
                {/* Recognition Engine Switcher */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOcrEngine('local');
                      setError('');
                    }}
                    className="px-3.5 py-2.5 rounded-2xl text-left cursor-pointer transition-all"
                    style={{
                      backgroundColor: ocrEngine === 'local' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      border:
                        ocrEngine === 'local'
                          ? '1.5px solid var(--accent)'
                          : '1.5px solid transparent',
                    }}
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <ScanSearch className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>本地离线识别</span>
                    </div>
                    <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {nativeOcrReady === true
                        ? '已就绪 · Android ML Kit 中文离线 OCR，不上传图片'
                        : 'Android APK 内置离线识别，无需联网和 Key'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOcrEngine('ai');
                      setError('');
                    }}
                    className="px-3.5 py-2.5 rounded-2xl text-left cursor-pointer transition-all"
                    style={{
                      backgroundColor: ocrEngine === 'ai' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      border:
                        ocrEngine === 'ai'
                          ? '1.5px solid var(--accent)'
                          : '1.5px solid transparent',
                    }}
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>AI 视觉大模型（高精度）</span>
                    </div>
                    <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      默认 DeepSeek · 亦支持智谱 / 千问 / 硅基流动 / 自定义
                    </div>
                  </button>
                </div>

                {/* Upload / Preview Zone */}
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleScreenshotFile(f);
                  }}
                  className="hidden"
                />

                {screenshotDataUrl ? (
                  <div
                    className="rounded-2xl p-3 space-y-2.5 border"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <div className="relative rounded-xl overflow-hidden bg-black/5 dark:bg-black/30 flex items-center justify-center max-h-60">
                      <img
                        src={screenshotDataUrl}
                        alt="待识别的课表截图"
                        className="max-h-60 w-auto object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        已载入截图 · 可直接点击下方按钮识别，或更换图片
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => screenshotInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          更换截图
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreenshotDataUrl(null)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          移除
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => screenshotInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingImg(true);
                    }}
                    onDragLeave={() => setIsDraggingImg(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingImg(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleScreenshotFile(f);
                    }}
                    className="w-full py-9 px-4 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
                    style={{
                      borderColor: isDraggingImg ? 'var(--accent)' : 'var(--border-strong)',
                      backgroundColor: isDraggingImg ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    }}
                  >
                    <ImagePlus className="w-8 h-8" style={{ color: 'var(--accent)' }} />
                    <div className="text-sm font-bold">点击选择、拖拽或直接 Ctrl+V 粘贴课表截图</div>
                    <div className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
                      在手机相册或微信中把课表图片「分享 → ClassGrid 课表」也可直接打开识别
                    </div>
                  </button>
                )}

                {/* Vision AI Config Panel */}
                {ocrEngine === 'ai' && (
                  <div
                    className="rounded-2xl p-3.5 space-y-2.5 border"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {VISION_AI_PRESETS.map((preset) => {
                        const active = aiConfig.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setAiConfig((prev) => ({
                                ...prev,
                                presetId: preset.id,
                                baseUrl: preset.baseUrl || prev.baseUrl,
                                model: preset.model || prev.model,
                              }))
                            }
                            className="px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                              color: active ? '#FFFFFF' : 'var(--text-primary)',
                            }}
                          >
                            {preset.name}
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const activePreset = VISION_AI_PRESETS.find((p) => p.id === aiConfig.presetId);
                      return activePreset ? (
                        <div className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                          {activePreset.hint}
                        </div>
                      ) : null;
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block sm:col-span-2">
                        <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-secondary)' }}>
                          API Key（仅保存于本地设备，直连你选择的模型服务商）
                        </span>
                        <input
                          type="password"
                          value={aiConfig.apiKey}
                          onChange={(e) => setAiConfig((prev) => ({ ...prev, apiKey: e.target.value }))}
                          placeholder="sk-..."
                          className="w-full px-3 py-1.5 rounded-xl text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-secondary)' }}>
                          模型名称
                        </span>
                        <input
                          type="text"
                          value={aiConfig.model}
                          onChange={(e) => setAiConfig((prev) => ({ ...prev, model: e.target.value }))}
                          placeholder="deepseek-chat"
                          className="w-full px-3 py-1.5 rounded-xl text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-secondary)' }}>
                          接口地址（chat/completions）
                        </span>
                        <input
                          type="text"
                          value={aiConfig.baseUrl}
                          onChange={(e) => setAiConfig((prev) => ({ ...prev, baseUrl: e.target.value }))}
                          placeholder="https://.../v1/chat/completions"
                          className="w-full px-3 py-1.5 rounded-xl text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Web-only fallback notice for local mode */}
                {ocrEngine === 'local' && nativeOcrReady === false && (
                  <div
                    className="rounded-2xl p-3 space-y-2 border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      网页端提示：本地离线 ML Kit OCR 仅在 Android 安装包中可用
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      你可以切换至「AI 视觉大模型」直接识别截图，或将微信/相册提取的课表文字粘贴到下方快速解析：
                    </div>
                    <textarea
                      rows={3}
                      value={ocrTextFallback}
                      onChange={(e) => setOcrTextFallback(e.target.value)}
                      placeholder="可选：粘贴微信提取的课表文字，例如：高等数学 周一 1-2节 1-17周 张老师 X2215"
                      className="w-full px-3 py-2 rounded-xl text-xs font-mono outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                      }}
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={recognizing}
                    onClick={handleRecognizeScreenshot}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {recognizing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        正在识别课表…
                      </>
                    ) : (
                      <>
                        <ScanSearch className="w-4 h-4" />
                        开始自动识别课表
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {tab === 'edu' && (
              <div className="space-y-3.5">
                <div
                  className="rounded-2xl p-4 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GraduationCap className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                      <div className="min-w-0">
                        <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                          <span>{swjtu.name}{swjtu.system}</span>
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums"
                            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                          >
                            jwc.swjtu.edu.cn
                          </span>
                        </div>
                      </div>
                    </div>
                    <a
                      href={swjtu.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      打开教务网
                    </a>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {swjtu.hint}。本应用为纯前端本地解析，不会上传或保存你的教务账号密码。
                  </p>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      粘贴 HTML 课表源码、纯文本，或直接上传网页文件
                    </span>
                    <div className="flex items-center gap-3">
                      <input
                        ref={eduHtmlFileRef}
                        type="file"
                        accept=".html,.htm"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleEduHtmlFile(f);
                          if (eduHtmlFileRef.current) eduHtmlFileRef.current.value = '';
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => eduHtmlFileRef.current?.click()}
                        className="flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <FileCode2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        上传教务网 .html 文件
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEduInput(SAMPLE_ZHENGFANG_HTML);
                          handleParseEdu(SAMPLE_ZHENGFANG_HTML);
                        }}
                        className="flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        加载示例课表测试解析
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={6}
                    value={eduInput}
                    onChange={(e) => setEduInput(e.target.value)}
                    placeholder={`支持三种导入方式：\n1. 点击上方「上传教务网 .html 文件」导入从西南交大教务网另存的课程表网页\n2. 粘贴西南交大教务网课表 <table> HTML 源码（自动识别 rowspan、单双周、教师与教室）\n3. 粘贴纯文本行，例如：\n高等数学 周一 1-2节 1-17周 陈老师 X2215`}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono outline-none resize-y"
                    style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleParseEdu()}
                    className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    解析课表预览
                  </button>
                </div>
              </div>
            )}

            {tab === 'token' && (
              <div className="space-y-3.5">
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  粘贴同学发给你的 <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">#WakeUp课表#...$WKP1:...$</code> 分享口令，或直接粘贴 5 行 <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">.wakeup_schedule</code> 文本内容即可离线解析。
                </p>
                <textarea
                  rows={6}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="在此粘贴整段分享口令…"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono outline-none resize-y"
                  style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleParseToken}
                    className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    解析口令
                  </button>
                </div>
              </div>
            )}

            {tab === 'file' && (
              <div className="space-y-3">
                <input
                  ref={wakeupFileRef}
                  type="file"
                  accept=".wakeup_schedule,.txt,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleWakeUpFile(f);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => wakeupFileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleWakeUpFile(f);
                  }}
                  className="w-full py-12 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Upload className="w-8 h-8" style={{ color: 'var(--accent)' }} />
                  <div className="text-sm font-bold">点击选择或拖拽 .wakeup_schedule 文件</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    完全兼容 WakeUp 课程表官方 5 行 JSON 备份文件格式
                  </div>
                </button>
              </div>
            )}

            {tab === 'excel' && (
              <div className="space-y-3.5">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="text-xs">
                    <div className="font-bold">下载标准导入模板</div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      列字段：课程名称、星期、开始节数、结束节数、老师、地点、周数
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={downloadXlsxTemplate}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      下载 .xlsx
                    </button>
                    <button
                      type="button"
                      onClick={downloadCsvTemplate}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      下载 .csv
                    </button>
                  </div>
                </div>

                <input
                  ref={sheetFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleSpreadsheetFile(f);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => sheetFileRef.current?.click()}
                  className="w-full py-10 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <FileSpreadsheet className="w-8 h-8" style={{ color: 'var(--accent)' }} />
                  <div className="text-sm font-bold">上传填好的 .xlsx / .xls / .csv 文件</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    自动识别单双周、多段周次（如 1-8,10,12-17）与中文星期
                  </div>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};
