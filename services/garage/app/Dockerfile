# Build first: mvn package. One image for every environment, so nothing of an environment is in here.
FROM eclipse-temurin:25-jre-alpine

# Repairs of the system arrive here weeks before a new base image does. The scan of the image asks for them.
RUN apk upgrade --no-cache

WORKDIR /app

# From rarely to often changed, so a change of the code sends only the last small layer.
COPY app/target/quarkus-app/lib/ lib/
COPY app/target/quarkus-app/quarkus-run.jar ./
COPY app/target/quarkus-app/quarkus/ quarkus/
COPY app/target/quarkus-app/app/ app/

USER 10000
EXPOSE 8080

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70", "-XX:+ExitOnOutOfMemoryError", "-Djava.util.logging.manager=org.jboss.logmanager.LogManager", "-Dquarkus.http.host=0.0.0.0", "-jar", "quarkus-run.jar"]
