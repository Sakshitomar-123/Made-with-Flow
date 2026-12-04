/**
 * Central color palette used for node accents, edge strokes, arrow markers
 * and the inspector colour picker.
 */
export interface ColorOption {
  id: string;
  name: string;
  hex: string;
}

export const NODE_COLORS: ColorOption[] = [
  { id: 'blue', name: 'Blue', hex: '#3b82f6' },
  { id: 'violet', name: 'Violet', hex: '#8b5cf6' },
  { id: 'emerald', name: 'Emerald', hex: '#10b981' },
  { id: 'amber', name: 'Amber', hex: '#f59e0b' },
  { id: 'rose', name: 'Rose', hex: '#f43f5e' },
  { id: 'cyan', name: 'Cyan', hex: '#06b6d4' },
  { id: 'orange', name: 'Orange', hex: '#f97316' },
  { id: 'pink', name: 'Pink', hex: '#ec4899' },
  { id: 'lime', name: 'Lime', hex: '#84cc16' },
  { id: 'slate', name: 'Slate', hex: '#64748b' },
];

export const DEFAULT_COLOR = '#3b82f6';

export function colorHex(idOrHex: string): string {
  const found = NODE_COLORS.find((c) => c.id === idOrHex);
  if (found) return found.hex;
  if (/^#[0-9a-fA-F]{6}$/.test(idOrHex)) return idOrHex;
  return DEFAULT_COLOR;
}

/** SVG marker ids are defined once in the canvas <defs> (see Canvas.tsx). */
export function markerIdFor(hex: string): string {
  const found = NODE_COLORS.find((c) => c.hex.toLowerCase() === (hex || '').toLowerCase());
  return `arrow-${found ? found.id : 'default'}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = colorHex(hex).replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
