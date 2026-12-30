import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Layers, Plus } from 'lucide-react';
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
  onOpenModal: (modal: ActiveModal) => void;
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({ onOpenModal }) => {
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
      ),
    );
  }, [weekDates, activeSchedule, activeTimeTable, displayWeek, state.holidayOverrides]);

  const rowHeight = app.itemHeight;
  const totalHeight = activeSchedule.nodes * rowHeight;
  const colCount = weekDates.length;
  const displayMonth = weekDates[0]?.month ?? new Date().getMonth() + 1;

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

  // Background style layer
  const hasCustomBg =
    app.backgroundType === 'solid' ||
    app.backgroundType === 'gradient' ||
    (app.backgroundType === 'image' && Boolean(wallpaperDataUrl));

  const bgOverlayStyle: React.CSSProperties = useMemo(() => {
    if (!hasCustomBg) return {};
    if (app.backgroundDim > 0) {
      return { backgroundColor: `rgba(0,0,0,${Math.min(0.75, app.backgroundDim)})` };
    }
    if (app.backgroundDim < 0) {
      return { backgroundColor: `rgba(255,255,255,${Math.min(0.75, Math.abs(app.backgroundDim))})` };
    }
    return {};
  }, [hasCustomBg, app.backgroundDim]);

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
      if (dx < 0) setDisplayWeek(displayWeek + 1);
      else setDisplayWeek(displayWeek - 1);
    }
  };

  return (
    <div
      className="relative flex-1 flex flex-col min-h-0 overflow-hidden select-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {/* Background Layer */}
      {hasCustomBg && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          {app.backgroundType === 'solid' && (
            <div className="absolute inset-0" style={{ backgroundColor: app.backgroundColor }} />
          )}
          {app.backgroundType === 'gradient' && (
            <div className="absolute inset-0" style={{ backgroundImage: app.backgroundGradient }} />
          )}
          {app.backgroundType === 'image' && wallpaperDataUrl && (
            <img
              src={wallpaperDataUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover scale-105"
              style={{ filter: app.backgroundBlur > 0 ? `blur(${app.backgroundBlur}px)` : undefined }}
            />
          )}
          {app.backgroundDim !== 0 && <div className="absolute inset-0" style={bgOverlayStyle} />}
        </div>
      )}

      {/* Scrollable timetable container */}
      <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden">
        {/* Sticky Weekday Header */}
        <div
          className="sticky top-0 z-20 flex items-stretch backdrop-blur-md"
          style={{
            backgroundColor: hasCustomBg
              ? isDark
                ? 'rgba(15, 17, 21, 0.55)'
                : 'rgba(255, 255, 255, 0.62)'
              : isDark
                ? 'rgba(15, 17, 21, 0.92)'
                : 'rgba(248, 249, 251, 0.94)',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          {/* Month Cell */}
          <div className="w-[46px] sm:w-[56px] shrink-0 flex flex-col items-center justify-center py-2">
            <span className="text-xs sm:text-sm font-bold tabular-nums leading-none">
              {displayMonth}
            </span>
            <span className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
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
              return (
                <div
                  key={info.dateStr}
                  className="relative flex flex-col items-center justify-start py-1.5 px-0.5 transition-colors"
                >
                  <div
                    className="flex flex-col items-center justify-center px-1 sm:px-3 py-1 rounded-xl transition-colors w-full max-w-[68px]"
                    style={{
                      backgroundColor: info.isToday ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <span
                      className="text-xs font-bold leading-tight whitespace-nowrap"
                      style={{ color: info.isToday ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      周{WEEKDAY_NAMES_SHORT[info.dayOfWeek - 1]}
                    </span>
                    {app.showDate && (
                      <span
                        className="text-[10px] sm:text-[11px] tabular-nums leading-tight mt-0.5 whitespace-nowrap"
                        style={{ color: info.isToday ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {info.dayOfMonth === 1 ? `${info.month}/1` : `${info.month}/${info.dayOfMonth}`}
                      </span>
                    )}
                  </div>
                  {(isHoliday || isMakeup) && (
                    <span
                      className="mt-0.5 sm:mt-0 sm:absolute sm:top-1 sm:right-1 px-1 py-px rounded text-[8.5px] sm:text-[9px] font-bold leading-tight text-white shadow-sm whitespace-nowrap"
                      style={{ backgroundColor: isHoliday ? '#10B981' : '#F59E0B' }}
                      title={info.override?.label}
                    >
                      {isHoliday
                        ? '休'
                        : info.override?.sourceDay
                          ? `补${WEEKDAY_NAMES_SHORT[info.override.sourceDay - 1]}`
                          : '补'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Grid Body */}
        <div className="relative flex pb-10" style={{ minHeight: `${totalHeight}px` }}>
          {/* Left Time Axis (clickable to open TimeTable editor) */}
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'timeTable' })}
            className="w-[46px] sm:w-[56px] shrink-0 flex flex-col cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5 text-center"
            style={{
              height: `${totalHeight}px`,
              backgroundColor: hasCustomBg
                ? isDark
                  ? 'rgba(15, 17, 21, 0.35)'
                  : 'rgba(255, 255, 255, 0.45)'
                : 'transparent',
              borderRight: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
            }}
            title="点击修改上课节次时间"
          >
            {Array.from({ length: activeSchedule.nodes }, (_, i) => i + 1).map((nodeNum) => {
              const tn = activeTimeTable.nodes.find((x) => x.node === nodeNum);
              return (
                <div
                  key={nodeNum}
                  className="flex flex-col items-center justify-center shrink-0 px-0.5"
                  style={{
                    height: `${rowHeight}px`,
                    borderBottom: app.showGridLines ? '1px solid var(--grid-line)' : 'none',
                  }}
                >
                  <span className="text-xs sm:text-[13px] font-bold tabular-nums leading-none">
                    {nodeNum}
                  </span>
                  {app.showTime && tn && (
                    <div
                      className="flex flex-col leading-[1.15] mt-1 text-[9px] sm:text-[10px] tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>{tn.startTime}</span>
                      <span className="opacity-75">{tn.endTime}</span>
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

                {/* Holiday Banner inside empty holiday column */}
                {info.override?.mode === 'holiday' && (
                  <div className="pointer-events-none absolute inset-x-1 top-6 flex flex-col items-center">
                    <div className="px-2 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold text-center leading-tight">
                      <div>放假停课</div>
                      <div className="text-[10px] opacity-85 mt-0.5">{info.override.label}</div>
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
                  const activeCount = cluster.items.filter((i) => i.isCurrentWeek).length;

                  const bg = isOther
                    ? isDark
                      ? 'rgba(148, 163, 184, 0.2)'
                      : 'rgba(148, 163, 184, 0.26)'
                    : hexToRgba(topSlot.course.color, app.itemAlpha);

                  const txtColor = isOther
                    ? isDark
                      ? 'rgba(241, 243, 247, 0.72)'
                      : 'rgba(24, 26, 32, 0.56)'
                    : getReadableTextColor(topSlot.course.color, app.textColorMode);

                  const borderCss =
                    app.borderStyle === 'none'
                      ? isOther
                        ? '1px dashed rgba(148, 163, 184, 0.5)'
                        : '1px solid rgba(255,255,255,0.2)'
                      : app.borderStyle === 'dashed'
                        ? '1.5px dashed rgba(255,255,255,0.72)'
                        : '1.5px solid rgba(255,255,255,0.65)';

                  return (
                    <button
                      key={`${info.dateStr}-${cluster.startNode}-${topSlot.courseTime.id}`}
                      type="button"
                      onClick={() =>
                        onOpenModal({
                          type: 'courseDetail',
                          slots: cluster.items,
                          day: info.dayOfWeek,
                          week: displayWeek,
                          dateStr: info.dateStr,
                        })
                      }
                      className="course-card absolute inset-x-[2.5px] sm:inset-x-[3.5px] z-10 text-left overflow-hidden flex flex-col cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/70"
                      style={{
                        top: `${topPx}px`,
                        height: `${heightPx}px`,
                        borderRadius: `${app.itemRadius}px`,
                        backgroundColor: bg,
                        color: txtColor,
                        border: borderCss,
                        padding: '5px 6px',
                        boxShadow: isOther ? 'none' : '0 2px 8px rgba(15, 23, 42, 0.08)',
                        backdropFilter: app.itemAlpha < 0.92 ? 'blur(6px)' : undefined,
                      }}
                    >
                      {/* Stacked shadow hint when overlapping */}
                      {cluster.items.length > 1 && (
                        <div
                          className="absolute top-0 right-0 w-3 h-3 rounded-bl-lg opacity-35"
                          style={{ backgroundColor: '#000' }}
                        />
                      )}

                      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                        {isOther && (
                          <span className="inline-block self-start text-[8.5px] sm:text-[9px] font-bold px-1 py-px mb-0.5 rounded bg-black/10 dark:bg-white/15 whitespace-nowrap leading-tight">
                            非本周
                          </span>
                        )}
                        <div
                          className="font-semibold leading-[1.24] break-words line-clamp-3"
                          style={{ fontSize: `${app.itemTextSize}px` }}
                        >
                          {topSlot.isMakeup && (
                            <span className="inline-block text-[8.5px] sm:text-[9px] font-bold px-1 py-px mr-0.5 rounded bg-amber-500/85 text-white align-middle whitespace-nowrap">
                              补
                            </span>
                          )}
                          {topSlot.course.courseName}
                        </div>

                        {topSlot.courseTime.room && (
                          <div
                            className="mt-0.5 opacity-90 leading-[1.18] break-words line-clamp-2"
                            style={{ fontSize: `${Math.max(10, app.itemTextSize - 1.5)}px` }}
                          >
                            {app.showRoomPrefix ? `@${topSlot.courseTime.room}` : topSlot.courseTime.room}
                          </div>
                        )}

                        {app.showTeacher && topSlot.courseTime.teacher && heightPx >= (cluster.hasConflict ? 104 : 78) && (
                          <div
                            className="mt-0.5 opacity-80 truncate"
                            style={{ fontSize: `${Math.max(10, app.itemTextSize - 2)}px` }}
                          >
                            {topSlot.courseTime.teacher}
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

                      {!cluster.hasConflict && cluster.items.length > 1 && (
                        <div className="shrink-0 mt-1 flex items-center gap-0.5 text-[8.5px] sm:text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-black/22 text-white self-end whitespace-nowrap leading-none">
                          <Layers className="w-2.5 h-2.5 shrink-0" />
                          <span>+{cluster.items.length - 1}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
