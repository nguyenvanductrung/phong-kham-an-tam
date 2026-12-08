package vn.phongkham.common;

import java.util.Collection;
import java.util.Set;

/** Shared role-set rules enforced when accounts are written and when access tokens are accepted. */
public final class RolePolicy {
    public static final Set<String> PATIENT_ROLES = Set.of("PATIENT");
    public static final Set<String> STAFF_ROLES = Set.of("SUPER_ADMIN", "CLINIC_MANAGER", "DOCTOR", "RECEPTIONIST", "ASSISTANT");
    public static final Set<String> ALL_ROLES;
    static {
        var roles = new java.util.HashSet<>(STAFF_ROLES);
        roles.addAll(PATIENT_ROLES);
        ALL_ROLES = Set.copyOf(roles);
    }

    private RolePolicy() {}

    public static boolean isValid(Collection<String> roles) {
        if (roles == null || roles.isEmpty() || roles.stream().anyMatch(role -> role == null || !ALL_ROLES.contains(role))) return false;
        if (new java.util.HashSet<>(roles).size() != roles.size()) return false;
        boolean patient = roles.contains("PATIENT");
        return patient ? roles.size() == 1 : roles.stream().allMatch(STAFF_ROLES::contains);
    }

    public static boolean isPatientAccount(Collection<String> roles) {
        return roles != null && roles.size() == 1 && roles.contains("PATIENT");
    }
}
