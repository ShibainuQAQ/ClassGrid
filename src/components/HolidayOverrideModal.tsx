import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CalendarOff, CalendarRange, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { getTodayStr, WEEKDAY_NAMES_FULL } from '../utils/dateUtils';
import { CHINA_LEGAL_HOLIDAYS_2026_2027 } from '../data/presets';

type AdjustTab = 'dateAdjust' | 'weekAdjust' | 'holidays';

interface HolidayOverrideModalProps {
  initialTab?: AdjustTab;
  onClose: () => void;
}

export const HolidayOverrideModal: React.FC<HolidayOverrideModalProps> = ({
  initialTab = 'dateAdjust',
  onClose,
}) => {
  const { state, activeSchedule, dispatch, toast } = useScheduleStore();
  const [tab, setTab] = useState<AdjustTab>(initialTab);
  const todayStr = getTodayStr();

  // Tab 1: 日期之间调课
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [adjMode, setAdjMode] = useState<'move' | 'swap'>('move');
  const [adjLabel, setAdjLabel] = useState('');

  // Tab 2: 跨周调课
  const [weekA, setWeekA] = useState(1);
  const [weekB, setWeekB] = useState(2);
  const [shiftFromWeek, setShiftFromWeek] = useState(1);
  const [shiftDelta, setShiftDelta] = useState(1);

  // Tab 3: 节假日与补课
  const [date, setDate] = useState(todayStr);
  const [mode, setMode] = useState<'holiday' | 'makeup'>('holiday');
  const [label, setLabel] = useState('');
  const [sourceDay, setSourceDay] = useState(1);
  const [sourceWeek, setSourceWeek] = useState('');

  const upcomingLegalHolidays = useMemo(() => {
    return Object.entries(CHINA_LEGAL_HOLIDAYS_2026_2027)
      .filter(([d]) => d >= todayStr)
      .slice(0, 12);
  }, [todayStr]);

  const handleAddDateAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromDate || !toDate || fromDate === toDate) {
      toast('请选择两个不同的日期', 'error');
      return;
    }
    dispatch({
      type: 'UPSERT_DATE_ADJUSTMENT',
      item: {
        id: `adj-${Date.now()}`,
        fromDate,
        toDate,
        mode: adjMode,
        label:
          adjLabel.trim() ||
          (adjMode === 'swap'
            ? `${fromDate.slice(5)} ↔ ${toDate.slice(5)}`
            : `${fromDate.slice(5)} → ${toDate.slice(5)}`),
      },
    });
    setAdjLabel('');
    toast(adjMode === 'swap' ? '已添加两天课表互换规则' : '已添加日期移动调课规则');
  };

  const handleSwapWeeks = () => {
    if (weekA === weekB) {
      toast('请选择两个不同的周次', 'error');
      return;
    }
    if (!window.confirm(`确定将第 ${weekA} 周与第 ${weekB} 周的全部课程互换吗？`)) return;
    dispatch({ type: 'SWAP_WEEKS', weekA, weekB });
    toast(`已互换第 ${weekA} 周与第 ${weekB} 周课程`);
  };

  const handleShiftWeeks = () => {
    if (shiftDelta === 0) return;
    if (
      !window.confirm(
        `确定将第 ${shiftFromWeek} 周及之后的全部课程${shiftDelta > 0 ? `后延 ${shiftDelta}` : `提前 ${Math.abs(shiftDelta)}`} 周吗？`,
      )
    ) {
      return;
    }
    dispatch({ type: 'SHIFT_WEEKS', fromWeek: shiftFromWeek, deltaWeeks: shiftDelta });
    toast(`已调整第 ${shiftFromWeek} 周及后续周次课程`);
  };

  const handleAddHolidayOverride = (e: React.FormEvent) => {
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
              ...(sourceWeek
                ? { sourceWeek: Math.min(activeSchedule.maxWeek, Math.max(1, Number(sourceWeek))) }
                : {}),
            }
          : {}),
      },
    });
    setLabel('');
    toast(`已添加 ${date} 的${mode === 'holiday' ? '停课' : '补课'}规则`);
  };

  return (
    <Modal
      title="调课与节假日"
      subtitle="复刻 WakeUp 日期之间调课、跨周调课与法定节假日置灰免打扰"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div
          className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              ['dateAdjust', '日期调课', <ArrowLeftRight key="d" className="w-3.5 h-3.5" />],
              ['weekAdjust', '跨周调课', <CalendarRange key="w" className="w-3.5 h-3.5" />],
              ['holidays', '节假日免打扰', <CalendarOff key="h" className="w-3.5 h-3.5" />],
            ] as const
          ).map(([id, lbl, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
              style={{
                backgroundColor: tab === id ? 'var(--bg-surface)' : 'transparent',
                color: tab === id ? 'var(--accent)' : 'var(--text-secondary)',
                boxShadow: tab === id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {icon}
              <span>{lbl}</span>
            </button>
          ))}
        </div>

        {/* Tab 1: 日期之间调课 */}
        {tab === 'dateAdjust' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddDateAdjustment}
              className="rounded-2xl p-4 space-y-3.5"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjMode('move')}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: adjMode === 'move' ? 'var(--accent)' : 'var(--bg-surface)',
                    color: adjMode === 'move' ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  移动课程到目标日
                </button>
                <button
                  type="button"
                  onClick={() => setAdjMode('swap')}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: adjMode === 'swap' ? 'var(--accent)' : 'var(--bg-surface)',
                    color: adjMode === 'swap' ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  互换两天全部课程
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    待移动课程的日期
                  </span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    调整后的日期
                  </span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  />
                </label>
              </div>

              <input
                type="text"
                value={adjLabel}
                onChange={(e) => setAdjLabel(e.target.value)}
                placeholder="备注说明（选填，如：运动会调课）"
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
              />

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
                添加日期调课
              </button>
            </form>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                已设置调课（{state.dateAdjustments.length}）
              </h3>
              {state.dateAdjustments.length === 0 ? (
                <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
                  暂无日期调课记录
                </p>
              ) : (
                state.dateAdjustments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        {a.mode === 'swap' ? '互换' : '移动'}：{a.fromDate} {a.mode === 'swap' ? '↔' : '→'} {a.toDate}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {a.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'DELETE_DATE_ADJUSTMENT', id: a.id });
                        toast('已撤销该日期调课', 'info');
                      }}
                      className="p-2 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 2: 跨周调课 */}
        {tab === 'weekAdjust' && (
          <div className="space-y-4">
            <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <h3 className="text-sm font-bold">互换两周课程</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                将第 A 周与第 B 周的所有课程安排直接对调（会直接更新当前课表的周次数据）。
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    第 A 周
                  </span>
                  <select
                    value={weekA}
                    onChange={(e) => setWeekA(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  >
                    {Array.from({ length: activeSchedule.maxWeek }, (_, i) => i + 1).map((w) => (
                      <option key={w} value={w}>
                        第 {w} 周
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    第 B 周
                  </span>
                  <select
                    value={weekB}
                    onChange={(e) => setWeekB(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  >
                    {Array.from({ length: activeSchedule.maxWeek }, (_, i) => i + 1).map((w) => (
                      <option key={w} value={w}>
                        第 {w} 周
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="button"
                onClick={handleSwapWeeks}
                disabled={activeSchedule.courseTimes.length === 0}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                执行两周互换
              </button>
            </div>

            <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <h3 className="text-sm font-bold">整体平移周次</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                例如因国庆放假/疫情停课一周，可将第 X 周及之后所有课程整体顺延 +1 周。
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    起始周次
                  </span>
                  <select
                    value={shiftFromWeek}
                    onChange={(e) => setShiftFromWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  >
                    {Array.from({ length: activeSchedule.maxWeek }, (_, i) => i + 1).map((w) => (
                      <option key={w} value={w}>
                        从第 {w} 周起
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--text-muted)' }}>
                    平移周数
                  </span>
                  <select
                    value={shiftDelta}
                    onChange={(e) => setShiftDelta(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  >
                    <option value={-2}>提前 2 周 (-2)</option>
                    <option value={-1}>提前 1 周 (-1)</option>
                    <option value={1}>后延 1 周 (+1)</option>
                    <option value={2}>后延 2 周 (+2)</option>
                    <option value={3}>后延 3 周 (+3)</option>
                  </select>
                </label>
              </div>
              <button
                type="button"
                onClick={handleShiftWeeks}
                disabled={activeSchedule.courseTimes.length === 0}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                执行周次平移
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: 节假日免打扰与补课 */}
        {tab === 'holidays' && (
          <div className="space-y-4">
            {/* Built-in Legal Holiday Toggle + Dim slider */}
            <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold">法定节假日置灰与免打扰</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    内置 2026–2027 年法定节假日，开启后当天课程自动置灰且不发送上课提醒
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_GLOBAL_SETTINGS',
                      patch: { holidayDndEnabled: !state.globalSettings.holidayDndEnabled },
                    })
                  }
                  className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer relative shrink-0"
                  style={{
                    backgroundColor: state.globalSettings.holidayDndEnabled
                      ? 'var(--accent)'
                      : 'rgba(148,163,184,0.4)',
                  }}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      state.globalSettings.holidayDndEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {state.globalSettings.holidayDndEnabled && (
                <>
                  <label className="block pt-1">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold">置灰程度</span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {Math.round(activeSchedule.appearance.holidayDimLevel * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={0.85}
                      step={0.05}
                      value={activeSchedule.appearance.holidayDimLevel}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_APPEARANCE',
                          patch: { holidayDimLevel: Number(e.target.value) },
                        })
                      }
                      className="wakeup-slider w-full"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {upcomingLegalHolidays.slice(0, 8).map(([d, name]) => (
                      <span
                        key={d}
                        className="px-2 py-0.5 rounded-lg text-[10px] font-medium tabular-nums"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                      >
                        {d.slice(5)} {name}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Custom holiday/makeup form */}
            <form
              onSubmit={handleAddHolidayOverride}
              className="rounded-2xl p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('holiday')}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: mode === 'holiday' ? '#10B981' : 'var(--bg-surface)',
                    color: mode === 'holiday' ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  自定义放假（休）
                </button>
                <button
                  type="button"
                  onClick={() => setMode('makeup')}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: mode === 'makeup' ? '#F59E0B' : 'var(--bg-surface)',
                    color: mode === 'makeup' ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  调休补课（补）
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={mode === 'holiday' ? '如：校庆停课' : '如：补周一课'}
                  className="px-3 py-2 rounded-xl text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                />
              </div>
              {mode === 'makeup' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={sourceDay}
                    onChange={(e) => setSourceDay(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl text-xs font-semibold outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  >
                    {WEEKDAY_NAMES_FULL.map((lbl, i) => (
                      <option key={lbl} value={i + 1}>
                        按{lbl}课表
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={activeSchedule.maxWeek}
                    value={sourceWeek}
                    onChange={(e) => setSourceWeek(e.target.value)}
                    placeholder="来源周次（留空为当周）"
                    className="px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                  />
                </div>
              )}
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
                保存规则
              </button>
            </form>

            {state.holidayOverrides.length > 0 && (
              <div className="space-y-2">
                {state.holidayOverrides.map((ov) => (
                  <div
                    key={ov.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg text-white text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: ov.mode === 'holiday' ? '#10B981' : '#F59E0B' }}
                      >
                        {ov.mode === 'holiday' ? '休' : '补'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{ov.label}</div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {ov.date}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_HOLIDAY', id: ov.id })}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
