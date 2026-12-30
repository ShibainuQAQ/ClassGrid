/**
 * Color conversion & contrast utilities.
 * Handles #RRGGBB, Android #AARRGGBB, and WakeUp signed 32-bit ARGB integers.
 */

export function normalizeHexColor(input: string | undefined | null, fallback = '#68B5F6'): string {
  if (!input || typeof input !== 'string') return fallback;
  const raw = input.trim();
  if (!raw) return fallback;

  // Match #RRGGBB
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw.toUpperCase();
  }
  // Match #AARRGGBB (Android / WakeUp format)
  if (/^#[0-9a-fA-F]{8}$/.test(raw)) {
    return `#${raw.slice(3).toUpperCase()}`;
  }
  // Match #RGB
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  // Match bare 6 or 8 hex digits
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{8}$/.test(raw)) {
    return `#${raw.slice(2).toUpperCase()}`;
  }
  return fallback;
}

/**
 * Convert #RRGGBB to WakeUp Android #AARRGGBB format (e.g. #ff68b5f6).
 */
export function toWakeUpHexColor(hex: string, alpha = 1): string {
  const clean = normalizeHexColor(hex).slice(1);
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${a}${clean.toLowerCase()}`;
}

/**
 * Convert signed 32-bit Android ARGB integer (e.g. -1, -16777216, -2130706433)
 * into CSS #RRGGBB and alpha.
 */
export function argbIntToHex(value: number | string | undefined): { hex: string; alpha: number } {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^#?[0-9a-fA-F]{8}$/.test(trimmed)) {
      const bare = trimmed.replace('#', '');
      const a = parseInt(bare.slice(0, 2), 16) / 255;
      return { hex: `#${bare.slice(2).toUpperCase()}`, alpha: a };
    }
    if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
      return { hex: normalizeHexColor(trimmed), alpha: 1 };
    }
    const parsed = Number(trimmed);
    if (!Number.isNaN(parsed)) {
      return argbIntToHex(parsed);
    }
    return { hex: '#FFFFFF', alpha: 1 };
  }
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return { hex: '#FFFFFF', alpha: 1 };
  }
  const unsigned = value >>> 0;
  const a = ((unsigned >>> 24) & 0xff) / 255;
  const r = (unsigned >>> 16) & 0xff;
  const g = (unsigned >>> 8) & 0xff;
  const b = unsigned & 0xff;
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  return { hex, alpha: a };
}

/**
 * Convert #RRGGBB + alpha (0..1) into signed 32-bit Android ARGB integer.
 */
export function hexToArgbInt(hex: string, alpha = 1): number {
  const clean = normalizeHexColor(hex).slice(1);
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return ((a << 24) | (r << 16) | (g << 8) | b) | 0;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = normalizeHexColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Compute WCAG relative luminance (0 = black, 1 = white).
 */
export function getRelativeLuminance(hex: string): number {
  const clean = normalizeHexColor(hex).slice(1);
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Pick crisp readable text color on top of a course card background.
 */
export function getReadableTextColor(
  bgHex: string,
  mode: 'auto' | 'white' | 'dark' = 'auto',
): string {
  if (mode === 'white') return '#FFFFFF';
  if (mode === 'dark') return '#181A20';
  const lum = getRelativeLuminance(bgHex);
  return lum > 0.42 ? '#181A20' : '#FFFFFF';
}
