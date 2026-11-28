import { roleNames, roles } from "../../../src/permissions";
import type { RoleName } from "../../../src/permissions";

// Use the backend's permission chart instead of making a second copy.
// The backend still checks permissions for every request.

// Check whether the user has a recognized role.
const knownRoles: readonly string[] = roleNames;

export function hasRole(role: string | undefined): boolean {
  return role !== undefined && knownRoles.includes(role);
}

// Check whether a role has a specific permission.
export function can(role: string | undefined, permission: string): boolean {
  if (role === undefined || !knownRoles.includes(role)) return false;

  const [resource, action] = permission.split(":");
  return roles[role as RoleName].authorize({ [resource]: [action] }).success;
}
