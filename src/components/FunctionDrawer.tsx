import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarClock,
  CalendarOff,
  Clock,
  Image as ImageIcon,
  LayoutGrid,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  ScanSearch,
  Settings,
  Settings2,
  Smartphone,
  Timer,
  X,
} from 'lucide-react';
import { useScheduleStore } from '../store/useScheduleStore';
import { ActiveModal, UpdateCheckResult } from '../types/schedule';
import { detectAllScheduleConflicts } from '../utils/dateUtils';
import { getWebAppVersion } from '../utils/updater';

interface FunctionDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  latestUpdate?: UpdateCheckResult | null;
}

export const FunctionDrawer: React.FC<FunctionDrawerProps> = ({
  open,
  onClose,
  onOpenModal,
  latestUpdate,
}) => {
  const {
    state,
    activeSchedule,
    currentSemesterWeek,
    displayWeek,
    setDisplayWeek,
    goToCurrentWeek,
    dispatch,
    toast,
  } = useScheduleStore();

  const conflictCount = useMemo(
    () => detectAllScheduleConflicts(activeSchedule).length,
    [activeSchedule],
  );

  if (!open) return null;

  const openAndClose = (modal: ActiveModal) => {
    onClose();
    onOpenModal(modal);
  };

  const toolItems: Array<{
    label: string;
    desc: string;
    icon: React.ReactNode;
    badge?: string | number;
    badgeColor?: string;
    onClick: () => void;
  }> = [
    {
      label: '已添课程',
      desc: `${activeSchedule.courses.length} 门课程`,
      icon: <BookOpen className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'courseList', initialTab: 'all' }),
    },
    {
      label: '冲突检测',
      desc: conflictCount > 0 ? `发现 ${conflictCount} 处冲突` : '课表无冲突',
      icon: <AlertTriangle className="w-5 h-5" />,
      badge: conflictCount > 0 ? conflictCount : undefined,
      badgeColor: '#EF4444',
      onClick: () => openAndClose({ type: 'courseList', initialTab: 'conflicts' }),
    },
    {
      label: '课表外观',
      desc: '配色·圆角·字号',
      icon: <Palette className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'appearance' }),
    },
    {
      label: '自定义背景',
      desc: '壁纸·模糊·蒙层',
      icon: <ImageIcon className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'appearance', initialSection: 'background' }),
    },
    {
      label: '截图识别',
      desc: '拍照·截图导入',
      icon: <ScanSearch className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'import', initialTab: 'screenshot' }),
    },
    {
      label: '上课时间',
      desc: '节次·默认11节',
      icon: <Clock className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'timeTable' }),
    },
    {
      label: '课表数据',
      desc: '开学日期·周数',
      icon: <Settings2 className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'scheduleManager' }),
    },
    {
      label: '调课节假日',
      desc: `${state.holidayOverrides.length + state.dateAdjustments.length} 条规则`,
      icon: <CalendarOff className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'holiday' }),
    },
    {
      label: '考试倒数日',
      desc: `${state.countdowns.length} 个日程`,
      icon: <Timer className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'countdown' }),
    },
    {
      label: '桌面小组件',
      desc: '多尺寸预览·浮窗',
      icon: <LayoutGrid className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'widget' }),
    },
    {
      label: '上课提醒',
      desc: state.reminders.enabled ? `提前 ${state.reminders.minutesBefore} 分钟` : '未开启',
      icon: <Bell className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'reminders' }),
    },
    {
      label: '全局设置',
      desc: state.globalSettings.uiMode === 'concise' ? '简洁模式' : '标准模式·关于',
      icon: <Settings className="w-5 h-5" />,
      onClick: () => openAndClose({ type: 'globalSettings' }),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[2px] animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="w-full max-w-[360px] h-full flex flex-col shadow-2xl animate-slide-in-right"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderLeft: '1px solid var(--border-color)',
          color: 'var(--text-primary)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="更多功能"
      >
        {/* Header */}
        <div
          className="px-5 py-4 flex items-center justify-between shrink-0"
          style={{ borderBottom: '1px solid var(--border-color)' }}
        >
          <div>
            <h2 className="text-lg font-bold tracking-tight">功能面板</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {activeSchedule.tableName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="关闭功能面板"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Week Slider (WakeUp iconic feature) */}
          <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <CalendarClock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>周数滑竿</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                  第 {displayWeek} / {activeSchedule.maxWeek} 周
                </span>
                {displayWeek !== currentSemesterWeek &&
                  currentSemesterWeek >= 1 &&
                  currentSemesterWeek <= activeSchedule.maxWeek && (
                    <button
                      type="button"
                      onClick={goToCurrentWeek}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      本周
                    </button>
                  )}
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={activeSchedule.maxWeek}
              value={displayWeek}
              onChange={(e) => setDisplayWeek(Number(e.target.value))}
              className="wakeup-slider w-full"
            />
            <div
              className="flex justify-between text-[10px] mt-1.5 tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>第1周</span>
              <span>第{Math.ceil(activeSchedule.maxWeek / 2)}周</span>
              <span>第{activeSchedule.maxWeek}周</span>
            </div>
          </div>

          {/* Multi-Schedule Switcher */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                多课表切换（{state.schedules.length}）
              </h3>
              <button
                type="button"
                onClick={() => openAndClose({ type: 'scheduleManager' })}
                className="text-xs font-semibold flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                管理
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1.5">
              {state.schedules.map((s) => {
                const isActive = s.id === state.activeScheduleId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SET_ACTIVE_SCHEDULE', id: s.id });
                      toast(`已切换至「${s.tableName}」`, 'info');
                    }}
                    className="shrink-0 w-36 rounded-2xl p-3 text-left cursor-pointer transition-all"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      border: isActive ? '1.5px solid var(--accent)' : '1.5px solid transparent',
                    }}
                  >
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {s.tableName}
                    </div>
                    <div className="text-[11px] mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {s.courses.length} 门课 · {s.maxWeek} 周
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature Grid */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider mb-2.5" style={{ color: 'var(--text-muted)' }}>
              全部工具
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              {toolItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="relative flex flex-col items-center text-center p-3 rounded-2xl cursor-pointer transition-all hover:scale-[1.03] active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  {item.badge !== undefined && (
                    <span
                      className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums"
                      style={{ backgroundColor: item.badgeColor || 'var(--accent)' }}
                    >
                      {item.badge}
                    </span>
                  )}
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center mb-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <span className="text-xs font-bold leading-tight">{item.label}</span>
                  <span className="text-[10px] mt-0.5 leading-tight line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Check for Updates Card */}
          <div>
            <button
              type="button"
              onClick={() =>
                openAndClose({
                  type: 'update',
                  initialResult: latestUpdate ?? undefined,
                })
              }
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl cursor-pointer transition-colors hover:opacity-90"
              style={{
                backgroundColor: latestUpdate?.hasUpdate ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                border: latestUpdate?.hasUpdate ? '1px solid var(--accent)' : '1px solid transparent',
              }}
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <RefreshCw className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <div className="text-left">
                  <div>检查更新</div>
                  <div className="text-[11px] font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    当前版本 v{latestUpdate?.currentVersion || getWebAppVersion()}
                  </div>
                </div>
              </div>
              {latestUpdate?.hasUpdate ? (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white flex items-center gap-1"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  新版本 v{latestUpdate.latestVersion}
                </span>
              ) : (
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  点击检查
                </span>
              )}
            </button>
          </div>

          {/* Desktop Mobile Frame Toggle */}
          <div className="hidden lg:block">
            <button
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_MOBILE_FRAME' })}
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl cursor-pointer transition-colors hover:opacity-90"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                {state.compactMobileFrame ? (
                  <Monitor className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                ) : (
                  <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                )}
                <span>{state.compactMobileFrame ? '切换回宽屏桌面视图' : '开启手机竖屏预览框'}</span>
              </div>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {state.compactMobileFrame ? '已开启' : '体验'}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
