import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumericStepperInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  onChange: (next: number) => void;
}

function snapValue(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const decimals = (step.toString().split('.')[1] || '').length;
  const rounded = Number((Math.round(clamped / step) * step).toFixed(decimals));
  return Math.min(max, Math.max(min, rounded));
}

function formatValue(val: number, step: number): string {
  const decimals = (step.toString().split('.')[1] || '').length;
  return decimals > 0 ? String(Number(val.toFixed(decimals))) : String(Math.round(val));
}

/**
 * Touch-safe numeric input with − / + steppers to avoid accidental slider drags
 * while scrolling vertically inside settings modals.
 */
export const NumericStepperInput: React.FC<NumericStepperInputProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(() => formatValue(value, step));

  useEffect(() => {
    setDraft(formatValue(value, step));
  }, [value, step]);

  const commitDraft = () => {
    const parsed = Number(draft.trim());
    if (!draft.trim() || !Number.isFinite(parsed)) {
      setDraft(formatValue(value, step));
      return;
    }
    const next = snapValue(parsed, min, max, step);
    onChange(next);
    setDraft(formatValue(next, step));
  };

  const nudge = (dir: -1 | 1) => {
    const next = snapValue(value + dir * step, min, max, step);
    onChange(next);
    setDraft(formatValue(next, step));
  };

  return (
    <div className="block">
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <span className="font-semibold">{label}</span>
        <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {hint ?? `${min} ~ ${max}${unit ? ` ${unit}` : ''}`}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => nudge(-1)}
          disabled={value <= min}
          className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center cursor-pointer transition-colors hover:opacity-85 disabled:opacity-35 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-primary)',
          }}
          aria-label={`减少${label}`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div
          className="flex-1 h-9 rounded-xl flex items-center px-2.5 gap-1 min-w-0 focus-within:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            // subtle accent ring on focus
            ['--tw-ring-color' as string]: 'var(--accent)',
          }}
        >
          <input
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            max={max}
            value={draft}
            aria-label={label}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              if (raw.trim() === '' || raw.trim() === '-') return;
              const num = Number(raw);
              if (Number.isFinite(num) && num >= min && num <= max) {
                onChange(num);
              }
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="w-full bg-transparent text-sm font-semibold tabular-nums text-center outline-none min-w-0"
          />
          {unit && (
            <span className="text-[11px] font-medium shrink-0" style={{ color: 'var(--text-muted)' }}>
              {unit}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => nudge(1)}
          disabled={value >= max}
          className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center cursor-pointer transition-colors hover:opacity-85 disabled:opacity-35 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-primary)',
          }}
          aria-label={`增加${label}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
