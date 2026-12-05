package dev.taskforge.web;

import java.util.Arrays;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Todo erro sai como {"message": "..."}, sem detalhes internos. */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);
    private static final int LOGGED_FRAMES = 15;
    private static final int LOGGED_CAUSES = 8;

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Object> handleApi(ApiException error) {
        HttpHeaders headers = new HttpHeaders();
        if (error.getRetryAfterSeconds() > 0) {
            headers.set(HttpHeaders.RETRY_AFTER, Long.toString(error.getRetryAfterSeconds()));
        }
        return body(error.getStatus(), error.getMessage(), headers);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<Object> handleDenied(AccessDeniedException error) {
        return body(HttpStatus.FORBIDDEN, "Você não tem permissão para esta ação.", new HttpHeaders());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Object> handleConflict(DataIntegrityViolationException error) {
        return body(HttpStatus.CONFLICT, "A operação conflita com os dados atuais. Atualize a página e tente de novo.",
                new HttpHeaders());
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception error) {
        // As mensagens das exceções podem carregar dados pessoais: só tipo e pilha vão para o log
        LOG.error("Erro inesperado: {}", trace(error));
        return body(HttpStatus.INTERNAL_SERVER_ERROR, "Algo deu errado. Tente novamente em instantes.",
                new HttpHeaders());
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException error, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        String message = error.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(field -> field.getDefaultMessage())
                .orElse("Dados inválidos.");
        return body(HttpStatus.BAD_REQUEST, message, new HttpHeaders());
    }

    /** Erros padrão do Spring MVC (corpo ilegível, rota ou método inexistente etc.). */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception error, Object ignored, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        String message = switch (status.value()) {
            case 400 -> "Dados inválidos.";
            case 404 -> "Recurso não encontrado.";
            case 405 -> "Método não permitido.";
            case 415 -> "Formato de conteúdo não suportado.";
            default -> "Não foi possível concluir a operação.";
        };
        return body(status, message, headers);
    }

    /** Tipo e pilha da exceção e de cada causa, sem as mensagens. */
    private String trace(Throwable error) {
        StringBuilder text = new StringBuilder();
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Throwable current = error;
                current != null && seen.size() < LOGGED_CAUSES && seen.add(current);
                current = current.getCause()) {
            if (current != error) {
                text.append("\nCausado por: ");
            }
            text.append(current.getClass().getName());
            Arrays.stream(current.getStackTrace())
                    .limit(LOGGED_FRAMES)
                    .forEach(frame -> text.append("\n  at ").append(frame));
        }
        return text.toString();
    }

    private ResponseEntity<Object> body(HttpStatusCode status, String message, HttpHeaders headers) {
        return ResponseEntity.status(status).headers(headers).body(Map.of("message", message));
    }
}
