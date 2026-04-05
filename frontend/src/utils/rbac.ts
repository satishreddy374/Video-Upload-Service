/**
 * Role-Based Access Control (RBAC) utilities.
 *
 * All permission decisions in the UI go through this module so that
 * role names and hierarchy are defined in exactly one place.
 *
 * Role hierarchy (ascending privilege):
 *   viewer < editor < admin
 */

import type { UserRole } from '../types';

/** Numeric weight for each role — higher = more privilege. */
const ROLE_WEIGHT: Record<UserRole, number> = {
  viewer: 1,
  editor: 2,
  admin:  3,
};

/**
 * Returns the numeric weight of a role.
 * Falls back to 0 (no privilege) if role is undefined / unrecognised —
 * this prevents the UI from accidentally granting access when the auth
 * context hasn't fully loaded yet.
 */
function weight(role: UserRole | null | undefined): number {
  if (!role) return 0;
  return ROLE_WEIGHT[role] ?? 0;
}

/** True when the user's role has at least the privilege of `required`. */
export function hasRole(userRole: UserRole | null | undefined, required: UserRole): boolean {
  return weight(userRole) >= weight(required);
}

/** True for roles that can upload and manage videos. */
export function canUpload(userRole: UserRole | null | undefined): boolean {
  return hasRole(userRole, 'editor');
}

/** True for roles that can access admin-only functionality. */
export function isAdmin(userRole: UserRole | null | undefined): boolean {
  return hasRole(userRole, 'admin');
}
