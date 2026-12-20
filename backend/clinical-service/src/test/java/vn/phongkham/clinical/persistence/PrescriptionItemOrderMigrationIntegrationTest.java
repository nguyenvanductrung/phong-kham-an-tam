package vn.phongkham.clinical.persistence;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker=true)
class PrescriptionItemOrderMigrationIntegrationTest {
    @Container static final PostgreSQLContainer<?> postgres=new PostgreSQLContainer<>("postgres:18.6-alpine");
    static JdbcTemplate jdbc;
    static Flyway flyway;

    @BeforeAll static void prepareLegacySchema(){
        DataSource dataSource=new DriverManagerDataSource(postgres.getJdbcUrl(),postgres.getUsername(),postgres.getPassword());
        jdbc=new JdbcTemplate(dataSource);
        flyway=Flyway.configure().dataSource(dataSource).locations("classpath:db/migration").target(MigrationVersion.fromVersion("3")).load();
        flyway.migrate();
    }

    @Test void backfillsLegacyIssuedItemsInStableOrderWithoutChangingClinicalData(){
        UUID record=UUID.randomUUID(),doctor=UUID.randomUUID(),patient=UUID.randomUUID(),appointment=UUID.randomUUID();
        jdbc.update("INSERT INTO clinical_records(id,record_number,patient_id,appointment_id,doctor_id,visit_at,status,signed_at,signed_by) VALUES (?,?,?,?,?,now(),'SIGNED',now(),?)",
                record,"HS-"+record,patient,appointment,doctor,doctor);
        UUID prescription=UUID.randomUUID();
        jdbc.update("INSERT INTO prescriptions(id,prescription_number,patient_id,record_id,doctor_id,status) VALUES (?,?,?, ?,?,'DRAFT')",
                prescription,"RX-"+prescription,patient,record,doctor);
        UUID first=new UUID(0,1),second=new UUID(0,2);
        insertItem(prescription,second,"Second legacy item");
        insertItem(prescription,first,"First legacy item");
        jdbc.update("UPDATE prescriptions SET status='ISSUED',issued_at=now() WHERE id=?",prescription);

        Flyway.configure().dataSource(jdbc.getDataSource()).locations("classpath:db/migration").load().migrate();

        List<String> ordered=jdbc.query("SELECT i.medication_name FROM prescription_items i JOIN prescription_item_order o ON o.item_id=i.id WHERE i.prescription_id=? ORDER BY o.sequence_no",
                (rs,row)->rs.getString(1),prescription);
        assertEquals(List.of("First legacy item","Second legacy item"),ordered);
        assertEquals("ISSUED",jdbc.queryForObject("SELECT status FROM prescriptions WHERE id=?",String.class,prescription));
        assertSqlState("55000",()->jdbc.update("UPDATE prescription_item_order SET sequence_no=3 WHERE item_id=?",first));
    }

    private void insertItem(UUID prescription,UUID item,String name){
        jdbc.update("INSERT INTO prescription_items(id,prescription_id,medication_name,dosage,route,frequency,duration_days,quantity) VALUES (?,?,?,'500 mg','ORAL','BID',5,'10')",
                item,prescription,name);
    }

    private static void assertSqlState(String expected,org.junit.jupiter.api.function.Executable action){
        var error=assertThrows(org.springframework.dao.DataAccessException.class,action);
        for(Throwable current=error;current!=null;current=current.getCause())if(current instanceof SQLException sql){assertEquals(expected,sql.getSQLState());return;}
        fail("SQL state not found in exception chain");
    }
}
