import React, { useState } from 'react';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { getTodayStr, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';

interface HolidayOverrideModalProps {
  onClose: () => void;
}

export const HolidayOverrideModal: React.FC<HolidayOverrideModalProps> = ({ onClose }) => {
  const { state, activeSchedule, dispatch, toast } = useScheduleStore();
  const [date, setDate] = useState(getTodayStr());
  const [mode, setMode] = useState<'holiday' | 'makeup'>('holiday');
  const [label, setLabel] = useState('');
  const [sourceDay, setSourceDay] = useState(1);
  const [sourceWeek, setSourceWeek] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    const finalLabel =
      label.trim() ||
      (mode === 'holiday' ? '放假调休' : `补${WEEKDAY_NAMES_FULL[sourceDay - 1]}课`);

    dispatch({
      type: 'UPSERT_HOLIDAY',
      item: {
        id: `ov-${Date.now()}`,
        date,
        mode,
        label: finalLabel,
        ...(mode === 'makeup'
          ? {
              sourceDay,
              ...(sourceWeek ? { sourceWeek: Math.min(activeSchedule.maxWeek, Math.max(1, Number(sourceWeek))) } : {}),
            }
          : {}),
      },
    });
    setLabel('');
    toast(`已添加 ${date} 的${mode === 'holiday' ? '停课' : '补课'}规则`);
  };

  return (
    <Modal
      title="调休与补课"
      subtitle="配置法定节假日停课或按周几补课，自动同步到周课表、今日日程与 .ics 日历导出"
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <form
          onSubmit={handleAdd}
          className="rounded-2xl p-4 space-y-3.5"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('holiday')}
              className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: mode === 'holiday' ? '#10B981' : 'var(--bg-surface)',
                color: mode === 'holiday' ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              放假停课（休）
            </button>
            <button
              type="button"
              onClick={() => setMode('makeup')}
              className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: mode === 'makeup' ? '#F59E0B' : 'var(--bg-surface)',
                color: mode === 'makeup' ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              调休补课（补）
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                目标日期
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                备注名称
              </span>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={mode === 'holiday' ? '如：国庆放假 / 校庆' : '如：国庆调休补周一课'}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />
            </label>
          </div>

          {mode === 'makeup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                  按哪一天课表上课？
                </span>
                <select
                  value={sourceDay}
                  onChange={(e) => setSourceDay(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-semibold outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  {WEEKDAY_NAMES_FULL.map((lbl, i) => (
                    <option key={lbl} value={i + 1}>
                      按{lbl}课表
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                  指定来源周次（留空为当周）
                </span>
                <input
                  type="number"
                  min={1}
                  max={activeSchedule.maxWeek}
                  value={sourceWeek}
                  onChange={(e) => setSourceWeek(e.target.value)}
                  placeholder="默认取当天所在周"
                  className="w-full px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
              </label>
            </div>
          )}

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-4 h-4" />
            保存规则
          </button>
        </form>

        {/* Existing rules */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            已设置规则（{state.holidayOverrides.length}）
          </h3>

          {state.holidayOverrides.length === 0 ? (
            <div className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>
              <CalendarOff className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">暂无调休或补课规则</p>
            </div>
          ) : (
            state.holidayOverrides.map((ov) => (
              <div
                key={ov.id}
                className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-8 h-8 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: ov.mode === 'holiday' ? '#10B981' : '#F59E0B' }}
                  >
                    {ov.mode === 'holiday' ? '休' : '补'}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {ov.label}
                      {ov.mode === 'makeup' && ov.sourceDay && (
                        <span className="ml-1.5 font-normal" style={{ color: 'var(--text-muted)' }}>
                          （补{WEEKDAY_NAMES_FULL[ov.sourceDay - 1]}
                          {ov.sourceWeek ? `第${ov.sourceWeek}周` : ''}）
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {ov.date}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'DELETE_HOLIDAY', id: ov.id });
                    toast('已删除调休规则', 'info');
                  }}
                  className="p-2 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                  title="删除规则"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};
