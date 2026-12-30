import { HolidayOverride, ScheduleTable, TimeTable } from '../types/schedule';
import { getWeekDates, resolveDaySchedule, WEEKDAY_NAMES_SHORT } from './dateUtils';
import { getReadableTextColor, hexToRgba } from './colorUtils';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  } else if (lines.length === maxLines && current) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length > 1 ? last.slice(0, -1) + '…' : last;
  }

  return lines;
}

/**
 * Render the currently viewed week as a crisp 2x retina PNG using pure HTML5 Canvas
 * (avoids html2canvas / Tailwind v4 oklch parsing failures).
 */
export async function renderScheduleCanvas(
  schedule: ScheduleTable,
  timeTable: TimeTable,
  week: number,
  holidayOverrides: HolidayOverride[],
  wallpaperDataUrl: string | null,
  isDark: boolean,
): Promise<HTMLCanvasElement> {
  const app = schedule.appearance;
  const weekDates = getWeekDates(schedule.startDate, week, app.sundayFirst).filter((d) => {
    if (d.dayOfWeek === 6 && !app.showSat) return false;
    if (d.dayOfWeek === 7 && !app.showSun) return false;
    return true;
  });

  const colCount = weekDates.length;
  const axisWidth = 58;
  const colWidth = 118;
  const headerHeight = 82;
  const dayHeaderHeight = 52;
  const rowHeight = Math.max(54, Math.min(82, app.itemHeight));
  const totalWidth = axisWidth + colCount * colWidth + 24;
  const totalHeight = headerHeight + dayHeaderHeight + schedule.nodes * rowHeight + 36;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = totalWidth * dpr;
  canvas.height = totalHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 渲染上下文不可用');
  ctx.scale(dpr, dpr);

  const fontStack = '"PingFang SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';

  // Background layer
  ctx.fillStyle = isDark ? '#111318' : '#F8F9FB';
  ctx.fillRect(0, 0, totalWidth, totalHeight);

  if (app.backgroundType === 'solid') {
    ctx.fillStyle = app.backgroundColor;
    ctx.fillRect(0, 0, totalWidth, totalHeight);
  } else if (app.backgroundType === 'gradient') {
    const colorMatches = app.backgroundGradient.match(/#[0-9a-fA-F]{3,8}/g);
    if (colorMatches && colorMatches.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, totalWidth, totalHeight);
      colorMatches.forEach((c, i) => {
        grad.addColorStop(i / (colorMatches.length - 1), c);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, totalWidth, totalHeight);
    }
  } else if (app.backgroundType === 'image' && wallpaperDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = wallpaperDataUrl;
      });
      const scale = Math.max(totalWidth / img.width, totalHeight / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const offsetY =
        app.backgroundPosition === 'top'
          ? 0
          : app.backgroundPosition === 'bottom'
            ? totalHeight - dh
            : (totalHeight - dh) / 2;
      ctx.save();
      if (app.backgroundBlur > 0) {
        ctx.filter = `blur(${app.backgroundBlur}px)`;
      }
      ctx.drawImage(img, (totalWidth - dw) / 2, offsetY, dw, dh);
      ctx.restore();
    } catch {
      // Fallback silently to plain bg
    }
  }

  // Dim / brighten overlay
  if (app.backgroundType !== 'none' && app.backgroundDim !== 0) {
    ctx.fillStyle =
      app.backgroundDim > 0
        ? `rgba(0, 0, 0, ${Math.min(0.8, app.backgroundDim)})`
        : `rgba(255, 255, 255, ${Math.min(0.8, Math.abs(app.backgroundDim))})`;
    ctx.fillRect(0, 0, totalWidth, totalHeight);
  }

  const textMain = isDark ? '#F1F3F7' : '#181A20';
  const textSub = isDark ? 'rgba(241,243,247,0.68)' : 'rgba(24,26,32,0.58)';
  const lineCol = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(24,26,32,0.08)';

  // Title header
  ctx.fillStyle = textMain;
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText(`第 ${week} 周 · ${schedule.tableName}`, 20, 42);

  ctx.fillStyle = textSub;
  ctx.font = `500 13px ${fontStack}`;
  const rangeStart = weekDates[0];
  const rangeEnd = weekDates[weekDates.length - 1];
  ctx.fillText(
    `${rangeStart.month}月${rangeStart.dayOfMonth}日 - ${rangeEnd.month}月${rangeEnd.dayOfMonth}日  ·  由 WakeUp 课程表导出`,
    20,
    65,
  );

  // Day Header Row
  const startX = 12;
  const gridTop = headerHeight + dayHeaderHeight;

  ctx.textAlign = 'center';
  ctx.fillStyle = textSub;
  ctx.font = `600 13px ${fontStack}`;
  ctx.fillText(`${rangeStart.month}月`, startX + axisWidth / 2, headerHeight + 30);

  weekDates.forEach((wd, idx) => {
    const cx = startX + axisWidth + idx * colWidth + colWidth / 2;
    const override = holidayOverrides.find((o) => o.date === wd.dateStr);
    if (wd.isToday) {
      drawRoundRect(ctx, cx - 34, headerHeight + 6, 68, 40, 10);
      ctx.fillStyle = hexToRgba(app.accentColor, 0.14);
      ctx.fill();
    }
    ctx.fillStyle = wd.isToday ? app.accentColor : textMain;
    ctx.font = `600 13px ${fontStack}`;
    ctx.fillText(`周${WEEKDAY_NAMES_SHORT[wd.dayOfWeek - 1]}`, cx, headerHeight + 23);

    ctx.fillStyle = wd.isToday ? app.accentColor : textSub;
    ctx.font = `500 11px ${fontStack}`;
    ctx.fillText(`${wd.month}/${wd.dayOfMonth}`, cx, headerHeight + 39);

    if (override) {
      ctx.fillStyle = override.mode === 'holiday' ? '#10B981' : '#F59E0B';
      ctx.font = `700 10px ${fontStack}`;
      ctx.fillText(override.mode === 'holiday' ? '休' : '补', cx + 26, headerHeight + 17);
    }
  });

  // Grid lines & left time axis
  for (let n = 1; n <= schedule.nodes; n++) {
    const y = gridTop + (n - 1) * rowHeight;
    if (app.showGridLines) {
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + axisWidth, y);
      ctx.lineTo(startX + axisWidth + colCount * colWidth, y);
      ctx.stroke();
    }

    const nodeObj = timeTable.nodes.find((tn) => tn.node === n);
    ctx.textAlign = 'center';
    ctx.fillStyle = textMain;
    ctx.font = `600 12px ${fontStack}`;
    ctx.fillText(String(n), startX + axisWidth / 2, y + rowHeight / 2 - (app.showTime && nodeObj ? 5 : -4));

    if (app.showTime && nodeObj) {
      ctx.fillStyle = textSub;
      ctx.font = `400 10px ${fontStack}`;
      ctx.fillText(nodeObj.startTime, startX + axisWidth / 2, y + rowHeight / 2 + 10);
    }
  }

  // Course cards
  weekDates.forEach((wd, colIdx) => {
    const dayInfo = resolveDaySchedule(schedule, timeTable, week, wd.dayOfWeek, wd.dateStr, holidayOverrides);
    const colX = startX + axisWidth + colIdx * colWidth;

    dayInfo.clusters.forEach((cluster) => {
      const topSlot = cluster.items[0];
      if (!topSlot) return;

      const x = colX + 3;
      const y = gridTop + (topSlot.courseTime.startNode - 1) * rowHeight + 3;
      const w = colWidth - 6;
      const h = Math.max(1, topSlot.courseTime.step) * rowHeight - 6;

      const isOther = !topSlot.isCurrentWeek;
      const alpha = isOther ? Math.min(0.45, app.itemAlpha * 0.45) : app.itemAlpha;
      const fill = isOther ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.28)') : hexToRgba(topSlot.course.color, alpha);

      drawRoundRect(ctx, x, y, w, h, app.itemRadius);
      ctx.fillStyle = fill;
      ctx.fill();

      if (app.borderStyle !== 'none') {
        ctx.save();
        if (app.borderStyle === 'dashed') ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isOther ? 'rgba(148,163,184,0.45)' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      const txtColor = isOther
        ? isDark
          ? 'rgba(241,243,247,0.72)'
          : 'rgba(24,26,32,0.58)'
        : getReadableTextColor(topSlot.course.color, app.textColorMode);

      ctx.textAlign = 'left';
      ctx.fillStyle = txtColor;
      const fontSize = Math.max(10, Math.min(14, app.itemTextSize));
      ctx.font = `600 ${fontSize}px ${fontStack}`;

      const padding = 7;
      const innerW = w - padding * 2;
      let cursorY = y + padding + fontSize;

      const prefix = isOther ? '[非本周]' : topSlot.isMakeup ? '[补]' : '';
      const nameLines = wrapTextLines(ctx, `${prefix}${topSlot.course.courseName}`, innerW, 3);
      for (const ln of nameLines) {
        if (cursorY > y + h - 6) break;
        ctx.fillText(ln, x + padding, cursorY);
        cursorY += fontSize + 4;
      }

      ctx.font = `400 ${Math.max(10, fontSize - 1)}px ${fontStack}`;
      ctx.globalAlpha = 0.92;
      if (topSlot.courseTime.room && cursorY <= y + h - 8) {
        const roomLabel = app.showRoomPrefix ? `@${topSlot.courseTime.room}` : topSlot.courseTime.room;
        const roomLines = wrapTextLines(ctx, roomLabel, innerW, 2);
        for (const ln of roomLines) {
          if (cursorY > y + h - 6) break;
          ctx.fillText(ln, x + padding, cursorY);
          cursorY += fontSize + 2;
        }
      }
      if (app.showTeacher && topSlot.courseTime.teacher && cursorY <= y + h - 8) {
        ctx.fillText(wrapTextLines(ctx, topSlot.courseTime.teacher, innerW, 1)[0], x + padding, cursorY);
      }
      ctx.globalAlpha = 1;

      if (cluster.hasConflict) {
        const badgeText = `冲突 ${cluster.items.filter((i) => i.isCurrentWeek).length}`;
        drawRoundRect(ctx, x + w - 42, y + h - 20, 38, 16, 6);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.font = `700 9px ${fontStack}`;
        ctx.fillText(badgeText, x + w - 23, y + h - 9);
      }
    });
  });

  return canvas;
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
