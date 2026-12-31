-- The example with orders is gone: no released version reads these tables, and they only ever held made-up data.
-- The items first, because they point at the orders. The indexes go with their tables.
DROP TABLE IF EXISTS t_order_item;
DROP TABLE IF EXISTS t_order;
