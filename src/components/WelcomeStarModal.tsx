import React from 'react';
import { Copy, ExternalLink, Heart, Mail, Star } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';

export const GITHUB_REPO_URL = 'https://github.com/ShibainuQAQ/ClassGrid';
export const AUTHOR_EMAIL = 'shibainuqaq@gmail.com';
const HIDE_STAR_POPUP_KEY = 'classgrid_hide_star_popup_v1';

export function isStarPopupHidden(): boolean {
  try {
    return localStorage.getItem(HIDE_STAR_POPUP_KEY) === '1';
  } catch {
    return false;
  }
}

export function setStarPopupHidden(hidden: boolean): void {
  try {
    if (hidden) localStorage.setItem(HIDE_STAR_POPUP_KEY, '1');
    else localStorage.removeItem(HIDE_STAR_POPUP_KEY);
  } catch {
    // ignore storage errors
  }
}

interface WelcomeStarModalProps {
  onClose: () => void;
}

export const WelcomeStarModal: React.FC<WelcomeStarModalProps> = ({ onClose }) => {
  const { toast } = useScheduleStore();

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(AUTHOR_EMAIL);
      } else {
        const ta = document.createElement('textarea');
        ta.value = AUTHOR_EMAIL;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast(`已复制作者邮箱：${AUTHOR_EMAIL}`);
    } catch {
      toast(`作者邮箱：${AUTHOR_EMAIL}`, 'info');
    }
  };

  const handleNeverShow = () => {
    setStarPopupHidden(true);
    toast('后续打开将不再弹出，可在「全局设置 → 关于」随时查看', 'info');
    onClose();
  };

  return (
    <Modal
      title="欢迎使用 ClassGrid 课表"
      subtitle="免费开源 · 纯净无广告"
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={handleNeverShow}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            不再弹出
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            进入课表
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-center">
        <div
          className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center shadow-sm"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Star className="w-7 h-7 fill-current" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-bold">觉得好用的话，给项目点一颗 Star 吧</h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            ClassGrid 坚持完全免费、开源、零广告。你的每一颗 Star 都是作者持续维护与更新的最大动力
            <Heart className="w-3.5 h-3.5 inline-block mx-1 text-rose-500 fill-rose-500 align-[-2px]" />
          </p>
        </div>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white shadow-sm hover:opacity-92 transition-opacity"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Star className="w-4 h-4 fill-current" />
          <span>前往 GitHub 点亮一颗 Star</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-85" />
        </a>

        <div
          className="rounded-2xl p-3.5 text-left space-y-2.5 border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            <Mail className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>问题反馈 / 功能建议（作者邮箱）</span>
          </div>
          <div
            className="px-3 py-2 rounded-xl text-sm font-semibold tabular-nums break-all select-all"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            {AUTHOR_EMAIL}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>复制邮箱</span>
            </button>
            <a
              href={`mailto:${AUTHOR_EMAIL}?subject=${encodeURIComponent('ClassGrid 课表反馈')}`}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold hover:opacity-85 transition-opacity"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>发送邮件</span>
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
};
