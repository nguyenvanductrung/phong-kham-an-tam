package vn.phongkham.patient.application;

import org.junit.jupiter.api.Test;
import vn.phongkham.patient.api.PatientModels;
import vn.phongkham.patient.persistence.PatientDao;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class PatientServiceLinkTransferTest {
    @Test void transfersOnlyTheExpectedCurrentLinkAndAuditsBothAccountIds() {
        PatientDao dao = mock(PatientDao.class);
        UUID patientId = UUID.randomUUID();
        UUID oldUserId = UUID.randomUUID();
        UUID newUserId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        when(dao.lock(patientId)).thenReturn(Optional.of(patient(patientId)));
        when(dao.findLinkedAccount(patientId)).thenReturn(Optional.of(oldUserId));
        when(dao.transferAccountLink(patientId, oldUserId, newUserId, actorId)).thenReturn(1);
        var service = new PatientServiceImpl(dao, mock(PatientLifecycleClient.class));

        PatientModels.AccountLink result = service.transferAccountLink(patientId, oldUserId, newUserId, actorId, "request-id");

        assertEquals(new PatientModels.AccountLink(true, newUserId), result);
        verify(dao).audit(eq(actorId), eq("PATIENT_ACCOUNT_LINK_TRANSFERRED"), eq(patientId), eq("request-id"),
                argThat(metadata -> metadata.contains(oldUserId.toString()) && metadata.contains(newUserId.toString())));
    }

    @Test void allowsSafeRetryAfterTheLinkWasAlreadyTransferred() {
        PatientDao dao = mock(PatientDao.class);
        UUID patientId = UUID.randomUUID();
        UUID newUserId = UUID.randomUUID();
        when(dao.lock(patientId)).thenReturn(Optional.of(patient(patientId)));
        when(dao.findLinkedAccount(patientId)).thenReturn(Optional.of(newUserId));
        var service = new PatientServiceImpl(dao, mock(PatientLifecycleClient.class));

        assertEquals(new PatientModels.AccountLink(true, newUserId),
                service.transferAccountLink(patientId, UUID.randomUUID(), newUserId, UUID.randomUUID(), "request-id"));
        verify(dao, never()).transferAccountLink(any(), any(), any(), any());
        verify(dao, never()).audit(any(), anyString(), any(), anyString(), anyString());
    }

    @Test void rejectsAChangedLinkInsteadOfOverwritingIt() {
        PatientDao dao = mock(PatientDao.class);
        UUID patientId = UUID.randomUUID();
        when(dao.lock(patientId)).thenReturn(Optional.of(patient(patientId)));
        when(dao.findLinkedAccount(patientId)).thenReturn(Optional.of(UUID.randomUUID()));
        var service = new PatientServiceImpl(dao, mock(PatientLifecycleClient.class));

        var error = assertThrows(vn.phongkham.common.ApiException.class, () ->
                service.transferAccountLink(patientId, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "request-id"));

        assertEquals("PATIENT_ACCOUNT_LINK_CHANGED", error.errorCode());
        verify(dao, never()).transferAccountLink(any(), any(), any(), any());
    }

    private static PatientModels.PatientSummary patient(UUID id) {
        return new PatientModels.PatientSummary(id,"BN-TEST","Test Patient","0900000000",null,null,null,null,null,null,Instant.EPOCH,null);
    }
}
