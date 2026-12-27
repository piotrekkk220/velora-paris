export interface View {
  width: number;
  height: number;
  compact: boolean;
  dpr: number;
  reduced: boolean;
  progress: number;
  request: number;
}
export interface Frame {
  ready?: boolean;
  finished?: boolean;
  warmth?: number;
  age?: number;
  opacity?: number;
}
export const drive = {
  reduced: false,
  progress: 0,
  refresh: () => {},
  emit: (() => {}) as (frame: Frame) => void,
};
