import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, FileUp, Layers, Plus, ScanSearch, Sparkles } from 'lucide-react';
import { useScheduleStore } from '../store/useScheduleStore';
import {
  getWeekDates,
  resolveDaySchedule,
  timeToMinutes,
  WEEKDAY_NAMES_SHORT,
} from '../utils/dateUtils';
import { getReadableTextColor, hexToRgba } from '../utils/colorUtils';
import { ActiveModal } from '../types/schedule';

interface TimetableGridProps {
  hasCustomBg?: boolean;
  onOpenModal: (modal: ActiveModal) => void;
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({
  hasCustomBg: hasCustomBgProp,
  onOpenModal,
}) => {
  const {
    state,
    activeSchedule,
    activeTimeTable,
    displayWeek,
    setDisplayWeek,
    isDark,
    wallpaperDataUrl,
  } = useScheduleStore();

  const app = activeSchedule.appearance;
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Keyboard week navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'ArrowLeft') setDisplayWeek(displayWeek - 1);
      if (e.key === 'ArrowRight') setDisplayWeek(displayWeek + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayWeek, setDisplayWeek]);

  const weekDates = useMemo(() => {
    return getWeekDates(activeSchedule.startDate, displayWeek, app.sundayFirst).filter((d) => {
      if (d.dayOfWeek === 6 && !app.showSat) return false;
      if (d.dayOfWeek === 7 && !app.showSun) return false;
      return true;
    });
  }, [activeSchedule.startDate, displayWeek, app.sundayFirst, app.showSat, app.showSun]);

  const dayInfos = useMemo(() => {
    return weekDates.map((wd) =>
      resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        displayWeek,
        wd.dayOfWeek,
        wd.dateStr,
        state.holidayOverrides,
        {
          dateAdjustments: state.dateAdjustments,
          holidayDndEnabled: state.globalSettings.holidayDndEnabled,
        },
      ),
    );
  }, [
    weekDates,
    activeSchedule,
    activeTimeTable,
    displayWeek,
    state.holidayOverrides,
    state.dateAdjustments,
    state.globalSettings.holidayDndEnabled,
  ]);

  const rowHeight = app.itemHeight;
  const totalHeight = activeSchedule.nodes * rowHeight;
  const colCount = weekDates.length;
  const displayMonth = weekDates[0]?.month ?? new Date().getMonth() + 1;
  const isScheduleEmpty = activeSchedule.courses.length === 0;

  // Compute current time indicator line inside today's column
  const currentTimeLineY = useMemo(() => {
    const nodes = activeTimeTable.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.node > activeSchedule.nodes) break;
      const start = timeToMinutes(n.startTime);
      const end = timeToMinutes(n.endTime);
      if (start < 0 || end <= start) continue;
      if (nowMinutes >= start && nowMinutes <= end) {
        const frac = (nowMinutes - start) / (end - start);
        return (n.node - 1 + frac) * rowHeight;
      }
      if (i < nodes.length - 1) {
        const next = nodes[i + 1];
        const nextStart = timeToMinutes(next.startTime);
        if (nowMinutes > end && nowMinutes < nextStart && next.node <= activeSchedule.nodes) {
          return (next.node - 1) * rowHeight;
        }
      }
    }
    return null;
  }, [activeTimeTable.nodes, activeSchedule.nodes, nowMinutes, rowHeight]);

  // Respect "深色模式时覆盖课表主题"
  const allowCustomBgInCurrentTheme = !(isDark && app.overrideThemeInDark);
  const hasCustomBg =
    hasCustomBgProp ??
    (allowCustomBgInCurrentTheme &&
      (app.backgroundType === 'solid' ||
        app.backgroundType === 'gradient' ||
        (app.backgroundType === 'image' && Boolean(wallpaperDataUrl))));

  const uiTextColor =
    app.uiTextColorMode === 'white'
      ? '#FFFFFF'
      : app.uiTextColorMode === 'dark'
        ? '#181A20'
        : undefined;

  const bgTextShadow = hasCustomBg
    ? app.uiTextColorMode === 'white' || (app.uiTextColorMode === 'auto' && isDark)
      ? '0 1px 3px rgba(0, 0, 0, 0.72)'
      : '0 1px 2px rgba(255, 255, 255, 0.9)'
    : undefined;

  const secondaryUiTextColor =
    uiTextColor ||
    (hasCustomBg
      ? isDark
        ? 'rgba(241, 243, 247, 0.88)'
        : 'rgba(24, 26, 32, 0.82)'
      : 'var(--text-muted)');

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    swipeStartX.current = e.clientX;
    swipeStartY.current = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (swipeStartX.current === null || swipeStartY.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    const dy = e.clientY - swipeStartY.current;
    swipeStartX.current = null;
    swipeStartY.current = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (state.globalSettings.hapticFeedback) navigator.vibrate?.(8);
      if (dx < 0) setDisplayWeek(displayWeek + 1);
      else setDisplayWeek(displayWeek - 1);
    }
  };

  return (
    <div
      className="relative z-0 flex-1 flex flex-col min-h-0 overflow-hidden select-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      style={uiTextColor ? { color: uiTextColor } : undefined}
    >
      {/* Scrollable timetable container (background is rendered full-screen by AppShell) */}
      <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden">
        {/* Sticky Weekday Header */}
        <div
          className={`sticky top-0 z-20 flex items-stretch ${hasCustomBg ? 'backdrop-blur-[1.5px]' : 'backdrop-blur-md'}`}
          style={{
            backgroundColor: hasCustomBg
              ? isDark
                ? 'rgba(15, 17, 21, 0.16)'
                : 'rgba(255, 255, 255, 0.18)'
              : isDark
                ? 'rgba(15, 17, 21, 0.92)'
                : 'rgba(248, 249, 251, 0.94)',
            borderBottom: hasCustomBg
              ? isDark
                ? '1px solid rgba(255, 255, 255, 0.08)'
                : '1px solid rgba(24, 26, 32, 0.06)'
              : '1px solid var(--border-color)',
            textShadow: bgTextShadow,
          }}
        >
          {/* Month Cell */}
          <div className="w-[46px] sm:w-[56px] shrink-0 flex flex-col items-center justify-center py-2">
            <span
              className="font-bold tabular-nums leading-none"
              style={{ fontSize: `${app.headerTextSize + 1}px` }}
            >
              {displayMonth}
            </span>
            <span className="text-[10px] mt-0.5 font-semibold" style={{ color: secondaryUiTextColor }}>
              月
            </span>
          </div>

          {/* Weekday Columns */}
          <div
            className="flex-1 grid"
            style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
          >
            {dayInfos.map((info) => {
              const isHoliday = info.override?.mode === 'holiday';
              const isMakeup = info.override?.mode === 'makeup';
              const showLegalBadge = info.isLegalHoliday && !isHoliday && !isMakeup;
              return (
                <div
                  key={info.dateStr}
                  className="relative flex flex-col items-center justify-start py-1.5 px-0.5 transition-colors"
                >
                  <div
                    className="flex flex-col items-center justify-center px-1 sm:px-3 py-1 rounded-xl transition-colors w-full max-w-[68px]"
                    style={{
                      backgroundColor: info.isToday
                        ? hasCustomBg
                          ? isDark
                            ? 'rgba(15, 17, 21, 0.56)'
                            : 'rgba(255, 255, 255, 0.68)'
                          : 'var(--accent-soft)'
                        : 'transparent',
                      textShadow: info.isToday && hasCustomBg ? 'none' : undefined,
                    }}
                  >
                    <span
                      className="font-bold leading-tight whitespace-nowrap"
                      style={{
                        fontSize: `${app.headerTextSize}px`,
                        color: info.isToday ? 'var(--accent)' : uiTextColor || 'var(--text-primary)',
                      }}
                    >
                      周{WEEKDAY_NAMES_SHORT[info.dayOfWeek - 1]}
                    </span>
                    {app.showDate && (
                      <span
                        className="tabular-nums leading-tight mt-0.5 whitespace-nowrap font-medium"
                        style={{
                          fontSize: `${Math.max(10, app.headerTextSize - 1.5)}px`,
                          color: info.isToday ? 'var(--accent)' : secondaryUiTextColor,
                        }}
                      >
                        {info.dayOfMonth === 1 ? `${info.month}/1` : `${info.month}/${info.dayOfMonth}`}
                      </span>
                    )}
                  </div>
                  {(isHoliday || isMakeup || showLegalBadge) && (
                    <span
                      className="mt-0.5 sm:mt-0 sm:absolute sm:top-1 sm:right-1 px-1 py-px rounded text-[8.5px] sm:text-[9px] font-bold leading-tight text-white shadow-sm whitespace-nowrap"
                      style={{
                        backgroundColor: isHoliday
                          ? '#10B981'
                          : isMakeup
                            ? '#F59E0B'
                            : '#64748B',
                      }}
                      title={info.override?.label || info.legalHolidayName}
                    >
                      {isHoliday
                        ? '休'
                        : isMakeup
                          ? info.override?.sourceDay
                            ? `补${WEEKDAY_NAMES_SHORT[info.override.sourceDay - 1]}`
                            : '补'
                          : '节'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Grid Body */}
        <div
          className={`relative flex ${app.bottomBlankSpace ? 'pb-28' : 'pb-6'}`}
          style={{ minHeight: `${totalHeight}px` }}
        >
          {/* Left Time Axis (clickable to open TimeTable editor) */}
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'timeTable' })}
            className="w-[46px] sm:w-[56px] shrink-0 flex flex-col cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5 text-center"
            style={{
              height: `${totalHeight}px`,
              backgroundColor: hasCustomBg
                ? isDark
                  ? 'rgba(15, 17, 21, 0.10)'
                  : 'rgba(255, 255, 255, 0.12)'
                : 'transparent',
              borderRight: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
              textShadow: bgTextShadow,
            }}
            title="点击修改上课节次时间"
          >
            {Array.from({ length: activeSchedule.nodes }, (_, i) => i + 1).map((nodeNum) => {
              const tn = activeTimeTable.nodes.find((x) => x.node === nodeNum);
              return (
                <div
                  key={nodeNum}
                  className="flex flex-col items-center justify-center shrink-0 px-0.5 overflow-hidden"
                  style={{
                    height: `${rowHeight}px`,
                    borderBottom: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
                  }}
                >
                  <span className="text-[11px] sm:text-xs font-bold tabular-nums leading-none">
                    {nodeNum}
                  </span>
                  {app.showTime && tn && (
                    <div
                      className="flex flex-col leading-[1.1] mt-0.5 text-[8.5px] sm:text-[9.5px] tabular-nums font-medium"
                      style={{ color: secondaryUiTextColor }}
                    >
                      <span>{tn.startTime}</span>
                      <span className="opacity-90">{tn.endTime}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </button>

          {/* Day Columns */}
          <div
            className="flex-1 grid relative"
            style={{
              gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
              height: `${totalHeight}px`,
            }}
          >
            {dayInfos.map((info) => (
              <div
                key={info.dateStr}
                className="relative"
                style={{
                  borderRight: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
                  backgroundColor: info.isToday
                    ? isDark
                      ? 'rgba(255, 255, 255, 0.025)'
                      : 'rgba(0, 0, 0, 0.014)'
                    : 'transparent',
                }}
              >
                {/* Background Empty Cells (click to add course) */}
                {Array.from({ length: activeSchedule.nodes }, (_, i) => i + 1).map((nodeNum) => (
                  <button
                    key={nodeNum}
                    type="button"
                    onClick={() =>
                      onOpenModal({
                        type: 'courseEditor',
                        prefillDay: info.dayOfWeek,
                        prefillNode: nodeNum,
                      })
                    }
                    className="group block w-full relative cursor-pointer transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                    style={{
                      height: `${rowHeight}px`,
                      borderBottom: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
                    }}
                    aria-label={`在周${WEEKDAY_NAMES_SHORT[info.dayOfWeek - 1]}第${nodeNum}节添加课程`}
                  >
                    <Plus
                      className="w-3.5 h-3.5 opacity-0 group-hover:opacity-40 transition-opacity absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  </button>
                ))}

                {/* Holiday / Adjusted Banner */}
                {info.override?.mode === 'holiday' && (
                  <div className="pointer-events-none absolute inset-x-1 top-6 flex flex-col items-center">
                    <div className="px-2 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold text-center leading-tight">
                      <div>放假停课</div>
                      <div className="text-[10px] opacity-85 mt-0.5">{info.override.label}</div>
                    </div>
                  </div>
                )}

                {!info.override && info.adjustedLabel && info.slots.length === 0 && (
                  <div className="pointer-events-none absolute inset-x-1 top-6 flex flex-col items-center">
                    <div className="px-2 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-300 text-[10px] font-semibold text-center leading-tight">
                      {info.adjustedLabel}
                    </div>
                  </div>
                )}

                {/* Current Time Line */}
                {info.isToday && currentTimeLineY !== null && (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    style={{ top: `${currentTimeLineY}px` }}
                  >
                    <span
                      className="w-2 h-2 rounded-full -ml-1 shadow-sm"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span className="flex-1 h-[2px]" style={{ backgroundColor: 'var(--accent)' }} />
                  </div>
                )}

                {/* Course Cards / Conflict Clusters */}
                {info.clusters.map((cluster) => {
                  const topSlot = cluster.items[0];
                  if (!topSlot) return null;
                  const topPx = (topSlot.courseTime.startNode - 1) * rowHeight + 2.5;
                  const heightPx = Math.max(1, topSlot.courseTime.step) * rowHeight - 5;
                  const isOther = !topSlot.isCurrentWeek;
                  const isHolidayDimmed = Boolean(topSlot.isLegalHoliday) && !isOther;
                  const activeCount = cluster.items.filter((i) => i.isCurrentWeek).length;
                  // Hide redundant "+1" badge when the only other item is the same course split across disjoint weeks
                  const distinctOtherCourseCount = cluster.items.filter(
                    (i) => i !== topSlot && (i.isCurrentWeek || i.course.id !== topSlot.course.id),
                  ).length;

                  const effectiveAlpha = isOther
                    ? app.otherWeekAlpha
                    : isHolidayDimmed
                      ? Math.max(0.2, app.itemAlpha * (1 - app.holidayDimLevel * 0.55))
                      : app.itemAlpha;

                  const bg = isOther
                    ? isDark
                      ? `rgba(148, 163, 184, ${effectiveAlpha * 0.55})`
                      : `rgba(148, 163, 184, ${effectiveAlpha * 0.65})`
                    : isHolidayDimmed
                      ? `rgba(148, 163, 184, ${Math.min(0.65, 1 - app.holidayDimLevel * 0.45)})`
                      : app.tintTextWithCardColor
                        ? hexToRgba(topSlot.course.color, Math.min(0.28, app.itemAlpha * 0.24))
                        : hexToRgba(topSlot.course.color, effectiveAlpha);

                  const txtColor = isOther || isHolidayDimmed
                    ? isDark
                      ? 'rgba(241, 243, 247, 0.72)'
                      : 'rgba(24, 26, 32, 0.58)'
                    : app.tintTextWithCardColor
                      ? topSlot.course.color
                      : getReadableTextColor(topSlot.course.color, app.textColorMode);

                  const resolvedBorderColor = app.borderUseCardColor
                    ? topSlot.course.color
                    : app.borderColor || 'rgba(255,255,255,0.65)';

                  const borderCss =
                    app.borderStyle === 'none'
                      ? isOther
                        ? '1px dashed rgba(148, 163, 184, 0.5)'
                        : app.tintTextWithCardColor
                          ? `1px solid ${hexToRgba(topSlot.course.color, 0.35)}`
                          : '1px solid rgba(255,255,255,0.18)'
                      : app.borderStyle === 'dashed'
                        ? `1.5px dashed ${resolvedBorderColor}`
                        : `1.5px solid ${resolvedBorderColor}`;

                  return (
                    <button
                      key={`${info.dateStr}-${cluster.startNode}-${topSlot.courseTime.id}`}
                      type="button"
                      onClick={() => {
                        if (state.globalSettings.hapticFeedback) navigator.vibrate?.(8);
                        onOpenModal({
                          type: 'courseDetail',
                          slots: cluster.items,
                          day: info.dayOfWeek,
                          week: displayWeek,
                          dateStr: info.dateStr,
                        });
                      }}
                      className={`course-card absolute inset-x-[2.5px] sm:inset-x-[3.5px] z-10 overflow-hidden flex flex-col cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/70 ${
                        app.textAlignCenter ? 'text-center items-center' : 'text-left items-stretch'
                      }`}
                      style={{
                        top: `${topPx}px`,
                        height: `${heightPx}px`,
                        borderRadius: `${app.itemRadius}px`,
                        backgroundColor: bg,
                        color: txtColor,
                        border: borderCss,
                        padding: '5px 6px',
                        filter: isHolidayDimmed ? 'grayscale(0.65)' : undefined,
                        boxShadow:
                          isOther || isHolidayDimmed ? 'none' : '0 2px 8px rgba(15, 23, 42, 0.08)',
                        backdropFilter: app.itemAlpha < 0.92 ? 'blur(6px)' : undefined,
                      }}
                    >
                      {distinctOtherCourseCount > 0 && (
                        <div
                          className="absolute top-0 right-0 w-3 h-3 rounded-bl-lg opacity-35"
                          style={{ backgroundColor: '#000' }}
                        />
                      )}

                      <div
                        className={`flex-1 min-h-0 overflow-hidden flex flex-col w-full ${
                          app.textVerticalCenter ? 'justify-center' : 'justify-start'
                        } ${app.textAlignCenter ? 'items-center' : 'items-start'}`}
                      >
                        {isOther && (
                          <span className="inline-block text-[8.5px] sm:text-[9px] font-bold px-1 py-px mb-0.5 rounded bg-black/10 dark:bg-white/15 whitespace-nowrap leading-tight">
                            非本周
                          </span>
                        )}
                        <div
                          className="font-semibold leading-[1.24] break-words line-clamp-3 w-full"
                          style={{ fontSize: `${app.itemTextSize}px` }}
                        >
                          {topSlot.isMakeup && (
                            <span className="inline-block text-[8.5px] sm:text-[9px] font-bold px-1 py-px mr-0.5 rounded bg-amber-500/85 text-white align-middle whitespace-nowrap">
                              补
                            </span>
                          )}
                          {topSlot.isAdjusted && (
                            <span className="inline-block text-[8.5px] sm:text-[9px] font-bold px-1 py-px mr-0.5 rounded bg-sky-500/85 text-white align-middle whitespace-nowrap">
                              调
                            </span>
                          )}
                          {isHolidayDimmed && (
                            <span className="inline-block text-[8.5px] sm:text-[9px] font-bold px-1 py-px mr-0.5 rounded bg-zinc-500/70 text-white align-middle whitespace-nowrap">
                              休
                            </span>
                          )}
                          {topSlot.course.courseName}
                        </div>

                        {app.showCourseTime && (
                          <div
                            className="mt-0.5 opacity-80 tabular-nums leading-[1.15] truncate w-full"
                            style={{ fontSize: `${Math.max(9.5, app.itemTextSize - 2)}px` }}
                          >
                            {topSlot.startTimeText}-{topSlot.endTimeText}
                          </div>
                        )}

                        {app.showRoom && topSlot.courseTime.room && (
                          <div
                            className="mt-0.5 opacity-90 leading-[1.18] break-words line-clamp-2 w-full"
                            style={{ fontSize: `${Math.max(10, app.itemTextSize - 1.5)}px` }}
                          >
                            {app.showRoomPrefix ? `@${topSlot.courseTime.room}` : topSlot.courseTime.room}
                          </div>
                        )}

                        {app.showTeacher && topSlot.courseTime.teacher && heightPx >= (cluster.hasConflict ? 104 : 78) && (
                          <div
                            className="mt-0.5 opacity-80 truncate w-full"
                            style={{ fontSize: `${Math.max(10, app.itemTextSize - 2)}px` }}
                          >
                            {topSlot.courseTime.teacher}
                          </div>
                        )}

                        {app.showNote && topSlot.course.note && heightPx >= 96 && (
                          <div
                            className="mt-0.5 opacity-75 line-clamp-2 leading-tight w-full"
                            style={{ fontSize: `${Math.max(9.5, app.itemTextSize - 2.5)}px` }}
                          >
                            {topSlot.course.note}
                          </div>
                        )}
                      </div>

                      {cluster.hasConflict && (
                        <div className="shrink-0 mt-1 flex items-center gap-0.5 text-[8.5px] sm:text-[9px] font-bold px-1 sm:px-1.5 py-0.5 rounded-md bg-black/42 text-white self-end whitespace-nowrap leading-none">
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          <span className="sm:hidden">{activeCount}</span>
                          <span className="hidden sm:inline">冲突({activeCount})</span>
                        </div>
                      )}

                      {!cluster.hasConflict && distinctOtherCourseCount > 0 && (
                        <div className="shrink-0 mt-1 flex items-center gap-0.5 text-[8.5px] sm:text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-black/22 text-white self-end whitespace-nowrap leading-none">
                          <Layers className="w-2.5 h-2.5 shrink-0" />
                          <span>+{distinctOtherCourseCount}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* Empty Schedule Guide (no default fake courses!) */}
            {isScheduleEmpty && app.showEmptyView && (
              <div className="pointer-events-none absolute inset-x-0 top-12 sm:top-20 z-10 flex justify-center px-4">
                <div
                  className="pointer-events-auto w-full max-w-sm rounded-3xl p-6 text-center shadow-xl backdrop-blur-xl animate-modal-pop"
                  style={{
                    backgroundColor: isDark ? 'rgba(30, 34, 43, 0.92)' : 'rgba(255, 255, 255, 0.94)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold">当前课表还是空的</h3>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    无默认演示数据，干净纯净。你可以导入教务课表、WakeUp 备份文件、分享口令，或直接点击任意空白格子添加课程。
                  </p>
                  <div className="grid grid-cols-1 gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => onOpenModal({ type: 'import', initialTab: 'screenshot' })}
                      className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <ScanSearch className="w-3.5 h-3.5" />
                      课表截图自动识别
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenModal({ type: 'import', initialTab: 'edu' })}
                      className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      从西南交大教务网导入
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenModal({ type: 'import', initialTab: 'file' })}
                        className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        导入备份/口令
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenModal({ type: 'courseEditor' })}
                        className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        手动添加课程
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
