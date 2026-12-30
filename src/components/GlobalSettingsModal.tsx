import React from 'react';
import { Info, RefreshCw, ShieldCheck, Smartphone, Sparkles, Star, Vibrate } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { getWebAppVersion, GITHUB_RELEASES_URL } from '../utils/updater';
import { AUTHOR_EMAIL } from './WelcomeStarModal';
import { ActiveModal, UpdateCheckResult } from '../types/schedule';

interface GlobalSettingsModalProps {
  latestUpdate?: UpdateCheckResult | null;
  onOpenModal: (modal: ActiveModal) => void;
  onClose: () => void;
}

export const GlobalSettingsModal: React.FC<GlobalSettingsModalProps> = ({
  latestUpdate,
  onOpenModal,
  onClose,
}) => {
  const { state, activeSchedule, dispatch, toast } = useScheduleStore();
  const gs = state.globalSettings;
  const app = activeSchedule.appearance;
  const curVer = latestUpdate?.currentVersion || getWebAppVersion();

  const ToggleItem: React.FC<{
    icon: React.ReactNode;
    title: string;
    desc: string;
    checked: boolean;
    onToggle: () => void;
  }> = ({ icon, title, desc, checked, onToggle }) => (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span style={{ color: 'var(--accent)' }} className="shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {desc}
          </div>
        </div>
      </div>
      <div
        className="w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 relative"
        style={{ backgroundColor: checked ? 'var(--accent)' : 'rgba(148,163,184,0.4)' }}
      >
        <div
          className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );

  return (
    <Modal
      title="全局设置与关于"
      subtitle="复刻 WakeUp 课程表纯净无广告设置项"
      onClose={onClose}
      maxWidthClass="max-w-lg"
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
        {/* UI Mode */}
        <div className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <div className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            界面显示模式
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['standard', '标准模式', '完整显示课表名、周次与视图切换'],
                ['concise', '简洁模式', '极简顶部栏，最大化课表展示面积'],
              ] as const
            ).map(([mode, lbl, desc]) => {
              const active = gs.uiMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => dispatch({ type: 'UPDATE_GLOBAL_SETTINGS', patch: { uiMode: mode } })}
                  className="p-3 rounded-xl text-left cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    border: active ? '1.5px solid var(--accent)' : '1.5px solid transparent',
                  }}
                >
                  <div
                    className="text-xs font-bold"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {lbl}
                  </div>
                  <div className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div
          className="rounded-2xl overflow-hidden divide-y divide-black/5 dark:divide-white/5"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <ToggleItem
            icon={<RefreshCw className="w-4 h-4" />}
            title="自动检查更新"
            desc="启动应用时静默检测 GitHub Releases 新版本"
            checked={gs.autoCheckUpdate}
            onToggle={() =>
              dispatch({
                type: 'UPDATE_GLOBAL_SETTINGS',
                patch: { autoCheckUpdate: !gs.autoCheckUpdate },
              })
            }
          />
          <ToggleItem
            icon={<Vibrate className="w-4 h-4" />}
            title="振动反馈"
            desc="在手机端点击卡片或滑动翻周时提供轻微触感"
            checked={gs.hapticFeedback}
            onToggle={() =>
              dispatch({
                type: 'UPDATE_GLOBAL_SETTINGS',
                patch: { hapticFeedback: !gs.hapticFeedback },
              })
            }
          />
          <ToggleItem
            icon={<Sparkles className="w-4 h-4" />}
            title="深色模式时覆盖课表主题"
            desc="夜间模式下自动屏蔽明亮背景图，避免刺眼"
            checked={app.overrideThemeInDark}
            onToggle={() =>
              dispatch({
                type: 'UPDATE_APPEARANCE',
                patch: { overrideThemeInDark: !app.overrideThemeInDark },
              })
            }
          />
          <ToggleItem
            icon={<ShieldCheck className="w-4 h-4" />}
            title="节假日免打扰与置灰"
            desc="内置 2026–2027 法定节假日，自动置灰且不提醒"
            checked={gs.holidayDndEnabled}
            onToggle={() =>
              dispatch({
                type: 'UPDATE_GLOBAL_SETTINGS',
                patch: { holidayDndEnabled: !gs.holidayDndEnabled },
              })
            }
          />
        </div>

        {/* Save default appearance */}
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'SAVE_APPEARANCE_AS_DEFAULT' });
            toast('已将当前课表外观保存为新建课表的默认配置');
          }}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold cursor-pointer hover:opacity-90"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            将当前课表配置用作默认配置
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            保存
          </span>
        </button>

        {/* About */}
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Info className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold">ClassGrid 课表 v{curVer}</div>
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] hover:underline truncate block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  github.com/ShibainuQAQ/ClassGrid · 纯净无广告
                </a>
                <a
                  href={`mailto:${AUTHOR_EMAIL}?subject=${encodeURIComponent('ClassGrid 课表反馈')}`}
                  className="text-[11px] hover:underline truncate block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  反馈邮箱：{AUTHOR_EMAIL}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenModal({ type: 'update', initialResult: latestUpdate ?? undefined })
              }
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {latestUpdate?.hasUpdate ? `更新 v${latestUpdate.latestVersion}` : '检查更新'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal({ type: 'welcomeStar' })}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>给作者点 Star / 反馈</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
