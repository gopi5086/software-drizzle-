import React, { useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';

interface TimePickerInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  allowClear?: boolean;
}

const AM_HOURS = [
  ['00', '01', '02', '03', '04', '05'],
  ['06', '07', '08', '09', '10', '11'],
];

const PM_HOURS = [
  ['12', '13', '14', '15', '16', '17'],
  ['18', '19', '20', '21', '22', '23'],
];

const MINUTES = [
  ['00', '05', '10'],
  ['15', '20', '25'],
  ['30', '35', '40'],
  ['45', '50', '55'],
];

const parseHourMinute = (raw: string): { hour: string | null; minute: string | null } => {
  if (!raw) return { hour: null, minute: null };
  const s = raw.trim().toUpperCase();

  // Match e.g. "12:00", "09:30", "6:00 AM", "11:00 A.M", "02:15 P.M", "12:00 NOON"
  const m = s.match(/^(\d{1,2})\s*:\s*(\d{2})(?:\s*(AM|A\.M\.?|PM|P\.M\.?|NOON))?/);
  if (!m) return { hour: null, minute: null };

  let h = parseInt(m[1], 10);
  const min = m[2];
  const suffix = m[3] || '';

  if (suffix.startsWith('P') && h < 12) {
    h += 12;
  } else if (suffix.startsWith('A') && h === 12) {
    h = 0;
  }

  if (h < 0 || h > 23) return { hour: null, minute: null };
  return {
    hour: String(h).padStart(2, '0'),
    minute: min,
  };
};

const TimePickerInput: React.FC<TimePickerInputProps> = ({
  value,
  onChange,
  placeholder = '12:00',
  className = '',
  allowClear = false,
}) => {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [pickedMinuteFirst, setPickedMinuteFirst] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { hour: selectedHour, minute: selectedMinute } = parseHourMinute(value);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleOpen = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // Popover is ~460px wide; if it would overflow viewport right, align right edge
      setAlignRight(rect.left + 470 > window.innerWidth);
    }
    setPickedMinuteFirst(false);
    setOpen(true);
  };

  const handleSelectHour = (h: string) => {
    const min = selectedMinute ?? '00';
    onChange(`${h}:${min}`);
    if (pickedMinuteFirst) {
      setPickedMinuteFirst(false);
      setOpen(false);
    }
  };

  const handleSelectMinute = (min: string) => {
    const hadHour = selectedHour !== null;
    const h = selectedHour ?? '12';
    onChange(`${h}:${min}`);
    if (hadHour) {
      setPickedMinuteFirst(false);
      setOpen(false);
    } else {
      setPickedMinuteFirst(true);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onFocus={handleOpen}
          onClick={handleOpen}
          onChange={e => onChange(e.target.value)}
          className={`${className} ${allowClear && value ? 'pr-16' : 'pr-11'}`}
        />
        {allowClear && value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
            aria-label="Clear time"
            className="absolute right-9 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 rounded-md transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : handleOpen())}
          aria-label="Select time"
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-blue-600 rounded-lg transition-colors"
        >
          <Clock className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div
          className={`absolute top-full mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-2xl p-3 w-max max-w-[92vw] overflow-x-auto ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex flex-col sm:flex-row gap-3">
            {/* ── HOUR PANEL ── */}
            <div className="min-w-[270px]">
              <div className="bg-blue-600 text-white text-xs font-bold text-center py-1.5 rounded-sm mb-2">
                Hour
              </div>

              {/* AM */}
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold text-gray-600 w-6 shrink-0">AM</span>
                <div className="grid grid-cols-6 gap-1 flex-1">
                  {AM_HOURS.flat().map(h => {
                    const active = selectedHour === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHour(h)}
                        className={`py-1.5 px-2 text-xs font-bold rounded border transition-colors ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-blue-50 hover:border-blue-300'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PM */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-gray-600 w-6 shrink-0">PM</span>
                <div className="grid grid-cols-6 gap-1 flex-1">
                  {PM_HOURS.flat().map(h => {
                    const active = selectedHour === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHour(h)}
                        className={`py-1.5 px-2 text-xs font-bold rounded border transition-colors ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-blue-50 hover:border-blue-300'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ── MINUTE PANEL ── */}
            <div className="min-w-[140px]">
              <div className="bg-blue-600 text-white text-xs font-bold text-center py-1.5 rounded-sm mb-2">
                Minute
              </div>
              <div className="grid grid-cols-3 gap-1">
                {MINUTES.flat().map(min => {
                  const active = selectedMinute === min;
                  return (
                    <button
                      key={min}
                      type="button"
                      onClick={() => handleSelectMinute(min)}
                      className={`py-1.5 px-2.5 text-xs font-bold rounded border transition-colors ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-blue-50 hover:border-blue-300'
                      }`}
                    >
                      {min}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimePickerInput;
