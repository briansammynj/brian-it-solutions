-- =====================================================
-- BM INTEGRATED TECHNOLOGIES
-- INVOICING MODULE DATABASE MIGRATION
-- =====================================================

-- 1. INVOICES TABLE
CREATE TABLE IF NOT EXISTS invoices (
    id INT NOT NULL AUTO_INCREMENT,

    invoice_number VARCHAR(40) DEFAULT NULL,

    customer_id INT DEFAULT NULL,

    customer_name VARCHAR(150) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(30) DEFAULT NULL,
    customer_company VARCHAR(150) DEFAULT NULL,

    invoice_date DATE NOT NULL,
    due_date DATE DEFAULT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'KES',

    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    status ENUM('draft', 'issued', 'cancelled')
        NOT NULL DEFAULT 'draft',

    notes TEXT DEFAULT NULL,
    payment_instructions TEXT DEFAULT NULL,

    issued_at DATETIME DEFAULT NULL,

    created_by INT DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    UNIQUE KEY unique_invoice_number (invoice_number),

    KEY idx_invoice_customer (customer_id),
    KEY idx_invoice_date (invoice_date),
    KEY idx_invoice_due_date (due_date),
    KEY idx_invoice_status (status),

    CONSTRAINT fk_invoice_customer
        FOREIGN KEY (customer_id)
        REFERENCES customers(id)
        ON DELETE SET NULL,

    CONSTRAINT fk_invoice_creator
        FOREIGN KEY (created_by)
        REFERENCES users(id)
        ON DELETE SET NULL

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 2. INVOICE ITEMS TABLE
CREATE TABLE IF NOT EXISTS invoice_items (
    id INT NOT NULL AUTO_INCREMENT,

    invoice_id INT NOT NULL,

    description VARCHAR(500) NOT NULL,

    quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,

    unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    line_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    sort_order INT NOT NULL DEFAULT 0,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    KEY idx_invoice_items_invoice (invoice_id),

    CONSTRAINT fk_invoice_items_invoice
        FOREIGN KEY (invoice_id)
        REFERENCES invoices(id)
        ON DELETE CASCADE

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 3. INVOICE PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS invoice_payments (
    id INT NOT NULL AUTO_INCREMENT,

    invoice_id INT NOT NULL,

    amount DECIMAL(12,2) NOT NULL,

    payment_method ENUM(
        'mpesa',
        'bank_transfer',
        'cash',
        'other'
    ) NOT NULL DEFAULT 'mpesa',

    transaction_reference VARCHAR(150) DEFAULT NULL,

    payment_date DATE NOT NULL,

    notes TEXT DEFAULT NULL,

    recorded_by INT DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    KEY idx_payment_invoice (invoice_id),
    KEY idx_payment_date (payment_date),
    KEY idx_payment_reference (transaction_reference),

    CONSTRAINT fk_payment_invoice
        FOREIGN KEY (invoice_id)
        REFERENCES invoices(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_payment_recorder
        FOREIGN KEY (recorded_by)
        REFERENCES users(id)
        ON DELETE SET NULL

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;