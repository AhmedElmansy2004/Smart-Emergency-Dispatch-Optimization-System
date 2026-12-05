DELIMITER //

CREATE TRIGGER update_operator_history
AFTER UPDATE
ON operator
FOR EACH ROW
BEGIN

    IF OLD.status <> NEW.status THEN
        -- 1. close an old row
        UPDATE operator_history
        SET end_at = NOW(3)
        WHERE operator_id = OLD.operator_id
            AND end_at = '9999-12-31 23:59:59.999';


        -- 2. create a new row
        IF NEW.status IN ('AVAILABLE', 'BUSY') THEN
            INSERT INTO operator_history (operator_id, start_at, end_at, status)
            VALUES(NEW.operator_id, NOW(3), '9999-12-31 23:59:59.999', NEW.status);
        END IF;

    END IF;

END //

DELIMITER ;