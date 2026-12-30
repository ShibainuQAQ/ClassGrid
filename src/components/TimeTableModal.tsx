import React, { useMemo, useState } from 'react';
import { AlertTriangle, Copy, Plus, Trash2, Wand2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { TimeTable } from '../types/schedule';
import { minutesToTime, timeToMinutes, validateTimeTable } from '../utils/dateUtils';

interface TimeTableModalProps {
  onClose: () => void;
}

export const TimeTableModal: React.FC<TimeTableModalProps> = ({ onClose }) => {
  const { state, activeSchedule, dispatch, toast } = useScheduleStore();
  const [editingId, setEditingId] = useState<number>(activeSchedule.timeTableId);

  const selected = state.timeTables.find((t) => t.id === editingId) || state.timeTables[0];
  const validationIssues = useMemo(() => validateTimeTable(selected), [selected]);
  const issueNodeSet = useMemo(() => new Set(validationIssues.map((i) => i.node)), [validationIssues]);

  const updateTable = (next: TimeTable) => {
    dispatch({ type: 'UPSERT_TIMETABLE', timeTable: next });
  };

  const handleCascade = () => {
    const firstStart = timeToMinutes(selected.nodes[0]?.startTime || '08:00');
    if (firstStart < 0) return;
    const nodes = Array.from({ length: Math.max(activeSchedule.nodes, selected.nodes.length) }, (_, idx) => {
      const start = firstStart + idx * (selected.courseLen + selected.theBreakLen);
      const end = start + selected.courseLen;
      return {
        node: idx + 1,
        startTime: minutesToTime(start),
        endTime: minutesToTime(end),
      };
    });
    updateTable({ ...selected, nodes });
    toast('已按单节时长与课间从第 1 节顺延生成全部节次时间');
  };

  const handleCreate = () => {
    const id = Math.max(...state.timeTables.map((t) => t.id)) + 1;
    const copy: TimeTable = {
      ...JSON.parse(JSON.stringify(selected)),
      id,
      name: `自定义作息 ${id}`,
    };
    dispatch({ type: 'UPSERT_TIMETABLE', timeTable: copy });
    setEditingId(id);
    toast('已新建作息时间表');
  };

  const handleDuplicateAndSwitch = () => {
    dispatch({
      type: 'UPDATE_SCHEDULE_META',
      id: activeSchedule.id,
      patch: { timeTableId: selected.id },
    });
    toast(`当前课表已切换使用「${selected.name}」`);
  };

  const ensureNodeCount = Math.max(activeSchedule.nodes, selected.nodes.length);
  const displayNodes = Array.from({ length: ensureNodeCount }, (_, i) => {
    return (
      selected.nodes.find((n) => n.node === i + 1) || {
        node: i + 1,
        startTime: '08:00',
        endTime: '08:45',
      }
    );
  });

  const handleNodeChange = (nodeNum: number, field: 'startTime' | 'endTime', value: string) => {
    const nextNodes = displayNodes.map((n) => {
      if (n.node !== nodeNum) return n;
      const updated = { ...n, [field]: value };
      if (field === 'startTime' && selected.sameLen) {
        const s = timeToMinutes(value);
        if (s >= 0) updated.endTime = minutesToTime(s + selected.courseLen);
      }
      return updated;
    });
    updateTable({ ...selected, nodes: nextNodes });
  };

  return (
    <Modal
      title="上课时间设置"
      subtitle="支持冬令时 / 夏令时等多套作息表，精确调整每节课起止时间"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            新建作息表
          </button>
          <div className="flex items-center gap-2">
            {activeSchedule.timeTableId !== selected.id && (
              <button
                type="button"
                onClick={handleDuplicateAndSwitch}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                应用于当前课表
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              完成
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* TimeTable Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {state.timeTables.map((tt) => {
            const isSel = tt.id === selected.id;
            const isBound = tt.id === activeSchedule.timeTableId;
            return (
              <button
                key={tt.id}
                type="button"
                onClick={() => setEditingId(tt.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5"
                style={{
                  backgroundColor: isSel ? 'var(--accent)' : 'var(--bg-subtle)',
                  color: isSel ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                <span>{tt.name}</span>
                {isBound && (
                  <span
                    className={`text-[10px] px-1 rounded ${
                      isSel ? 'bg-white/25' : 'bg-black/10 dark:bg-white/10'
                    }`}
                  >
                    当前
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Meta Config */}
        <div className="rounded-2xl p-4 space-y-3.5" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={selected.name}
              onChange={(e) => updateTable({ ...selected, name: e.target.value })}
              className="flex-1 px-3 py-2 rounded-xl text-sm font-semibold outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
            <button
              type="button"
              onClick={() => {
                const id = Math.max(...state.timeTables.map((t) => t.id)) + 1;
                dispatch({
                  type: 'UPSERT_TIMETABLE',
                  timeTable: {
                    ...JSON.parse(JSON.stringify(selected)),
                    id,
                    name: `${selected.name} (副本)`,
                  },
                });
                setEditingId(id);
                toast('已复制作息时间表');
              }}
              className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              title="复制作息表"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={state.timeTables.length <= 1}
              onClick={() => {
                if (!window.confirm(`确定删除作息表「${selected.name}」吗？`)) return;
                dispatch({ type: 'DELETE_TIMETABLE', id: selected.id });
                const fallback = state.timeTables.find((t) => t.id !== selected.id);
                if (fallback) setEditingId(fallback.id);
                toast('已删除作息表');
              }}
              className="p-2 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer disabled:opacity-30"
              title="删除作息表"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
            <label className="block">
              <span className="text-[11px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                单节时长（分钟）
              </span>
              <input
                type="number"
                min={20}
                max={120}
                value={selected.courseLen}
                onChange={(e) =>
                  updateTable({ ...selected, courseLen: Math.max(20, Number(e.target.value) || 45) })
                }
                className="w-full px-3 py-1.5 rounded-xl text-sm tabular-nums outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                默认课间（分钟）
              </span>
              <input
                type="number"
                min={0}
                max={60}
                value={selected.theBreakLen}
                onChange={(e) =>
                  updateTable({ ...selected, theBreakLen: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-1.5 rounded-xl text-sm tabular-nums outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>
            <button
              type="button"
              onClick={handleCascade}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Wand2 className="w-3.5 h-3.5" />
              顺延生成
            </button>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={selected.sameLen}
                onChange={(e) => updateTable({ ...selected, sameLen: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>修改开始时间时自动推算结束时间（同长）</span>
            </label>
          </div>
        </div>

        {/* Validation Warning Banner */}
        {validationIssues.length > 0 && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs space-y-0.5">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              检测到时间表配置错误（请注意 24 小时制）：
            </div>
            {validationIssues.slice(0, 4).map((issue, idx) => (
              <div key={idx} className="pl-5">
                • {issue.message}
              </div>
            ))}
          </div>
        )}

        {/* Node Rows */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {displayNodes.map((n) => (
            <div
              key={n.node}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
              style={{
                backgroundColor: issueNodeSet.has(n.node)
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'var(--bg-subtle)',
                border: issueNodeSet.has(n.node)
                  ? '1px solid rgba(245, 158, 11, 0.45)'
                  : '1px solid transparent',
              }}
            >
              <span className="text-xs font-bold w-12 shrink-0 tabular-nums">第 {n.node} 节</span>
              <div className="flex items-center gap-1.5 tabular-nums">
                <input
                  type="time"
                  value={n.startTime}
                  onChange={(e) => handleNodeChange(n.node, 'startTime', e.target.value)}
                  className="px-2 py-1 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  -
                </span>
                <input
                  type="time"
                  value={n.endTime}
                  onChange={(e) => handleNodeChange(n.node, 'endTime', e.target.value)}
                  className="px-2 py-1 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
};
