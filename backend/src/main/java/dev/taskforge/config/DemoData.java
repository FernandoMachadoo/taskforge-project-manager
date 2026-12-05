package dev.taskforge.config;

import static dev.taskforge.domain.TaskPriority.HIGH;
import static dev.taskforge.domain.TaskPriority.LOW;
import static dev.taskforge.domain.TaskPriority.MEDIUM;
import static dev.taskforge.domain.TaskStatus.DONE;
import static dev.taskforge.domain.TaskStatus.IN_PROGRESS;
import static dev.taskforge.domain.TaskStatus.REVIEW;
import static dev.taskforge.domain.TaskStatus.TODO;

import dev.taskforge.domain.Role;
import dev.taskforge.domain.TaskPriority;
import dev.taskforge.domain.TaskStatus;
import java.util.List;
import java.util.Optional;

/** Conteúdo fictício da demonstração. Os índices apontam para as listas de pessoas e projetos. */
public final class DemoData {

    static final int ADMIN = 0;
    static final int MANAGER = 1;
    static final int MEMBER = 2;
    private static final int TIAGO = 3;
    private static final int BEATRIZ = 4;

    private static final int CHECKOUT = 0;
    private static final int SUPPORT = 1;
    private static final int SECURITY = 2;
    private static final int MOBILE = 3;

    record Person(String name, String email, Role role) {
    }

    record DemoProject(String name, String description) {
    }

    record Remark(int author, String body, int hoursAgo) {
    }

    record DemoTask(
            int project,
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            int assignee,
            int dueInDays,
            List<Remark> remarks) {
    }

    static final List<Person> PEOPLE = List.of(
            new Person("Helena Duarte", "admin@taskforge.dev", Role.ADMIN),
            new Person("Rafael Mendes", "gerente@taskforge.dev", Role.MANAGER),
            new Person("Camila Rocha", "membro@taskforge.dev", Role.MEMBER),
            new Person("Tiago Nunes", "tiago@taskforge.dev", Role.MEMBER),
            new Person("Beatriz Lopes", "beatriz@taskforge.dev", Role.MEMBER));

    static final List<DemoProject> PROJECTS = List.of(
            new DemoProject("Novo checkout", "Reformulação do fluxo de compra do e-commerce"),
            new DemoProject("Portal de suporte", "Central de chamados para clientes"),
            new DemoProject("Segurança 2026", "Plano anual de melhorias de segurança"),
            new DemoProject("App de entregas", "Aplicativo para acompanhar pedidos em rota"));

