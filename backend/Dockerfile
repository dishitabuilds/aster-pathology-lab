FROM public.ecr.aws/docker/library/maven:3.9.11-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q -DskipTests package

FROM public.ecr.aws/docker/library/eclipse-temurin:17-jre-alpine
RUN addgroup -S lab && adduser -S lab -G lab
WORKDIR /app
COPY --from=build /app/target/pathology-lab-1.0.0.jar app.jar
USER lab
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
