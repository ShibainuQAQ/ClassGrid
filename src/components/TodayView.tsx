import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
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
  getIsoWeekday,
  getTodayStr,
  resolveDaySchedule,
  timeToMinutes,
  WEEKDAY_NAMES_FULL,
} from '../utils/dateUtils';
import { ActiveModal } from '../types/schedule';

interface TodayViewProps {
  onOpenModal: (modal: ActiveModal) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onOpenModal }) => {
  const { state, activeSchedule, activeTimeTable, currentSemesterWeek } = useScheduleStore();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);

  const todayStr = getTodayStr();
  const todayIso = getIsoWeekday(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const tomorrowDate = addDays(now, 1);
  const tomorrowStr = formatLocalDate(tomorrowDate);
  const tomorrowIso = getIsoWeekday(tomorrowDate);
  const tomorrowWeek = todayIso === 7 ? currentSemesterWeek + 1 : currentSemesterWeek;

  const todayInfo = useMemo(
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

  const tomorrowInfo = useMemo(
    () =>
      resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        Math.max(1, tomorrowWeek),
        tomorrowIso,
        tomorrowStr,
        state.holidayOverrides,
        { includeOtherWeek: false, todayStr },
      ),
    [activeSchedule, activeTimeTable, tomorrowWeek, tomorrowIso, tomorrowStr, state.holidayOverrides, todayStr],
  );

  const sortedToday = useMemo(
    () => [...todayInfo.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode),
    [todayInfo.slots],
  );

  const sortedTomorrow = useMemo(
    () => [...tomorrowInfo.slots].sort((a, b) => a.courseTime.startNode - b.courseTime.startNode),
    [tomorrowInfo.slots],
  );

  const activeOrNext = useMemo(() => {
    for (const slot of sortedToday) {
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
  }, [sortedToday, nowMinutes]);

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
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 max-w-5xl w-full mx-auto space-y-5 pb-12">
      {/* Hero Banner */}
      <div
        className="rounded-3xl p-5 sm:p-6 text-white shadow-lg relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${activeSchedule.appearance.accentColor} 0%, #7C6FF6 100%)`,
        }}
      >
        <div className="absolute -right-8 -top-10 w-44 h-44 rounded-full bg-white/15 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-black/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-white/85 text-xs font-medium">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {now.getMonth() + 1}月{now.getDate()}日 · {WEEKDAY_NAMES_FULL[todayIso - 1]} · 第{' '}
                {Math.max(1, currentSemesterWeek)} 周
              </span>
              {todayInfo.override && (
                <span className="px-2 py-0.5 rounded-full bg-white/25 text-white font-semibold">
                  {todayInfo.override.mode === 'holiday' ? '休' : '补'} · {todayInfo.override.label}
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
                  {sortedToday.length === 0 ? '今天没有课，好好休息' : '今日课程已全部结束'}
                </h2>
                <p className="text-sm text-white/85 mt-1.5">
                  明天（{WEEKDAY_NAMES_FULL[tomorrowIso - 1]}）共有 {sortedTomorrow.length} 节课程安排。
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenModal({ type: 'courseEditor', prefillDay: todayIso })}
            className="self-start sm:self-center flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-sm text-sm font-semibold cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            添加日程
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today Timeline */}
        <section className="lg:col-span-2 surface-card rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">今日课表</h3>
            <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
              共 {sortedToday.length} 节
            </span>
          </div>

          {sortedToday.length === 0 ? (
            <div className="py-12 text-center" style={{ color: 'var(--text-muted)' }}>
              <Coffee className="w-10 h-10 mx-auto mb-2.5 opacity-40" />
              <p className="text-sm font-medium">
                {todayInfo.override?.mode === 'holiday'
                  ? `今日「${todayInfo.override.label}」，放假停课`
                  : '今天暂无课程安排'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedToday.map((slot) => {
                const startM = timeToMinutes(slot.startTimeText);
                const endM = timeToMinutes(slot.endTimeText);
                const isPast = endM > 0 && nowMinutes >= endM;
                const isNow = startM > 0 && endM > startM && nowMinutes >= startM && nowMinutes < endM;
                const endNode = slot.courseTime.startNode + slot.courseTime.step - 1;

                return (
                  <button
                    key={slot.courseTime.id}
                    type="button"
                    onClick={() =>
                      onOpenModal({
                        type: 'courseDetail',
                        slots: [slot],
                        day: todayIso,
                        week: Math.max(1, currentSemesterWeek),
                        dateStr: todayStr,
                      })
                    }
                    className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl text-left transition-all cursor-pointer hover:scale-[1.006] ${
                      isPast ? 'opacity-55' : ''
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
                      style={{ backgroundColor: slot.course.color }}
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
          {/* Countdowns */}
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
                暂无即将到来的日程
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

          {/* Tomorrow Preview */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">明日预告</h3>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {WEEKDAY_NAMES_FULL[tomorrowIso - 1]} · {sortedTomorrow.length} 节
              </span>
            </div>
            {sortedTomorrow.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                明天暂无课程 🎉
              </p>
            ) : (
              <div className="space-y-2">
                {sortedTomorrow.map((slot) => (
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
        </div>
      </div>
    </div>
  );
};
