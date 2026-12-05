package dev.taskforge.config;

import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

/** No perfil prod a API não sobe com configuração insegura ou incompleta. */
@Configuration
@Profile("prod")
public class ProductionGuard {

    private static final int MIN_SECRET_LENGTH = 32;
    private static final int MIN_DISTINCT_CHARS = 10;

    /** Roda antes da criação dos beans da aplicação, inclusive o pool de conexões. */
    @Bean
    static BeanFactoryPostProcessor productionSettingsCheck(Environment environment) {
        return factory -> {
            List<String> problems = problems(
                    environment.getProperty("app.jwt-secret"), environment.getProperty("spring.datasource.url"));
            if (!problems.isEmpty()) {
                throw new IllegalStateException("Configuração de produção inválida: " + String.join(" ", problems));
            }
        };
    }

    /** As mensagens nunca incluem os valores recebidos. */
    static List<String> problems(String jwtSecret, String databaseUrl) {
        List<String> problems = new ArrayList<>();
        if (!isStrong(jwtSecret)) {
            problems.add("Defina JWT_SECRET aleatório com pelo menos " + MIN_SECRET_LENGTH + " caracteres.");
        }
        if (databaseUrl == null || !databaseUrl.startsWith("jdbc:postgresql:")) {
            problems.add("Defina DATABASE_URL com um banco PostgreSQL (jdbc:postgresql://...).");
        }
        return problems;
    }

    private static boolean isStrong(String secret) {
        return secret != null
                && secret.length() >= MIN_SECRET_LENGTH
                && !secret.startsWith("dev-only")
                && secret.chars().distinct().count() >= MIN_DISTINCT_CHARS;
    }
}
