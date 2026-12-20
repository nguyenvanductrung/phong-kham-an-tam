package vn.phongkham.identity.admin;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.phongkham.common.ApiException;
import vn.phongkham.identity.persistence.UserAdminDao;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class UserAdminServiceImplTest {
    @Test void refusesMixedPatientAndStaffRolesBeforeWritingAccount() {
        UserAdminDao dao = mock(UserAdminDao.class);
        PasswordEncoder passwords = mock(PasswordEncoder.class);
        var service = new UserAdminServiceImpl(dao, passwords);
        var request = new UserAdminModels.CreateUserRequest("person@example.test", "Test Person", "a-long-test-password", List.of("PATIENT", "DOCTOR"));

        ApiException error = assertThrows(ApiException.class,
                () -> service.create(request, UUID.randomUUID(), Set.of("CLINIC_MANAGER"), "test-request"));

        assertEquals("INCOMPATIBLE_ROLE_COMBINATION", error.errorCode());
        verifyNoInteractions(dao, passwords);
    }

    @Test void refusesDuplicateRolesInsteadOfSilentlyCollapsingThem() {
        UserAdminDao dao = mock(UserAdminDao.class);
        var service = new UserAdminServiceImpl(dao, mock(PasswordEncoder.class));
        var request = new UserAdminModels.CreateUserRequest("person@example.test", "Test Person", "a-long-test-password", List.of("DOCTOR", "DOCTOR"));

        ApiException error = assertThrows(ApiException.class,
                () -> service.create(request, UUID.randomUUID(), Set.of("CLINIC_MANAGER"), "test-request"));

        assertEquals("INVALID_ROLE_ASSIGNMENT", error.errorCode());
        verifyNoInteractions(dao);
    }

    @Test void refusesChangingPatientAccountIntoStaffAccount() {
        UserAdminDao dao = mock(UserAdminDao.class);
        UUID accountId = UUID.randomUUID();
        when(dao.lockUser(accountId)).thenReturn(List.of(accountId));
        when(dao.findUser(accountId)).thenReturn(List.of(new UserAdminModels.UserResponse(
                accountId.toString(), "patient@example.test", "Test Patient", "ACTIVE", List.of("PATIENT"), Instant.EPOCH)));
        var service = new UserAdminServiceImpl(dao, mock(PasswordEncoder.class));

        ApiException error = assertThrows(ApiException.class,
                () -> service.updateRoles(accountId, new UserAdminModels.RolesRequest(List.of("DOCTOR")),
                        UUID.randomUUID(), Set.of("CLINIC_MANAGER"), "test-request"));

        assertEquals("ACCOUNT_GROUP_CHANGE_REQUIRES_NEW_ACCOUNT", error.errorCode());
        verify(dao, never()).deleteUserRoles(accountId);
    }

    @Test void repairsOnlyTheReviewedMixedRoleSetAndRevokesRefreshTokens() {
        UserAdminDao dao = mock(UserAdminDao.class);
        UUID accountId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        var mixed = new UserAdminModels.UserResponse(accountId.toString(), "staff@example.test", "Test Staff", "ACTIVE",
                List.of("PATIENT", "DOCTOR", "CLINIC_MANAGER"), Instant.EPOCH);
        var staff = new UserAdminModels.UserResponse(accountId.toString(), "staff@example.test", "Test Staff", "ACTIVE",
                List.of("CLINIC_MANAGER", "DOCTOR"), Instant.EPOCH);
        when(dao.lockUser(accountId)).thenReturn(List.of(accountId));
        when(dao.findUser(accountId)).thenReturn(List.of(mixed), List.of(staff));
        var service = new UserAdminServiceImpl(dao, mock(PasswordEncoder.class));

        var result = service.remediateMixedPatientRoles(accountId,
                new UserAdminModels.PatientRoleRemediationRequest(
                        List.of("PATIENT", "DOCTOR", "CLINIC_MANAGER"), List.of("DOCTOR", "CLINIC_MANAGER")),
                actorId, Set.of("SUPER_ADMIN"), "test-request");

        assertEquals(staff.roles(), result.roles());
        verify(dao).deleteUserRoles(accountId);
        verify(dao).revokeUserTokens(accountId);
        verify(dao).insertAudit(eq(actorId), anyString(), eq("MIXED_PATIENT_ACCOUNT_REMEDIATED"), eq(accountId),
                eq("test-request"), contains("previousRoles"));
    }

    @Test void doesNotRemediateWhenTheCurrentRolesDifferFromTheApprovedMapping() {
        UserAdminDao dao = mock(UserAdminDao.class);
        UUID accountId = UUID.randomUUID();
        when(dao.lockUser(accountId)).thenReturn(List.of(accountId));
        when(dao.findUser(accountId)).thenReturn(List.of(new UserAdminModels.UserResponse(
                accountId.toString(), "staff@example.test", "Test Staff", "ACTIVE", List.of("PATIENT", "DOCTOR"), Instant.EPOCH)));
        var service = new UserAdminServiceImpl(dao, mock(PasswordEncoder.class));

        ApiException error = assertThrows(ApiException.class, () -> service.remediateMixedPatientRoles(accountId,
                new UserAdminModels.PatientRoleRemediationRequest(
                        List.of("PATIENT", "DOCTOR", "CLINIC_MANAGER"), List.of("DOCTOR", "CLINIC_MANAGER")),
                UUID.randomUUID(), Set.of("SUPER_ADMIN"), "test-request"));

        assertEquals("ACCOUNT_ROLES_CHANGED", error.errorCode());
        verify(dao, never()).deleteUserRoles(accountId);
        verify(dao, never()).revokeUserTokens(accountId);
    }

    @Test void onlySuperAdminCanRunLegacyRoleRemediation() {
        UserAdminDao dao = mock(UserAdminDao.class);
        var service = new UserAdminServiceImpl(dao, mock(PasswordEncoder.class));

        ApiException error = assertThrows(ApiException.class, () -> service.remediateMixedPatientRoles(UUID.randomUUID(),
                new UserAdminModels.PatientRoleRemediationRequest(List.of("PATIENT", "DOCTOR"), List.of("DOCTOR")),
                UUID.randomUUID(), Set.of("CLINIC_MANAGER"), "test-request"));

        assertEquals("FORBIDDEN", error.errorCode());
        verifyNoInteractions(dao);
    }
}
