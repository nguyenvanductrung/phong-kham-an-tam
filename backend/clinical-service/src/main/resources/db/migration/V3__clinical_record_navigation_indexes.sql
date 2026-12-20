CREATE INDEX idx_clinical_records_doctor_visit_id
  ON clinical_records(doctor_id, visit_at DESC, id DESC);

CREATE INDEX idx_clinical_records_appointment_doctor
  ON clinical_records(appointment_id, doctor_id, patient_id, created_at, id);

CREATE INDEX idx_clinical_records_doctor_record_number
  ON clinical_records(doctor_id, record_number);
