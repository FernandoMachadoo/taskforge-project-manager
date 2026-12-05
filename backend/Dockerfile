# O contexto de build é a raiz do repositório, pois as migrations ficam em database/
FROM maven:3.10.0-eclipse-temurin-27 AS build
WORKDIR /workspace
COPY database ./database
COPY backend/pom.xml ./backend/pom.xml
RUN mvn -f backend/pom.xml -B -q dependency:go-offline
COPY backend/src ./backend/src
RUN mvn -f backend/pom.xml -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /workspace/backend/target/*.jar app.jar
ENV SPRING_PROFILES_ACTIVE=prod PORT=8081
# Processo sem root: o jar pertence ao root e é apenas lido
USER 10001:10001
EXPOSE 8081
# O plano gratuito do Render tem 512 MB de memória
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70", "-jar", "app.jar"]
