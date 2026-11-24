/* Generated from Alembic head; Supabase Auth owns identity and sessions. */

-- Running upgrade  -> e002a6eaea14

CREATE TABLE accounts (
    id SERIAL NOT NULL, 
    code VARCHAR(20) NOT NULL, 
    name VARCHAR(160) NOT NULL, 
    name_ar VARCHAR(160) NOT NULL, 
    type VARCHAR(20) NOT NULL, 
    parent_id INTEGER, 
    is_group BOOLEAN NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    currency VARCHAR(3) NOT NULL, 
    description VARCHAR(255) NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_accounts PRIMARY KEY (id), 
    CONSTRAINT fk_accounts_parent_id_accounts FOREIGN KEY(parent_id) REFERENCES accounts (id), 
    CONSTRAINT uq_accounts_company_code UNIQUE (company_id, code)
);

CREATE INDEX ix_accounts_code ON accounts (code);

CREATE INDEX ix_accounts_company_id ON accounts (company_id);

CREATE TABLE companies (
    id SERIAL NOT NULL, 
    name VARCHAR(200) NOT NULL, 
    legal_name VARCHAR(200) NOT NULL, 
    tax_number VARCHAR(60) NOT NULL, 
    commercial_register VARCHAR(60) NOT NULL, 
    country VARCHAR(2) NOT NULL, 
    base_currency VARCHAR(3) NOT NULL, 
    timezone VARCHAR(60) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_companies PRIMARY KEY (id)
);

CREATE TABLE idempotency_keys (
    id SERIAL NOT NULL, 
    key VARCHAR(80) NOT NULL, 
    endpoint VARCHAR(120) NOT NULL, 
    response_status INTEGER NOT NULL, 
    response_body TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_idempotency_keys PRIMARY KEY (id), 
    CONSTRAINT uq_idempotency_company_key UNIQUE (company_id, key)
);

CREATE INDEX ix_idempotency_keys_company_id ON idempotency_keys (company_id);

CREATE TABLE sequences (
    id SERIAL NOT NULL, 
    name VARCHAR(40) NOT NULL, 
    prefix VARCHAR(10) NOT NULL, 
    next_value INTEGER NOT NULL, 
    padding INTEGER NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_sequences PRIMARY KEY (id), 
    CONSTRAINT uq_sequences_company_name UNIQUE (company_id, name)
);

CREATE INDEX ix_sequences_company_id ON sequences (company_id);

CREATE TABLE profiles (
    id SERIAL NOT NULL,
    auth_user_id UUID NOT NULL,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    CONSTRAINT pk_profiles PRIMARY KEY (id),
    CONSTRAINT uq_profiles_auth_user_id UNIQUE (auth_user_id),
    CONSTRAINT fk_profiles_auth_user_id_auth_users FOREIGN KEY(auth_user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX ix_profiles_email ON profiles (email);

CREATE TABLE audit_logs (
    id SERIAL NOT NULL, 
    user_id INTEGER, 
    action VARCHAR(60) NOT NULL, 
    entity_type VARCHAR(60) NOT NULL, 
    entity_id INTEGER, 
    summary VARCHAR(500) NOT NULL, 
    payload TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_audit_logs PRIMARY KEY (id), 
    CONSTRAINT fk_audit_logs_user_id_users FOREIGN KEY(user_id) REFERENCES profiles (id)
);

CREATE INDEX ix_audit_logs_action ON audit_logs (action);

CREATE INDEX ix_audit_logs_company_id ON audit_logs (company_id);

CREATE INDEX ix_audit_logs_created_at ON audit_logs (created_at);

CREATE INDEX ix_audit_logs_user_id ON audit_logs (user_id);

CREATE TABLE company_settings (
    id SERIAL NOT NULL, 
    company_id INTEGER NOT NULL, 
    key VARCHAR(80) NOT NULL, 
    value VARCHAR(500) NOT NULL, 
    CONSTRAINT pk_company_settings PRIMARY KEY (id), 
    CONSTRAINT fk_company_settings_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id) ON DELETE CASCADE, 
    CONSTRAINT uq_company_settings_company_key UNIQUE (company_id, key)
);

CREATE INDEX ix_company_settings_company_id ON company_settings (company_id);

CREATE TABLE contacts (
    id SERIAL NOT NULL, 
    name VARCHAR(200) NOT NULL, 
    kind VARCHAR(20) NOT NULL, 
    email VARCHAR(200) NOT NULL, 
    phone VARCHAR(60) NOT NULL, 
    address TEXT NOT NULL, 
    tax_number VARCHAR(60) NOT NULL, 
    portal_user_id INTEGER, 
    credit_limit NUMERIC(18, 4) NOT NULL, 
    payment_terms_days INTEGER NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_contacts PRIMARY KEY (id), 
    CONSTRAINT fk_contacts_portal_user_id_users FOREIGN KEY(portal_user_id) REFERENCES profiles (id)
);

CREATE INDEX ix_contacts_company_id ON contacts (company_id);

CREATE INDEX ix_contacts_name ON contacts (name);

CREATE TABLE fiscal_periods (
    id SERIAL NOT NULL, 
    year INTEGER NOT NULL, 
    month INTEGER NOT NULL, 
    status VARCHAR(10) NOT NULL, 
    closed_at TIMESTAMP WITH TIME ZONE, 
    closed_by_id INTEGER, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_fiscal_periods PRIMARY KEY (id), 
    CONSTRAINT fk_fiscal_periods_closed_by_id_users FOREIGN KEY(closed_by_id) REFERENCES profiles (id), 
    CONSTRAINT uq_periods_company_year_month UNIQUE (company_id, year, month)
);

CREATE INDEX ix_fiscal_periods_company_id ON fiscal_periods (company_id);

CREATE TABLE memberships (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    company_id INTEGER NOT NULL, 
    role VARCHAR(30) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    CONSTRAINT pk_memberships PRIMARY KEY (id), 
    CONSTRAINT fk_memberships_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id) ON DELETE CASCADE, 
    CONSTRAINT fk_memberships_user_id_users FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    CONSTRAINT uq_memberships_user_company UNIQUE (user_id, company_id)
);

CREATE INDEX ix_memberships_company_id ON memberships (company_id);

