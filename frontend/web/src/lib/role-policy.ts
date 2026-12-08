export const PATIENT_ROLE = "PATIENT";
export const STAFF_ROLES = ["SUPER_ADMIN", "CLINIC_MANAGER", "DOCTOR", "RECEPTIONIST", "ASSISTANT"] as const;

export function isValidRoleSet(roles: unknown): roles is string[] {
  if (!Array.isArray(roles) || roles.length === 0 || roles.some((role) => typeof role !== "string")) return false;
  const unique = new Set(roles);
  if (unique.size !== roles.length) return false;
  return unique.has(PATIENT_ROLE) ? unique.size === 1 : roles.every((role) => (STAFF_ROLES as readonly string[]).includes(role));
}

export function sameRoles(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((role) => right.includes(role));
}

export function isPatientAccount(roles: unknown): roles is [typeof PATIENT_ROLE] {
  return Array.isArray(roles) && roles.length === 1 && roles[0] === PATIENT_ROLE;
}
