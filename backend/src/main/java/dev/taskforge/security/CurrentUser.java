package dev.taskforge.security;

import dev.taskforge.domain.Role;

/** Identidade autenticada disponível nos controllers via @AuthenticationPrincipal. */
public record CurrentUser(Long id, String name, Role role) {

    public boolean canManage() {
        return role == Role.ADMIN || role == Role.MANAGER;
    }
}
