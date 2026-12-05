import type { PhotoSlot } from './frames';

export type PhotoboothMode = 'photo' | 'decorate';

export interface Photo {
  img: HTMLImageElement;
  slotIndex: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Sticker {
  img: HTMLImageElement;
  x: number;
  y: number;
}

export interface Position {
  x: number;
  y: number;
}

export type { PhotoSlot };
