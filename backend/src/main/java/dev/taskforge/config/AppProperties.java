package dev.taskforge.config;

import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String jwtSecret,
        int tokenHours,
        List<String> corsOrigins,
        boolean seedDemo,
        boolean demoMode,
        @DefaultValue("America/Sao_Paulo") ZoneId timeZone,
        @DefaultValue LoginLimit loginLimit,
        @DefaultValue DemoLimits demoLimits,
        @DefaultValue DemoReset demoReset) {

    /**
     * @param trustedProxyHops quantos proxies confiáveis anexam ao X-Forwarded-For; 0 ignora o header
     */
    public record LoginLimit(
            @DefaultValue("5") int maxFailures,
            @DefaultValue("60") int windowSeconds,
            @DefaultValue("0") int trustedProxyHops) {
    }

    /** Expiração do conteúdo criado por visitantes; só vale junto com o modo demonstração. */
    public record DemoReset(
            @DefaultValue("false") boolean enabled,
            @DefaultValue("24") int maxAgeHours,
            @DefaultValue("60") int intervalMinutes) {

        public DemoReset {
            // Idade zero apagaria tudo o que visitantes criaram; intervalo zero impede o boot
            if (maxAgeHours < 1 || intervalMinutes < 1) {
                throw new IllegalArgumentException("DEMO_RESET_MAX_AGE_HOURS e DEMO_RESET_INTERVAL_MINUTES devem ser maiores que zero");
            }
        }
    }

    /** Tetos aplicados somente em modo demonstração. */
    public record DemoLimits(
            @DefaultValue("15") int projects,
            @DefaultValue("200") int tasks,
            @DefaultValue("500") int comments,
            @DefaultValue("50") int commentsPerTask,
            @DefaultValue("100") int activityPerTask,
            @DefaultValue("300") int notificationsPerUser) {
    }
}
