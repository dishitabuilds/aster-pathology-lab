CREATE TABLE test_definitions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    code VARCHAR(30) NOT NULL,
    sample_type VARCHAR(80) NOT NULL,
    normal_range VARCHAR(200) NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    CONSTRAINT uk_test_code UNIQUE (code)
);

CREATE TABLE lab_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    version BIGINT NOT NULL DEFAULT 0,
    order_number VARCHAR(50) NOT NULL,
    patient_name VARCHAR(120) NOT NULL,
    phone VARCHAR(16) NOT NULL,
    test_id BIGINT NOT NULL,
    test_name VARCHAR(120) NOT NULL,
    test_code VARCHAR(30) NOT NULL,
    sample_type VARCHAR(80) NOT NULL,
    normal_range VARCHAR(200) NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    order_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL,
    result_value VARCHAR(1000),
    technician_notes VARCHAR(2000),
    created_at TIMESTAMP(6) NOT NULL,
    completed_at TIMESTAMP(6),
    CONSTRAINT uk_order_number UNIQUE (order_number),
    CONSTRAINT fk_order_test FOREIGN KEY (test_id) REFERENCES test_definitions(id),
    CONSTRAINT ck_order_status CHECK (status IN ('PENDING', 'COMPLETED')),
    CONSTRAINT ck_order_completion CHECK (
        (status = 'PENDING' AND result_value IS NULL AND completed_at IS NULL)
        OR (status = 'COMPLETED' AND result_value IS NOT NULL AND completed_at IS NOT NULL)
    )
);
CREATE INDEX idx_orders_date ON lab_orders(order_date);
