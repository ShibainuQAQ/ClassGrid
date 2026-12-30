import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { Modal } from './Modal';
import { ActiveModal } from '../types/schedule';
import { useScheduleStore } from '../store/useScheduleStore';
import {
  detectAllScheduleConflicts,
  formatWeeksSummary,
  WEEKDAY_NAMES_FULL,
} from '../utils/dateUtils';

interface CourseListModalProps {
  initialTab?: 'all' | 'conflicts';
  onClose: () => void;
  onOpenModal: (modal: ActiveModal) => void;
}

export const CourseListModal: React.FC<CourseListModalProps> = ({
  initialTab = 'all',
  onClose,
  onOpenModal,
}) => {
  const { activeSchedule, dispatch, setDisplayWeek, toast } = useScheduleStore();
  const [tab, setTab] = useState<'all' | 'conflicts'>(initialTab);
  const [query, setQuery] = useState('');

  const conflicts = useMemo(
    () => detectAllScheduleConflicts(activeSchedule),
    [activeSchedule],
  );

  // Deduplicate conflicts by (day, startNode, endNode, entry courseTime IDs) for crisp display
  const groupedConflicts = useMemo(() => {
    const map = new Map<
      string,
      {
        day: number;
        startNode: number;
        endNode: number;
        weeks: number[];
        entries: (typeof conflicts)[number]['entries'];
      }
    >();
    for (const c of conflicts) {
      const ids = c.entries.map((e) => e.courseTime.id).sort((a, b) => a - b).join(',');
      const key = `${c.day}-${c.startNode}-${c.endNode}-${ids}`;
      const existing = map.get(key);
      if (existing) {
        existing.weeks.push(c.week);
      } else {
        map.set(key, {
          day: c.day,
          startNode: c.startNode,
          endNode: c.endNode,
          weeks: [c.week],
          entries: c.entries,
        });
      }
    }
    return Array.from(map.values());
  }, [conflicts]);

  const totalCredits = useMemo(
    () => activeSchedule.courses.reduce((sum, c) => sum + (c.credit || 0), 0),
    [activeSchedule.courses],
  );

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeSchedule.courses.filter((c) => {
      if (!q) return true;
      if (c.courseName.toLowerCase().includes(q)) return true;
      const times = activeSchedule.courseTimes.filter((ct) => ct.courseId === c.id);
      return times.some(
        (ct) => ct.teacher.toLowerCase().includes(q) || ct.room.toLowerCase().includes(q),
      );
    });
  }, [activeSchedule.courses, activeSchedule.courseTimes, query]);

  return (
    <Modal
      title="已添课程与冲突检测"
      subtitle={`${activeSchedule.tableName} · 共 ${activeSchedule.courses.length} 门课程 · ${activeSchedule.courseTimes.length} 个时段 · ${totalCredits.toFixed(1)} 学分`}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'RANDOMIZE_COLORS' });
              toast('已为全部课程重新分配和谐配色');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
          >
            <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            一键随机配色
          </button>
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'courseEditor' })}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            添加课程
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Segmented Tabs */}
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <button
              type="button"
              onClick={() => setTab('all')}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: tab === 'all' ? 'var(--bg-surface)' : 'transparent',
                color: tab === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: tab === 'all' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              全部课程 ({activeSchedule.courses.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('conflicts')}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5"
              style={{
                backgroundColor: tab === 'conflicts' ? 'var(--bg-surface)' : 'transparent',
                color:
                  tab === 'conflicts'
                    ? groupedConflicts.length > 0
                      ? '#EF4444'
                      : 'var(--text-primary)'
                    : 'var(--text-secondary)',
                boxShadow: tab === 'conflicts' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              冲突检测
              {groupedConflicts.length > 0 && (
                <span className="px-1.5 py-px rounded-full bg-rose-500 text-white text-[10px] tabular-nums">
                  {groupedConflicts.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {tab === 'all' ? (
          <>
            {/* Search */}
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索课程名称、教师或教室…"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}
              />
            </div>

            {filteredCourses.length === 0 ? (
              <p className="text-sm text-center py-10" style={{ color: 'var(--text-muted)' }}>
                没有找到匹配的课程
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredCourses.map((c) => {
                  const times = activeSchedule.courseTimes.filter((ct) => ct.courseId === c.id);
                  return (
                    <div
                      key={c.id}
                      className="flex items-start gap-3 p-3.5 rounded-2xl"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: c.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{c.courseName}</span>
                          {c.credit > 0 && (
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {c.credit} 学分
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {times.map((ct) => (
                            <div
                              key={ct.id}
                              className="text-xs flex flex-wrap items-center gap-x-2"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span className="font-medium">
                                {WEEKDAY_NAMES_FULL[ct.day - 1]} 第{ct.startNode}-
                                {ct.startNode + ct.step - 1}节
                              </span>
                              <span>{formatWeeksSummary(ct)}</span>
                              {ct.room && <span>@{ct.room}</span>}
                              {ct.teacher && <span className="opacity-75">{ct.teacher}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ type: 'courseEditor', courseId: c.id })}
                          className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          title="编辑课程"
                        >
                          <Edit3 className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`确认删除「${c.courseName}」吗？`)) return;
                            dispatch({ type: 'DELETE_COURSE', courseId: c.id });
                            toast(`已删除「${c.courseName}」`);
                          }}
                          className="p-2 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                          title="删除课程"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : groupedConflicts.length === 0 ? (
          <div className="py-12 text-center">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-3" />
            <p className="font-bold text-sm">全学期无任何时间冲突</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              已扫描第 1 至第 {activeSchedule.maxWeek} 周全部排课时段
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {groupedConflicts.map((g, i) => (
              <div
                key={i}
                className="rounded-2xl p-4 space-y-2.5 border border-rose-500/25 bg-rose-500/[0.06]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {WEEKDAY_NAMES_FULL[g.day - 1]} 第{g.startNode}-{g.endNode}节
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDisplayWeek(g.weeks[0]);
                      onClose();
                    }}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-pointer hover:opacity-80"
                  >
                    跳转第 {g.weeks[0]} 周
                  </button>
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  冲突周次：第 {g.weeks.join(', ')} 周（共 {g.weeks.length} 周）
                </div>
                <div className="space-y-1.5 pt-1">
                  {g.entries.map((e, j) => (
                    <div
                      key={j}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
                      style={{ backgroundColor: 'var(--bg-surface)' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: e.course.color }}
                        />
                        <span className="text-xs font-bold truncate">{e.course.courseName}</span>
                        <span className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {e.courseTime.room ? `@${e.courseTime.room}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenModal({ type: 'courseEditor', courseId: e.course.id })}
                        className="text-xs font-semibold cursor-pointer hover:underline shrink-0"
                        style={{ color: 'var(--accent)' }}
                      >
                        调整
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
