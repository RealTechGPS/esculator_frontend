import { useMemo, useState } from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/modules/shared/utils/cn';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function parseLocalDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  clearable?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  label,
  placeholder = 'Select date',
  ariaLabel,
  clearable = false,
  disabled = false,
  min,
  max,
  className,
}: DatePickerProps) {
  const selectedDate = useMemo(() => parseLocalDate(value), [value]);
  const minDate = useMemo(() => (min ? parseLocalDate(min) : null), [min]);
  const maxDate = useMemo(() => (max ? parseLocalDate(max) : null), [max]);
  const [open, setOpen] = useState(false);
  const [today] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate ?? today);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setViewMonth(selectedDate ?? today);
    }
  };

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 0 });
    const result: Date[] = [];
    let cursor = start;
    while (cursor <= end || result.length < 42) {
      result.push(cursor);
      cursor = addDays(cursor, 1);
      if (result.length >= 42 && cursor > end) break;
    }
    return result;
  }, [viewMonth]);

  const isDateDisabled = (date: Date) => {
    if (minDate && date < minDate) return true;
    if (maxDate && date > maxDate) return true;
    return false;
  };

  const selectDay = (date: Date) => {
    if (isDateDisabled(date)) return;
    onChange(format(date, 'yyyy-MM-dd'));
    setOpen(false);
  };

  const todayDisabled = isDateDisabled(today);

  return (
    <div
      className={cn(
        'group flex h-11 min-w-0 items-center rounded-[8px] border border-[#CBD5E1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-400',
        open && 'border-[#123B32] ring-2 ring-[#123B32]/20 hover:border-[#123B32]',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
    >
      <DropdownMenuPrimitive.Root open={open} onOpenChange={handleOpenChange}>
        <DropdownMenuPrimitive.Trigger asChild disabled={disabled}>
          <button
            type="button"
            aria-label={ariaLabel || label || placeholder}
            className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-[8px] px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/25 cursor-pointer disabled:cursor-not-allowed"
          >
            <Calendar
              className={cn(
                'h-4 w-4 shrink-0 transition-colors',
                open ? 'text-[#123B32]' : 'text-slate-400 group-hover:text-slate-500'
              )}
            />
            {label && (
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {label}
              </span>
            )}
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-[14px] font-medium tabular-nums',
                selectedDate ? 'text-slate-900' : 'text-slate-400'
              )}
            >
              {selectedDate ? format(selectedDate, 'dd MMM yyyy') : placeholder}
            </span>
          </button>
        </DropdownMenuPrimitive.Trigger>

        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[280px] rounded-[12px] border border-[#E2E8F0] bg-white p-3 shadow-lg focus:outline-none data-[state=open]:animate-dropdown-in data-[state=closed]:animate-dropdown-out"
          >
            {/* Month Header */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewMonth((prev) => subMonths(prev, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-600 transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-[14px] font-bold tracking-tight text-slate-900">
                {format(viewMonth, 'MMMM yyyy')}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-600 transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Row */}
            <div className="mb-1 grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <span
                  key={day}
                  className="py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {days.map((date) => {
                const inMonth = isSameMonth(date, viewMonth);
                const isSelected = Boolean(selectedDate && isSameDay(date, selectedDate));
                const isToday = isSameDay(date, today);
                const dayDisabled = isDateDisabled(date);

                return (
                  <button
                    key={format(date, 'yyyy-MM-dd')}
                    type="button"
                    disabled={dayDisabled}
                    onClick={() => selectDay(date)}
                    className={cn(
                      'flex h-8 w-full items-center justify-center rounded-[7px] text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 cursor-pointer',
                      isSelected
                        ? 'bg-[#123B32] font-semibold text-white hover:bg-[#0E2F28]'
                        : isToday
                        ? 'bg-emerald-50 font-bold text-[#123B32] ring-1 ring-[#16A36A]/50 hover:bg-emerald-100'
                        : inMonth
                        ? 'text-slate-700 hover:bg-emerald-50 hover:text-[#123B32]'
                        : 'text-slate-300 hover:bg-slate-50 hover:text-slate-500',
                      dayDisabled && 'cursor-not-allowed opacity-35 hover:bg-transparent'
                    )}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Footer Actions */}
            <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2">
              <button
                type="button"
                disabled={todayDisabled}
                onClick={() => selectDay(today)}
                className="rounded-[6px] px-2.5 py-1 text-xs font-semibold text-[#16A36A] transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                Today
              </button>
              {clearable && value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="rounded-[6px] px-2.5 py-1 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>

      {clearable && value && !disabled && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={`Clear ${label ? label.toLowerCase() + ' ' : ''}date`}
          className="mr-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B32]/30 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
