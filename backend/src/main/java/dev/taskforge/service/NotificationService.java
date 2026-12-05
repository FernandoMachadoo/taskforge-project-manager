package dev.taskforge.service;

import dev.taskforge.domain.Notification;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.User;
import dev.taskforge.repository.NotificationRepository;
import dev.taskforge.security.CurrentUser;
import dev.taskforge.web.ApiException;
import dev.taskforge.web.dto.Dtos.NotificationResponse;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notifications;

    private final DemoPolicy demo;

    public NotificationService(NotificationRepository notifications, DemoPolicy demo) {
        this.notifications = notifications;
        this.demo = demo;
    }

    /** Ninguém é notificado da própria ação. */
    public void notify(User recipient, CurrentUser actor, Task task, String message) {
        if (recipient != null && !recipient.getId().equals(actor.id())) {
            notifications.save(new Notification(recipient, task, message));
            demo.rotateNotifications(recipient.getId());
        }
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(CurrentUser user) {
        return notifications.findTop30ByUserIdOrderByCreatedAtDesc(user.id()).stream()
                .map(NotificationResponse::from)
                .toList();
    }

    @Transactional
    public void markRead(Long id, CurrentUser user) {
        notifications.findByIdAndUserId(id, user.id())
                .orElseThrow(() -> ApiException.notFound("Notificação não encontrada."))
                .markRead();
    }

    @Transactional
    public void markAllRead(CurrentUser user) {
        notifications.markAllRead(user.id());
    }
}
