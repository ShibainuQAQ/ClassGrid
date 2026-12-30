import React, { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, ImagePlus, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useScheduleStore } from '../store/useScheduleStore';
import { ACCENT_THEMES, BACKGROUND_GRADIENTS } from '../data/presets';
import { compressImageFile, saveWallpaperImage } from '../utils/storage';
import { AppearanceConfig } from '../types/schedule';

interface AppearanceModalProps {
  initialSection?: 'background';
  onClose: () => void;
}

export const AppearanceModal: React.FC<AppearanceModalProps> = ({ initialSection, onClose }) => {
  const { activeSchedule, isDark, wallpaperDataUrl, dispatch, refreshWallpaper, clearWallpaper, toast } =
    useScheduleStore();
  const app = activeSchedule.appearance;
  const fileRef = useRef<HTMLInputElement>(null);
  const bgSectionRef = useRef<HTMLElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showImagePanel, setShowImagePanel] = useState(
    () => app.backgroundType === 'image' || initialSection === 'background',
  );

  useEffect(() => {
    if (initialSection === 'background' && bgSectionRef.current) {
      bgSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [initialSection]);

  const patch = (next: Partial<AppearanceConfig>) => {
    dispatch({ type: 'UPDATE_APPEARANCE', patch: next });
  };

  const applyImageFile = async (file: File) => {
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) {
      toast('请选择图片文件（支持 JPG / PNG / WebP / GIF）', 'error');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file);
      const imageId = `wp-${activeSchedule.id}-${Date.now()}`;
      await saveWallpaperImage(imageId, dataUrl);
      patch({
        backgroundType: 'image',
        backgroundImageId: imageId,
        // Ensure the newly selected wallpaper is immediately visible even in dark mode
        overrideThemeInDark: false,
      });
      setShowImagePanel(true);
      await refreshWallpaper(imageId);
      toast('已导入并应用自定义背景图片');
    } catch (err) {
      toast(err instanceof Error ? err.message : '背景图片导入失败', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await applyImageFile(file);
  };

  const handleDropWallpaper = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await applyImageFile(file);
  };

  const ToggleRow: React.FC<{
    label: string;
    desc?: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }> = ({ label, desc, checked, onChange }) => (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 w-full px-3.5 py-2.5 rounded-xl text-left cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold">{label}</div>
        {desc && (
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {desc}
          </div>
        )}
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
      title="课表外观设置"
      subtitle="自定义主题、背景壁纸、毛玻璃模糊、课程格子圆角/透明度/字体及显示选项（实时生效）"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'RESET_APPEARANCE' });
                toast('已恢复默认外观设置', 'info');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢复默认
            </button>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SAVE_APPEARANCE_AS_DEFAULT' });
                toast('已将当前配置保存为新建课表的默认外观');
              }}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              设为默认配置
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            完成
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Theme Mode & Accent */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            主题与强调色
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['light', '浅色模式', <Sun key="s" className="w-4 h-4" />],
                ['dark', '深色模式', <Moon key="m" className="w-4 h-4" />],
                ['system', '跟随系统', <Monitor key="c" className="w-4 h-4" />],
              ] as const
            ).map(([mode, lbl, icon]) => {
              const active = app.themeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => patch({ themeMode: mode })}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                    color: active ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {icon}
                  <span>{lbl}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {ACCENT_THEMES.map((t) => {
              const active = app.accentColor.toUpperCase() === t.color.toUpperCase();
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => patch({ accentColor: t.color })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? t.soft : 'var(--bg-subtle)',
                    border: active ? `1.5px solid ${t.color}` : '1.5px solid transparent',
                    color: active ? t.color : 'var(--text-secondary)',
                  }}
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color }} />
                  {t.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Background */}
        <section
          ref={bgSectionRef}
          className="space-y-3 rounded-2xl p-4"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              课表自定义背景
            </h3>
            {isDark && app.overrideThemeInDark && app.backgroundType !== 'none' && (
              <button
                type="button"
                onClick={() => patch({ overrideThemeInDark: false })}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                深色模式下已隐藏 · 立即显示
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ['none', '默认'],
                ['solid', '纯色'],
                ['gradient', '渐变'],
                ['image', '自定义图片'],
              ] as const
            ).map(([t, lbl]) => {
              const isSelected = t === 'image' ? app.backgroundType === 'image' || showImagePanel : app.backgroundType === t && !showImagePanel;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    if (t === 'image') {
                      setShowImagePanel(true);
                      if (wallpaperDataUrl) {
                        patch({ backgroundType: 'image', overrideThemeInDark: false });
                      }
                    } else {
                      setShowImagePanel(false);
                      patch({ backgroundType: t });
                    }
                  }}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-surface)',
                    color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {!showImagePanel && app.backgroundType === 'solid' && (
            <div className="flex items-center gap-3 pt-1">
              <input
                type="color"
                value={app.backgroundColor}
                onChange={(e) => patch({ backgroundColor: e.target.value })}
                className="w-10 h-10 rounded-xl border-0 p-0 cursor-pointer bg-transparent"
              />
              <span className="text-xs font-medium tabular-nums">{app.backgroundColor}</span>
            </div>
          )}

          {!showImagePanel && app.backgroundType === 'gradient' && (
            <div className="grid grid-cols-4 gap-2 pt-1">
              {BACKGROUND_GRADIENTS.map((g) => {
                const selected = app.backgroundGradient === g.css;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => patch({ backgroundGradient: g.css })}
                    className="h-14 rounded-xl cursor-pointer relative overflow-hidden transition-transform hover:scale-[1.03]"
                    style={{
                      backgroundImage: g.css,
                      boxShadow: selected ? '0 0 0 2.5px var(--accent)' : 'var(--shadow-sm)',
                    }}
                  >
                    <span
                      className={`absolute inset-x-0 bottom-0 text-[10px] font-semibold py-0.5 text-center ${
                        g.isDark ? 'text-white bg-black/30' : 'text-zinc-800 bg-white/55'
                      }`}
                    >
                      {g.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUploadWallpaper}
            className="hidden"
          />

          {(app.backgroundType === 'image' || showImagePanel) && (
            <div className="space-y-3 pt-1">
              {wallpaperDataUrl ? (
                <div
                  className="relative h-40 rounded-2xl overflow-hidden shadow-inner border"
                  style={{ borderColor: 'var(--border-color)' }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDropWallpaper}
                >
                  <img
                    src={wallpaperDataUrl}
                    alt="壁纸预览"
                    className={`w-full h-full object-cover scale-105 ${
                      app.backgroundPosition === 'top'
                        ? 'object-top'
                        : app.backgroundPosition === 'bottom'
                          ? 'object-bottom'
                          : 'object-center'
                    }`}
                    style={{
                      filter: app.backgroundBlur > 0 ? `blur(${app.backgroundBlur}px)` : undefined,
                    }}
                  />
                  {app.backgroundDim !== 0 && (
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundColor:
                          app.backgroundDim > 0
                            ? `rgba(0,0,0,${Math.min(0.75, app.backgroundDim)})`
                            : `rgba(255,255,255,${Math.min(0.75, Math.abs(app.backgroundDim))})`,
                      }}
                    />
                  )}
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/50 text-white text-[10px] font-medium backdrop-blur-sm">
                    实时预览 · 可拖入新图片替换
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDropWallpaper}
                  className="w-full py-8 px-4 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
                  style={{
                    borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
                    backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  }}
                >
                  <ImagePlus className="w-8 h-8" style={{ color: 'var(--accent)' }} />
                  <div className="text-sm font-bold">
                    {uploading ? '正在处理图片…' : '点击或拖拽导入自己喜欢的图片'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    支持 JPG / PNG / WebP / 动态 GIF · 仅保存于本地设备，离线秒开
                  </div>
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <ImagePlus className="w-4 h-4" />
                  {uploading ? '处理中…' : wallpaperDataUrl ? '更换图片' : '从相册 / 文件选择'}
                </button>
                {app.backgroundImageId && (
                  <button
                    type="button"
                    onClick={async () => {
                      await clearWallpaper();
                      toast('已移除背景图片', 'info');
                    }}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清除图片
                  </button>
                )}
              </div>

              {wallpaperDataUrl && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--text-secondary)' }}>
                    图片对齐
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 flex-1 max-w-xs">
                    {(
                      [
                        ['top', '靠上'],
                        ['center', '居中'],
                        ['bottom', '靠下'],
                      ] as const
                    ).map(([pos, lbl]) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => patch({ backgroundPosition: pos })}
                        className="py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor:
                            (app.backgroundPosition ?? 'center') === pos
                              ? 'var(--accent)'
                              : 'var(--bg-surface)',
                          color:
                            (app.backgroundPosition ?? 'center') === pos
                              ? '#FFFFFF'
                              : 'var(--text-primary)',
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {app.backgroundType !== 'none' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {app.backgroundType === 'image' && (
                <label className="block">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold">背景模糊</span>
                    <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {app.backgroundBlur} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={app.backgroundBlur}
                    onChange={(e) => patch({ backgroundBlur: Number(e.target.value) })}
                    className="wakeup-slider w-full"
                  />
                </label>
              )}
              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold">背景蒙层（亮 / 暗）</span>
                  <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {Math.round(app.backgroundDim * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.6}
                  max={0.7}
                  step={0.05}
                  value={app.backgroundDim}
                  onChange={(e) => patch({ backgroundDim: Number(e.target.value) })}
                  className="wakeup-slider w-full"
                />
              </label>
            </div>
          )}
        </section>

        {/* Course Card Sliders */}
        <section className="space-y-3.5 rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            课程格子样式
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">每节格子高度</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {app.itemHeight} px
                </span>
              </div>
              <input
                type="range"
                min={46}
                max={92}
                value={app.itemHeight}
                onChange={(e) => patch({ itemHeight: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">格子圆角</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {app.itemRadius} px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={18}
                value={app.itemRadius}
                onChange={(e) => patch({ itemRadius: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">格子不透明度</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {Math.round(app.itemAlpha * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.02}
                value={app.itemAlpha}
                onChange={(e) => patch({ itemAlpha: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">课程文字大小</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {app.itemTextSize} px
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={15}
                step={0.5}
                value={app.itemTextSize}
                onChange={(e) => patch({ itemTextSize: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">表头文字大小</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {app.headerTextSize} px
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={15}
                step={0.5}
                value={app.headerTextSize}
                onChange={(e) => patch({ headerTextSize: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">非本周课程不透明比</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {Math.round(app.otherWeekAlpha * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.05}
                value={app.otherWeekAlpha}
                onChange={(e) => patch({ otherWeekAlpha: Number(e.target.value) })}
                className="wakeup-slider w-full"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <span className="text-[11px] font-semibold block mb-1.5" style={{ color: 'var(--text-muted)' }}>
                格子边框
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['none', '无'],
                    ['solid', '实线'],
                    ['dashed', '虚线'],
                  ] as const
                ).map(([s, lbl]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => patch({ borderStyle: s })}
                    className="py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: app.borderStyle === s ? 'var(--accent)' : 'var(--bg-surface)',
                      color: app.borderStyle === s ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold block mb-1.5" style={{ color: 'var(--text-muted)' }}>
                课程文字颜色
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['white', '纯白'],
                    ['auto', '自适应'],
                    ['dark', '深色'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patch({ textColorMode: m })}
                    className="py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: app.textColorMode === m ? 'var(--accent)' : 'var(--bg-surface)',
                      color: app.textColorMode === m ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold block mb-1.5" style={{ color: 'var(--text-muted)' }}>
                界面文字颜色
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['auto', '跟随主题'],
                    ['white', '纯白'],
                    ['dark', '深色'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patch({ uiTextColorMode: m })}
                    className="py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: app.uiTextColorMode === m ? 'var(--accent)' : 'var(--bg-surface)',
                      color: app.uiTextColorMode === m ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {app.borderStyle !== 'none' && (
              <div className="flex flex-col justify-end gap-1.5">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  边框颜色
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => patch({ borderUseCardColor: !app.borderUseCardColor })}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: app.borderUseCardColor ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      color: app.borderUseCardColor ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {app.borderUseCardColor ? '已跟随格子颜色' : '使用格子颜色'}
                  </button>
                  {!app.borderUseCardColor && (
                    <input
                      type="color"
                      value={app.borderColor}
                      onChange={(e) => patch({ borderColor: e.target.value })}
                      className="w-8 h-8 rounded-lg border-0 p-0 cursor-pointer bg-transparent"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Display Toggles */}
        <section className="rounded-2xl p-2 divide-y divide-black/5 dark:divide-white/5" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <ToggleRow
            label="课程文字颜色叠加格子颜色"
            desc="WakeUp 清透浅色卡片风格（浅底彩字）"
            checked={app.tintTextWithCardColor}
            onChange={(v) => patch({ tintTextWithCardColor: v })}
          />
          <ToggleRow
            label="格子文字水平居中"
            checked={app.textAlignCenter}
            onChange={(v) => patch({ textAlignCenter: v })}
          />
          <ToggleRow
            label="格子文字竖直居中"
            checked={app.textVerticalCenter}
            onChange={(v) => patch({ textVerticalCenter: v })}
          />
          <ToggleRow
            label="深色模式时覆盖课表主题"
            desc="开启后夜间模式自动隐藏浅色背景壁纸"
            checked={app.overrideThemeInDark}
            onChange={(v) => patch({ overrideThemeInDark: v })}
          />
          <ToggleRow label="显示周六" checked={app.showSat} onChange={(v) => patch({ showSat: v })} />
          <ToggleRow label="显示周日" checked={app.showSun} onChange={(v) => patch({ showSun: v })} />
          <ToggleRow
            label="周日为一周第一天"
            desc="切换为「周日 ~ 周六」排列顺序"
            checked={app.sundayFirst}
            onChange={(v) => patch({ sundayFirst: v })}
          />
          <ToggleRow
            label="显示非本周课程"
            desc="以淡化虚线卡片展示不在当前周上的课程"
            checked={app.showOtherWeekCourse}
            onChange={(v) => patch({ showOtherWeekCourse: v })}
          />
          <ToggleRow
            label="显示左侧上课时间"
            checked={app.showTime}
            onChange={(v) => patch({ showTime: v })}
          />
          <ToggleRow label="显示顶部日期" checked={app.showDate} onChange={(v) => patch({ showDate: v })} />
          <ToggleRow
            label="在格子内显示上课地点"
            checked={app.showRoom}
            onChange={(v) => patch({ showRoom: v })}
          />
          <ToggleRow
            label="上课地点前显示 @"
            checked={app.showRoomPrefix}
            onChange={(v) => patch({ showRoomPrefix: v })}
          />
          <ToggleRow
            label="在格子内显示授课老师"
            checked={app.showTeacher}
            onChange={(v) => patch({ showTeacher: v })}
          />
          <ToggleRow
            label="在格子内显示备注"
            checked={app.showNote}
            onChange={(v) => patch({ showNote: v })}
          />
          <ToggleRow
            label="在格子内显示上课时间"
            checked={app.showCourseTime}
            onChange={(v) => patch({ showCourseTime: v })}
          />
          <ToggleRow
            label="显示背景网格参考线"
            checked={app.showGridLines}
            onChange={(v) => patch({ showGridLines: v })}
          />
          <ToggleRow
            label="课表下方增加留白区域"
            checked={app.bottomBlankSpace}
            onChange={(v) => patch({ bottomBlankSpace: v })}
          />
          <ToggleRow
            label="显示空课表引导卡片"
            checked={app.showEmptyView}
            onChange={(v) => patch({ showEmptyView: v })}
          />
        </section>
      </div>
    </Modal>
  );
};
