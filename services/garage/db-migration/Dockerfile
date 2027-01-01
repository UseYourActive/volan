# Carries the scripts of exactly this version. It runs as a job before the new version starts.
FROM flyway/flyway:13.15.0-alpine
# The repairs of the system, and without the drivers in which the scan finds holes. Not without all we do not use:
# Flyway loads some of them at its start.
RUN apk upgrade --no-cache && rm -r /flyway/drivers/gcp /flyway/drivers/mssql-jdbc-*.jar
COPY common/ /flyway/sql/common/
COPY callbacks/ /flyway/sql/callbacks/
COPY flyway.conf /flyway/conf/flyway.conf
USER 10000
ENV FLYWAY_LOCATIONS=filesystem:/flyway/sql/common FLYWAY_CONNECT_RETRIES=30
ENTRYPOINT ["flyway", "migrate"]
