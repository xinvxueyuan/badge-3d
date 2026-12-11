export class Badge3D extends HTMLElement {
  readonly ready: boolean;
  readonly view: { yaw: number; pitch: number; distance: number } | null;
  resetView(): void;
  setView(yawDeg?: number, pitchDeg?: number): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "badge-3d": Badge3D;
  }
}