CREATE INDEX ix_memberships_user_id ON memberships (user_id);

CREATE TABLE tax_codes (
    id SERIAL NOT NULL, 
    name VARCHAR(80) NOT NULL, 
    name_ar VARCHAR(80) NOT NULL, 
    rate NUMERIC(7, 4) NOT NULL, 
    kind VARCHAR(20) NOT NULL, 
    account_id INTEGER, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_tax_codes PRIMARY KEY (id), 
    CONSTRAINT fk_tax_codes_account_id_accounts FOREIGN KEY(account_id) REFERENCES accounts (id)
);

CREATE INDEX ix_tax_codes_company_id ON tax_codes (company_id);

CREATE TABLE journal_entries (
    id SERIAL NOT NULL, 
    entry_date DATE NOT NULL, 
    period_id INTEGER, 
    reference VARCHAR(60) NOT NULL, 
    memo TEXT NOT NULL, 
    source_type VARCHAR(30) NOT NULL, 
    source_id INTEGER, 
    reverses_entry_id INTEGER, 
    reversed_by_entry_id INTEGER, 
    created_by_id INTEGER, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_journal_entries PRIMARY KEY (id), 
    CONSTRAINT fk_journal_entries_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id), 
    CONSTRAINT fk_journal_entries_period_id_fiscal_periods FOREIGN KEY(period_id) REFERENCES fiscal_periods (id), 
    CONSTRAINT fk_journal_entries_reversed_by_entry_id_journal_entries FOREIGN KEY(reversed_by_entry_id) REFERENCES journal_entries (id), 
    CONSTRAINT fk_journal_entries_reverses_entry_id_journal_entries FOREIGN KEY(reverses_entry_id) REFERENCES journal_entries (id)
);

CREATE INDEX ix_journal_entries_company_id ON journal_entries (company_id);

CREATE INDEX ix_journal_entries_entry_date ON journal_entries (entry_date);

CREATE TABLE invoices (
    id SERIAL NOT NULL, 
    kind VARCHAR(20) NOT NULL, 
    number VARCHAR(40) NOT NULL, 
    contact_id INTEGER NOT NULL, 
    issue_date DATE NOT NULL, 
    due_date DATE, 
    status VARCHAR(20) NOT NULL, 
    notes TEXT NOT NULL, 
    currency VARCHAR(3) NOT NULL, 
    subtotal NUMERIC(18, 4) NOT NULL, 
    discount_total NUMERIC(18, 4) NOT NULL, 
    tax_total NUMERIC(18, 4) NOT NULL, 
    total NUMERIC(18, 4) NOT NULL, 
    amount_paid NUMERIC(18, 4) NOT NULL, 
    journal_entry_id INTEGER, 
    created_by_id INTEGER, 
    issued_at TIMESTAMP WITH TIME ZONE, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_invoices PRIMARY KEY (id), 
    CONSTRAINT fk_invoices_contact_id_contacts FOREIGN KEY(contact_id) REFERENCES contacts (id), 
    CONSTRAINT fk_invoices_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id), 
    CONSTRAINT fk_invoices_journal_entry_id_journal_entries FOREIGN KEY(journal_entry_id) REFERENCES journal_entries (id), 
    CONSTRAINT uq_invoices_company_number UNIQUE (company_id, number)
);

CREATE INDEX ix_invoices_company_id ON invoices (company_id);

CREATE INDEX ix_invoices_contact_id ON invoices (contact_id);

CREATE INDEX ix_invoices_issue_date ON invoices (issue_date);

CREATE INDEX ix_invoices_number ON invoices (number);

CREATE TABLE journal_lines (
    id SERIAL NOT NULL, 
    entry_id INTEGER NOT NULL, 
    account_id INTEGER NOT NULL, 
    contact_id INTEGER, 
    description VARCHAR(255) NOT NULL, 
    debit NUMERIC(18, 4) NOT NULL, 
    credit NUMERIC(18, 4) NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_journal_lines PRIMARY KEY (id), 
    CONSTRAINT fk_journal_lines_account_id_accounts FOREIGN KEY(account_id) REFERENCES accounts (id), 
    CONSTRAINT fk_journal_lines_contact_id_contacts FOREIGN KEY(contact_id) REFERENCES contacts (id), 
    CONSTRAINT fk_journal_lines_entry_id_journal_entries FOREIGN KEY(entry_id) REFERENCES journal_entries (id) ON DELETE CASCADE
);

CREATE INDEX ix_journal_lines_account_id ON journal_lines (account_id);

CREATE INDEX ix_journal_lines_company_id ON journal_lines (company_id);

CREATE INDEX ix_journal_lines_contact_id ON journal_lines (contact_id);

CREATE INDEX ix_journal_lines_entry_id ON journal_lines (entry_id);

CREATE TABLE payments (
    id SERIAL NOT NULL, 
    kind VARCHAR(20) NOT NULL, 
    number VARCHAR(40) NOT NULL, 
    contact_id INTEGER NOT NULL, 
    date DATE NOT NULL, 
    amount NUMERIC(18, 4) NOT NULL, 
    bank_account_id INTEGER NOT NULL, 
    reference VARCHAR(60) NOT NULL, 
    journal_entry_id INTEGER, 
    created_by_id INTEGER, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_payments PRIMARY KEY (id), 
    CONSTRAINT fk_payments_bank_account_id_accounts FOREIGN KEY(bank_account_id) REFERENCES accounts (id), 
    CONSTRAINT fk_payments_contact_id_contacts FOREIGN KEY(contact_id) REFERENCES contacts (id), 
    CONSTRAINT fk_payments_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id), 
    CONSTRAINT fk_payments_journal_entry_id_journal_entries FOREIGN KEY(journal_entry_id) REFERENCES journal_entries (id), 
    CONSTRAINT uq_payments_company_number UNIQUE (company_id, number)
);

CREATE INDEX ix_payments_company_id ON payments (company_id);

CREATE INDEX ix_payments_contact_id ON payments (contact_id);

CREATE INDEX ix_payments_date ON payments (date);

CREATE INDEX ix_payments_number ON payments (number);

