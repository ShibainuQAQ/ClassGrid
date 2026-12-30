import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CalendarPlus,
  Check,
  Copy,
  DatabaseBackup,
  Download,
  FileCode2,
  FileSpreadsheet,
  Image as ImageIcon,
  Share2,
  Upload,
} from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { encodeShareToken, exportToWakeUpFormat } from '../utils/wakeupFormat';
import { generateIcsContent } from '../utils/icsExporter';
import { exportScheduleToCsv, exportScheduleToXlsx } from '../utils/csvExcel';
import { downloadCanvasAsPng, renderScheduleCanvas } from '../utils/imageExporter';
import { triggerDownload } from '../utils/storage';
import { AppState } from '../types/schedule';

type ExportTab = 'share' | 'file' | 'ics' | 'image' | 'backup';

interface ExportShareModalProps {
  initialTab?: ExportTab;
  onClose: () => void;
}

export const ExportShareModal: React.FC<ExportShareModalProps> = ({
  initialTab = 'share',
  onClose,
}) => {
  const {
    state,
    activeSchedule,
    activeTimeTable,
    displayWeek,
    isDark,
    wallpaperDataUrl,
    dispatch,
    toast,
  } = useScheduleStore();

  const [tab, setTab] = useState<ExportTab>(initialTab);
  const [copied, setCopied] = useState(false);
  const [icsReminder, setIcsReminder] = useState(15);
  const [respectHolidays, setRespectHolidays] = useState(true);
  const [renderingImg, setRenderingImg] = useState(false);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const shareToken = useMemo(
    () => encodeShareToken(activeSchedule, activeTimeTable),
    [activeSchedule, activeTimeTable],
  );

  useEffect(() => {
    if (tab !== 'share' || !qrCanvasRef.current) return;
    // Encode token if compact enough, else show concise fallback error notice
    const payload = shareToken.length <= 2200 ? shareToken : '';
    if (!payload) return;
    QRCode.toCanvas(
      qrCanvasRef.current,
      payload,
      {
        width: 192,
        margin: 1,
        color: { dark: '#181A20', light: '#FFFFFF' },
      },
      () => {},
    );
  }, [tab, shareToken]);

  useEffect(() => {
    if (tab !== 'image') return;
    let cancelled = false;
    setRenderingImg(true);
    renderScheduleCanvas(
      activeSchedule,
      activeTimeTable,
      displayWeek,
      state.holidayOverrides,
      wallpaperDataUrl,
      isDark,
    )
      .then((canvas) => {
        if (cancelled) return;
        renderedCanvasRef.current = canvas;
        setPreviewImgUrl(canvas.toDataURL('image/png'));
      })
      .catch(() => {
        if (!cancelled) toast('生成图片预览失败', 'error');
      })
      .finally(() => {
        if (!cancelled) setRenderingImg(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, activeSchedule, activeTimeTable, displayWeek, state.holidayOverrides, wallpaperDataUrl, isDark, toast]);

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(shareToken);
      setCopied(true);
      toast('已复制分享口令，快发给同学吧');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('请手动全选复制文本框中的口令', 'info');
    }
  };

  const handleDownloadWakeUp = () => {
    const content = exportToWakeUpFormat(activeSchedule, activeTimeTable);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, `${activeSchedule.tableName}.wakeup_schedule`);
    toast('已导出 .wakeup_schedule 备份文件');
  };

  const handleDownloadIcs = () => {
    const ics = generateIcsContent(activeSchedule, activeTimeTable, state.holidayOverrides, {
      reminderMinutes: icsReminder,
      respectHolidays,
      dateAdjustments: state.dateAdjustments,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    triggerDownload(blob, `${activeSchedule.tableName}.ics`);
    toast('已导出 .ics 日历文件，可导入 Apple/Google/Outlook 日历');
  };

  const handleDownloadQr = () => {
    if (!qrCanvasRef.current) return;
    downloadCanvasAsPng(qrCanvasRef.current, `${activeSchedule.tableName}-二维码.png`);
    toast('已保存分享二维码图片');
  };

  const handleExportFullBackup = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, `WakeUp全量备份_${new Date().toISOString().slice(0, 10)}.json`);
    toast('已导出全部课表与设置的 JSON 备份');
  };

  const handleRestoreFullBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppState;
      if (!parsed || !Array.isArray(parsed.schedules) || parsed.schedules.length === 0) {
        throw new Error('备份文件格式不正确');
      }
      if (!window.confirm('恢复全量备份将覆盖当前全部课表、作息表、调休规则和倒数日，确定继续吗？')) {
        return;
      }
      dispatch({ type: 'RESTORE_FULL_STATE', nextState: parsed });
      toast('已成功恢复全量备份');
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : '恢复失败', 'error');
    }
  };

  return (
    <Modal
      title="导出与分享"
      subtitle={`${activeSchedule.tableName} · 第 ${displayWeek} 周`}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {(
            [
              ['share', '分享口令', <Share2 key="s" className="w-3.5 h-3.5" />],
              ['file', 'WakeUp备份', <FileCode2 key="f" className="w-3.5 h-3.5" />],
              ['ics', '日历 .ics', <CalendarPlus key="i" className="w-3.5 h-3.5" />],
              ['image', '导出图片', <ImageIcon key="p" className="w-3.5 h-3.5" />],
              ['backup', '表格/全量', <DatabaseBackup key="b" className="w-3.5 h-3.5" />],
            ] as const
          ).map(([id, lbl, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] sm:text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: tab === id ? 'var(--bg-surface)' : 'transparent',
                color: tab === id ? 'var(--accent)' : 'var(--text-secondary)',
                boxShadow: tab === id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {icon}
              <span>{lbl}</span>
            </button>
          ))}
        </div>

        {/* Share Token & QR */}
        {tab === 'share' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="sm:col-span-2 space-y-3">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                离线压缩生成的 WakeUp 分享口令，无需联网即可在本应用「导入课表 → 分享口令」中完整还原课程、时间表和单双周配置：
              </div>
              <textarea
                readOnly
                rows={5}
                value={shareToken}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2 rounded-xl text-[11px] font-mono outline-none resize-none"
                style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
              />
              <button
                type="button"
                onClick={handleCopyToken}
                className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? '已复制分享口令' : '一键复制分享口令'}
              </button>
            </div>

            <div
              className="flex flex-col items-center justify-center p-4 rounded-2xl gap-2.5"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              {shareToken.length <= 2200 ? (
                <>
                  <div className="p-2 rounded-xl bg-white shadow-sm">
                    <canvas ref={qrCanvasRef} className="block w-36 h-36" />
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    保存二维码图片
                  </button>
                </>
              ) : (
                <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
                  当前课表数据较大，超出二维码容量，请直接复制左侧口令文本分享
                </p>
              )}
            </div>
          </div>
        )}

        {/* .wakeup_schedule */}
        {tab === 'file' && (
          <div className="rounded-2xl p-5 space-y-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="space-y-1">
              <h3 className="text-sm font-bold">导出为 .wakeup_schedule 备份文件</h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                严格遵循 WakeUp 课程表官方 5 行 NDJSON 格式（作息表参数 / 节次时间 / 课表外观 / 课程列表 / 排课详情），可直接导入官方 WakeUp App、小爱课程表、Yunzai / Koishi 课表插件或本应用。
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span className="px-2.5 py-1 rounded-lg" style={{ backgroundColor: 'var(--bg-surface)' }}>
                课程：{activeSchedule.courses.length} 门
              </span>
              <span className="px-2.5 py-1 rounded-lg" style={{ backgroundColor: 'var(--bg-surface)' }}>
                时段：{activeSchedule.courseTimes.length} 条
              </span>
              <span className="px-2.5 py-1 rounded-lg" style={{ backgroundColor: 'var(--bg-surface)' }}>
                作息：{activeTimeTable.name}
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadWakeUp}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Download className="w-4 h-4" />
              下载 {activeSchedule.tableName}.wakeup_schedule
            </button>
          </div>
        )}

        {/* .ics Calendar */}
        {tab === 'ics' && (
          <div className="rounded-2xl p-5 space-y-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="space-y-1">
              <h3 className="text-sm font-bold">导出标准日历文件（.ics）</h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                展开全学期第 1–{activeSchedule.maxWeek} 周所有实际授课日期为标准 RFC 5545 日程，一键导入 iPhone/Mac 日历、Google Calendar、Outlook、飞书或钉钉日历。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block">
                <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  课前日历提醒（VALARM）
                </span>
                <select
                  value={icsReminder}
                  onChange={(e) => setIcsReminder(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-semibold outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  <option value={0}>不添加提醒</option>
                  <option value={5}>提前 5 分钟</option>
                  <option value={10}>提前 10 分钟</option>
                  <option value={15}>提前 15 分钟</option>
                  <option value={20}>提前 20 分钟</option>
                  <option value={30}>提前 30 分钟</option>
                  <option value={60}>提前 1 小时</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer sm:mt-6 select-none">
                <input
                  type="checkbox"
                  checked={respectHolidays}
                  onChange={(e) => setRespectHolidays(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>应用调休补课规则（跳过放假并生成补课）</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleDownloadIcs}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <CalendarPlus className="w-4 h-4" />
              导出 .ics 日历文件
            </button>
          </div>
        )}

        {/* PNG Image */}
        {tab === 'image' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                高清 2x PNG（当前显示：第 {displayWeek} 周，保留自定义背景/圆角/颜色）
              </span>
              <button
                type="button"
                disabled={renderingImg || !renderedCanvasRef.current}
                onClick={() => {
                  if (!renderedCanvasRef.current) return;
                  downloadCanvasAsPng(
                    renderedCanvasRef.current,
                    `${activeSchedule.tableName}-第${displayWeek}周.png`,
                  );
                  toast('已下载高清课表图片');
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="w-3.5 h-3.5" />
                保存高清 PNG
              </button>
            </div>

            <div
              className="rounded-2xl p-3 flex items-start justify-center max-h-[420px] overflow-auto"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              {renderingImg ? (
                <div className="py-12 text-xs" style={{ color: 'var(--text-muted)' }}>
                  正在渲染高清课表图…
                </div>
              ) : previewImgUrl ? (
                <img
                  src={previewImgUrl}
                  alt="课表预览图"
                  className="max-w-full max-h-[390px] w-auto h-auto object-contain rounded-xl shadow-md"
                />
              ) : null}
            </div>
          </div>
        )}

        {/* Excel / CSV / Full Backup */}
        {tab === 'backup' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                导出当前课表为表格
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    exportScheduleToXlsx(activeSchedule);
                    toast('已导出 Excel (.xlsx) 文件');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  导出 Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportScheduleToCsv(activeSchedule);
                    toast('已导出 UTF-8 CSV 文件');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  导出 CSV (.csv)
                </button>
              </div>
            </div>

            <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div className="text-sm font-bold flex items-center gap-2">
                <DatabaseBackup className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                全量应用数据备份与恢复
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                包含所有多课表、全部作息表、外观配置、调休补课规则、倒数日与提醒设置（自定义壁纸图片除外）。
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportFullBackup}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  导出全量 JSON 备份
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleRestoreFullBackup(f);
                    if (backupInputRef.current) backupInputRef.current.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  从 JSON 备份恢复
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
