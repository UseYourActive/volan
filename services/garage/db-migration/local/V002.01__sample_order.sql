-- Something to look at right after the first start.
INSERT INTO t_order (order_id, customer_id, idempotency_key, status, placed_at)
VALUES ('00000000-0000-0000-0000-000000000001', 'anna', 'sample-0001', 'SHIPPED', now())
ON CONFLICT DO NOTHING;
INSERT INTO t_order_item (order_id, line_no, sku, quantity, unit_price_cents)
VALUES ('00000000-0000-0000-0000-000000000001', 0, 'TEA-0001', 2, 499)
ON CONFLICT DO NOTHING;
