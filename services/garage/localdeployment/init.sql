-- Two users, as everywhere: the owner changes tables, the service only reads and writes rows.
CREATE USER garage_owner PASSWORD 'local';
CREATE USER garage_app PASSWORD 'local';
CREATE DATABASE garagedb OWNER garage_owner;
\connect garagedb
ALTER DEFAULT PRIVILEGES FOR USER garage_owner GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO garage_app;
