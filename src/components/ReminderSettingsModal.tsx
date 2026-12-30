import React from 'react';
import { Bell, ShieldCheck, Timer, Volume2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';

interface ReminderSettingsModalProps {
  onClose: () => void;
}

export function playChimeSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch {
    // ignore autoplay blocks
  }
}

export const ReminderSettingsModal: React.FC<ReminderSettingsModalProps> = ({ onClose }) => {
  const { state, dispatch, toast } = useScheduleStore();
  const r = state.reminders;

  const permissionStatus =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') {
      toast('当前浏览器不支持系统通知，将仅使用页面内提醒', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      dispatch({ type: 'UPDATE_REMINDERS', patch: { enabled: true } });
      toast('已开启浏览器系统通知权限');
    } else {
      toast('通知权限未授予，仍会使用页面内弹窗提醒', 'info');
    }
  };

  return (
    <Modal
      title="上课提醒设置"
      subtitle="复刻 WakeUp 提前提醒时长、下课提醒、倒计时提醒与节假日免打扰"
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          完成
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl p-4 space-y-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <div>
                <div className="text-sm font-bold">开启上课提醒</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  支持提前 1–60 分钟自定义提醒
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'UPDATE_REMINDERS', patch: { enabled: !r.enabled } })}
              className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer relative"
              style={{ backgroundColor: r.enabled ? 'var(--accent)' : 'rgba(148,163,184,0.4)' }}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  r.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                提前提醒时长
              </span>
              <span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                提前 {r.minutesBefore} 分钟
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={60}
              value={r.minutesBefore}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_REMINDERS', patch: { minutesBefore: Number(e.target.value) } })
              }
              className="wakeup-slider w-full"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                开始后几分钟消失
              </span>
              <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {r.dismissAfterMinutes} 分钟
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={30}
              value={r.dismissAfterMinutes}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_REMINDERS',
                  patch: { dismissAfterMinutes: Number(e.target.value) },
                })
              }
              className="wakeup-slider w-full"
            />
          </label>

          <div className="space-y-2.5 pt-1 text-xs">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold flex items-center gap-1.5">
                <Bell className="w-4 h-4" />
                开启下课提醒
              </span>
              <input
                type="checkbox"
                checked={r.classEndReminder}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_REMINDERS',
                    patch: { classEndReminder: e.target.checked },
                  })
                }
                className="accent-[var(--accent)]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold flex items-center gap-1.5">
                <Timer className="w-4 h-4" />
                倒计时提醒（当日考试/DDL）
              </span>
              <input
                type="checkbox"
                checked={r.countdownReminder}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_REMINDERS',
                    patch: { countdownReminder: e.target.checked },
                  })
                }
                className="accent-[var(--accent)]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                法定节假日免打扰
              </span>
              <input
                type="checkbox"
                checked={r.holidayDnd}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_REMINDERS',
                    patch: { holidayDnd: e.target.checked },
                  })
                }
                className="accent-[var(--accent)]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                播放轻柔提示音
              </span>
              <input
                type="checkbox"
                checked={r.soundEnabled}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_REMINDERS', patch: { soundEnabled: e.target.checked } })
                }
                className="accent-[var(--accent)]"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            系统通知：
            <span className="font-semibold ml-1" style={{ color: 'var(--text-primary)' }}>
              {permissionStatus === 'granted'
                ? '已授权'
                : permissionStatus === 'denied'
                  ? '已拒绝'
                  : permissionStatus === 'unsupported'
                    ? '不支持'
                    : '未申请'}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                playChimeSound();
                toast(`示例提醒：提前 ${r.minutesBefore} 分钟提醒上课`, 'info');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              试听测试
            </button>
            {permissionStatus !== 'granted' && permissionStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={requestPermission}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                授权通知
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
