package dev.taskforge.service;

import dev.taskforge.domain.User;
import dev.taskforge.repository.UserRepository;
import dev.taskforge.security.CurrentUser;
import dev.taskforge.security.JwtService;
import dev.taskforge.web.ApiException;
import dev.taskforge.web.dto.Dtos.LoginRequest;
import dev.taskforge.web.dto.Dtos.LoginResponse;
import dev.taskforge.web.dto.Dtos.UserCreateRequest;
import dev.taskforge.web.dto.Dtos.UserResponse;
import dev.taskforge.web.dto.Dtos.UserUpdateRequest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    private final DemoPolicy demo;

    public UserService(
            UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService, DemoPolicy demo) {
        this.demo = demo;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        User user = users.findByEmail(normalize(request.email()))
                .filter(candidate -> fitsBcrypt(request.password())
                        && passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "E-mail ou senha incorretos."));
        if (!user.isActive()) {
            throw ApiException.forbidden("Esta conta está desativada.");
        }
        return new LoginResponse(jwtService.issue(user.getId()), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public UserResponse get(Long id) {
        return UserResponse.from(find(id));
    }

    @Transactional(readOnly = true)
    public List<UserResponse> list(CurrentUser viewer) {
        // E-mail é dado pessoal: quem não gerencia a equipe recebe a lista sem ele
        return users.findAllByOrderByNameAsc().stream()
                .map(user -> viewer.canManage() ? UserResponse.from(user) : UserResponse.withoutEmail(user))
                .toList();
    }

    @Transactional
    public UserResponse create(UserCreateRequest request) {
        demo.checkUserManagement();
        if (!fitsBcrypt(request.password())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A senha é longa demais.");
        }
        String email = normalize(request.email());
        if (users.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Este e-mail já está cadastrado.");
        }
        String hash = passwordEncoder.encode(request.password());
        return UserResponse.from(users.save(new User(request.name().trim(), email, hash, request.role())));
    }

    @Transactional
    public UserResponse update(Long id, UserUpdateRequest request, CurrentUser actor) {
        demo.checkUserManagement();
        // Impede que o último admin se rebaixe ou se desative e deixe o sistema sem gestão
        if (id.equals(actor.id())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Você não pode alterar a própria conta.");
        }
        User user = find(id);
        if (request.role() != null) {
            user.setRole(request.role());
        }
        if (request.active() != null) {
            user.setActive(request.active());
        }
        return UserResponse.from(user);
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("Usuário não encontrado."));
    }

    /** O BCrypt só aceita 72 bytes, e caracteres acentuados ocupam mais de um. */
    private boolean fitsBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= BCRYPT_MAX_BYTES;
    }

    private String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
