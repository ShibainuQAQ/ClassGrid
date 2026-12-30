import React, { useMemo, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { CourseTime } from '../types/schedule';
import { WAKEUP_COURSE_COLORS } from '../data/presets';
import { useScheduleStore } from '../store/useScheduleStore';
import { expandCourseWeeks, formatWeeksSummary, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';

interface CourseEditorModalProps {
  courseId?: number;
  prefillDay?: number;
  prefillNode?: number;
  addSlotOnly?: boolean;
  onClose: () => void;
}

interface EditableSlot {
  key: string;
  day: number;
  startNode: number;
  endNode: number;
  weeks: number[];
  teacher: string;
  room: string;
  ownTime: boolean;
  startTime: string;
  endTime: string;
}

function weeksToCourseTimeFields(weeks: number[], maxWeek: number): {
  startWeek: number;
  endWeek: number;
  type: 0 | 1 | 2;
  customWeeks?: number[];
} {
  const sorted = [...new Set(weeks)].filter((w) => w >= 1 && w <= maxWeek).sort((a, b) => a - b);
  if (sorted.length === 0) return { startWeek: 1, endWeek: Math.min(17, maxWeek), type: 0 };
  const s = sorted[0];
  const e = sorted[sorted.length - 1];
  if (sorted.length === e - s + 1) return { startWeek: s, endWeek: e, type: 0 };
  const allOdd = sorted.every((w) => w % 2 === 1);
  if (allOdd) {
    let expected = 0;
    for (let w = s; w <= e; w++) if (w % 2 === 1) expected++;
    if (expected === sorted.length) return { startWeek: s, endWeek: e, type: 1 };
  }
  const allEven = sorted.every((w) => w % 2 === 0);
  if (allEven) {
    let expected = 0;
    for (let w = s; w <= e; w++) if (w % 2 === 0) expected++;
    if (expected === sorted.length) return { startWeek: s, endWeek: e, type: 2 };
  }
  return { startWeek: s, endWeek: e, type: 0, customWeeks: sorted };
}

export const CourseEditorModal: React.FC<CourseEditorModalProps> = ({
  courseId,
  prefillDay = 1,
  prefillNode = 1,
  addSlotOnly = false,
  onClose,
}) => {
  const { activeSchedule, activeTimeTable, dispatch, toast } = useScheduleStore();
  const maxWeek = activeSchedule.maxWeek;
  const maxNodes = activeSchedule.nodes;

  const existingCourse = useMemo(
    () => (courseId ? activeSchedule.courses.find((c) => c.id === courseId) : undefined),
    [activeSchedule.courses, courseId],
  );

  const makeBlankSlot = (day = prefillDay, start = prefillNode): EditableSlot => {
    const end = Math.min(maxNodes, start + 1);
    const defaultWeeks = Array.from({ length: Math.min(17, maxWeek) }, (_, i) => i + 1);
    return {
      key: `${Date.now()}-${Math.random()}`,
      day,
      startNode: start,
      endNode: end,
      weeks: defaultWeeks,
      teacher: '',
      room: '',
      ownTime: false,
      startTime: activeTimeTable.nodes.find((n) => n.node === start)?.startTime || '08:00',
      endTime: activeTimeTable.nodes.find((n) => n.node === end)?.endTime || '09:40',
    };
  };

  const [courseName, setCourseName] = useState(existingCourse?.courseName || '');
  const [color, setColor] = useState(
    existingCourse?.color ||
      WAKEUP_COURSE_COLORS[activeSchedule.courses.length % WAKEUP_COURSE_COLORS.length],
  );
  const [credit, setCredit] = useState(existingCourse ? String(existingCourse.credit || '') : '');
  const [note, setNote] = useState(existingCourse?.note || '');
  const [slots, setSlots] = useState<EditableSlot[]>(() => {
    if (existingCourse && !addSlotOnly) {
      const existingTimes = activeSchedule.courseTimes.filter((ct) => ct.courseId === existingCourse.id);
      if (existingTimes.length > 0) {
        return existingTimes.map((ct) => ({
          key: String(ct.id),
          day: ct.day,
          startNode: ct.startNode,
          endNode: Math.min(maxNodes, ct.startNode + Math.max(1, ct.step) - 1),
          weeks: expandCourseWeeks(ct, maxWeek),
          teacher: ct.teacher,
          room: ct.room,
          ownTime: ct.ownTime,
          startTime: ct.startTime || activeTimeTable.nodes.find((n) => n.node === ct.startNode)?.startTime || '08:00',
          endTime:
            ct.endTime ||
            activeTimeTable.nodes.find((n) => n.node === ct.startNode + ct.step - 1)?.endTime ||
            '09:40',
        }));
      }
    }
    return [makeBlankSlot()];
  });

  const [error, setError] = useState('');

  const updateSlot = (idx: number, patch: Partial<EditableSlot>) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const toggleWeek = (idx: number, w: number) => {
    setSlots((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s;
        const exists = s.weeks.includes(w);
        const next = exists ? s.weeks.filter((x) => x !== w) : [...s.weeks, w].sort((a, b) => a - b);
        return { ...s, weeks: next };
      }),
    );
  };

  const applyWeekPreset = (idx: number, mode: 'all' | 'odd' | 'even' | 'first8' | 'lastHalf' | 'clear') => {
    const all = Array.from({ length: maxWeek }, (_, i) => i + 1);
    const half = Math.ceil(maxWeek / 2);
    let weeks: number[] = [];
    if (mode === 'all') weeks = all;
    if (mode === 'odd') weeks = all.filter((w) => w % 2 === 1);
    if (mode === 'even') weeks = all.filter((w) => w % 2 === 0);
    if (mode === 'first8') weeks = all.filter((w) => w <= Math.min(8, maxWeek));
    if (mode === 'lastHalf') weeks = all.filter((w) => w > half);
    if (mode === 'clear') weeks = [];
    updateSlot(idx, { weeks });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!addSlotOnly && !courseName.trim()) {
      setError('请输入课程名称');
      return;
    }
    if (slots.length === 0) {
      setError('请至少添加一个上课时段');
      return;
    }
    for (let i = 0; i < slots.length; i++) {
      if (slots[i].weeks.length === 0) {
        setError(`时段 ${i + 1} 至少需要选择 1 个上课周次`);
        return;
      }
      if (slots[i].endNode < slots[i].startNode) {
        setError(`时段 ${i + 1} 的结束节次不能小于开始节次`);
        return;
      }
    }

    const toCourseTime = (s: EditableSlot): Omit<CourseTime, 'id' | 'courseId'> => {
      const wFields = weeksToCourseTimeFields(s.weeks, maxWeek);
      return {
        day: s.day,
        startNode: s.startNode,
        step: s.endNode - s.startNode + 1,
        ...wFields,
        teacher: s.teacher.trim(),
        room: s.room.trim(),
        ownTime: s.ownTime,
        startTime: s.ownTime ? s.startTime : '',
        endTime: s.ownTime ? s.endTime : '',
      };
    };

    if (addSlotOnly && existingCourse) {
      slots.forEach((s) => {
        dispatch({ type: 'ADD_COURSE_SLOT', courseId: existingCourse.id, slot: toCourseTime(s) });
      });
      toast(`已为「${existingCourse.courseName}」添加 ${slots.length} 个新时段`);
    } else {
      dispatch({
        type: 'SAVE_COURSE',
        course: {
          id: existingCourse?.id,
          courseName: courseName.trim(),
          color,
          credit: Math.max(0, parseFloat(credit) || 0),
          note: note.trim(),
        },
        courseTimes: slots.map(toCourseTime),
      });
      toast(existingCourse ? `已更新「${courseName.trim()}」` : `已添加「${courseName.trim()}」`);
    }

    onClose();
  };

  return (
    <Modal
      title={
        addSlotOnly && existingCourse
          ? `为「${existingCourse.courseName}」添加时段`
          : existingCourse
            ? '编辑课程'
            : '添加课程'
      }
      subtitle="支持一门课配置多个不同星期/节次/周次的上课时段"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            取消
          </button>
          <button
            type="submit"
            form="course-editor-form"
            className="px-5 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer shadow-sm hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            保存课程
          </button>
        </>
      }
    >
      <form id="course-editor-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
            {error}
          </div>
        )}

        {!addSlotOnly && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block">
                <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  课程名称 *
                </span>
                <input
                  type="text"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="例如：高等数学（上）"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                  }}
                  autoFocus
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  学分（选填）
                </span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={credit}
                  onChange={(e) => setCredit(e.target.value)}
                  placeholder="例如：3.0"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                  }}
                />
              </label>
            </div>

            {/* Color Swatches */}
            <div>
              <span className="text-xs font-semibold block mb-2" style={{ color: 'var(--text-secondary)' }}>
                课程卡片颜色
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {WAKEUP_COURSE_COLORS.map((hex) => {
                  const selected = hex.toUpperCase() === color.toUpperCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      className="w-7 h-7 rounded-full cursor-pointer transition-transform hover:scale-110 flex items-center justify-center"
                      style={{
                        backgroundColor: hex,
                        boxShadow: selected ? `0 0 0 2.5px var(--bg-elevated), 0 0 0 4.5px ${hex}` : 'none',
                      }}
                      aria-label={`选择颜色 ${hex}`}
                    />
                  );
                })}
                <label className="flex items-center gap-1.5 ml-1 text-xs cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value.toUpperCase())}
                    className="w-7 h-7 rounded-full border-0 p-0 cursor-pointer bg-transparent"
                  />
                  自定义
                </label>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                备注（选填）
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="考核方式、教材名称、注意事项…"
                className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}
              />
            </label>
          </div>
        )}

        {/* Dynamic TimeSlot Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">上课时段（{slots.length}）</h3>
            <button
              type="button"
              onClick={() => setSlots((prev) => [...prev, makeBlankSlot(prefillDay, prefillNode)])}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              添加时段
            </button>
          </div>

          {slots.map((slot, idx) => {
            const summary = formatWeeksSummary({
              id: 0,
              courseId: 0,
              day: slot.day,
              startNode: slot.startNode,
              step: slot.endNode - slot.startNode + 1,
              ...weeksToCourseTimeFields(slot.weeks, maxWeek),
              teacher: '',
              room: '',
              ownTime: false,
              startTime: '',
              endTime: '',
            });

            return (
              <div
                key={slot.key}
                className="rounded-2xl p-4 space-y-3.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    时段 {idx + 1} · {WEEKDAY_NAMES_FULL[slot.day - 1]} {slot.startNode}-{slot.endNode}节 · {summary}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSlots((prev) => [
                          ...prev,
                          { ...slot, key: `${Date.now()}-${Math.random()}`, weeks: [...slot.weeks] },
                        ])
                      }
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title="复制此时间段"
                    >
                      <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
                    </button>
                    {slots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                        title="移除此时间段"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Day & Node selectors */}
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                      星期
                    </span>
                    <select
                      value={slot.day}
                      onChange={(e) => updateSlot(idx, { day: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold outline-none"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      {WEEKDAY_NAMES_FULL.map((lbl, i) => (
                        <option key={lbl} value={i + 1}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                      开始节次
                    </span>
                    <select
                      value={slot.startNode}
                      onChange={(e) => {
                        const s = Number(e.target.value);
                        updateSlot(idx, { startNode: s, endNode: Math.max(s, slot.endNode) });
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold outline-none tabular-nums"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      {Array.from({ length: maxNodes }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          第 {n} 节
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                      结束节次
                    </span>
                    <select
                      value={slot.endNode}
                      onChange={(e) => updateSlot(idx, { endNode: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold outline-none tabular-nums"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      {Array.from({ length: maxNodes - slot.startNode + 1 }, (_, i) => slot.startNode + i).map(
                        (n) => (
                          <option key={n} value={n}>
                            第 {n} 节
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                </div>

                {/* Room & Teacher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={slot.room}
                    onChange={(e) => updateSlot(idx, { room: e.target.value })}
                    placeholder="上课教室，如：教一 302"
                    className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  />
                  <input
                    type="text"
                    value={slot.teacher}
                    onChange={(e) => updateSlot(idx, { teacher: e.target.value })}
                    placeholder="授课教师，如：林致远"
                    className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  />
                </div>

                {/* Optional custom clock time */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={slot.ownTime}
                      onChange={(e) => updateSlot(idx, { ownTime: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <span style={{ color: 'var(--text-secondary)' }}>自定义起止时间</span>
                  </label>
                  {slot.ownTime && (
                    <div className="flex items-center gap-1.5 tabular-nums">
                      <input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => updateSlot(idx, { startTime: e.target.value })}
                        className="px-2 py-1 rounded-lg text-xs"
                        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                      />
                      <span>-</span>
                      <input
                        type="time"
                        value={slot.endTime}
                        onChange={(e) => updateSlot(idx, { endTime: e.target.value })}
                        className="px-2 py-1 rounded-lg text-xs"
                        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                      />
                    </div>
                  )}
                </div>

                {/* Visual Week Picker Grid */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      选择周次（已选 {slot.weeks.length} 周）
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['all', '全选'],
                          ['odd', '单周'],
                          ['even', '双周'],
                          ['first8', '前8周'],
                          ['lastHalf', '后半程'],
                          ['clear', '清空'],
                        ] as const
                      ).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => applyWeekPreset(idx, mode)}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-7 sm:grid-cols-10 gap-1">
                    {Array.from({ length: maxWeek }, (_, i) => i + 1).map((w) => {
                      const active = slot.weeks.includes(w);
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => toggleWeek(idx, w)}
                          className="h-7 rounded-lg text-[11px] font-semibold tabular-nums cursor-pointer transition-all"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                            color: active ? '#FFFFFF' : 'var(--text-secondary)',
                            border: active ? '1px solid transparent' : '1px solid var(--border-color)',
                          }}
                        >
                          {w}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </form>
    </Modal>
  );
};
