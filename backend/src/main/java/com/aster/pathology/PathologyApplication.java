package com.aster.pathology;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class PathologyApplication {
    public static void main(String[] args) {
        SpringApplication.run(PathologyApplication.class, args);
    }

    @Bean
    Clock applicationClock(@Value("${app.zone}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
