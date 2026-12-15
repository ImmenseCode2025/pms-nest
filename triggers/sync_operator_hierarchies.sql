-- =====================================================================
-- Sync triggers: operator_hierarchies
-- `operator_hierarchies` mein koi bhi insert / update / delete
-- `sync_changes` mein log hota hai -> site servers POST /api/sync/operator-hierarchies sy uthate hain.
--
-- Pehle `sync_changes` table chahiye (migration 20261112160000_sync_changes.js).
-- Dobara chalana safe hai (DROP IF EXISTS).
-- =====================================================================

DROP TRIGGER IF EXISTS trg_operator_hierarchies_sync_insert;
DROP TRIGGER IF EXISTS trg_operator_hierarchies_sync_update;
DROP TRIGGER IF EXISTS trg_operator_hierarchies_sync_delete;

CREATE TRIGGER trg_operator_hierarchies_sync_insert AFTER INSERT ON operator_hierarchies
FOR EACH ROW
  INSERT INTO sync_changes (table_name, record_id, action) VALUES ('operator_hierarchies', NEW.id, 'insert');

CREATE TRIGGER trg_operator_hierarchies_sync_update AFTER UPDATE ON operator_hierarchies
FOR EACH ROW
  INSERT INTO sync_changes (table_name, record_id, action) VALUES ('operator_hierarchies', NEW.id, 'update');

CREATE TRIGGER trg_operator_hierarchies_sync_delete AFTER DELETE ON operator_hierarchies
FOR EACH ROW
  INSERT INTO sync_changes (table_name, record_id, action) VALUES ('operator_hierarchies', OLD.id, 'delete');
