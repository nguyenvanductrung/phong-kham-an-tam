ALTER TABLE prescription_items ADD CONSTRAINT uq_prescription_items_id_parent UNIQUE (id, prescription_id);

CREATE TABLE prescription_item_order (
  item_id UUID PRIMARY KEY,
  prescription_id UUID NOT NULL,
  sequence_no INTEGER NOT NULL CHECK (sequence_no > 0),
  CONSTRAINT uq_prescription_item_order_sequence UNIQUE (prescription_id, sequence_no),
  CONSTRAINT fk_prescription_item_order_item FOREIGN KEY (item_id, prescription_id)
    REFERENCES prescription_items(id, prescription_id)
);

INSERT INTO prescription_item_order(item_id, prescription_id, sequence_no)
SELECT id, prescription_id,
       row_number() OVER (PARTITION BY prescription_id ORDER BY id)::integer
FROM prescription_items;

CREATE FUNCTION require_draft_prescription_order_parent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent_status TEXT;
BEGIN
  IF TG_OP='UPDATE' OR TG_OP='DELETE' THEN
    SELECT status INTO parent_status FROM prescriptions WHERE id=OLD.prescription_id;
    IF parent_status IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'Issued prescription order is immutable' USING ERRCODE='55000'; END IF;
  END IF;
  IF TG_OP='INSERT' OR TG_OP='UPDATE' THEN
    SELECT status INTO parent_status FROM prescriptions WHERE id=NEW.prescription_id;
    IF parent_status IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'Prescription order can only change before issue' USING ERRCODE='55000'; END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END $$;

CREATE TRIGGER trg_prescription_item_order_draft
  BEFORE INSERT OR UPDATE OR DELETE ON prescription_item_order
  FOR EACH ROW EXECUTE FUNCTION require_draft_prescription_order_parent();
