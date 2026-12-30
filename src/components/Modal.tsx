import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  zIndexClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
  zIndexClass = 'z-50',
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-[3px] animate-fade-in`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden animate-modal-pop`}
        style={{
          backgroundColor: 'var(--bg-elevated)',
          border: '1px solid var(--border-color)',
          color: 'var(--text-primary)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div
          className="flex items-start justify-between gap-3 px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold tracking-tight truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div
            className="px-5 py-3.5 flex items-center justify-end gap-2.5 shrink-0"
            style={{
              borderTop: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
