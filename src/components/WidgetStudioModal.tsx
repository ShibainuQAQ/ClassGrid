import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Moon, Plus, Sun } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import {
  diffDays,
  getIsoWeekday,
  getTodayStr,
  getWeekDates,
  resolveDaySchedule,
  timeToMinutes,
  WEEKDAY_NAMES_FULL,
  WEEKDAY_NAMES_SHORT,
} from '../utils/dateUtils';
import { downloadCanvasAsPng, renderScheduleCanvas } from '../utils/imageExporter';

interface WidgetStudioModalProps {
  onClose: () => void;
}

export const WidgetStudioModal: React.FC<WidgetStudioModalProps> = ({ onClose }) => {
  const { state, activeSchedule, activeTimeTable, currentSemesterWeek, wallpaperDataUrl, isDark, toast } =
    useScheduleStore();
  const [widgetDark, setWidgetDark] = useState(isDark);
  const [opacity, setOpacity] = useState(92);
  const [showHeader, setShowHeader] = useState(true);
  const [showDateTitle, setShowDateTitle] = useState(true);
  const [showActionBtn, setShowActionBtn] = useState(true);
  const [showColorBlock, setShowColorBlock] = useState(true);

  const handleExportPreview = async () => {
    try {
      const canvas = await renderScheduleCanvas(
        activeSchedule,
        activeTimeTable,
        Math.max(1, currentSemesterWeek),
        state.holidayOverrides,
        wallpaperDataUrl,
        widgetDark,
      );
      downloadCanvasAsPng(canvas, `${activeSchedule.tableName}-小部件预览.png`);
      toast('已生成并保存小部件预览图');
    } catch {
      toast('生成预览图失败', 'error');
    }
  };

  const today = new Date();
  const todayStr = getTodayStr();
  const todayIso = getIsoWeekday(today);
  const nowMinutes = today.getHours() * 60 + today.getMinutes();

  const todaySlots = useMemo(() => {
    const info = resolveDaySchedule(
      activeSchedule,
      activeTimeTable,
      Math.max(1, currentSemesterWeek),
      todayIso,
      todayStr,
      state.holidayOverrides,
      { includeOtherWeek: false, todayStr },
    );
    return [...info.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode);
  }, [activeSchedule, activeTimeTable, currentSemesterWeek, todayIso, todayStr, state.holidayOverrides]);

  const nextSlot = todaySlots.find((s) => timeToMinutes(s.endTimeText) > nowMinutes);

  const weekDates = useMemo(
    () =>
      getWeekDates(activeSchedule.startDate, Math.max(1, currentSemesterWeek), false, todayStr).slice(0, 5),
    [activeSchedule.startDate, currentSemesterWeek, todayStr],
  );

  const countdowns = useMemo(
    () =>
      state.countdowns
        .map((c) => ({ ...c, daysLeft: diffDays(c.date, todayStr) }))
        .filter((c) => c.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 3),
    [state.countdowns, todayStr],
  );

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: widgetDark
      ? `rgba(24, 27, 34, ${opacity / 100})`
      : `rgba(255, 255, 255, ${opacity / 100})`,
    color: widgetDark ? '#F3F4F6' : '#181A20',
    border: widgetDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(24,26,32,0.08)',
  };

  const openStandaloneWidget = () => {
    const url = `${window.location.origin}${window.location.pathname}?widget=today`;
    window.open(url, 'WakeUpTodayWidget', 'width=360,height=420,menubar=no,toolbar=no,location=no');
  };

  return (
    <Modal
      title="桌面小组件预览"
      subtitle="复刻 WakeUp 多尺寸动态桌面组件，支持透明度调节与独立浏览器小窗模式"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={handleExportPreview}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <Download className="w-3.5 h-3.5" />
            生成小部件预览图
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openStandaloneWidget}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              弹出独立桌面小窗
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              关闭
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="space-y-3 px-4 py-3 rounded-2xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setWidgetDark((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              {widgetDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {widgetDark ? '深色毛玻璃' : '浅色毛玻璃'}
            </button>
            <div className="flex items-center gap-3 flex-1 max-w-xs">
              <span className="text-xs font-semibold shrink-0">不透明度</span>
              <input
                type="range"
                min={55}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="wakeup-slider flex-1"
              />
              <span className="text-xs tabular-nums w-9 text-right">{opacity}%</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {(
              [
                ['显示标题区域', showHeader, setShowHeader],
                ['显示日期标题', showDateTitle, setShowDateTitle],
                ['显示功能按钮', showActionBtn, setShowActionBtn],
                ['显示色块', showColorBlock, setShowColorBlock],
              ] as const
            ).map(([lbl, checked, setter]) => (
              <label key={lbl} className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setter(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Simulated Wallpaper Canvas */}
        <div
          className="rounded-3xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4"
          style={{
            background: widgetDark
              ? 'linear-gradient(135deg, #1e1b4b 0%, #312e81 45%, #0f172a 100%)'
              : 'linear-gradient(135deg, #ffe4e6 0%, #e0f2fe 55%, #f5f3ff 100%)',
          }}
        >
          {/* 4x2 Today Courses Widget */}
          <div className="rounded-3xl p-4 shadow-xl backdrop-blur-xl" style={surfaceStyle}>
            {showHeader && (
              <div className="flex items-center justify-between mb-3">
                <div>
                  {showDateTitle && (
                    <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                      {WEEKDAY_NAMES_FULL[todayIso - 1]} · 第{Math.max(1, currentSemesterWeek)}周
                    </div>
                  )}
                  <div className="text-sm font-bold mt-0.5">今日课程（{todaySlots.length}）</div>
                </div>
                {showActionBtn ? (
                  <Plus className="w-4 h-4 opacity-70" />
                ) : (
                  <span className="text-[11px] opacity-60 tabular-nums">4×2</span>
                )}
              </div>
            )}
            <div className="space-y-2">
              {todaySlots.length === 0 ? (
                <div className="text-xs opacity-60 py-5 text-center">今天没有课，轻松一天 ☕</div>
              ) : (
                todaySlots.slice(0, 3).map((s) => (
                  <div key={s.courseTime.id} className="flex items-center gap-2.5 text-xs">
                    {showColorBlock && (
                      <span className="w-1 h-7 rounded-full shrink-0" style={{ backgroundColor: s.course.color }} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold truncate">{s.course.courseName}</div>
                      <div className="text-[10px] opacity-65 truncate tabular-nums">
                        {s.startTimeText}-{s.endTimeText} · {s.courseTime.room || '未填教室'}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 2x2 Next Class Mini + Countdown */}
          <div className="flex flex-col gap-4">
            <div className="rounded-3xl p-4 shadow-xl backdrop-blur-xl" style={surfaceStyle}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                  下一节
                </span>
                <span className="text-[10px] opacity-60">2×2</span>
              </div>
              {nextSlot ? (
                <>
                  <div className="text-base font-bold truncate">{nextSlot.course.courseName}</div>
                  <div className="text-xs opacity-75 mt-1 tabular-nums">
                    {nextSlot.startTimeText} · {nextSlot.courseTime.room || '教室待定'}
                  </div>
                </>
              ) : (
                <div className="text-sm font-semibold opacity-70 py-1">今日课程已结束 🎉</div>
              )}
            </div>

            <div className="rounded-3xl p-4 shadow-xl backdrop-blur-xl" style={surfaceStyle}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold">考试倒数日</span>
                <span className="text-[10px] opacity-60">4×2</span>
              </div>
              <div className="space-y-1.5">
                {countdowns.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2">{c.title}</span>
                    <span className="font-bold tabular-nums shrink-0" style={{ color: c.color }}>
                      {c.daysLeft === 0 ? '今天' : `${c.daysLeft}天`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 4x4 Mini Week Grid */}
          <div className="md:col-span-2 rounded-3xl p-4 shadow-xl backdrop-blur-xl" style={surfaceStyle}>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold">
                本周缩略课表 · {activeSchedule.tableName}
              </span>
              <span className="text-[10px] opacity-60">4×4</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {weekDates.map((wd) => {
                const info = resolveDaySchedule(
                  activeSchedule,
                  activeTimeTable,
                  Math.max(1, currentSemesterWeek),
                  wd.dayOfWeek,
                  wd.dateStr,
                  state.holidayOverrides,
                  { includeOtherWeek: false, todayStr },
                );
                return (
                  <div key={wd.dateStr} className="space-y-1">
                    <div
                      className="text-[10px] font-bold text-center py-0.5 rounded-md"
                      style={{
                        backgroundColor: wd.isToday ? 'var(--accent-soft)' : 'transparent',
                        color: wd.isToday ? 'var(--accent)' : 'inherit',
                      }}
                    >
                      周{WEEKDAY_NAMES_SHORT[wd.dayOfWeek - 1]}
                    </div>
                    {info.slots.slice(0, 3).map((s) => (
                      <div
                        key={s.courseTime.id}
                        className="px-1.5 py-1 rounded-md text-[10px] text-white font-medium truncate"
                        style={{ backgroundColor: s.course.color }}
                      >
                        {s.course.courseName}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/**
 * Standalone floating widget view rendered when URL contains `?widget=today`.
 */
export const StandaloneTodayWidget: React.FC = () => {
  const { state, activeSchedule, activeTimeTable, currentSemesterWeek, isDark } = useScheduleStore();
  const today = new Date();
  const todayStr = getTodayStr();
  const todayIso = getIsoWeekday(today);

  const slots = useMemo(() => {
    const info = resolveDaySchedule(
      activeSchedule,
      activeTimeTable,
      Math.max(1, currentSemesterWeek),
      todayIso,
      todayStr,
      state.holidayOverrides,
      { includeOtherWeek: false, todayStr },
    );
    return [...info.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode);
  }, [activeSchedule, activeTimeTable, currentSemesterWeek, todayIso, todayStr, state.holidayOverrides]);

  return (
    <div
      className="min-h-screen p-4 flex flex-col gap-3"
      style={{
        background: isDark
          ? 'linear-gradient(155deg, #111318 0%, #1d2029 100%)'
          : 'linear-gradient(155deg, #fff5f7 0%, #f0f9ff 100%)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
            {today.getMonth() + 1}月{today.getDate()}日 · {WEEKDAY_NAMES_FULL[todayIso - 1]}
          </div>
          <h1 className="text-lg font-bold tracking-tight">第 {Math.max(1, currentSemesterWeek)} 周 · 今日课程</h1>
        </div>
        <a
          href={window.location.pathname}
          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg"
          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
        >
          主界面
        </a>
      </div>

      <div className="space-y-2 flex-1">
        {slots.length === 0 ? (
          <div className="rounded-2xl p-8 text-center text-sm opacity-65" style={{ backgroundColor: 'var(--bg-surface)' }}>
            今日无课，好好休息 ☕
          </div>
        ) : (
          slots.map((s) => (
            <div
              key={s.courseTime.id}
              className="flex items-center gap-3 p-3 rounded-2xl shadow-sm"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              <span className="w-1.5 h-10 rounded-full shrink-0" style={{ backgroundColor: s.course.color }} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold truncate">{s.course.courseName}</div>
                <div className="text-xs opacity-70 truncate tabular-nums">
                  {s.startTimeText}-{s.endTimeText}
                  {s.courseTime.room ? ` · @${s.courseTime.room}` : ''}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