CREATE TABLE invoice_lines (
    id SERIAL NOT NULL, 
    invoice_id INTEGER NOT NULL, 
    description VARCHAR(255) NOT NULL, 
    quantity NUMERIC(18, 4) NOT NULL, 
    unit_price NUMERIC(18, 4) NOT NULL, 
    discount_rate NUMERIC(7, 4) NOT NULL, 
    tax_rate NUMERIC(7, 4) NOT NULL, 
    account_id INTEGER, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_invoice_lines PRIMARY KEY (id), 
    CONSTRAINT fk_invoice_lines_account_id_accounts FOREIGN KEY(account_id) REFERENCES accounts (id), 
    CONSTRAINT fk_invoice_lines_invoice_id_invoices FOREIGN KEY(invoice_id) REFERENCES invoices (id) ON DELETE CASCADE
);

CREATE INDEX ix_invoice_lines_company_id ON invoice_lines (company_id);

CREATE INDEX ix_invoice_lines_invoice_id ON invoice_lines (invoice_id);

CREATE TABLE payment_allocations (
    id SERIAL NOT NULL, 
    payment_id INTEGER NOT NULL, 
    invoice_id INTEGER NOT NULL, 
    amount NUMERIC(18, 4) NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_payment_allocations PRIMARY KEY (id), 
    CONSTRAINT fk_payment_allocations_invoice_id_invoices FOREIGN KEY(invoice_id) REFERENCES invoices (id) ON DELETE CASCADE, 
    CONSTRAINT fk_payment_allocations_payment_id_payments FOREIGN KEY(payment_id) REFERENCES payments (id) ON DELETE CASCADE
);

CREATE INDEX ix_payment_allocations_company_id ON payment_allocations (company_id);

CREATE INDEX ix_payment_allocations_invoice_id ON payment_allocations (invoice_id);

CREATE INDEX ix_payment_allocations_payment_id ON payment_allocations (payment_id);


-- Running upgrade e002a6eaea14 -> 80adc61b66a0

CREATE TABLE item_groups (
    id SERIAL NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    parent_id INTEGER, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_item_groups PRIMARY KEY (id), 
    CONSTRAINT fk_item_groups_parent_id_item_groups FOREIGN KEY(parent_id) REFERENCES item_groups (id)
);

CREATE INDEX ix_item_groups_company_id ON item_groups (company_id);

CREATE TABLE units_of_measure (
    id SERIAL NOT NULL, 
    code VARCHAR(20) NOT NULL, 
    name VARCHAR(80) NOT NULL, 
    name_ar VARCHAR(80) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_units_of_measure PRIMARY KEY (id), 
    CONSTRAINT uq_units_company_code UNIQUE (company_id, code)
);

CREATE INDEX ix_units_of_measure_company_id ON units_of_measure (company_id);

CREATE TABLE warehouses (
    id SERIAL NOT NULL, 
    code VARCHAR(20) NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    parent_id INTEGER, 
    is_group BOOLEAN NOT NULL, 
    address VARCHAR(255) NOT NULL, 
    notes TEXT NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_warehouses PRIMARY KEY (id), 
    CONSTRAINT fk_warehouses_parent_id_warehouses FOREIGN KEY(parent_id) REFERENCES warehouses (id), 
    CONSTRAINT uq_warehouses_company_code UNIQUE (company_id, code)
);

CREATE INDEX ix_warehouses_company_id ON warehouses (company_id);

CREATE TABLE items (
    id SERIAL NOT NULL, 
    code VARCHAR(40) NOT NULL, 
    name VARCHAR(200) NOT NULL, 
    name_ar VARCHAR(200) NOT NULL, 
    description TEXT NOT NULL, 
    item_type VARCHAR(20) NOT NULL, 
    item_group_id INTEGER, 
    base_unit_id INTEGER, 
    track_inventory BOOLEAN NOT NULL, 
    has_variants BOOLEAN NOT NULL, 
    purchase_price NUMERIC(18, 6) NOT NULL, 
    sale_price NUMERIC(18, 6) NOT NULL, 
    tax_code_id INTEGER, 
    reorder_level NUMERIC(18, 4) NOT NULL, 
    default_warehouse_id INTEGER, 
    image_url VARCHAR(500) NOT NULL, 
    notes TEXT NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_items PRIMARY KEY (id), 
    CONSTRAINT fk_items_base_unit_id_units_of_measure FOREIGN KEY(base_unit_id) REFERENCES units_of_measure (id), 
    CONSTRAINT fk_items_default_warehouse_id_warehouses FOREIGN KEY(default_warehouse_id) REFERENCES warehouses (id), 
    CONSTRAINT fk_items_item_group_id_item_groups FOREIGN KEY(item_group_id) REFERENCES item_groups (id), 
    CONSTRAINT fk_items_tax_code_id_tax_codes FOREIGN KEY(tax_code_id) REFERENCES tax_codes (id), 
    CONSTRAINT uq_items_company_code UNIQUE (company_id, code)
);

CREATE INDEX ix_items_code ON items (code);

CREATE INDEX ix_items_company_id ON items (company_id);

CREATE INDEX ix_items_name ON items (name);

CREATE TABLE item_variants (
    id SERIAL NOT NULL, 
    item_id INTEGER NOT NULL, 
    code VARCHAR(60) NOT NULL, 
    colour VARCHAR(60) NOT NULL, 
    size VARCHAR(60) NOT NULL, 
    attributes TEXT NOT NULL, 
    barcode VARCHAR(80) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_item_variants PRIMARY KEY (id), 
    CONSTRAINT fk_item_variants_item_id_items FOREIGN KEY(item_id) REFERENCES items (id) ON DELETE CASCADE, 
    CONSTRAINT uq_item_variants_company_code UNIQUE (company_id, code)
);

CREATE INDEX ix_item_variants_code ON item_variants (code);

CREATE INDEX ix_item_variants_company_id ON item_variants (company_id);

CREATE INDEX ix_item_variants_item_id ON item_variants (item_id);

