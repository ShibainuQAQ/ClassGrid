import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Moon,
  MoreHorizontal,
  Plus,
  Share2,
  Sun,
  Timer,
} from 'lucide-react';
import { useScheduleStore } from '../store/useScheduleStore';
import {
  diffDays,
  getIsoWeekday,
  getTodayStr,
  resolveDaySchedule,
  WEEKDAY_NAMES_FULL,
} from '../utils/dateUtils';
import { ActiveModal } from '../types/schedule';

interface TopBarProps {
  hasCustomBg?: boolean;
  onOpenDrawer: () => void;
  onOpenModal: (modal: ActiveModal) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ hasCustomBg = false, onOpenDrawer, onOpenModal }) => {
  const {
    state,
    activeSchedule,
    activeTimeTable,
    currentSemesterWeek,
    displayWeek,
    setDisplayWeek,
    goToCurrentWeek,
    isDark,
    dispatch,
  } = useScheduleStore();

  const [weekPopoverOpen, setWeekPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!weekPopoverOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setWeekPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [weekPopoverOpen]);

  const today = useMemo(() => new Date(), []);
  const todayStr = getTodayStr();
  const todayIso = getIsoWeekday(today);
  const todayResolved = useMemo(
    () =>
      resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        Math.max(1, currentSemesterWeek),
        todayIso,
        todayStr,
        state.holidayOverrides,
        { includeOtherWeek: false, todayStr },
      ),
    [activeSchedule, activeTimeTable, currentSemesterWeek, todayIso, todayStr, state.holidayOverrides],
  );

  const isBeforeSemester = currentSemesterWeek < 1;
  const isAfterSemester = currentSemesterWeek > activeSchedule.maxWeek;
  const isCurrentWeekDisplayed = !isBeforeSemester && !isAfterSemester && displayWeek === currentSemesterWeek;

  const pinnedCountdown = useMemo(() => {
    const upcoming = state.countdowns
      .filter((c) => c.pinned && diffDays(c.date, todayStr) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (upcoming.length === 0) return null;
    const item = upcoming[0];
    return { item, daysLeft: diffDays(item.date, todayStr) };
  }, [state.countdowns, todayStr]);

  const isConcise = state.globalSettings.uiMode === 'concise';
  const activeClassCount = todayResolved.slots.filter((s) => s.isCurrentWeek).length;

  return (
    <header
      className={`sticky top-0 z-30 shrink-0 px-3 sm:px-5 safe-top pb-2.5 transition-colors ${hasCustomBg ? 'backdrop-blur-sm' : 'backdrop-blur-xl'}`}
      style={{
        backgroundColor: hasCustomBg
          ? isDark
            ? 'rgba(23, 26, 33, 0.28)'
            : 'rgba(255, 255, 255, 0.30)'
          : isDark
            ? 'rgba(23, 26, 33, 0.86)'
            : 'rgba(255, 255, 255, 0.86)',
        borderBottom: '1px solid var(--border-color)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        {/* Left: WakeUp Date + Active Week */}
        <div className="relative flex items-center gap-2.5 min-w-0" ref={popoverRef}>
          <div className="text-left min-w-0">
            <button
              type="button"
              onClick={() => setWeekPopoverOpen((v) => !v)}
              className="flex items-baseline gap-2 cursor-pointer rounded-lg px-1.5 py-0.5 -mx-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-left"
              title="点击快速切换周次"
            >
              <span className="text-lg sm:text-[22px] font-bold leading-tight tracking-tight tabular-nums">
                {isConcise ? `第 ${displayWeek} 周` : `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`}
              </span>
              {!isConcise && (
                <span
                  className="text-xs sm:text-sm font-semibold hidden sm:inline truncate max-w-[140px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activeSchedule.tableName}
                </span>
              )}
            </button>
            {!isConcise && (
            <div className="flex items-center gap-1.5 mt-0.5 text-xs">
              <button
                type="button"
                onClick={() => setWeekPopoverOpen((v) => !v)}
                className="font-semibold tabular-nums cursor-pointer hover:underline"
                style={{ color: 'var(--text-primary)' }}
              >
                第 {displayWeek} 周
              </button>
              <span style={{ color: 'var(--text-muted)' }}>·</span>
              {isBeforeSemester ? (
                <span className="text-amber-500 font-medium">未开学</span>
              ) : isAfterSemester ? (
                <span className="text-emerald-500 font-medium">假期中</span>
              ) : !isCurrentWeekDisplayed ? (
                <button
                  type="button"
                  onClick={goToCurrentWeek}
                  className="px-1.5 py-0.5 rounded-md font-semibold cursor-pointer transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  非本周 · 返回本周
                </button>
              ) : (
                <span style={{ color: 'var(--text-secondary)' }}>
                  {WEEKDAY_NAMES_FULL[todayIso - 1]} · 今日 {activeClassCount} 节
                </span>
              )}
            </div>
            )}
          </div>

          {/* Week quick nav arrows on desktop */}
          {state.activeView === 'week' && (
            <div className="hidden md:flex items-center gap-0.5 ml-1">
              <button
                type="button"
                onClick={() => setDisplayWeek(displayWeek - 1)}
                disabled={displayWeek <= 1}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="上一周"
                title="上一周 (←)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDisplayWeek(displayWeek + 1)}
                disabled={displayWeek >= activeSchedule.maxWeek}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="下一周"
                title="下一周 (→)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Week Selector Popover */}
          {weekPopoverOpen && (
            <div
              className="absolute top-full left-0 mt-2 w-72 rounded-2xl p-3.5 shadow-2xl z-50 animate-modal-pop"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  快速跳转周次（共 {activeSchedule.maxWeek} 周）
                </span>
                {!isBeforeSemester && !isAfterSemester && (
                  <button
                    type="button"
                    onClick={() => {
                      goToCurrentWeek();
                      setWeekPopoverOpen(false);
                    }}
                    className="text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    回到第 {currentSemesterWeek} 周
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: activeSchedule.maxWeek }, (_, i) => i + 1).map((w) => {
                  const isSel = w === displayWeek;
                  const isNow = w === currentSemesterWeek;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setDisplayWeek(w);
                        setWeekPopoverOpen(false);
                      }}
                      className="relative h-9 rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-all"
                      style={{
                        backgroundColor: isSel
                          ? 'var(--accent)'
                          : isNow
                            ? 'var(--accent-soft)'
                            : 'var(--bg-subtle)',
                        color: isSel ? '#FFFFFF' : isNow ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {w}
                      {isNow && !isSel && (
                        <span
                          className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Center: View Switcher + Pinned Countdown Chip */}
        <div className="hidden lg:flex items-center gap-2.5">
          <div
            className="flex items-center p-1 rounded-xl"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'week' })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: state.activeView === 'week' ? 'var(--bg-surface)' : 'transparent',
                color: state.activeView === 'week' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: state.activeView === 'week' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              周课表
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'today' })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: state.activeView === 'today' ? 'var(--bg-surface)' : 'transparent',
                color: state.activeView === 'today' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: state.activeView === 'today' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Timer className="w-3.5 h-3.5" />
              今日日程
            </button>
          </div>

          {pinnedCountdown && (
            <button
              type="button"
              onClick={() => onOpenModal({ type: 'countdown' })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all hover:opacity-85 max-w-[200px]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
              title="查看全部倒数日与考试"
            >
              <span className="truncate">{pinnedCountdown.item.title}</span>
              <span className="font-bold tabular-nums shrink-0">
                {pinnedCountdown.daysLeft === 0 ? '今天' : `${pinnedCountdown.daysLeft}天`}
              </span>
            </button>
          )}
        </div>

        {/* Right: WakeUp's 4 Classic Action Buttons + Theme Toggle */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'UPDATE_APPEARANCE',
                patch: { themeMode: isDark ? 'light' : 'dark' },
              })
            }
            className="hidden sm:flex p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            title={isDark ? '切换为浅色模式' : '切换为深色模式'}
            aria-label="切换明暗主题"
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenModal({ type: 'courseEditor' })}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
            title="添加课程"
            aria-label="添加课程"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'import' })}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
            title="导入课表"
            aria-label="导入课表"
          >
            <Download className="w-[19px] h-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'export' })}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
            title="导出与分享"
            aria-label="导出与分享"
          >
            <Share2 className="w-[19px] h-[19px]" />
          </button>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
            title="更多功能"
            aria-label="更多功能"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Compact Mobile View Switcher */}
      <div className="flex lg:hidden items-center justify-between gap-2 mt-2">
        <div
          className="flex items-center p-0.5 rounded-xl flex-1 max-w-[200px]"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'week' })}
            className="flex-1 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all"
            style={{
              backgroundColor: state.activeView === 'week' ? 'var(--bg-surface)' : 'transparent',
              color: state.activeView === 'week' ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: state.activeView === 'week' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            周课表
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'today' })}
            className="flex-1 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all"
            style={{
              backgroundColor: state.activeView === 'today' ? 'var(--bg-surface)' : 'transparent',
              color: state.activeView === 'today' ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: state.activeView === 'today' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            今日
          </button>
        </div>

        <div className="flex items-center gap-1">
          {state.activeView === 'week' && (
            <>
              <button
                type="button"
                onClick={() => setDisplayWeek(displayWeek - 1)}
                disabled={displayWeek <= 1}
                className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 disabled:opacity-30 cursor-pointer"
                aria-label="上一周"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDisplayWeek(displayWeek + 1)}
                disabled={displayWeek >= activeSchedule.maxWeek}
                className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 disabled:opacity-30 cursor-pointer"
                aria-label="下一周"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
