// The chase views as plain data: no three.js here, so the menu can list them
// without downloading the renderer. The camera itself is in ./chaseCamera.

export interface CameraPreset {
  name: string;
  /** distance behind the car (m) */
  dist: number;
  /** height above ground (m) */
  height: number;
  /** look-at point ahead of the car (m) */
  lookAhead: number;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { name: 'alta 40°', dist: 7, height: 6, lookAhead: 10 },
  { name: 'bassa', dist: 7, height: 2.8, lookAhead: 6 },
  { name: 'cofano', dist: -0.4, height: 1.25, lookAhead: 20 },
];
