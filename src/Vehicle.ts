/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { SimConfig } from './types';

export class Vehicle {
  public id: number;
  public position: number; // Linear distance along the track, x in [0, L)
  public speed: number;    // Linear speed (v >= 0)
  public acceleration: number = 0;
  public baseColor: THREE.Color;
  public isPerturbed: boolean = false;
  private perturbationTimer: number = 0;

  constructor(id: number, initialPosition: number, initialSpeed: number, colorHex: string) {
    this.id = id;
    this.position = initialPosition;
    this.speed = initialSpeed;
    this.baseColor = new THREE.Color(colorHex);
  }

  /**
   * Triggers a sudden 50% deceleration perturbation on this vehicle.
   */
  public triggerPerturbation(): void {
    this.speed = this.speed * 0.5;
    this.isPerturbed = true;
    this.perturbationTimer = 3.0; // Flash for 3 seconds of simulation time
  }

  /**
   * Computes IDM physics and returns updated temporary state.
   * Rings wrapping is handled by the Simulation coordinator.
   */
  public calculateUpdate(
    frontVehicle: Vehicle,
    trackLength: number,
    config: SimConfig,
    dt: number
  ): { nextPos: number; nextSpeed: number; acc: number } {
    const { targetSpeed, safeTimeHeadway, maxAcceleration, comfortableBraking, minimumGap, carLength } = config;

    // 1. Calculate bumper-to-bumper gap (s)
    let s = frontVehicle.position - this.position;
    if (s < 0) {
      s += trackLength; // Account for circular track wrap-around
    }
    s -= carLength; // Distance between front bumper and rear bumper

    // Defend against negative or extremely close distances to avoid inf/NaN errors
    s = Math.max(0.1, s);

    // 2. Calculate speed difference (delta v)
    // deltaV > 0 means we are approaching the front vehicle (we are faster)
    const deltaV = this.speed - frontVehicle.speed;

    // 3. Compute the Intelligent Driver Model (IDM) desired safety gap
    const speedTerm = this.speed * safeTimeHeadway;
    const brakingTerm = (this.speed * deltaV) / (2 * Math.sqrt(maxAcceleration * comfortableBraking));
    
    let sStar = minimumGap + speedTerm + brakingTerm;
    // Keep safety distance at least as large as the minimum gap s0
    sStar = Math.max(minimumGap, sStar);

    // 4. Compute IDM acceleration
    // a = a_max * [ 1 - (v/v0)^4 - (s*/s)^2 ]
    let acc = maxAcceleration * (1 - Math.pow(this.speed / targetSpeed, 4) - Math.pow(sStar / s, 2));

    // Heavy deceleration cap to maintain numerical stability during extreme conditions
    const MaxComfortableDecelLimit = -24; 
    acc = Math.max(MaxComfortableDecelLimit, Math.min(maxAcceleration, acc));

    // 5. Update Timer for perturbation
    if (this.isPerturbed) {
      this.perturbationTimer -= dt;
      if (this.perturbationTimer <= 0) {
        this.isPerturbed = false;
      }
    }

    // 6. Integrate speed & position (Euler Integration)
    let nextSpeed = this.speed + acc * dt;
    if (nextSpeed < 0) {
      nextSpeed = 0; // Cars cannot go backwards
    }
    nextSpeed = Math.min(nextSpeed, targetSpeed * 1.5); // Gracefully cap speed overshoot

    let nextPos = (this.position + nextSpeed * dt) % trackLength;
    if (nextPos < 0) {
      nextPos += trackLength;
    }

    return {
      nextPos,
      nextSpeed,
      acc
    };
  }

  /**
   * Updates vehicle's final state post IDM calculation step.
   */
  public applyUpdate(nextPos: number, nextSpeed: number, acc: number): void {
    this.position = nextPos;
    this.speed = nextSpeed;
    this.acceleration = acc;
  }

  /**
   * Helper to fetch color based on current speed relative to target speed.
   * Red = fully stopped. Orange/Yellow = intermediate slowdown. Green = free-flow target speed.
   */
  public getDynamicColor(targetSpeed: number): THREE.Color {
    if (this.isPerturbed) {
      // Flash bright cyan or purple to easily identify the active perturbation source!
      return new THREE.Color('#e01b24').multiplyScalar(1.5).add(new THREE.Color('#3584e4').multiplyScalar(0.3));
    }

    const ratio = Math.min(1.0, this.speed / targetSpeed);
    const color = new THREE.Color();

    if (ratio < 0.4) {
      // Stopped/Very slow: Interpolate between Dark Crimson and Orange
      const t = ratio / 0.4;
      color.lerpColors(new THREE.Color('#ef4444'), new THREE.Color('#f97316'), t);
    } else if (ratio < 0.8) {
      // Mid speed slowdown: Orange to Golden Yellow
      const t = (ratio - 0.4) / 0.4;
      color.lerpColors(new THREE.Color('#f97316'), new THREE.Color('#eab308'), t);
    } else {
      // Free flow speed: Golden Yellow to Emerald Green
      const t = (ratio - 0.8) / 0.2;
      color.lerpColors(new THREE.Color('#eab308'), new THREE.Color('#10b981'), t);
    }

    return color;
  }
}
