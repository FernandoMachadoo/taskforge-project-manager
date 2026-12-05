package dev.taskforge.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

    /** "Hoje" segue o fuso do produto, não o do servidor (UTC em produção). */
    @Bean
    Clock clock(AppProperties properties) {
        return Clock.system(properties.timeZone());
    }
}
