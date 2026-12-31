-- Orders and their items. The states and the allowed steps between them are in OrderStatus.java.
CREATE TABLE IF NOT EXISTS t_order (
    order_id        UUID PRIMARY KEY,
    -- Grows with every order: the pages of the list are cut by it.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    customer_id     VARCHAR(64) NOT NULL,
    idempotency_key VARCHAR(64) NOT NULL,
    status          VARCHAR(16) NOT NULL,
    placed_at       TIMESTAMPTZ NOT NULL,
    -- Two clicks at the same moment: the slower one meets this.
    CONSTRAINT uq_t_order_key UNIQUE (customer_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_order_customer ON t_order (customer_id, position);

CREATE TABLE IF NOT EXISTS t_order_item (
    order_id         UUID        NOT NULL REFERENCES t_order (order_id),
    line_no          INT         NOT NULL,
    sku              VARCHAR(16) NOT NULL,
    quantity         INT         NOT NULL CHECK (quantity > 0),
    unit_price_cents BIGINT      NOT NULL CHECK (unit_price_cents >= 0),
    PRIMARY KEY (order_id, line_no)
);
