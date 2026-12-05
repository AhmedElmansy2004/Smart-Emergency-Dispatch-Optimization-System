
USE simplex;

-- ===== PART 1: CHECK CONSTRAINTS =====
-- Simple rules on one row. (If an ALTER fails, fix the bad data first.)

ALTER TABLE machine
    ADD CONSTRAINT chk_machine_values CHECK (price > 0 AND power_kw > 0);

ALTER TABLE unit_sale
    ADD CONSTRAINT chk_sale_price CHECK (sale_price > 0);

ALTER TABLE training_session
    ADD CONSTRAINT chk_session_dates CHECK (end_date >= start_date);

ALTER TABLE loan
    ADD CONSTRAINT chk_loan_dates   CHECK (due_date > start_date),
    ADD CONSTRAINT chk_loan_amounts CHECK (principal_amount > 0 AND interest_rate >= 0);

ALTER TABLE investment
    ADD CONSTRAINT chk_investment_values
    CHECK (amount > 0 AND equity_percent > 0 AND equity_percent <= 100);

ALTER TABLE unit_factory
    ADD CONSTRAINT chk_uf_dates CHECK (date_out IS NULL OR date_out >= date_in);

ALTER TABLE requests
    ADD CONSTRAINT chk_request_dates CHECK (
        (assigned_date IS NULL OR assigned_date >= request_date) AND
        (closed_date   IS NULL OR closed_date   >= request_date)
    );


-- ===== PART 2: SALARY LOG TABLE =====
-- Stores old and new salary every time a salary changes.

CREATE TABLE IF NOT EXISTS employee_salary_log (
    log_id      INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    old_salary  DECIMAL(12,2) NOT NULL,
    new_salary  DECIMAL(12,2) NOT NULL,
    changed_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    changed_by  VARCHAR(100),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);


-- ===== PART 3: TRIGGERS =====

DELIMITER //

-- 1) Do not create a unit of a machine model that is not active
DROP TRIGGER IF EXISTS trg_unit_bi//
CREATE TRIGGER trg_unit_bi
BEFORE INSERT ON physical_unit
FOR EACH ROW
BEGIN
    DECLARE v_active BOOLEAN;
    SELECT is_active INTO v_active FROM machine WHERE machine_id = NEW.machine_id;
    IF v_active = FALSE THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot create units of an inactive machine model';
    END IF;
END//

-- 2) A unit can only be sold if it is in stock
DROP TRIGGER IF EXISTS trg_sale_bi//
CREATE TRIGGER trg_sale_bi
BEFORE INSERT ON unit_sale
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(20);
    SELECT status INTO v_status FROM physical_unit WHERE unit_id = NEW.physical_unit_id;
    IF v_status IS NULL OR v_status <> 'stock' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Unit is not in stock and cannot be sold';
    END IF;
END//

-- 3) After a sale, change the unit status to sold
DROP TRIGGER IF EXISTS trg_sale_ai//
CREATE TRIGGER trg_sale_ai
AFTER INSERT ON unit_sale
FOR EACH ROW
BEGIN
    UPDATE physical_unit SET status = 'sold' WHERE unit_id = NEW.physical_unit_id;
END//

-- 4) New repair request: the customer must own the unit,
--    and the employee must work at the branch
DROP TRIGGER IF EXISTS trg_requests_bi//
CREATE TRIGGER trg_requests_bi
BEFORE INSERT ON requests
FOR EACH ROW
BEGIN
    DECLARE v_cnt INT;

    SELECT COUNT(*) INTO v_cnt FROM unit_sale
    WHERE physical_unit_id = NEW.unit_id AND customer_id = NEW.customer_id;
    IF v_cnt = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'This unit was not sold to this customer';
    END IF;

    IF NEW.employee_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_cnt FROM branch_staff
        WHERE branch_id = NEW.branch_id AND employee_id = NEW.employee_id;
        IF v_cnt = 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Employee does not work at this branch';
        END IF;
        -- fill the assigned date and move to in_progress automatically
        IF NEW.assigned_date IS NULL THEN
            SET NEW.assigned_date = CURDATE();
        END IF;
        IF NEW.status = 'open' THEN
            SET NEW.status = 'in_progress';
        END IF;
    END IF;
END//

-- 5) Updating a repair request: fill dates, check employee, block reopening
DROP TRIGGER IF EXISTS trg_requests_bu//
CREATE TRIGGER trg_requests_bu
BEFORE UPDATE ON requests
FOR EACH ROW
BEGIN
    DECLARE v_cnt INT;

    -- a closed request stays closed
    IF OLD.status = 'closed' AND NEW.status <> 'closed' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'A closed request cannot be reopened';
    END IF;

    -- the new employee must work at this branch
    IF NEW.employee_id IS NOT NULL
       AND (OLD.employee_id IS NULL OR NEW.employee_id <> OLD.employee_id) THEN
        SELECT COUNT(*) INTO v_cnt FROM branch_staff
        WHERE branch_id = NEW.branch_id AND employee_id = NEW.employee_id;
        IF v_cnt = 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Employee does not work at this branch';
        END IF;
    END IF;

    -- first time an employee is assigned: set date and status
    IF OLD.employee_id IS NULL AND NEW.employee_id IS NOT NULL THEN
        SET NEW.assigned_date = COALESCE(NEW.assigned_date, CURDATE());
        IF NEW.status = 'open' THEN
            SET NEW.status = 'in_progress';
        END IF;
    END IF;

    -- you cannot work on or close a request with no employee
    IF NEW.status IN ('in_progress', 'closed') AND NEW.employee_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Assign an employee before working on or closing a request';
    END IF;

    -- when the request is closed, set the closed date
    IF NEW.status = 'closed' AND OLD.status <> 'closed' THEN
        SET NEW.closed_date = COALESCE(NEW.closed_date, CURDATE());
    END IF;
