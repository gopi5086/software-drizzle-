import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';

interface DateInputProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  required?: boolean;
  className?: string;
  placeholder?: string;
  min?: string;
}

export const formatDisplayDateDDMMYYYY = (isoDate?: string): string => {
  if (!isoDate) return '--';
  const trimmed = isoDate.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return isoDate;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const toIsoDate = (display: string): string | null => {
  const match = display.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
};

const formatDigitsWithSlashes = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

const DateInput: React.FC<DateInputProps> = ({
  value,
  onChange,
  required = false,
  className = '',
  placeholder = 'DD/MM/YYYY',
  min,
}) => {
  const [text, setText] = useState<string>(() => (value ? formatDisplayDateDDMMYYYY(value) : ''));
  const textInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!value) {
      setText((prev) => (prev && toIsoDate(prev) === null ? prev : ''));
      return;
    }
    const formatted = formatDisplayDateDDMMYYYY(value);
    setText(formatted);
    if (textInputRef.current) {
      textInputRef.current.setCustomValidity('');
    }
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow clearing completely
    if (!raw.trim()) {
      setText('');
      if (textInputRef.current) textInputRef.current.setCustomValidity('');
      onChange('');
      return;
    }

    // If user backspaced right after a slash, remove the preceding digit cleanly
    let formatted = formatDigitsWithSlashes(raw);
    if (raw.length < text.length && text.endsWith('/') && raw === text.slice(0, -1)) {
      const digits = raw.replace(/\D/g, '').slice(0, -1);
      formatted = formatDigitsWithSlashes(digits);
    }

    setText(formatted);

    if (formatted.length === 10) {
      const iso = toIsoDate(formatted);
      if (iso) {
        if (textInputRef.current) textInputRef.current.setCustomValidity('');
        onChange(iso);
      } else {
        if (textInputRef.current) {
          textInputRef.current.setCustomValidity('Please enter a valid date in DD/MM/YYYY format.');
        }
      }
    } else {
      if (textInputRef.current) {
        textInputRef.current.setCustomValidity('Please enter date in DD/MM/YYYY format.');
      }
      if (value) onChange('');
    }
  };

  const handleBlur = () => {
    if (!text) {
      if (textInputRef.current) textInputRef.current.setCustomValidity('');
      return;
    }
    const iso = toIsoDate(text);
    if (!iso && textInputRef.current) {
      textInputRef.current.setCustomValidity('Please enter a valid date in DD/MM/YYYY format.');
    }
  };

  const openNativePicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    try {
      if (typeof (picker as any).showPicker === 'function') {
        (picker as any).showPicker();
      } else {
        picker.focus();
        picker.click();
      }
    } catch {
      picker.focus();
      picker.click();
    }
  };

  return (
    <div className="relative flex items-center">
      <input
        ref={textInputRef}
        type="text"
        inputMode="numeric"
        required={required}
        placeholder={placeholder}
        maxLength={10}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={openNativePicker}
        aria-label="Open calendar"
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-gray-800 rounded-lg transition-colors"
      >
        <Calendar className="w-4 h-4" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        value={value || ''}
        onChange={(e) => {
          const iso = e.target.value;
          if (textInputRef.current) textInputRef.current.setCustomValidity('');
          setText(iso ? formatDisplayDateDDMMYYYY(iso) : '');
          onChange(iso);
        }}
        className="sr-only pointer-events-none"
      />
    </div>
  );
};

export default DateInput;