CREATE TABLE stock_movements (
    id SERIAL NOT NULL, 
    movement_date DATE NOT NULL, 
    kind VARCHAR(30) NOT NULL, 
    item_id INTEGER NOT NULL, 
    variant_id INTEGER, 
    warehouse_id INTEGER NOT NULL, 
    quantity NUMERIC(18, 4) NOT NULL, 
    unit_cost NUMERIC(18, 6) NOT NULL, 
    total_cost NUMERIC(18, 4) NOT NULL, 
    source_type VARCHAR(30) NOT NULL, 
    source_id INTEGER, 
    reference VARCHAR(60) NOT NULL, 
    notes TEXT NOT NULL, 
    reverses_movement_id INTEGER, 
    reversed_by_movement_id INTEGER, 
    created_by_id INTEGER, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_stock_movements PRIMARY KEY (id), 
    CONSTRAINT fk_stock_movements_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id), 
    CONSTRAINT fk_stock_movements_item_id_items FOREIGN KEY(item_id) REFERENCES items (id), 
    CONSTRAINT fk_stock_movements_reversed_by_movement_id_stock_movements FOREIGN KEY(reversed_by_movement_id) REFERENCES stock_movements (id), 
    CONSTRAINT fk_stock_movements_reverses_movement_id_stock_movements FOREIGN KEY(reverses_movement_id) REFERENCES stock_movements (id), 
    CONSTRAINT fk_stock_movements_variant_id_item_variants FOREIGN KEY(variant_id) REFERENCES item_variants (id), 
    CONSTRAINT fk_stock_movements_warehouse_id_warehouses FOREIGN KEY(warehouse_id) REFERENCES warehouses (id)
);

CREATE INDEX ix_stock_movements_company_id ON stock_movements (company_id);

CREATE INDEX ix_stock_movements_item_id ON stock_movements (item_id);

CREATE INDEX ix_stock_movements_kind ON stock_movements (kind);

CREATE INDEX ix_stock_movements_movement_date ON stock_movements (movement_date);

CREATE INDEX ix_stock_movements_variant_id ON stock_movements (variant_id);

CREATE INDEX ix_stock_movements_warehouse_id ON stock_movements (warehouse_id);

CREATE TABLE stock_layers (
    id SERIAL NOT NULL, 
    item_id INTEGER NOT NULL, 
    variant_id INTEGER, 
    received_at DATE NOT NULL, 
    quantity_received NUMERIC(18, 4) NOT NULL, 
    quantity_remaining NUMERIC(18, 4) NOT NULL, 
    unit_cost NUMERIC(18, 6) NOT NULL, 
    warehouse_id INTEGER, 
    movement_id INTEGER, 
    source_type VARCHAR(30) NOT NULL, 
    source_id INTEGER, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_stock_layers PRIMARY KEY (id), 
    CONSTRAINT fk_stock_layers_item_id_items FOREIGN KEY(item_id) REFERENCES items (id), 
    CONSTRAINT fk_stock_layers_movement_id_stock_movements FOREIGN KEY(movement_id) REFERENCES stock_movements (id), 
    CONSTRAINT fk_stock_layers_variant_id_item_variants FOREIGN KEY(variant_id) REFERENCES item_variants (id), 
    CONSTRAINT fk_stock_layers_warehouse_id_warehouses FOREIGN KEY(warehouse_id) REFERENCES warehouses (id)
);

CREATE INDEX ix_stock_layers_company_id ON stock_layers (company_id);

CREATE INDEX ix_stock_layers_item_id ON stock_layers (item_id);

CREATE INDEX ix_stock_layers_received_at ON stock_layers (received_at);

CREATE INDEX ix_stock_layers_variant_id ON stock_layers (variant_id);

CREATE TABLE stock_consumptions (
    id SERIAL NOT NULL, 
    movement_id INTEGER NOT NULL, 
    layer_id INTEGER NOT NULL, 
    quantity NUMERIC(18, 4) NOT NULL, 
    unit_cost NUMERIC(18, 6) NOT NULL, 
    total_cost NUMERIC(18, 4) NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_stock_consumptions PRIMARY KEY (id), 
    CONSTRAINT fk_stock_consumptions_layer_id_stock_layers FOREIGN KEY(layer_id) REFERENCES stock_layers (id), 
    CONSTRAINT fk_stock_consumptions_movement_id_stock_movements FOREIGN KEY(movement_id) REFERENCES stock_movements (id) ON DELETE CASCADE
);

CREATE INDEX ix_stock_consumptions_company_id ON stock_consumptions (company_id);

CREATE INDEX ix_stock_consumptions_layer_id ON stock_consumptions (layer_id);

CREATE INDEX ix_stock_consumptions_movement_id ON stock_consumptions (movement_id);


-- Running upgrade 80adc61b66a0 -> a51b0996335f

ALTER TABLE warehouses ADD COLUMN name_ar VARCHAR(120) NOT NULL;


-- Running upgrade a51b0996335f -> 99c4bfce7916

ALTER TABLE invoice_lines ADD COLUMN item_id INTEGER;

ALTER TABLE invoice_lines ADD COLUMN variant_id INTEGER;

ALTER TABLE invoice_lines ADD COLUMN warehouse_id INTEGER;

ALTER TABLE invoice_lines ADD COLUMN cost_amount NUMERIC(18, 4) NOT NULL;

ALTER TABLE invoice_lines ADD COLUMN cost_manufactured NUMERIC(18, 4) NOT NULL;

ALTER TABLE invoice_lines ADD COLUMN cost_purchased NUMERIC(18, 4) NOT NULL;

CREATE INDEX ix_invoice_lines_item_id ON invoice_lines (item_id);

ALTER TABLE invoice_lines ADD CONSTRAINT fk_invoice_lines_warehouse_id_warehouses FOREIGN KEY(warehouse_id) REFERENCES warehouses (id);

ALTER TABLE invoice_lines ADD CONSTRAINT fk_invoice_lines_variant_id_item_variants FOREIGN KEY(variant_id) REFERENCES item_variants (id);

ALTER TABLE invoice_lines ADD CONSTRAINT fk_invoice_lines_item_id_items FOREIGN KEY(item_id) REFERENCES items (id);


-- Running upgrade 99c4bfce7916 -> 627e2e1c6b80

ALTER TABLE invoice_lines ADD COLUMN quantity_manufactured NUMERIC(18, 4) NOT NULL;

ALTER TABLE invoice_lines ADD COLUMN quantity_purchased NUMERIC(18, 4) NOT NULL;


-- Running upgrade 627e2e1c6b80 -> c1a2b3d4e5f6

