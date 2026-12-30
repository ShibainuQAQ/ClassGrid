import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  KeyRound,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Modal } from './Modal';
import { ImportedSchedulePayload } from '../types/schedule';
import { UNIVERSITY_PRESETS } from '../data/presets';
import { parseEduHtml, parseEduPlainText, SAMPLE_ZHENGFANG_HTML } from '../utils/eduParser';
import { decodeShareToken, parseWakeUpFormat } from '../utils/wakeupFormat';
import {
  downloadCsvTemplate,
  downloadXlsxTemplate,
  parseCsvString,
  parseSpreadsheetBuffer,
} from '../utils/csvExcel';
import { formatWeeksSummary, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';
import { useScheduleStore } from '../store/useScheduleStore';

type ImportTab = 'edu' | 'token' | 'file' | 'excel';

interface ImportModalProps {
  initialTab?: ImportTab;
  onClose: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ initialTab = 'edu', onClose }) => {
  const { dispatch, toast } = useScheduleStore();
  const [tab, setTab] = useState<ImportTab>(initialTab);
  const swjtu = UNIVERSITY_PRESETS[0];
  const [eduInput, setEduInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [targetName, setTargetName] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<ImportedSchedulePayload | null>(null);
  const eduHtmlFileRef = useRef<HTMLInputElement>(null);
  const wakeupFileRef = useRef<HTMLInputElement>(null);
  const sheetFileRef = useRef<HTMLInputElement>(null);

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

  const clearState = (nextTab: ImportTab) => {
    setTab(nextTab);
    setError('');
    setPreview(null);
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
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析失败');
    }
  };

  const handleParseToken = () => {
    setError('');
    try {
      const result = decodeShareToken(tokenInput);
      if (targetName.trim()) result.tableName = targetName.trim();
      setPreview(result);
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
      setPreview(result);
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
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '表格解析失败');
    }
  };

  const commitImport = (mode: 'new' | 'overwrite') => {
    if (!preview) return;
    if (
      mode === 'overwrite' &&
      !window.confirm('覆盖当前课表将替换当前课表中的全部课程与时段，确定继续吗？')
    ) {
      return;
    }
    dispatch({ type: 'IMPORT_SCHEDULE', payload: preview, mode });
    toast(
      mode === 'new'
        ? `已新建并导入「${preview.tableName}」（${preview.courses.length} 门课）`
        : `已覆盖导入「${preview.tableName}」（${preview.courses.length} 门课）`,
    );
    onClose();
  };

  return (
    <Modal
      title="导入课表"
      subtitle="支持西南交通大学教务网 HTML/文本、WakeUp 分享口令、.wakeup_schedule 备份文件及 Excel/CSV"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      footer={
        preview ? (
          <div className="flex items-center justify-between w-full gap-2">
            <button
              type="button"
              onClick={() => setPreview(null)}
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {(
            [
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

        {/* Preview Stage */}
        {preview ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  已识别 {preview.courses.length} 门课程、{preview.courseTimes.length} 个时段，请检查是否正确
                  {preview.timeTable ? `（含作息表：${preview.timeTable.name}）` : ''}
                </span>
              </div>
              {preview.startDate && (
                <span className="text-[11px] font-normal opacity-90 sm:ml-auto">
                  开学第一周第一天：{preview.startDate}
                </span>
              )}
            </div>

            {preview.warnings && preview.warnings.length > 0 && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs space-y-0.5">
                {preview.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="max-h-72 overflow-y-auto rounded-2xl border" style={{ borderColor: 'var(--border-color)' }}>
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <tr>
                    <th className="px-3 py-2 font-bold">课程名称</th>
                    <th className="px-3 py-2 font-bold">时间</th>
                    <th className="px-3 py-2 font-bold">周次</th>
                    <th className="px-3 py-2 font-bold">教室 / 教师</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                  {preview.courseTimes.map((ct, idx) => {
                    const course = preview.courses.find((c) => c.id === ct.courseId);
                    return (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-semibold">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{ backgroundColor: course?.color || '#68B5F6' }}
                          />
                          {course?.courseName}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {WEEKDAY_NAMES_FULL[ct.day - 1]} {ct.startNode}-{ct.startNode + ct.step - 1}节
                        </td>
                        <td className="px-3 py-2">{formatWeeksSummary(ct)}</td>
                        <td className="px-3 py-2" style={{ color: 'var(--text-secondary)' }}>
                          {[ct.room, ct.teacher].filter(Boolean).join(' · ') || '—'}
                        </td>
                      </tr>
                    );
                  })}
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
                placeholder="留空则使用源文件或学校默认名称"
                className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
              />
            </label>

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
                    placeholder={`支持三种导入方式：\n1. 点击上方「上传教务网 .html 文件」导入从西南交大教务网另存的课程表网页\n2. 粘贴西南交大教务网课表 <table> HTML 源码（自动识别 rowspan、单双周、教师与教室）\n3. 粘贴纯文本行，例如：\n高等数学 周一 1-2节 1-16周 陈老师 理教105`}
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
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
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
                    自动识别单双周、多段周次（如 1-8,10,12-16）与中文星期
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
