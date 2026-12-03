-- Machines

CREATE TABLE machine_type (
    type_id INT AUTO_INCREMENT PRIMARY KEY,
    type_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE machine (
    machine_id INT AUTO_INCREMENT PRIMARY KEY,
    type_id INT NOT NULL,
    model_name VARCHAR(100) NOT NULL UNIQUE,
    power_kw DECIMAL(8,2) NOT NULL,
    price DECIMAL(14,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (type_id) REFERENCES machine_type(type_id)
);

-- Components and suppliers

CREATE TABLE supplier (
    supplier_id INT AUTO_INCREMENT PRIMARY KEY,
    supplier_name VARCHAR(150) NOT NULL,
    country VARCHAR(80) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE component (
    com_id INT AUTO_INCREMENT PRIMARY KEY,
    com_name VARCHAR(150) NOT NULL,
    com_category VARCHAR(80),
    origin_country VARCHAR(80),
    supplier_id INT NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES supplier(supplier_id)
);

CREATE TABLE machine_component (
    machine_id INT NOT NULL,
    com_id INT NOT NULL,
    quantity INT NOT NULL,
    PRIMARY KEY (machine_id, com_id),
    FOREIGN KEY (machine_id) REFERENCES machine(machine_id),
    FOREIGN KEY (com_id) REFERENCES component(com_id)
);

-- Factories and physical units

CREATE TABLE factory (
    factory_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    city VARCHAR(80) NOT NULL,
    country VARCHAR(80) NOT NULL,
    area_sqm DECIMAL(12,2),
    opening_date DATE,
    status ENUM('operating', 'under_construction', 'planned') NOT NULL
);

CREATE TABLE physical_unit (
    unit_id INT AUTO_INCREMENT PRIMARY KEY,
    machine_id INT NOT NULL,
    serial_number VARCHAR(100) NOT NULL UNIQUE,
    manufacture_date DATE,
    status ENUM('production', 'stock', 'sold', 'demo', 'repair') NOT NULL,
    FOREIGN KEY (machine_id) REFERENCES machine(machine_id)
);

CREATE TABLE unit_factory (
    unit_id INT NOT NULL,
    factory_id INT NOT NULL,
    stage VARCHAR(80) NOT NULL,
    date_in DATE NOT NULL,
    date_out DATE,
    PRIMARY KEY (unit_id, factory_id, stage),
    FOREIGN KEY (unit_id) REFERENCES physical_unit(unit_id),
    FOREIGN KEY (factory_id) REFERENCES factory(factory_id)
);

-- Customers and sales

CREATE TABLE customer (
    customer_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    customer_type VARCHAR(50) NOT NULL,
    country VARCHAR(80) NOT NULL,
    city VARCHAR(80) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150),
    description VARCHAR(255)
);

CREATE TABLE unit_sale (
    sale_id INT AUTO_INCREMENT PRIMARY KEY,
    physical_unit_id INT NOT NULL UNIQUE,
    customer_id INT NOT NULL,
    sale_date DATE NOT NULL,
    sale_price DECIMAL(14,2) NOT NULL,
    FOREIGN KEY (physical_unit_id) REFERENCES physical_unit(unit_id),
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id)
);

-- Employees and maintenance branches

CREATE TABLE employees (
    employee_id INT AUTO_INCREMENT PRIMARY KEY,
    personal_data VARCHAR(255) NOT NULL,
    mail VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(30),
    job_title VARCHAR(100) NOT NULL,
    salary DECIMAL(12,2) NOT NULL,
    status VARCHAR(30) NOT NULL,
    manager INT,
    FOREIGN KEY (manager) REFERENCES employees(employee_id)
);

CREATE TABLE maintenance_branch (
    branch_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    city VARCHAR(80) NOT NULL,
    country VARCHAR(80) NOT NULL,
    address VARCHAR(255),
    phone VARCHAR(30),
    manager_id INT NOT NULL,
    FOREIGN KEY (manager_id) REFERENCES employees(employee_id)
);

CREATE TABLE branch_staff (
    employee_id INT PRIMARY KEY,
    branch_id INT NOT NULL,
    start_date DATE NOT NULL,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (branch_id) REFERENCES maintenance_branch(branch_id)
);

-- Repair requests

CREATE TABLE requests (
    request_id INT AUTO_INCREMENT PRIMARY KEY,
    unit_id INT NOT NULL,
    branch_id INT NOT NULL,
    employee_id INT,
    request_date DATE NOT NULL,
    assigned_date DATE,
    closed_date DATE,
    problem_description TEXT NOT NULL,
    status ENUM('open', 'in_progress', 'closed') NOT NULL,
    FOREIGN KEY (unit_id) REFERENCES physical_unit(unit_id),
    FOREIGN KEY (branch_id) REFERENCES maintenance_branch(branch_id),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

-- Training

CREATE TABLE trainer (
    trainer_id INT PRIMARY KEY,
    specialization VARCHAR(150),
    FOREIGN KEY (trainer_id) REFERENCES employees(employee_id)
);

CREATE TABLE training_center (
    center_id INT AUTO_INCREMENT PRIMARY KEY,
    factory_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    city VARCHAR(80) NOT NULL,
    country VARCHAR(80) NOT NULL,
    address VARCHAR(255),
    capacity INT,
    FOREIGN KEY (factory_id) REFERENCES factory(factory_id)
);

CREATE TABLE training_session (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    center_id INT NOT NULL,
    trainer_id INT NOT NULL,
    course_name VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    FOREIGN KEY (center_id) REFERENCES training_center(center_id),
    FOREIGN KEY (trainer_id) REFERENCES trainer(trainer_id)
);

CREATE TABLE trainee (
    trainee_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150),
    trainee_type  ENUM('customer_technician', 'student', 'intern') NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id)
);