CREATE TABLE work_orders (
    id SERIAL NOT NULL, 
    number VARCHAR(40) NOT NULL, 
    status VARCHAR(20) NOT NULL, 
    item_id INTEGER NOT NULL, 
    variant_id INTEGER, 
    warehouse_id INTEGER NOT NULL, 
    quantity NUMERIC(18, 4) NOT NULL, 
    produced_quantity NUMERIC(18, 4) NOT NULL, 
    start_date DATE NOT NULL, 
    due_date DATE, 
    completed_at TIMESTAMP WITH TIME ZONE, 
    notes TEXT NOT NULL, 
    material_cost NUMERIC(18, 4) NOT NULL, 
    unit_cost NUMERIC(18, 6) NOT NULL, 
    created_by_id INTEGER, 
    company_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_work_orders PRIMARY KEY (id), 
    CONSTRAINT fk_work_orders_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id), 
    CONSTRAINT fk_work_orders_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id), 
    CONSTRAINT fk_work_orders_item_id_items FOREIGN KEY(item_id) REFERENCES items (id), 
    CONSTRAINT fk_work_orders_variant_id_item_variants FOREIGN KEY(variant_id) REFERENCES item_variants (id), 
    CONSTRAINT fk_work_orders_warehouse_id_warehouses FOREIGN KEY(warehouse_id) REFERENCES warehouses (id), 
    CONSTRAINT uq_work_orders_company_number UNIQUE (company_id, number)
);

CREATE INDEX ix_work_orders_item_id ON work_orders (item_id);

CREATE INDEX ix_work_orders_number ON work_orders (number);

CREATE INDEX ix_work_orders_start_date ON work_orders (start_date);

CREATE INDEX ix_work_orders_warehouse_id ON work_orders (warehouse_id);

CREATE TABLE work_order_materials (
    id SERIAL NOT NULL, 
    work_order_id INTEGER NOT NULL, 
    item_id INTEGER NOT NULL, 
    variant_id INTEGER, 
    quantity NUMERIC(18, 4) NOT NULL, 
    cost_amount NUMERIC(18, 4) NOT NULL, 
    notes TEXT NOT NULL, 
    company_id INTEGER NOT NULL, 
    CONSTRAINT pk_work_order_materials PRIMARY KEY (id), 
    CONSTRAINT fk_work_order_materials_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id), 
    CONSTRAINT fk_work_order_materials_item_id_items FOREIGN KEY(item_id) REFERENCES items (id), 
    CONSTRAINT fk_work_order_materials_variant_id_item_variants FOREIGN KEY(variant_id) REFERENCES item_variants (id), 
    CONSTRAINT fk_work_order_materials_work_order_id_work_orders FOREIGN KEY(work_order_id) REFERENCES work_orders (id) ON DELETE CASCADE
);

CREATE INDEX ix_work_order_materials_item_id ON work_order_materials (item_id);

CREATE INDEX ix_work_order_materials_work_order_id ON work_order_materials (work_order_id);


-- Running upgrade c1a2b3d4e5f6 -> d1e2f3a4b5c6

ALTER TABLE invoices ADD COLUMN return_of_id INTEGER;

ALTER TABLE invoices ADD CONSTRAINT fk_invoices_return_of_id_invoices FOREIGN KEY(return_of_id) REFERENCES invoices (id);

CREATE INDEX ix_invoices_return_of_id ON invoices (return_of_id);

ALTER TABLE invoice_lines ADD COLUMN source_line_id INTEGER;

ALTER TABLE invoice_lines ADD CONSTRAINT fk_invoice_lines_source_line_id FOREIGN KEY(source_line_id) REFERENCES invoice_lines (id);


-- Running upgrade d1e2f3a4b5c6 -> f7a1c2d3e4b5

ALTER TABLE company_settings ALTER COLUMN value TYPE TEXT;


-- Running upgrade f7a1c2d3e4b5 -> b3c4d5e6f7a8

ALTER TABLE warehouses ADD COLUMN kind VARCHAR(20) DEFAULT '' NOT NULL;


-- Running upgrade b3c4d5e6f7a8 -> c4d5e6f7a8b9

CREATE TABLE import_jobs (
    id SERIAL NOT NULL, 
    company_id INTEGER NOT NULL, 
    source VARCHAR(20) NOT NULL, 
    business_key VARCHAR(120) NOT NULL, 
    business_name VARCHAR(200) NOT NULL, 
    status VARCHAR(20) NOT NULL, 
    dry_run BOOLEAN NOT NULL, 
    started_at TIMESTAMP WITH TIME ZONE, 
    finished_at TIMESTAMP WITH TIME ZONE, 
    created_by_id INTEGER, 
    report JSONB, 
    error TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_import_jobs PRIMARY KEY (id), 
    CONSTRAINT fk_import_jobs_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id), 
    CONSTRAINT fk_import_jobs_created_by_id_users FOREIGN KEY(created_by_id) REFERENCES profiles (id)
);

CREATE INDEX ix_import_jobs_company_id ON import_jobs (company_id);

CREATE TABLE import_mappings (
    id SERIAL NOT NULL, 
    company_id INTEGER NOT NULL, 
    source VARCHAR(20) NOT NULL, 
    entity VARCHAR(20) NOT NULL, 
    external_key VARCHAR(120) NOT NULL, 
    local_id INTEGER NOT NULL, 
    label VARCHAR(200) NOT NULL, 
    job_id INTEGER, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_import_mappings PRIMARY KEY (id), 
    CONSTRAINT fk_import_mappings_company_id_companies FOREIGN KEY(company_id) REFERENCES companies (id), 
    CONSTRAINT fk_import_mappings_job_id_import_jobs FOREIGN KEY(job_id) REFERENCES import_jobs (id), 
    CONSTRAINT uq_import_mappings_identity UNIQUE (company_id, source, entity, external_key)
);

CREATE INDEX ix_import_mappings_company_id ON import_mappings (company_id);

CREATE INDEX ix_import_mappings_lookup ON import_mappings (company_id, source, entity);

