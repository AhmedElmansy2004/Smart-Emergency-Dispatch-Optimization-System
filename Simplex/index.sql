
USE simplex;

-- Repair requests: "open/in-progress requests per branch", reports by date
CREATE INDEX idx_requests_branch_status ON requests (branch_id, status);
CREATE INDEX idx_requests_request_date  ON requests (request_date);

-- Units: "how many units of model X are in stock / sold / in repair"
CREATE INDEX idx_unit_machine_status ON physical_unit (machine_id, status);

-- Sales: revenue per period
CREATE INDEX idx_sale_date ON unit_sale (sale_date);

-- Loans: "active / overdue loans, due soon"
CREATE INDEX idx_loan_status_due ON loan (status, due_date);

-- Customers and suppliers: search by location
CREATE INDEX idx_customer_country_city ON customer (country, city);
CREATE INDEX idx_supplier_country      ON supplier (country);

-- Training: sessions in a period, searching trainees by name
CREATE INDEX idx_session_dates      ON training_session (start_date, end_date);
CREATE INDEX idx_trainee_name       ON trainee (last_name, first_name);

-- Production: "units currently inside factory X" (date_out IS NULL)
CREATE INDEX idx_unit_factory_current ON unit_factory (factory_id, date_out);

-- Factories, employees, components, investments
CREATE INDEX idx_factory_country_status ON factory (country, status);
CREATE INDEX idx_employees_job_title    ON employees (job_title);
CREATE INDEX idx_component_category     ON component (com_category);
CREATE INDEX idx_investment_date        ON investment (investment_date);
