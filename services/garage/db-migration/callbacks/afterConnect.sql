-- Scripts run while the service is used: one that waits for a table lets every later question wait behind it, so it
-- gives up. Flyway runs this on each of its connections, and only there: the service has neither limit.
SET lock_timeout = '5s';
SET statement_timeout = '5min';