CREATE TABLE enrollment (
    session_id INT NOT NULL,
    trainee_id INT NOT NULL,
    status ENUM('enrolled', 'completed', 'dropped') NOT NULL,
    certificate_issued  BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (session_id, trainee_id),
    FOREIGN KEY (session_id) REFERENCES training_session(session_id),
    FOREIGN KEY (trainee_id) REFERENCES trainee(trainee_id)
);

-- Lenders and loans

CREATE TABLE lender (
    lender_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    lender_type ENUM('bank', 'company', 'individual') NOT NULL,
    phone VARCHAR(30),
    mail VARCHAR(150)
);

CREATE TABLE loan (
    loan_id INT AUTO_INCREMENT PRIMARY KEY,
    lender_id INT NOT NULL,
    principal_amount DECIMAL(16,2) NOT NULL,
    currency CHAR(3) NOT NULL,
    interest_rate DECIMAL(5,2) NOT NULL,
    start_date DATE NOT NULL,
    due_date DATE NOT NULL,
    purpose VARCHAR(255),
    status ENUM('active', 'paid_off', 'overdue') NOT NULL,
    FOREIGN KEY (lender_id) REFERENCES lender(lender_id)
);

-- Investors

CREATE TABLE investor (
    investor_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150)
);

CREATE TABLE investment (
    investment_id INT AUTO_INCREMENT PRIMARY KEY,
    investor_id INT NOT NULL,
    amount DECIMAL(16,2) NOT NULL,
    currency CHAR(3) NOT NULL,
    equity_percent DECIMAL(5,2) NOT NULL,
    investment_date DATE NOT NULL,
    FOREIGN KEY (investor_id) REFERENCES investor(investor_id)
);

-- Product lines

CREATE TABLE product_line (
    line_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    customer_group ENUM('school', 'factory') NOT NULL,
    description TEXT
);

CREATE TABLE product_line_country (
    line_id INT NOT NULL,
    country VARCHAR(80) NOT NULL,
    launch_date DATE,
    PRIMARY KEY (line_id, country),
    FOREIGN KEY (line_id) REFERENCES product_line(line_id)
);

CREATE TABLE product_line_machine (
    line_id INT NOT NULL,
    machine_id INT NOT NULL,
    PRIMARY KEY (line_id, machine_id),
    FOREIGN KEY (line_id) REFERENCES product_line(line_id),
    FOREIGN KEY (machine_id) REFERENCES machine(machine_id)
);