END//

-- 6) New request already in progress: put the unit in repair
DROP TRIGGER IF EXISTS trg_requests_ai//
CREATE TRIGGER trg_requests_ai
AFTER INSERT ON requests
FOR EACH ROW
BEGIN
    IF NEW.status = 'in_progress' THEN
        UPDATE physical_unit SET status = 'repair' WHERE unit_id = NEW.unit_id;
    END IF;
END//

-- 7) Request status changed:
--    in_progress -> unit goes to repair
--    closed      -> unit goes back to sold (if no other repair is running)
DROP TRIGGER IF EXISTS trg_requests_au//
CREATE TRIGGER trg_requests_au
AFTER UPDATE ON requests
FOR EACH ROW
BEGIN
    IF NEW.status <> OLD.status THEN
        IF NEW.status = 'in_progress' THEN
            UPDATE physical_unit SET status = 'repair' WHERE unit_id = NEW.unit_id;
        ELSEIF NEW.status = 'closed' THEN
            IF NOT EXISTS (
                SELECT 1 FROM requests
                WHERE unit_id = NEW.unit_id
                  AND request_id <> NEW.request_id
                  AND status = 'in_progress'
            ) THEN
                UPDATE physical_unit SET status = 'sold' WHERE unit_id = NEW.unit_id;
            END IF;
        END IF;
    END IF;
END//

-- 8) New enrollment: stop if the session is full,
--    and a certificate needs a completed status
DROP TRIGGER IF EXISTS trg_enrollment_bi//
CREATE TRIGGER trg_enrollment_bi
BEFORE INSERT ON enrollment
FOR EACH ROW
BEGIN
    DECLARE v_cap INT;
    DECLARE v_cnt INT;

    -- capacity of the center that holds this session
    SELECT tc.capacity INTO v_cap
    FROM training_session ts
    JOIN training_center tc ON tc.center_id = ts.center_id
    WHERE ts.session_id = NEW.session_id;

    IF v_cap IS NOT NULL THEN
        -- people already in the session (dropped ones do not count)
        SELECT COUNT(*) INTO v_cnt FROM enrollment
        WHERE session_id = NEW.session_id AND status <> 'dropped';
        IF v_cnt >= v_cap THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Training session is full (center capacity reached)';
        END IF;
    END IF;

    IF NEW.certificate_issued = TRUE AND NEW.status <> 'completed' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Certificate can only be issued for completed enrollments';
    END IF;
END//

-- 9) Updating an enrollment: certificate needs a completed status
DROP TRIGGER IF EXISTS trg_enrollment_bu//
CREATE TRIGGER trg_enrollment_bu
BEFORE UPDATE ON enrollment
FOR EACH ROW
BEGIN
    IF NEW.certificate_issued = TRUE AND NEW.status <> 'completed' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Certificate can only be issued for completed enrollments';
    END IF;
END//

-- 10) New investment: total equity cannot go over 100%
DROP TRIGGER IF EXISTS trg_investment_bi//
CREATE TRIGGER trg_investment_bi
BEFORE INSERT ON investment
FOR EACH ROW
BEGIN
    DECLARE v_total DECIMAL(8,2);
    SELECT COALESCE(SUM(equity_percent), 0) INTO v_total FROM investment;
    IF v_total + NEW.equity_percent > 100 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Total investor equity would exceed 100%';
    END IF;
END//

-- 11) Updating an investment: same 100% rule (ignore the row being changed)
DROP TRIGGER IF EXISTS trg_investment_bu//
CREATE TRIGGER trg_investment_bu
BEFORE UPDATE ON investment
FOR EACH ROW
BEGIN
    DECLARE v_total DECIMAL(8,2);
    SELECT COALESCE(SUM(equity_percent), 0) INTO v_total
    FROM investment WHERE investment_id <> OLD.investment_id;
    IF v_total + NEW.equity_percent > 100 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Total investor equity would exceed 100%';
    END IF;
END//

-- 12) Salary changed: save old and new salary in the log table
DROP TRIGGER IF EXISTS trg_employees_au//
CREATE TRIGGER trg_employees_au
AFTER UPDATE ON employees
FOR EACH ROW
BEGIN
    IF NEW.salary <> OLD.salary THEN
        INSERT INTO employee_salary_log (employee_id, old_salary, new_salary, changed_by)
        VALUES (OLD.employee_id, OLD.salary, NEW.salary, USER());
    END IF;
END//

DELIMITER ;


-- ===== PART 4: SCHEDULED EVENT =====
-- A trigger cannot run just because time passed, so we use an event.
-- Every day, active loans past their due date become overdue.

SET GLOBAL event_scheduler = ON;

DROP EVENT IF EXISTS ev_mark_overdue_loans;
CREATE EVENT ev_mark_overdue_loans
ON SCHEDULE EVERY 1 DAY
DO
    UPDATE loan SET status = 'overdue'
    WHERE status = 'active' AND due_date < CURDATE();


-- =====  QUICK TESTS  =====
-- Sell a unit that is already sold -> error 'Unit is not in stock...'
--   INSERT INTO unit_sale VALUES (<unit_id of a sold unit>, 1, CURDATE(), 1000);
--
-- Add too much equity -> error 'Total investor equity would exceed 100%'
--   INSERT INTO investment (investor_id, amount, currency, equity_percent, investment_date)
--   VALUES (1, 1000, 'USD', 99, CURDATE());
--
-- Change a salary, then look at the log
--   UPDATE employees SET salary = salary + 100 WHERE employee_id = 1;
--   SELECT * FROM employee_salary_log;