-- Supabase Auth profile mapping, tenant isolation, and safe defaults.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.current_profile_id()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id FROM public.profiles p
  WHERE p.auth_user_id = auth.uid() AND p.is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION private.has_permission(p_company_id integer, p_permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT COALESCE(bool_or(
    CASE m.role
      WHEN 'owner' THEN TRUE WHEN 'admin' THEN TRUE
      WHEN 'accountant' THEN p_permission = ANY(ARRAY[
        'account:manage','contact:view','contact:manage','item:view','item:manage',
        'warehouse:manage','stock:view','stock:manage','production:view','production:manage',
        'invoice:view','invoice:manage','payment:view','payment:manage','journal:manage',
        'report:view','period:manage','audit:view'])
      WHEN 'sales' THEN p_permission = ANY(ARRAY[
        'contact:view','contact:manage','item:view','stock:view','invoice:view',
        'invoice:manage','payment:view','payment:manage','report:view'])
      WHEN 'storekeeper' THEN p_permission = ANY(ARRAY[
        'item:view','item:manage','warehouse:manage','stock:view','stock:manage',
        'production:view','production:manage','contact:view','report:view'])
      WHEN 'viewer' THEN p_permission = ANY(ARRAY[
        'contact:view','item:view','stock:view','production:view','invoice:view',
        'payment:view','report:view'])
      ELSE FALSE
    END
  ), FALSE)
  FROM public.memberships m
  WHERE m.company_id = p_company_id
    AND m.user_id = private.current_profile_id()
    AND m.is_active
$$;

CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.company_id = p_company_id
      AND m.user_id = private.current_profile_id()
      AND m.is_active
  )
$$;

