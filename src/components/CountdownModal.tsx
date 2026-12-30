import React, { useMemo, useState } from 'react';
import { MapPin, Pin, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { CountdownItem } from '../types/schedule';
import { diffDays, getTodayStr } from '../utils/dateUtils';
import { WAKEUP_COURSE_COLORS } from '../data/presets';

interface CountdownModalProps {
  onClose: () => void;
}

const CATEGORY_LABELS: Record<CountdownItem['category'], string> = {
  exam: '考试',
  deadline: '截止',
  holiday: '假期',
  custom: '日程',
};

export const CountdownModal: React.FC<CountdownModalProps> = ({ onClose }) => {
  const { state, dispatch, toast } = useScheduleStore();
  const todayStr = getTodayStr();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<CountdownItem['category']>('exam');
  const [location, setLocation] = useState('');
  const [seat, setSeat] = useState('');
  const [color, setColor] = useState('#FF5C77');

  const sortedItems = useMemo(() => {
    return state.countdowns
      .map((c) => ({ ...c, daysLeft: diffDays(c.date, todayStr) }))
      .sort((a, b) => {
        // Upcoming before past
        if (a.daysLeft >= 0 && b.daysLeft < 0) return -1;
        if (a.daysLeft < 0 && b.daysLeft >= 0) return 1;
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return Math.abs(a.daysLeft) - Math.abs(b.daysLeft);
      });
  }, [state.countdowns, todayStr]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    dispatch({
      type: 'UPSERT_COUNTDOWN',
      item: {
        id: `cd-${Date.now()}`,
        title: title.trim(),
        date,
        time: time || undefined,
        category,
        location: location.trim() || undefined,
        seat: seat.trim() || undefined,
        color,
        pinned: false,
      },
    });
    setTitle('');
    setLocation('');
    setSeat('');
    setTime('');
    toast('已添加倒数日 / 考试日程');
  };

  return (
    <Modal
      title="考试与倒数日"
      subtitle="记录期末考试、考场座位号、作业 DDL 与假期倒计时，置顶项会显示在顶部栏"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <form
          onSubmit={handleAdd}
          className="rounded-2xl p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题，如：高数期末考"
              required
              className="sm:col-span-2 px-3.5 py-2 rounded-xl text-xs font-medium outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CountdownItem['category'])}
              className="px-3 py-2 rounded-xl text-xs font-semibold outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <option value="exam">📝 考试安排</option>
              <option value="deadline">⏰ 作业 / DDL</option>
              <option value="holiday">🎉 假期倒计时</option>
              <option value="custom">📌 自定义日程</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs tabular-nums outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="考场/地点"
              className="px-3 py-2 rounded-xl text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
            <input
              type="text"
              value={seat}
              onChange={(e) => setSeat(e.target.value)}
              placeholder="座位号"
              className="px-3 py-2 rounded-xl text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {WAKEUP_COURSE_COLORS.slice(0, 7).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  className="w-5 h-5 rounded-full cursor-pointer"
                  style={{
                    backgroundColor: hex,
                    boxShadow:
                      color === hex ? `0 0 0 2px var(--bg-subtle), 0 0 0 4px ${hex}` : 'none',
                  }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              添加倒数日
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          {sortedItems.length === 0 ? (
            <p className="text-xs text-center py-8" style={{ color: 'var(--text-muted)' }}>
              暂无考试或倒数日
            </p>
          ) : (
            sortedItems.map((item) => {
              const isPast = item.daysLeft < 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl ${isPast ? 'opacity-55' : ''}`}
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="w-1.5 self-stretch rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold truncate">{item.title}</span>
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                      >
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] mt-1 tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>
                        {item.date}
                        {item.time ? ` ${item.time}` : ''}
                      </span>
                      {item.location && (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {item.location}
                        </span>
                      )}
                      {item.seat && <span>座位 {item.seat}</span>}
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0 pr-1">
                    {item.daysLeft === 0 ? (
                      <span className="text-sm font-bold" style={{ color: item.color }}>
                        今天
                      </span>
                    ) : isPast ? (
                      <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        已过 {Math.abs(item.daysLeft)} 天
                      </span>
                    ) : (
                      <>
                        <div className="text-xl font-bold leading-none" style={{ color: item.color }}>
                          {item.daysLeft}
                        </div>
                        <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          天后
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'UPSERT_COUNTDOWN',
                          item: { ...item, pinned: !item.pinned },
                        })
                      }
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      style={{ color: item.pinned ? 'var(--accent)' : 'var(--text-muted)' }}
                      title={item.pinned ? '取消置顶' : '置顶到顶部栏'}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'DELETE_COUNTDOWN', id: item.id });
                        toast('已删除', 'info');
                      }}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                      title="删除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};
