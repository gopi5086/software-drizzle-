export type GuestTitle = 'Mr.' | 'Ms.';

export const splitGuestNameTitle = (fullName?: string): { title: GuestTitle; name: string } => {
  const raw = (fullName || '').trim();
  const msMatch = raw.match(/^Ms\.?\s+(.*)$/i);
  if (msMatch) {
    return { title: 'Ms.', name: msMatch[1].trim() };
  }
  const mrMatch = raw.match(/^Mr\.?\s+(.*)$/i);
  if (mrMatch) {
    return { title: 'Mr.', name: mrMatch[1].trim() };
  }
  return { title: 'Mr.', name: raw };
};

export const formatGuestNameWithTitle = (title: string, name: string): string => {
  const trimmed = (name || '').trim();
  if (!trimmed) return '';
  if (/^(Mr|Ms)\.?\s+/i.test(trimmed)) return trimmed;
  return `${title} ${trimmed}`.trim();
};

export const normalizeMealPlan = (val?: string | null): string => {
  if (!val || val === 'Breakfast') return 'Breakfast Included';
  return val;
};
