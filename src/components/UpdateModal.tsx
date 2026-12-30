import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Modal } from './Modal';
import { UpdateCheckResult } from '../types/schedule';
import {
  AppUpdater,
  checkForAppUpdate,
  clearSkippedVersion,
  DownloadProgressEvent,
  formatFileSize,
  getCurrentAppVersion,
  GITHUB_RELEASES_URL,
  isNativeAndroidUpdater,
  setSkippedVersion,
} from '../utils/updater';
import { useScheduleStore } from '../store/useScheduleStore';

interface UpdateModalProps {
  initialResult?: UpdateCheckResult;
  onResultChange?: (result: UpdateCheckResult) => void;
  onClose: () => void;
}

type ModalStatus =
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'permissionNeeded'
  | 'error';

export const UpdateModal: React.FC<UpdateModalProps> = ({
  initialResult,
  onResultChange,
  onClose,
}) => {
  const { toast } = useScheduleStore();
  const [result, setResult] = useState<UpdateCheckResult | null>(initialResult ?? null);
  const [currentVersion, setCurrentVersion] = useState(initialResult?.currentVersion ?? '');
  const [status, setStatus] = useState<ModalStatus>(() => {
    if (!initialResult) return 'checking';
    return initialResult.hasUpdate ? 'available' : 'upToDate';
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState<DownloadProgressEvent>({
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
  });
  const isNative = isNativeAndroidUpdater();
  const listenerRef = useRef<{ remove: () => Promise<void> } | null>(null);

  useEffect(() => {
    getCurrentAppVersion().then((v) => setCurrentVersion(v.replace(/^v/i, '')));
    return () => {
      listenerRef.current?.remove().catch(() => {});
    };
  }, []);

  const runCheck = useCallback(async () => {
    setStatus('checking');
    setErrorMsg('');
    try {
      const next = await checkForAppUpdate();
      setResult(next);
      setCurrentVersion(next.currentVersion);
      onResultChange?.(next);
      setStatus(next.hasUpdate ? 'available' : 'upToDate');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '网络异常，无法连接到 GitHub');
      setStatus('error');
    }
  }, [onResultChange]);

  useEffect(() => {
    if (!initialResult) {
      runCheck();
    }
  }, [initialResult, runCheck]);

  const startAutoUpdate = async () => {
    if (!result) return;
    const apk = result.apkAsset;
    if (!apk) {
      window.open(result.htmlUrl || GITHUB_RELEASES_URL, '_blank', 'noopener,noreferrer');
      toast('当前版本未附带直链 APK，已打开 Release 页面', 'info');
      return;
    }

    if (!isNative) {
      // Web / desktop browser: trigger direct APK download
      const a = document.createElement('a');
      a.href = apk.downloadUrl;
      a.download = apk.name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast(`已开始下载 ${apk.name}`);
      return;
    }

    // Native Android: download via Capacitor plugin with real-time progress and launch installer
    setErrorMsg('');
    setProgress({ percent: 0, downloadedBytes: 0, totalBytes: apk.size || 0 });
    setStatus('downloading');

    try {
      if (listenerRef.current) {
        await listenerRef.current.remove().catch(() => {});
      }
      listenerRef.current = await AppUpdater.addListener('downloadProgress', (ev) => {
        setProgress({
          percent: ev.percent,
          downloadedBytes: ev.downloadedBytes,
          totalBytes: ev.totalBytes || apk.size || 0,
        });
      });

      const res = await AppUpdater.downloadAndInstall({
        url: apk.downloadUrl,
        fileName: apk.name,
      });

      if (res.needsPermission) {
        setStatus('permissionNeeded');
        toast('请先允许「安装未知应用」权限后再重试', 'info');
        return;
      }

      toast('下载完成，正在拉起系统安装界面');
      setStatus('available');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '自动下载或安装失败');
      setStatus('error');
    }
  };

  const handleOpenSettings = async () => {
    try {
      await AppUpdater.openInstallPermissionSettings();
    } catch (err) {
      toast(err instanceof Error ? err.message : '无法打开设置页面', 'error');
    }
  };

  const handleIgnoreVersion = () => {
    if (result?.latestVersion) {
      setSkippedVersion(result.latestVersion);
      toast(`已忽略 v${result.latestVersion} 的自动弹窗提醒`, 'info');
    }
    onClose();
  };

  const publishedDate = result?.publishedAt ? result.publishedAt.slice(0, 10) : '';

  return (
    <Modal
      title="软件更新"
      subtitle={`当前版本 v${currentVersion || '1.1.0'}${isNative ? ' · Android 原生自动更新' : ' · Web 检测'}`}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        status === 'available' && result ? (
          <div className="flex items-center justify-between w-full gap-2">
            <button
              type="button"
              onClick={handleIgnoreVersion}
              className="px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--text-muted)' }}
            >
              忽略此版本
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                稍后
              </button>
              <button
                type="button"
                onClick={startAutoUpdate}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer shadow-sm hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="w-3.5 h-3.5" />
                {isNative ? '立即自动更新' : '下载最新 APK'}
              </button>
            </div>
          </div>
        ) : status === 'permissionNeeded' ? (
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={handleOpenSettings}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              前往授权设置
            </button>
            <button
              type="button"
              onClick={startAutoUpdate}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              已授权，重试安装
            </button>
          </div>
        ) : status === 'downloading' ? (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            正在下载安装包，请勿关闭应用…
          </span>
        ) : (
          <div className="flex items-center justify-between w-full gap-2">
            <a
              href={result?.htmlUrl || GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-medium hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              查看 Releases
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearSkippedVersion();
                  runCheck();
                }}
                disabled={status === 'checking'}
                className="flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${status === 'checking' ? 'animate-spin' : ''}`} />
                重新检查
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                关闭
              </button>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-4">
        {status === 'checking' && (
          <div className="py-10 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
            <div className="text-sm font-semibold">正在检查最新版本…</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              查询 GitHub Releases 更新源
            </div>
          </div>
        )}

        {status === 'upToDate' && (
          <div className="py-8 flex flex-col items-center justify-center text-center gap-2.5">
            <CheckCircle2 className="w-12 h-12 text-emerald-500" />
            <div className="text-base font-bold">当前已是最新版本</div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              当前版本：v{currentVersion}
              {result?.latestVersion ? ` · 最新发布：v${result.latestVersion}` : ''}
            </div>
          </div>
        )}

        {status === 'available' && result && (
          <div className="space-y-3.5">
            <div
              className="rounded-2xl p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate" style={{ color: 'var(--accent)' }}>
                    发现新版本 v{result.latestVersion}
                  </div>
                  <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    v{currentVersion} → v{result.latestVersion}
                    {publishedDate ? ` · ${publishedDate}` : ''}
                  </div>
                </div>
              </div>
              {result.apkAsset && result.apkAsset.size > 0 && (
                <span
                  className="text-[11px] font-bold px-2 py-1 rounded-lg tabular-nums shrink-0"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                >
                  {formatFileSize(result.apkAsset.size)}
                </span>
              )}
            </div>

            <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div className="text-xs font-bold">更新日志</div>
              <div
                className="text-xs leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto"
                style={{ color: 'var(--text-secondary)' }}
              >
                {result.releaseNotes || '包含性能优化与功能改进，建议立即升级体验。'}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] px-1" style={{ color: 'var(--text-muted)' }}>
              <span>{isNative ? '点击后自动下载并调用系统覆盖安装（保留课表数据）' : '支持直接下载最新 Android APK 安装包'}</span>
              {result.apkAsset && (
                <a
                  href={result.apkAsset.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 ml-2 font-semibold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  浏览器下载
                </a>
              )}
            </div>
          </div>
        )}

        {status === 'downloading' && (
          <div className="py-6 space-y-4">
            <div className="flex items-center justify-between text-sm font-bold">
              <span>正在下载 v{result?.latestVersion} 安装包…</span>
              <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                {progress.percent}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.max(4, progress.percent)}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <div className="flex justify-between text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span>
                {formatFileSize(progress.downloadedBytes)}
                {progress.totalBytes > 0 ? ` / ${formatFileSize(progress.totalBytes)}` : ''}
              </span>
              <span>下载完成后将自动拉起安装器</span>
            </div>
          </div>
        )}

        {status === 'permissionNeeded' && (
          <div className="py-6 flex flex-col items-center text-center gap-3">
            <ShieldAlert className="w-12 h-12 text-amber-500" />
            <div className="text-sm font-bold">需要授权「安装未知应用」权限</div>
            <p className="text-xs leading-relaxed max-w-xs" style={{ color: 'var(--text-secondary)' }}>
              Android 系统要求应用内自动升级时开启「允许来自此来源的应用」。授权完成后返回点击「已授权，重试安装」即可继续。
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="py-6 flex flex-col items-center text-center gap-2.5">
            <AlertCircle className="w-11 h-11 text-rose-500" />
            <div className="text-sm font-bold">更新检查或下载失败</div>
            <p className="text-xs leading-relaxed max-w-xs break-words" style={{ color: 'var(--text-secondary)' }}>
              {errorMsg || '请检查网络连接后重试，或点击下方链接前往 GitHub Releases 手动下载。'}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};