CREATE OR REPLACE FUNCTION private.can_view_profile(p_profile_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p_profile_id = private.current_profile_id()
     OR EXISTS (
       SELECT 1
       FROM public.memberships mine
       JOIN public.memberships theirs ON theirs.company_id = mine.company_id
       WHERE mine.user_id = private.current_profile_id()
         AND theirs.user_id = p_profile_id
         AND mine.is_active AND theirs.is_active
         AND private.has_permission(mine.company_id, 'user:manage')
     )
$$;

REVOKE ALL ON FUNCTION private.current_profile_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_permission(integer,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_company_member(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_view_profile(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_profile_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_permission(integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_member(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_profile(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles(auth_user_id,email,full_name,is_active)
  VALUES (NEW.id,COALESCE(NEW.email,''),COALESCE(NEW.raw_user_meta_data->>'full_name',''),TRUE)
  ON CONFLICT(auth_user_id) DO UPDATE SET email=EXCLUDED.email,updated_at=now();
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_ms_factory ON auth.users;
CREATE TRIGGER on_auth_user_created_ms_factory AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
DROP TRIGGER IF EXISTS on_auth_user_updated_ms_factory ON auth.users;
CREATE TRIGGER on_auth_user_updated_ms_factory AFTER UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.create_company(
  p_name text, p_country text DEFAULT 'EG', p_base_currency text DEFAULT 'EGP'
) RETURNS public.companies
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_profile_id integer; v_company public.companies;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN RAISE EXCEPTION 'Authenticated profile not found' USING ERRCODE='42501'; END IF;
  IF length(trim(COALESCE(p_name,''))) < 2 THEN RAISE EXCEPTION 'Company name must contain at least 2 characters' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT 1 FROM public.memberships WHERE user_id=v_profile_id AND is_active) THEN
    RAISE EXCEPTION 'This account already belongs to a company' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.companies(name,legal_name,tax_number,commercial_register,country,base_currency,timezone,is_active)
  VALUES(trim(p_name),trim(p_name),'','',upper(left(COALESCE(p_country,'EG'),2)),
    upper(left(COALESCE(p_base_currency,'EGP'),3)),'Africa/Cairo',TRUE)
  RETURNING * INTO v_company;
  INSERT INTO public.memberships(user_id,company_id,role,is_active)
  VALUES(v_profile_id,v_company.id,'owner',TRUE);

  INSERT INTO public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,currency,description,company_id)
  SELECT x.code,x.name,x.name_ar,x.type,NULL,TRUE,TRUE,v_company.base_currency,'',v_company.id
  FROM (VALUES
    ('1000','Assets','الأصول','asset'),('2000','Liabilities','الالتزامات','liability'),
    ('3000','Equity','حقوق الملكية','equity'),('4000','Revenue','الإيرادات','income'),
    ('5000','Expenses','المصروفات','expense')
  ) x(code,name,name_ar,type);
  INSERT INTO public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,currency,description,company_id)
  SELECT x.code,x.name,x.name_ar,x.type,p.id,FALSE,TRUE,v_company.base_currency,'',v_company.id
  FROM (VALUES
    ('1010','Cash on Hand','النقدية بالصندوق','asset','1000'),('1020','Bank Account','الحساب البنكي','asset','1000'),
    ('1100','Accounts Receivable','العملاء (مدينون)','asset','1000'),('1200','Inventory','المخزون','asset','1000'),
    ('1210','Damaged Inventory','مخزون هالك','asset','1000'),('1220','Work in Progress','إنتاج تحت التشغيل','asset','1000'),
    ('1300','VAT Receivable','ضريبة القيمة المضافة (مدخلات)','asset','1000'),('1400','Fixed Assets','الأصول الثابتة','asset','1000'),
    ('1500','Accumulated Depreciation','مجمع الإهلاك','asset','1000'),('2100','Accounts Payable','الموردون (دائنون)','liability','2000'),
    ('2200','VAT Payable','ضريبة القيمة المضافة (مخرجات)','liability','2000'),('2300','Withholding Tax Payable','ضريبة الخصم والإضافة','liability','2000'),
    ('2400','Payroll Payable','أجور مستحقة','liability','2000'),('3100','Owner Capital','رأس المال','equity','3000'),
    ('3200','Retained Earnings','الأرباح المحتجزة','equity','3000'),('4100','Sales','المبيعات','income','4000'),
    ('4200','Other Income','إيرادات أخرى','income','4000'),('5100','Cost of Goods Sold','تكلفة البضاعة المباعة','expense','5000'),
    ('5200','Salaries','الرواتب والأجور','expense','5000'),('5300','Rent','الإيجارات','expense','5000'),
    ('5400','Utilities','المرافق والخدمات','expense','5000'),('5500','Depreciation Expense','مصروف الإهلاك','expense','5000'),
    ('5600','Inventory Shrinkage','فقد/هالك المخزون','expense','5000'),('5700','Manufacturing Overhead','تكاليف صناعية غير مباشرة','expense','5000'),
    ('5800','Bank Charges','مصاريف بنكية وعمولات','expense','5000'),('5900','General Expenses','مصروفات عمومية','expense','5000')
  ) x(code,name,name_ar,type,parent_code)
  JOIN public.accounts p ON p.company_id=v_company.id AND p.code=x.parent_code;

  INSERT INTO public.units_of_measure(code,name,name_ar,is_active,company_id) VALUES
    ('PCS','Piece','قطعة',TRUE,v_company.id),('MTR','Metre','متر',TRUE,v_company.id),
    ('KGM','Kilogram','كيلو',TRUE,v_company.id),('LTR','Litre','لتر',TRUE,v_company.id),
    ('BOX','Box','علبة',TRUE,v_company.id),('SET','Set','طقم',TRUE,v_company.id);
  INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
  VALUES('MAIN','Main Warehouse','المخزن الرئيسي',NULL,TRUE,'','',TRUE,v_company.id,'');
  INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
  SELECT x.code,x.name,x.name_ar,w.id,FALSE,'','',TRUE,v_company.id,''
  FROM (VALUES ('RAW','Raw Materials','مستلزمات'),('FABRIC','Fabric','قماش'),
    ('FG','Finished Goods','منتج نهائي'),('DMG','Damaged','هالك المخزن')) x(code,name,name_ar)
  CROSS JOIN public.warehouses w WHERE w.company_id=v_company.id AND w.code='MAIN';
  INSERT INTO public.tax_codes(name,name_ar,rate,kind,account_id,is_active,company_id)
  SELECT x.name,x.name_ar,x.rate,x.kind,a.id,TRUE,v_company.id
  FROM (VALUES ('VAT 14%','ضريبة قيمة مضافة 14%',14::numeric,'vat','2200'),
    ('VAT 5%','ضريبة قيمة مضافة 5%',5::numeric,'vat','2200'),
    ('Zero Rated','معفاة (صفرية)',0::numeric,'vat',NULL::text),
    ('Exempt','معفاة',0::numeric,'vat',NULL::text),
    ('WHT 1%','خصم وإضافة 1%',1::numeric,'withholding','2300'),
    ('WHT 3%','خصم وإضافة 3%',3::numeric,'withholding','2300')
  ) x(name,name_ar,rate,kind,account_code)
  LEFT JOIN public.accounts a ON a.company_id=v_company.id AND a.code=x.account_code;
  INSERT INTO public.company_settings(company_id,key,value) VALUES
    (v_company.id,'company_name',v_company.name),(v_company.id,'currency',v_company.base_currency),
    (v_company.id,'vat_rate','14'),(v_company.id,'fiscal_year_start','01-01'),
    (v_company.id,'invoice_terms_days','30'),(v_company.id,'invoice_footer',''),
    (v_company.id,'app_name','MS-Factory'),(v_company.id,'costing_method','fifo'),
    (v_company.id,'vat_enabled','1');
  INSERT INTO public.sequences(name,prefix,next_value,padding,company_id) VALUES
    ('invoice_sales','INV',1,5,v_company.id),('invoice_purchase','BILL',1,5,v_company.id),
    ('return_sales','SRET',1,5,v_company.id),('return_purchase','PRET',1,5,v_company.id),
    ('payment_receive','RCV',1,5,v_company.id),('payment_spend','PAY',1,5,v_company.id);
  RETURN v_company;
END
$$;
REVOKE ALL ON FUNCTION public.create_company(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company(text,text,text) TO authenticated;

-- Tenant foreign-key checks prevent linking a row in company A to a hidden row in company B.
CREATE OR REPLACE FUNCTION private.validate_tenant_references()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME='accounts' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.accounts p WHERE p.id=NEW.parent_id AND p.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Account parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='contacts' THEN
    IF NEW.portal_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.portal_user_id AND m.company_id=NEW.company_id AND m.is_active)
      THEN RAISE EXCEPTION 'Portal user must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='tax_codes' THEN
    IF NEW.account_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.accounts a WHERE a.id=NEW.account_id AND a.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Tax account must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='fiscal_periods' THEN
    IF NEW.closed_by_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.closed_by_id AND m.company_id=NEW.company_id AND m.is_active)
      THEN RAISE EXCEPTION 'Period closer must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='warehouses' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.warehouses w WHERE w.id=NEW.parent_id AND w.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Warehouse parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='items' THEN
    IF NEW.item_group_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.item_groups x WHERE x.id=NEW.item_group_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Item group must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.base_unit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.units_of_measure x WHERE x.id=NEW.base_unit_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Unit must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.tax_code_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.tax_codes x WHERE x.id=NEW.tax_code_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Tax code must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.default_warehouse_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.warehouses x WHERE x.id=NEW.default_warehouse_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Default warehouse must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='item_variants' THEN
    IF NOT EXISTS(SELECT 1 FROM public.items i WHERE i.id=NEW.item_id AND i.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Variant item must belong to the same company' USING ERRCODE='23503'; END IF;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.validate_tenant_references() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','contacts','tax_codes','fiscal_periods','warehouses','items','item_variants'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.validate_tenant_references()','trg_'||t||'_tenant_refs',t);
  END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION private.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION private.touch_updated_at() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','companies','contacts','fiscal_periods','tax_codes',
    'invoices','payments','item_groups','units_of_measure','warehouses','items','item_variants','work_orders',
    'import_jobs','import_mappings'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at()','trg_'||t||'_updated_at',t);
  END LOOP;
END
$$;

-- Turn RLS on for every tenant table, including internal tables without direct API grants.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','idempotency_keys','sequences','audit_logs','company_settings','contacts',
    'fiscal_periods','memberships','tax_codes','journal_entries','invoices','journal_lines','payments',
    'invoice_lines','payment_allocations','item_groups','units_of_measure','warehouses','items','item_variants',
    'stock_movements','stock_layers','stock_consumptions','work_orders','work_order_materials','import_jobs','import_mappings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  END LOOP;
END
$$;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.profiles, public.companies, public.memberships TO authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;
GRANT UPDATE (name,legal_name,tax_number,commercial_register,country,base_currency,timezone) ON public.companies TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.accounts,public.company_settings,public.contacts,public.fiscal_periods,
  public.tax_codes,public.item_groups,public.units_of_measure,public.warehouses,public.items,public.item_variants TO authenticated;
GRANT SELECT ON public.journal_entries,public.invoices,public.journal_lines,public.payments,public.invoice_lines,
  public.payment_allocations,public.stock_movements,public.stock_layers,public.stock_consumptions,public.work_orders,
  public.work_order_materials,public.import_jobs,public.import_mappings,public.audit_logs TO authenticated;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
REVOKE ALL ON public.sequences,public.idempotency_keys FROM anon,authenticated;

CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING(private.can_view_profile(id));
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated
USING(auth_user_id=auth.uid()) WITH CHECK(auth_user_id=auth.uid());
CREATE POLICY companies_read_member ON public.companies FOR SELECT TO authenticated USING(private.is_company_member(id));
CREATE POLICY companies_update_owner ON public.companies FOR UPDATE TO authenticated
USING(private.has_permission(id,'company:manage')) WITH CHECK(private.has_permission(id,'company:manage'));
CREATE POLICY memberships_read_self_or_manager ON public.memberships FOR SELECT TO authenticated
USING(user_id=private.current_profile_id() OR private.has_permission(company_id,'user:manage'));

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('accounts','report:view','account:manage'),
    ('contacts','contact:view','contact:manage'),
    ('tax_codes','invoice:view','account:manage'),
    ('fiscal_periods','report:view','period:manage'),
    ('journal_entries','report:view',NULL),('journal_lines','report:view',NULL),
    ('invoices','invoice:view',NULL),('invoice_lines','invoice:view',NULL),
    ('payments','payment:view',NULL),('payment_allocations','payment:view',NULL),
    ('item_groups','item:view','item:manage'),('units_of_measure','item:view','item:manage'),
    ('items','item:view','item:manage'),('item_variants','item:view','item:manage'),
    ('warehouses','stock:view','warehouse:manage'),
    ('stock_movements','stock:view',NULL),('stock_layers','stock:view',NULL),('stock_consumptions','stock:view',NULL),
    ('work_orders','production:view',NULL),('work_order_materials','production:view',NULL),
    ('import_jobs','account:manage',NULL),('import_mappings','account:manage',NULL),
    ('audit_logs','audit:view',NULL)
  ) AS p(table_name,read_permission,write_permission)
  LOOP
    EXECUTE format('CREATE POLICY %I_read ON public.%I FOR SELECT TO authenticated USING(private.has_permission(company_id,%L))',
      r.table_name,r.table_name,r.read_permission);
    IF r.write_permission IS NOT NULL THEN
      EXECUTE format('CREATE POLICY %I_manage ON public.%I FOR ALL TO authenticated USING(private.has_permission(company_id,%L)) WITH CHECK(private.has_permission(company_id,%L))',
        r.table_name,r.table_name,r.write_permission,r.write_permission);
    END IF;
  END LOOP;
END
$$;

CREATE POLICY company_settings_read ON public.company_settings FOR SELECT TO authenticated USING(private.is_company_member(company_id));
CREATE POLICY company_settings_manage ON public.company_settings FOR ALL TO authenticated
USING(private.has_permission(company_id,'settings:manage')) WITH CHECK(private.has_permission(company_id,'settings:manage'));

-- No direct PostgREST writes for invoices, journal, payments, stock, production, or import ledgers.
-- These tables are SELECT-only until their validated atomic RPCs are installed.
CREATE OR REPLACE VIEW public.stock_on_hand WITH (security_invoker=true) AS
WITH qty_by_warehouse AS (
  SELECT company_id,item_id,variant_id,warehouse_id,
    SUM(quantity)::numeric(18,4) AS quantity
  FROM public.stock_movements
  GROUP BY company_id,item_id,variant_id,warehouse_id
  HAVING SUM(quantity) <> 0
),
qty_by_item AS (
  SELECT company_id,item_id,variant_id,SUM(quantity)::numeric(18,4) AS total_quantity
  FROM qty_by_warehouse
  GROUP BY company_id,item_id,variant_id
),
value_by_item AS (
  SELECT company_id,item_id,variant_id,
    SUM(quantity_remaining*unit_cost)::numeric(18,4) AS total_value
  FROM public.stock_layers
  GROUP BY company_id,item_id,variant_id
)
SELECT q.company_id,q.item_id,i.code AS item_code,i.name AS item_name,i.name_ar AS item_name_ar,
  q.variant_id,v.code AS variant_code,COALESCE(v.colour,'') AS colour,COALESCE(v.size,'') AS size,
  COALESCE(u.name_ar,u.name,'') AS unit,q.warehouse_id,w.name AS warehouse_name,
  q.quantity,
  CASE WHEN t.total_quantity=0 THEN 0
       ELSE (COALESCE(vv.total_value,0)*q.quantity/t.total_quantity)::numeric(18,4) END AS value,
  CASE WHEN t.total_quantity=0 THEN 0
       ELSE (COALESCE(vv.total_value,0)/t.total_quantity)::numeric(18,6) END AS unit_cost,
  i.reorder_level
FROM qty_by_warehouse q
JOIN qty_by_item t ON t.company_id=q.company_id AND t.item_id=q.item_id
  AND t.variant_id IS NOT DISTINCT FROM q.variant_id
LEFT JOIN value_by_item vv ON vv.company_id=q.company_id AND vv.item_id=q.item_id
  AND vv.variant_id IS NOT DISTINCT FROM q.variant_id
JOIN public.items i ON i.id=q.item_id AND i.company_id=q.company_id
JOIN public.warehouses w ON w.id=q.warehouse_id AND w.company_id=q.company_id
LEFT JOIN public.item_variants v ON v.id=q.variant_id AND v.company_id=q.company_id
LEFT JOIN public.units_of_measure u ON u.id=i.base_unit_id AND u.company_id=q.company_id
WHERE q.quantity <> 0;
GRANT SELECT ON public.stock_on_hand TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon,authenticated;
