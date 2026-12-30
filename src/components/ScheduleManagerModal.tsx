import React, { useState } from 'react';
import { Calendar, Check, Copy, Eraser, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { getCurrentSemesterWeek, inferStartDateFromCurrentWeek } from '../utils/dateUtils';

interface ScheduleManagerModalProps {
  onClose: () => void;
}

export const ScheduleManagerModal: React.FC<ScheduleManagerModalProps> = ({ onClose }) => {
  const { state, activeSchedule, dispatch, toast } = useScheduleStore();
  const [newName, setNewName] = useState('');
  const [inferWeekInput, setInferWeekInput] = useState(() =>
    String(Math.max(1, getCurrentSemesterWeek(activeSchedule.startDate))),
  );

  const handleCreate = () => {
    const name = newName.trim() || `新课表 ${state.schedules.length + 1}`;
    dispatch({ type: 'CREATE_SCHEDULE', tableName: name });
    setNewName('');
    toast(`已创建新课表「${name}」`);
  };

  const handleInferStartDate = () => {
    const w = Math.max(1, Math.min(30, parseInt(inferWeekInput, 10) || 1));
    const inferred = inferStartDateFromCurrentWeek(w);
    dispatch({
      type: 'UPDATE_SCHEDULE_META',
      id: activeSchedule.id,
      patch: { startDate: inferred },
    });
    toast(`已将第 ${w} 周设为本周，开学日期更新为 ${inferred}`);
  };

  return (
    <Modal
      title="课表数据设置"
      subtitle="管理多课表切换、学期开学日期、总周数、每日节数与绑定的作息时间表"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Current Schedule Settings */}
        <section className="rounded-2xl p-4 space-y-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <h3 className="text-sm font-bold">当前课表配置</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                课表名称
              </span>
              <input
                type="text"
                value={activeSchedule.tableName}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_SCHEDULE_META',
                    id: activeSchedule.id,
                    patch: { tableName: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl text-sm font-medium outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                开学日期（第 1 周所在周一）
              </span>
              <input
                type="date"
                value={activeSchedule.startDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  dispatch({
                    type: 'UPDATE_SCHEDULE_META',
                    id: activeSchedule.id,
                    patch: { startDate: e.target.value },
                  });
                }}
                className="w-full px-3.5 py-2 rounded-xl text-sm tabular-nums outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>

            <div className="block">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                按当前周数反推开学日期
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={inferWeekInput}
                  onChange={(e) => setInferWeekInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-sm tabular-nums outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
                <button
                  type="button"
                  onClick={handleInferStartDate}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer shrink-0 hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  应用
                </button>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                学期总周数（{activeSchedule.maxWeek} 周）
              </span>
              <input
                type="range"
                min={1}
                max={30}
                value={activeSchedule.maxWeek}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_SCHEDULE_META',
                    id: activeSchedule.id,
                    patch: { maxWeek: Number(e.target.value) },
                  })
                }
                className="wakeup-slider w-full mt-2"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                每天总节数（{activeSchedule.nodes} 节）
              </span>
              <input
                type="range"
                min={6}
                max={20}
                value={activeSchedule.nodes}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_SCHEDULE_META',
                    id: activeSchedule.id,
                    patch: { nodes: Number(e.target.value) },
                  })
                }
                className="wakeup-slider w-full mt-2"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                绑定作息时间表
              </span>
              <select
                value={activeSchedule.timeTableId}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_SCHEDULE_META',
                    id: activeSchedule.id,
                    patch: { timeTableId: Number(e.target.value) },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl text-sm font-medium outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              >
                {state.timeTables.map((tt) => (
                  <option key={tt.id} value={tt.id}>
                    {tt.name}（{tt.nodes.length} 节）
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* Multi-Schedule List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">所有课表（{state.schedules.length}）</h3>
          </div>

          {/* Create New Row */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
              }}
              placeholder="输入新课表名称，如：2027春·主修课表"
              className="flex-1 px-3.5 py-2 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}
            />
            <button
              type="button"
              onClick={handleCreate}
              className="flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              新建课表
            </button>
          </div>

          <div className="space-y-2">
            {state.schedules.map((s) => {
              const isActive = s.id === state.activeScheduleId;
              return (
                <div
                  key={s.id}
                  className="flex items-center gap-3 p-3.5 rounded-2xl transition-all"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    border: isActive ? '1.5px solid var(--accent)' : '1.5px solid transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SET_ACTIVE_SCHEDULE', id: s.id });
                      toast(`已切换至「${s.tableName}」`, 'info');
                    }}
                    className="flex-1 flex items-center gap-3 text-left cursor-pointer min-w-0"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                        color: isActive ? '#FFFFFF' : 'var(--text-secondary)',
                      }}
                    >
                      {isActive ? <Check className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{s.tableName}</div>
                      <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {s.courses.length} 门课 · {s.maxWeek} 周 · 开学 {s.startDate}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'DUPLICATE_SCHEDULE', id: s.id });
                        toast(`已复制「${s.tableName}」`);
                      }}
                      className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title="复制课表"
                    >
                      <Copy className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm(`确定清空「${s.tableName}」内的所有课程吗？此操作不可撤销。`)) return;
                        dispatch({ type: 'CLEAR_SCHEDULE_COURSES', id: s.id });
                        toast(`已清空「${s.tableName}」课程`);
                      }}
                      className="p-2 rounded-xl hover:bg-amber-500/10 text-amber-600 cursor-pointer"
                      title="清空课程"
                    >
                      <Eraser className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={state.schedules.length <= 1}
                      onClick={() => {
                        if (!window.confirm(`确定删除整张课表「${s.tableName}」吗？`)) return;
                        dispatch({ type: 'DELETE_SCHEDULE', id: s.id });
                        toast(`已删除「${s.tableName}」`);
                      }}
                      className="p-2 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      title="删除课表"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Modal>
  );
};
