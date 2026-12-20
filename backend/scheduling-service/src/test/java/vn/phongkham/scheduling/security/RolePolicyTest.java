package vn.phongkham.scheduling.security;

import org.junit.jupiter.api.Test;
import vn.phongkham.common.RolePolicy;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RolePolicyTest {
    @Test void permitsPatientOnlyAndStaffRoleCombinations(){
        assertTrue(RolePolicy.isValid(List.of("PATIENT")));
        assertTrue(RolePolicy.isValid(Set.of("DOCTOR")));
        assertTrue(RolePolicy.isValid(Set.of("DOCTOR","CLINIC_MANAGER")));
        assertTrue(RolePolicy.isValid(Set.of("DOCTOR","RECEPTIONIST")));
        assertTrue(RolePolicy.isPatientAccount(List.of("PATIENT")));
    }

    @Test void rejectsMixedEmptyUnknownAndDuplicateRoleSets(){
        assertFalse(RolePolicy.isValid(Set.of("PATIENT","DOCTOR")));
        assertFalse(RolePolicy.isValid(Set.of()));
        assertFalse(RolePolicy.isValid(Set.of("DOCTOR","UNKNOWN")));
        assertFalse(RolePolicy.isValid(List.of("DOCTOR","DOCTOR")));
        assertFalse(RolePolicy.isPatientAccount(Set.of("PATIENT","DOCTOR")));
    }
}
