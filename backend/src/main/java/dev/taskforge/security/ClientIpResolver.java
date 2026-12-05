package dev.taskforge.security;

import dev.taskforge.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Descobre o IP do cliente. O X-Forwarded-For só vale atrás de proxy confiável, e é lido da direita
 * para a esquerda: o que o cliente escreve fica à esquerda do que o proxy anexa.
 */
@Component
public class ClientIpResolver {

    private static final Pattern INTERNAL = Pattern.compile(
            "^(10\\.|127\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.|100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.|::1$|f[cd][0-9a-f]{2}:).*");

    private final int trustedHops;

    public ClientIpResolver(AppProperties properties) {
        this.trustedHops = properties.loginLimit().trustedProxyHops();
    }

    public String resolve(HttpServletRequest request) {
        if (trustedHops <= 0) {
            return request.getRemoteAddr();
        }
        List<String> chain = new ArrayList<>();
        for (String header : Collections.list(request.getHeaders("X-Forwarded-For"))) {
            for (String part : header.split(",")) {
                if (!part.isBlank()) {
                    chain.add(part.trim());
                }
            }
        }
        // Saltos internos da plataforma no fim da cadeia não identificam ninguém
        while (!chain.isEmpty() && INTERNAL.matcher(chain.get(chain.size() - 1)).matches()) {
            chain.remove(chain.size() - 1);
        }
        return chain.size() < trustedHops ? request.getRemoteAddr() : chain.get(chain.size() - trustedHops);
    }
}