    static final List<DemoTask> TASKS = List.of(
            task(CHECKOUT, "Mapear jornada de checkout",
                    "Levantar cada passo da compra e onde as pessoas desistem.", DONE, HIGH, MEMBER, -20),
            task(CHECKOUT, "Protótipo da nova página de produto",
                    "Versão navegável para testar com cinco clientes.", DONE, MEDIUM, TIAGO, -14),
            task(CHECKOUT, "Integrar gateway de pagamento",
                    "Cartão e Pix em ambiente de homologação, incluindo estorno.", REVIEW, HIGH, MEMBER, 2,
                    new Remark(MANAGER, "A homologação com o gateway fica pronta até quinta?", 48),
                    new Remark(MEMBER, "Sim, falta só validar o retorno de estorno.", 22)),
            task(CHECKOUT, "Revisar textos do carrinho",
                    "Deixar prazos e frete claros antes do pagamento.", IN_PROGRESS, LOW, TIAGO, 6),
            task(CHECKOUT, "Testes de carga no checkout",
                    "Simular o pico da campanha de fim de ano.", TODO, HIGH, BEATRIZ, 10),
            task(CHECKOUT, "Corrigir cálculo de frete",
                    "Valores divergem em CEPs de capitais.", IN_PROGRESS, HIGH, BEATRIZ, -2,
                    new Remark(BEATRIZ, "Encontrei o problema: arredondamento no CEP de capitais.", 3),
                    new Remark(MANAGER, "Ótimo. Inclua um teste para esses casos.", 2)),
            task(CHECKOUT, "Definir métricas de conversão",
                    "Acordar o funil e a meta do trimestre.", DONE, MEDIUM, MANAGER, -9),
            task(CHECKOUT, "Pesquisa com clientes que abandonaram",
                    "Dez entrevistas curtas sobre o motivo da desistência.", DONE, MEDIUM, TIAGO, -41),
            task(CHECKOUT, "Cupom de primeira compra",
                    "Regra de uso único por conta.", DONE, LOW, MEMBER, -33),
            task(CHECKOUT, "Salvar carrinho entre dispositivos",
                    "Recuperar os itens ao entrar em outro aparelho.", TODO, MEDIUM, MEMBER, 17),

            task(SUPPORT, "Levantar requisitos com o suporte",
                    "Acompanhar um dia de atendimento e registrar as dores.", DONE, MEDIUM, MANAGER, -25),
            task(SUPPORT, "Modelar base de tickets",
                    "Categorias, prioridades e histórico de mensagens.", DONE, HIGH, MEMBER, -16),
            task(SUPPORT, "Tela de abertura de chamado",
                    "Formulário curto, com anexo e sugestão de artigos.", IN_PROGRESS, MEDIUM, TIAGO, 4,
                    new Remark(MEMBER, "O anexo precisa aceitar capturas de tela do celular.", 20)),
            task(SUPPORT, "Regras de SLA por categoria",
                    "Prazos de primeira resposta e de solução.", TODO, HIGH, MEMBER, 12),
            task(SUPPORT, "Notificações por e-mail",
                    "Avisar o cliente a cada mudança no chamado.", TODO, LOW, BEATRIZ, 18),
            task(SUPPORT, "Importar histórico antigo",
                    "Migrar os chamados da planilha usada hoje.", REVIEW, MEDIUM, BEATRIZ, -1,
                    new Remark(BEATRIZ, "Importei uma amostra. Pode conferir as datas?", 8)),
            task(SUPPORT, "Base de artigos de ajuda",
                    "Vinte respostas para as dúvidas mais frequentes.", DONE, MEDIUM, TIAGO, -47),
            task(SUPPORT, "Pesquisa de satisfação",
                    "Uma pergunta ao encerrar o chamado.", TODO, LOW, ADMIN, 25),

            task(SECURITY, "Auditoria de acessos",
                    "Revisar quem tem permissão em cada sistema.", DONE, HIGH, MANAGER, -5),
            task(SECURITY, "Atualizar política de senhas",
                    "Novo mínimo de caracteres e fim da troca periódica.", DONE, MEDIUM, MEMBER, -3),
            task(SECURITY, "Rotacionar chaves de API",
                    "Substituir as chaves antigas sem interromper integrações.", IN_PROGRESS, HIGH, BEATRIZ, -4),
            task(SECURITY, "Treinamento da equipe",
                    "Sessão sobre golpes por e-mail e mensagens.", TODO, LOW, TIAGO, 21),
            task(SECURITY, "Plano de resposta a incidentes",
                    "Papéis, contatos e passos das primeiras horas.", TODO, MEDIUM, ADMIN, 15,
                    new Remark(MANAGER, "Podemos revisar o rascunho na próxima semana?", 30)),
            task(SECURITY, "Ativar verificação em duas etapas",
                    "Começar por quem administra a infraestrutura.", DONE, HIGH, ADMIN, -28),
            task(SECURITY, "Inventário de dependências",
                    "Listar bibliotecas sem atualização há mais de um ano.", DONE, LOW, BEATRIZ, -52),
            task(SECURITY, "Revisar backups",
                    "Restaurar uma cópia e medir o tempo gasto.", REVIEW, HIGH, ADMIN, 3),

            task(MOBILE, "Entrevistar entregadores",
                    "Entender como a rota é combinada hoje.", DONE, MEDIUM, MANAGER, -36),
            task(MOBILE, "Mapa com a posição do pedido",
                    "Atualizar a posição sem gastar muita bateria.", IN_PROGRESS, HIGH, MEMBER, 8,
                    new Remark(TIAGO, "Testei com atualização a cada 30 segundos e ficou bom.", 6)),
            task(MOBILE, "Comprovante de entrega com foto",
                    "Foto e nome de quem recebeu.", TODO, MEDIUM, TIAGO, 14),
            task(MOBILE, "Identidade visual do aplicativo",
                    "Ícone, cores e telas de abertura.", DONE, LOW, TIAGO, -22),
            task(MOBILE, "Modo sem conexão",
                    "Guardar entregas feitas em área sem sinal e enviar depois.", TODO, HIGH, BEATRIZ, 28),
            task(MOBILE, "Publicar versão de teste",
                    "Distribuir para um grupo pequeno de entregadores.", DONE, MEDIUM, BEATRIZ, -11));

    public static boolean isDemoTaskTitle(String projectName, String title) {
        return find(projectName, title).isPresent();
    }

    public static boolean isDemoRemark(String projectName, String title, String body) {
        return find(projectName, title)
                .filter(task -> task.remarks().stream().anyMatch(remark -> remark.body().equals(body)))
                .isPresent();
    }

    private static Optional<DemoTask> find(String projectName, String title) {
        return TASKS.stream()
                .filter(task -> task.title().equals(title) && PROJECTS.get(task.project()).name().equals(projectName))
                .findFirst();
    }

    private DemoData() {
    }

    public static boolean isDemoProjectName(String name) {
        return PROJECTS.stream().anyMatch(project -> project.name().equals(name));
    }

    private static DemoTask task(
            int project, String title, String description, TaskStatus status, TaskPriority priority,
            int assignee, int dueInDays, Remark... remarks) {
        return new DemoTask(project, title, description, status, priority, assignee, dueInDays, List.of(remarks));
    }
}
