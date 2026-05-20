/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SimConfig {
  vehicleCount: number;
  trackRadius: number;
  targetSpeed: number;      // v0 (m/s equivalent)
  safeTimeHeadway: number;  // T (seconds)
  maxAcceleration: number;  // a_max (m/s^2 equivalent)
  comfortableBraking: number; // b (m/s^2 equivalent)
  minimumGap: number;       // s0 (meters equivalent)
  carLength: number;        // Physical length of each car
  autoPerturbation?: boolean; // Continuous perturbation generator
}

export interface SimStats {
  averageSpeed: number;
  speedStdDev: number;
  trafficStatus: 'Free Flow' | 'Slowing' | 'Congested' | 'Stop-And-Go';
  maxSpeedReached: number;
  minSpeedReached: number;
  jamSeverity: number;      // Percentage of cars near-stopped (e.g. speed < 3 m/s)
}
