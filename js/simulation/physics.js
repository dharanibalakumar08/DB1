import { CONFIG } from '../core/config.js';

/**
 * Clamps a torque value symmetrically within [-maxTorque, maxTorque].
 */
export function clampTorque(torque, maxTorque = CONFIG.flywheel.maxBackspinTorque) {
  if (typeof torque !== 'number' || !Number.isFinite(torque)) return 0;
  const limit = Math.max(0, Math.abs(maxTorque));
  return Math.max(-limit, Math.min(limit, torque));
}

/**
 * Computes opposing hydrodynamic backspin torque based on current angular velocity.
 * Positive angular velocity produces negative (opposing) backspin torque, and vice versa.
 */
export function computeBackspinTorque(
  angularVelocity,
  maxBackspinTorque = CONFIG.flywheel.maxBackspinTorque,
  maxAngularVelocity = (CONFIG.flywheel.maxRpm * Math.PI * 2) / 60
) {
  if (typeof angularVelocity !== 'number' || Math.abs(angularVelocity) < 0.001) return 0;
  const normalized = Math.max(-1, Math.min(1, angularVelocity / Math.max(0.001, maxAngularVelocity)));
  return -normalized * maxBackspinTorque * 0.45;
}

/**
 * Computes net torque acting on the flywheel, accounting for applied torque,
 * opposing backspin torque, and viscous friction.
 */
export function computeNetTorque({
  appliedTorque = 0,
  backspinTorque = 0,
  angularVelocity = 0,
  friction = CONFIG.flywheel.friction,
} = {}) {
  const frictionTorque = -angularVelocity * friction * 10;
  return appliedTorque + backspinTorque + frictionTorque;
}

/**
 * Computes angular acceleration (rad/s^2) from net torque (N*m) and inertia (kg*m^2).
 */
export function computeAngularAcceleration(netTorque, inertia = CONFIG.flywheel.inertia) {
  const safeInertia = Math.max(0.001, inertia);
  return netTorque / safeInertia;
}
