import { AppState } from '../types/schedule';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_REMINDERS,
} from '../data/presets';
import { createInitialAppState } from '../data/demoSchedule';

const STORAGE_KEY = 'wakeup_schedule_app_state_v1';
const DB_NAME = 'wakeup_assets_db';
const DB_STORE = 'wallpapers';

function isUntouchedLegacyDemo(parsed: AppState): boolean {
  if (!parsed || parsed.version >= 2) return false;
  const first = parsed.schedules?.[0];
  if (!first) return false;
  return (
    first.tableName === '2026秋·主修课表' &&
    first.courses?.length >= 9 &&
    first.courses.some((c) => c.id === 101 && c.courseName === '数据结构与算法') &&
    first.courses.some((c) => c.id === 110 && c.courseName === '体育（羽毛球）')
  );
}

export function loadAppState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.schedules) || parsed.schedules.length === 0) {
      return null;
    }

    // Automatically replace untouched legacy v1 demo state with clean empty v2 state
    if (isUntouchedLegacyDemo(parsed)) {
      return createInitialAppState();
    }

    // Safely hydrate new v2 fields onto existing user schedules
    return {
      ...parsed,
      version: 2,
      schedules: parsed.schedules.map((s) => ({
        ...s,
        appearance: {
          ...DEFAULT_APPEARANCE,
          ...s.appearance,
        },
      })),
      holidayOverrides: Array.isArray(parsed.holidayOverrides) ? parsed.holidayOverrides : [],
      dateAdjustments: Array.isArray(parsed.dateAdjustments) ? parsed.dateAdjustments : [],
      countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : [],
      reminders: {
        ...DEFAULT_REMINDERS,
        ...(parsed.reminders || {}),
      },
      globalSettings: {
        ...DEFAULT_GLOBAL_SETTINGS,
        ...(parsed.globalSettings || {}),
      },
    };
  } catch {
    return null;
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function openAssetsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

const WP_FALLBACK_PREFIX = 'wakeup_wp_fallback_';

export async function saveWallpaperImage(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openAssetsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save wallpaper'));
    });
    // Remove any stale fallback entry
    try {
      localStorage.removeItem(WP_FALLBACK_PREFIX + id);
    } catch {
      // ignore
    }
  } catch {
    // Fallback to localStorage if IndexedDB is restricted/unavailable
    localStorage.setItem(WP_FALLBACK_PREFIX + id, dataUrl);
  }
}

export async function getWallpaperImage(id: string): Promise<string | null> {
  if (!id) return null;
  try {
    const db = await openAssetsDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    if (result) return result;
  } catch {
    // fall through to localStorage fallback
  }
  try {
    return localStorage.getItem(WP_FALLBACK_PREFIX + id);
  } catch {
    return null;
  }
}

export async function deleteWallpaperImage(id: string): Promise<void> {
  if (!id) return;
  try {
    localStorage.removeItem(WP_FALLBACK_PREFIX + id);
  } catch {
    // ignore
  }
  try {
    const db = await openAssetsDb();
    return new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

/**
 * Convert & optimize an uploaded image File into a dataUrl:
 * - Animated GIFs (<= 4 MB) are kept intact to preserve animation.
 * - JPG/PNG/WebP images are scaled to max 1920px cleanly, with raw dataUrl fallback.
 */
export function compressImageFile(file: File, maxDim = 1920, quality = 0.86): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
      if (isGif && file.size <= 4 * 1024 * 1024) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback to raw dataUrl if browser accepts it
        if (rawDataUrl.startsWith('data:image/')) {
          resolve(rawDataUrl);
        } else {
          reject(new Error('图片格式不支持'));
        }
      };
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = file.type === 'image/png' && file.size <= 1.5 * 1024 * 1024
            ? 'image/png'
            : 'image/jpeg';
          resolve(canvas.toDataURL(outMime, quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
