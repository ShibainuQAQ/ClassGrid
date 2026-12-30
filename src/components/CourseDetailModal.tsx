import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarDays,
  Clock,
  Edit3,
  FileText,
  MapPin,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { Modal } from './Modal';
import { ActiveModal, ResolvedCourseSlot } from '../types/schedule';
import { formatWeeksSummary, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';
import { useScheduleStore } from '../store/useScheduleStore';

interface CourseDetailModalProps {
  slots: ResolvedCourseSlot[];
  day: number;
  week: number;
  dateStr: string;
  onClose: () => void;
  onOpenModal: (modal: ActiveModal) => void;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  slots,
  day,
  week,
  dateStr,
  onClose,
  onOpenModal,
}) => {
  const { dispatch, toast } = useScheduleStore();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const safeSlots = slots.length > 0 ? slots : [];
  const active = safeSlots[Math.min(selectedIdx, Math.max(0, safeSlots.length - 1))];
  if (!active) return null;

  const endNode = active.courseTime.startNode + active.courseTime.step - 1;
  const activeConflictCount = safeSlots.filter((s) => s.isCurrentWeek).length;

  const handleDeleteSlot = () => {
    dispatch({ type: 'DELETE_COURSE_SLOT', courseTimeId: active.courseTime.id });
    toast(`已删除「${active.course.courseName}」的该时段`);
    onClose();
  };

  const handleDeleteCourse = () => {
    if (!window.confirm(`确定删除整门课程「${active.course.courseName}」及其全部时段吗？`)) return;
    dispatch({ type: 'DELETE_COURSE', courseId: active.course.id });
    toast(`已删除课程「${active.course.courseName}」`);
    onClose();
  };

  return (
    <Modal
      title={activeConflictCount > 1 ? `课程详情（含 ${activeConflictCount} 门冲突）` : '课程详情'}
      subtitle={`${dateStr} · 第 ${week} 周 · ${WEEKDAY_NAMES_FULL[day - 1]}`}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDeleteSlot}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              删此时段
            </button>
            <button
              type="button"
              onClick={handleDeleteCourse}
              className="px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{ color: 'var(--text-muted)' }}
            >
              删整门
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenModal({
                  type: 'courseEditor',
                  courseId: active.course.id,
                  addSlotOnly: true,
                })
              }
              className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1 transition-colors"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              加时段
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenModal({
                  type: 'courseEditor',
                  courseId: active.course.id,
                })
              }
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer flex items-center gap-1 shadow-sm transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Edit3 className="w-3.5 h-3.5" />
              编辑
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Conflict / Overlap Switcher */}
        {safeSlots.length > 1 && (
          <div className="space-y-2">
            {activeConflictCount > 1 && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                此时段存在 {activeConflictCount} 门课程重叠，可切换查看或修改
              </div>
            )}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {safeSlots.map((s, idx) => {
                const selected = idx === selectedIdx;
                return (
                  <button
                    key={`${s.courseTime.id}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                    style={{
                      backgroundColor: selected ? s.course.color : 'var(--bg-subtle)',
                      color: selected ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    <span className="truncate max-w-[120px]">{s.course.courseName}</span>
                    {!s.isCurrentWeek && <span className="opacity-75 text-[10px]">(非本周)</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Course Header Badge */}
        <div
          className="rounded-2xl p-4 text-white shadow-sm"
          style={{ backgroundColor: active.course.color }}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-xl font-bold leading-snug">{active.course.courseName}</h3>
            {!active.isCurrentWeek && (
              <span className="px-2 py-0.5 rounded-full bg-black/25 text-[11px] font-semibold shrink-0">
                非本周
              </span>
            )}
            {active.isMakeup && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-[11px] font-semibold shrink-0">
                调休补课
              </span>
            )}
          </div>
          <div className="text-xs text-white/90 mt-1.5 tabular-nums">
            {WEEKDAY_NAMES_FULL[active.courseTime.day - 1]} · 第 {active.courseTime.startNode}-
            {endNode} 节（{active.startTimeText} - {active.endTimeText}）
          </div>
        </div>

        {/* Metadata Rows */}
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <CalendarDays className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-muted)' }}>
              周次
            </span>
            <span className="font-medium text-xs sm:text-sm">{formatWeeksSummary(active.courseTime)}</span>
          </div>

          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-muted)' }}>
              时间
            </span>
            <span className="font-medium text-xs sm:text-sm tabular-nums">
              {active.startTimeText} - {active.endTimeText}
              {active.courseTime.ownTime && (
                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                  自定义时间
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <MapPin className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-muted)' }}>
              教室
            </span>
            <span className="font-medium text-xs sm:text-sm">
              {active.courseTime.room || '未填写'}
            </span>
          </div>

          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <User className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-muted)' }}>
              教师
            </span>
            <span className="font-medium text-xs sm:text-sm">
              {active.courseTime.teacher || '未填写'}
            </span>
          </div>

          {active.course.credit > 0 && (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <Award className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-muted)' }}>
                学分
              </span>
              <span className="font-medium text-xs sm:text-sm tabular-nums">
                {active.course.credit} 学分
              </span>
            </div>
          )}

          {active.course.note && (
            <div className="flex items-start gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <FileText className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <span className="text-xs w-12 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                备注
              </span>
              <span className="font-medium text-xs sm:text-sm whitespace-pre-wrap break-words">
                {active.course.note}
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
