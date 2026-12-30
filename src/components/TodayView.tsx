import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  MapPin,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import { useScheduleStore } from '../store/useScheduleStore';
import {
  addDays,
  diffDays,
  formatLocalDate,
  getCurrentSemesterWeek,
  getIsoWeekday,
  getTodayStr,
  parseLocalDate,
  resolveDaySchedule,
  timeToMinutes,
  WEEKDAY_NAMES_FULL,
  WEEKDAY_NAMES_SHORT,
} from '../utils/dateUtils';
import { ActiveModal } from '../types/schedule';

interface TodayViewProps {
  onOpenModal: (modal: ActiveModal) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onOpenModal }) => {
  const { state, activeSchedule, activeTimeTable } = useScheduleStore();
  const [now, setNow] = useState(() => new Date());
  const todayStr = getTodayStr();
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayStr);
  const [showBothDays, setShowBothDays] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);

  const selectedDate = useMemo(() => parseLocalDate(selectedDateStr), [selectedDateStr]);
  const selectedIso = getIsoWeekday(selectedDate);
  const selectedWeek = getCurrentSemesterWeek(activeSchedule.startDate, selectedDate);
  const isSelectedToday = selectedDateStr === todayStr;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const nextDate = addDays(selectedDate, 1);
  const nextDateStr = formatLocalDate(nextDate);
  const nextIso = getIsoWeekday(nextDate);
  const nextWeek = getCurrentSemesterWeek(activeSchedule.startDate, nextDate);

  const dayStrip = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(selectedDate, i - 3);
      const ds = formatLocalDate(d);
      return {
        dateStr: ds,
        dayOfWeek: getIsoWeekday(d),
        dayOfMonth: d.getDate(),
        isToday: ds === todayStr,
        isSelected: ds === selectedDateStr,
      };
    });
  }, [selectedDate, todayStr, selectedDateStr]);

  const selectedInfo = useMemo(
    () =>
      resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        Math.max(1, selectedWeek),
        selectedIso,
        selectedDateStr,
        state.holidayOverrides,
        {
          includeOtherWeek: false,
          todayStr,
          dateAdjustments: state.dateAdjustments,
          holidayDndEnabled: state.globalSettings.holidayDndEnabled,
        },
      ),
    [
      activeSchedule,
      activeTimeTable,
      selectedWeek,
      selectedIso,
      selectedDateStr,
      state.holidayOverrides,
      state.dateAdjustments,
      state.globalSettings.holidayDndEnabled,
      todayStr,
    ],
  );

  const nextInfo = useMemo(
    () =>
      resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        Math.max(1, nextWeek),
        nextIso,
        nextDateStr,
        state.holidayOverrides,
        {
          includeOtherWeek: false,
          todayStr,
          dateAdjustments: state.dateAdjustments,
          holidayDndEnabled: state.globalSettings.holidayDndEnabled,
        },
      ),
    [
      activeSchedule,
      activeTimeTable,
      nextWeek,
      nextIso,
      nextDateStr,
      state.holidayOverrides,
      state.dateAdjustments,
      state.globalSettings.holidayDndEnabled,
      todayStr,
    ],
  );

  const sortedSelected = useMemo(
    () => [...selectedInfo.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode),
    [selectedInfo.slots],
  );

  const sortedNext = useMemo(
    () => [...nextInfo.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode),
    [nextInfo.slots],
  );

  const activeOrNext = useMemo(() => {
    if (!isSelectedToday) return null;
    for (const slot of sortedSelected) {
      if (slot.isLegalHoliday) continue;
      const s = timeToMinutes(slot.startTimeText);
      const e = timeToMinutes(slot.endTimeText);
      if (s < 0 || e <= s) continue;
      if (nowMinutes >= s && nowMinutes < e) {
        return {
          status: 'ongoing' as const,
          slot,
          progress: Math.round(((nowMinutes - s) / (e - s)) * 100),
          remainMinutes: e - nowMinutes,
        };
      }
      if (nowMinutes < s) {
        return {
          status: 'upcoming' as const,
          slot,
          progress: 0,
          remainMinutes: s - nowMinutes,
        };
      }
    }
    return null;
  }, [isSelectedToday, sortedSelected, nowMinutes]);

  const upcomingCountdowns = useMemo(
    () =>
      state.countdowns
        .map((c) => ({ ...c, daysLeft: diffDays(c.date, todayStr) }))
        .filter((c) => c.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 4),
    [state.countdowns, todayStr],
  );

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 max-w-5xl w-full mx-auto space-y-4 pb-16">
      {/* 7-Day Date Strip (WakeUp 日视图) */}
      <div className="surface-card rounded-2xl p-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedDateStr(formatLocalDate(addDays(selectedDate, -1)))}
          className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          aria-label="前一天"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 grid grid-cols-7 gap-1">
          {dayStrip.map((d) => (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => setSelectedDateStr(d.dateStr)}
              className="flex flex-col items-center justify-center py-1.5 rounded-xl cursor-pointer transition-all"
              style={{
                backgroundColor: d.isSelected
                  ? 'var(--accent)'
                  : d.isToday
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color: d.isSelected
                  ? '#FFFFFF'
                  : d.isToday
                    ? 'var(--accent)'
                    : 'var(--text-primary)',
              }}
            >
              <span className="text-[10px] opacity-80">
                周{WEEKDAY_NAMES_SHORT[d.dayOfWeek - 1]}
              </span>
              <span className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
                {d.dayOfMonth}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSelectedDateStr(formatLocalDate(addDays(selectedDate, 1)))}
          className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          aria-label="后一天"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {!isSelectedToday && (
          <button
            type="button"
            onClick={() => setSelectedDateStr(todayStr)}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            回今天
          </button>
        )}
      </div>

      {/* Hero Banner */}
      <div
        className="rounded-3xl p-5 sm:p-6 text-white shadow-lg relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${activeSchedule.appearance.accentColor} 0%, #7C6FF6 100%)`,
        }}
      >
        <div className="absolute -right-8 -top-10 w-44 h-44 rounded-full bg-white/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-white/85 text-xs font-medium">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {selectedDate.getMonth() + 1}月{selectedDate.getDate()}日 ·{' '}
                {WEEKDAY_NAMES_FULL[selectedIso - 1]} · 第 {Math.max(1, selectedWeek)} 周
              </span>
              {selectedInfo.isLegalHoliday && selectedInfo.legalHolidayName && (
                <span className="px-2 py-0.5 rounded-full bg-white/25 text-white font-semibold">
                  节假日 · {selectedInfo.legalHolidayName}
                </span>
              )}
              {selectedInfo.override && (
                <span className="px-2 py-0.5 rounded-full bg-white/25 text-white font-semibold">
                  {selectedInfo.override.mode === 'holiday' ? '休' : '补'} · {selectedInfo.override.label}
                </span>
              )}
            </div>

            {activeOrNext ? (
              <div className="mt-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm">
                  <Sparkles className="w-3 h-3" />
                  {activeOrNext.status === 'ongoing'
                    ? `正在上课 · 距离下课还有 ${activeOrNext.remainMinutes} 分钟`
                    : `下一节 · ${
                        activeOrNext.remainMinutes >= 60
                          ? `${Math.floor(activeOrNext.remainMinutes / 60)}小时${activeOrNext.remainMinutes % 60}分钟后`
                          : `${activeOrNext.remainMinutes} 分钟后`
                      }`}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold mt-2 tracking-tight">
                  {activeOrNext.slot.course.courseName}
                </h2>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-white/90">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-4 h-4" />
                    {activeOrNext.slot.startTimeText} - {activeOrNext.slot.endTimeText}
                  </span>
                  {activeOrNext.slot.courseTime.room && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {activeOrNext.slot.courseTime.room}
                    </span>
                  )}
                  {activeOrNext.slot.courseTime.teacher && (
                    <span className="inline-flex items-center gap-1">
                      <User className="w-4 h-4" />
                      {activeOrNext.slot.courseTime.teacher}
                    </span>
                  )}
                </div>
                {activeOrNext.status === 'ongoing' && (
                  <div className="mt-3 w-full max-w-sm h-2 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-500"
                      style={{ width: `${activeOrNext.progress}%` }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-2.5">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
                  <Coffee className="w-7 h-7" />
                  {sortedSelected.length === 0
                    ? `${isSelectedToday ? '今天' : '当天'}没有课，好好休息`
                    : `${isSelectedToday ? '今日' : '当天'}共 ${sortedSelected.length} 节课程`}
                </h2>
                <p className="text-sm text-white/85 mt-1.5">
                  次日（{WEEKDAY_NAMES_FULL[nextIso - 1]}）共有 {sortedNext.length} 节课程安排。
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenModal({ type: 'courseEditor', prefillDay: selectedIso })}
            className="self-start sm:self-center flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-sm text-sm font-semibold cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            添加课程
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Timeline */}
        <section className="lg:col-span-2 surface-card rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">
              {isSelectedToday ? '今日课表' : `${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日 课表`}
            </h3>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={showBothDays}
                  onChange={(e) => setShowBothDays(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                同时显示次日课程
              </label>
              <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                共 {sortedSelected.length} 节
              </span>
            </div>
          </div>

          {sortedSelected.length === 0 ? (
            <div className="py-10 text-center" style={{ color: 'var(--text-muted)' }}>
              <Coffee className="w-10 h-10 mx-auto mb-2.5 opacity-40" />
              <p className="text-sm font-medium">
                {selectedInfo.override?.mode === 'holiday'
                  ? `当日「${selectedInfo.override.label}」，放假停课`
                  : selectedInfo.adjustedLabel
                    ? selectedInfo.adjustedLabel
                    : '暂无课程安排'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedSelected.map((slot) => {
                const startM = timeToMinutes(slot.startTimeText);
                const endM = timeToMinutes(slot.endTimeText);
                const isPast = isSelectedToday && endM > 0 && nowMinutes >= endM;
                const isNow =
                  isSelectedToday && startM > 0 && endM > startM && nowMinutes >= startM && nowMinutes < endM;
                const endNode = slot.courseTime.startNode + slot.courseTime.step - 1;

                return (
                  <button
                    key={slot.courseTime.id}
                    type="button"
                    onClick={() =>
                      onOpenModal({
                        type: 'courseDetail',
                        slots: [slot],
                        day: selectedIso,
                        week: Math.max(1, selectedWeek),
                        dateStr: selectedDateStr,
                      })
                    }
                    className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl text-left transition-all cursor-pointer hover:scale-[1.006] ${
                      isPast || slot.isLegalHoliday ? 'opacity-55' : ''
                    }`}
                    style={{
                      backgroundColor: isNow ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      border: isNow ? '1.5px solid var(--accent)' : '1px solid transparent',
                    }}
                  >
                    <div className="w-14 shrink-0 text-center tabular-nums">
                      <div className="text-xs font-bold">{slot.startTimeText}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {slot.endTimeText}
                      </div>
                    </div>

                    <div
                      className="w-1.5 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: slot.isLegalHoliday ? '#94A3B8' : slot.course.color }}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm truncate">{slot.course.courseName}</span>
                        {isNow && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full text-white font-semibold shrink-0"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            进行中
                          </span>
                        )}
                        {slot.isMakeup && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500 text-white font-semibold shrink-0">
                            补课
                          </span>
                        )}
                        {slot.isAdjusted && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500 text-white font-semibold shrink-0">
                            调课
                          </span>
                        )}
                      </div>
                      <div
                        className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs mt-1"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="tabular-nums">
                          第 {slot.courseTime.startNode}-{endNode} 节
                        </span>
                        {slot.courseTime.room && <span>@{slot.courseTime.room}</span>}
                        {slot.courseTime.teacher && <span>{slot.courseTime.teacher}</span>}
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 shrink-0 opacity-40" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Sidebar: Exams/Countdowns + Tomorrow Preview */}
        <div className="space-y-5">
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">考试与倒数日</h3>
              <button
                type="button"
                onClick={() => onOpenModal({ type: 'countdown' })}
                className="text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                管理
              </button>
            </div>
            {upcomingCountdowns.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                暂无倒数日，点击「管理」添加
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingCountdowns.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenModal({ type: 'countdown' })}
                    className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{c.title}</div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {c.date}
                          {c.location ? ` · ${c.location}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="text-base font-bold" style={{ color: c.color }}>
                        {c.daysLeft === 0 ? '今天' : c.daysLeft}
                      </span>
                      {c.daysLeft > 0 && (
                        <span className="text-[10px] ml-0.5" style={{ color: 'var(--text-muted)' }}>
                          天
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {showBothDays && (
            <section className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">次日预告</h3>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {WEEKDAY_NAMES_FULL[nextIso - 1]} · 还有 {sortedNext.length} 门课
                </span>
              </div>
              {sortedNext.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  次日暂无课程安排
                </p>
              ) : (
                <div className="space-y-2">
                  {sortedNext.map((slot) => (
                    <div
                      key={slot.courseTime.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <span
                        className="w-1 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: slot.course.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{slot.course.courseName}</div>
                        <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {slot.startTimeText} · {slot.courseTime.room || '未填教室'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
