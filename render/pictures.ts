// What is in each picture. Sizes are css px; the files have twice as many.
import type { FORM } from 'site/lib/gfx/home-shaders';

export const LOOP = 10; // seconds until a picture begins again

export interface Shot {
  form: keyof typeof FORM;
  x: number; y: number; r: number;
  tilt?: number; swing?: number; spin?: number;
  play?: number; roll?: number; hollow?: number; along?: number; around?: number;
}
export interface Picture {
  name: string;
  from: number; // the second it begins at
  width: number; height: number; dpr: number;
  pitch: number; // from dot to dot
  glyph: [number, number];
  word?: { text: string; x: number; y: number; w: number; h: number };
  shots(T: number): Shot[];
  write?(x: CanvasRenderingContext2D): void;
}

const wave = (T: number, n = 1, from = 0) => Math.sin((T / LOOP) * Math.PI * 2 * n + from);

/** Small type in the pixel face of the website. */
function label(x: CanvasRenderingContext2D, text: string, at: number, y: number, colour: string, align: CanvasTextAlign = 'left', ground = false) {
  x.font = '400 12px GeistPixel';
  x.letterSpacing = '0.6px';
  x.textAlign = align;
  x.textBaseline = 'middle';
  if (ground) {
    const w = x.measureText(text).width;
    x.fillStyle = '#08090a';
    x.fillRect(align === 'right' ? at - w - 6 : at - 6, y - 11, w + 12, 22);
  }
  x.fillStyle = colour;
  x.fillText(text, at, y);
}

const FIELDS = ['Blockchain', 'AI research', 'Games', 'Hardware'];

export const pictures: Picture[] = [
  {
    name: 'antinomy', from: 4, width: 840, height: 320, dpr: 2, pitch: 4, glyph: [5, 8],
    word: { text: 'ANTINOMY', x: 30, y: 112, w: 780, h: 92 },
    shots: (T) => [{ form: 'cross', x: 420, y: 158, r: 150, tilt: 0.1 * wave(T), roll: 0.77 }],
    write: (x) => label(x, '/ LABS', 810, 226, '#ebecec', 'right', true),
  },
  {
    name: 'practice', from: 1.3, width: 840, height: 270, dpr: 2, pitch: 3, glyph: [5, 8],
    shots: (T) => [
      { form: 'chain', x: 105, y: 118, r: 74, tilt: 0.42, swing: 0.42 + 0.2 * wave(T), along: 660, around: 190 },
      { form: 'mind', x: 315, y: 118, r: 88, tilt: 0.3 + 0.1 * wave(T), swing: (T / LOOP) * Math.PI * 2 },
      { form: 'land', x: 525, y: 124, r: 80, tilt: 0.34, swing: 0.1 * wave(T) },
      { form: 'coil', x: 735, y: 118, r: 96, tilt: 0.6, swing: 0.35 * wave(T) },
    ],
    write: (x) => FIELDS.forEach((f, i) => {
      label(x, `(0${i + 1})`, 210 * i + 22, 244, '#8f9294');
      label(x, f.toUpperCase(), 210 * i + 56, 244, '#ebecec');
    }),
  },
  {
    name: 'emptiness', from: 3, width: 840, height: 320, dpr: 2, pitch: 4, glyph: [5, 8],
    word: { text: 'EMPTINESS', x: 30, y: 116, w: 780, h: 88 },
    shots: (T) => [{ form: 'ring', x: 420, y: 160, r: 118, hollow: 0, tilt: 0.4 * wave(T) - 0.35, swing: 0.62 * wave(T, 1, 0.9), spin: -1.2 + 0.3 * wave(T, 1, 2) }],
  },
];
