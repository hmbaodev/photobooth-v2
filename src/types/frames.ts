export interface PhotoSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  bleed?: number;
}

export interface FrameConfig {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  slots: PhotoSlot[];
}
