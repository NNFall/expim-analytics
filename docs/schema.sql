-- PostgreSQL. Проект целевой БД, не схема браузерного прототипа.
-- Денежные поля в копейках. Одна операция соответствует одной строке документа.
BEGIN;

CREATE TABLE accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source text NOT NULL,  -- ozon, wb, internal
    account_key text NOT NULL,
    UNIQUE (source, account_key)
);

CREATE TABLE products (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku text NOT NULL UNIQUE,
    name text NOT NULL
);

CREATE TABLE product_map (
    account_id bigint NOT NULL REFERENCES accounts,
    external_sku text NOT NULL,
    product_id bigint NOT NULL REFERENCES products,
    PRIMARY KEY (account_id, external_sku)
);

-- Постоянный ключ операции и журнал всех полученных версий.
CREATE TABLE events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint NOT NULL REFERENCES accounts,
    kind text NOT NULL,  -- receipt, sale, return, expense
    external_id text NOT NULL,
    applied_revision bigint,
    UNIQUE (account_id, kind, external_id)
);

CREATE TABLE event_versions (
    event_id bigint NOT NULL REFERENCES events,
    revision bigint NOT NULL CHECK (revision > 0),
    received_at timestamptz NOT NULL DEFAULT now(),
    payload jsonb NOT NULL,
    PRIMARY KEY (event_id, revision)
);

ALTER TABLE events ADD FOREIGN KEY (id, applied_revision)
    REFERENCES event_versions (event_id, revision);

-- Текущее состояние. Одна строка поступления образует одну партию.
CREATE TABLE receipts (
    event_id bigint PRIMARY KEY REFERENCES events,
    product_id bigint NOT NULL REFERENCES products,
    received_on date NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    unit_cost bigint NOT NULL CHECK (unit_cost > 0),
    UNIQUE (event_id, product_id)
);

CREATE TABLE sales (
    event_id bigint PRIMARY KEY REFERENCES events,
    product_id bigint NOT NULL REFERENCES products,
    sold_on date NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    unit_price bigint NOT NULL CHECK (unit_price > 0),
    UNIQUE (event_id, product_id)
);

CREATE TABLE expenses (
    event_id bigint PRIMARY KEY REFERENCES events,
    sale_id bigint REFERENCES sales,
    incurred_on date NOT NULL,
    category text NOT NULL,  -- commission, logistics, ads
    amount bigint NOT NULL CHECK (amount <> 0)  -- минус для сторно
);

-- Составные ключи запрещают списание партии другого товара.
CREATE TABLE fifo_allocations (
    sale_id bigint NOT NULL,
    receipt_id bigint NOT NULL,
    product_id bigint NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    PRIMARY KEY (sale_id, receipt_id),
    FOREIGN KEY (sale_id, product_id) REFERENCES sales (event_id, product_id),
    FOREIGN KEY (receipt_id, product_id) REFERENCES receipts (event_id, product_id)
);

CREATE TABLE sale_returns (
    event_id bigint PRIMARY KEY REFERENCES events,
    sale_id bigint NOT NULL REFERENCES sales,
    returned_on date NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    refund bigint NOT NULL CHECK (refund >= 0),
    restock boolean NOT NULL,
    UNIQUE (event_id, sale_id)
);

-- Возврат может затронуть несколько исходных списаний одной продажи.
CREATE TABLE return_allocations (
    return_id bigint NOT NULL,
    sale_id bigint NOT NULL,
    receipt_id bigint NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    PRIMARY KEY (return_id, receipt_id),
    FOREIGN KEY (return_id, sale_id) REFERENCES sale_returns (event_id, sale_id),
    FOREIGN KEY (sale_id, receipt_id) REFERENCES fifo_allocations (sale_id, receipt_id)
);

CREATE INDEX receipts_fifo ON receipts (product_id, received_on, event_id);
CREATE INDEX sales_fifo ON sales (product_id, sold_on, event_id);
CREATE INDEX sales_period ON sales (sold_on);
CREATE INDEX allocations_by_lot ON fifo_allocations (receipt_id);
CREATE INDEX returns_by_sale ON sale_returns (sale_id, returned_on);
CREATE INDEX expenses_by_sale ON expenses (sale_id);
CREATE INDEX expenses_period ON expenses (incurred_on);

COMMIT;
