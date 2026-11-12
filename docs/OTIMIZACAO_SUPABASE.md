# Otimização do Supabase — acompanhamento

Última atualização: 29/10/2026 (etapa 1)

## Evidência usada (pg_stat_statements, janela ≈ 10 dias)
| Consulta | Chamadas | Média | Total |
|---|---|---|---|
| `processed_webhooks` busca de retry (`select *`, job a cada 5 min) | 2881 | 48,7 ms | 140 s |
| `system_health` upsert (mesmo job) | 2881 | 9,3 ms | 26,8 s |
| `processed_webhooks` contagem de falhas (mesmo job) | 2881 | 6,6 ms | 19 s |
| `course_purchases` por usuário | 2827 | 4,7 ms | 13,4 s |
| `course_modules` por curso | 2720 | 4,5 ms | 12,2 s |
| `enrollments` tabela inteira (admin) | 312 | 36,7 ms | 11,5 s |
| `profiles` contagens (admin) | 343 | 28,6 ms | 9,8 s |

Confirmado: o maior consumidor individual é o job `webhook-recovery` (288 execuções/dia).
Confirmado no código: `check-subscription` gravava o perfil em TODA chamada (mesmo sem mudança) e fazia 1 gravação por curso na matrícula automática.

## Etapa 1 — concluída
- `supabase/functions/check-subscription/index.ts`: não grava o perfil quando nada mudou; matrícula automática em uma única gravação em lote. Publicado. **Não testado com usuário logado** (requer sessão).
- `supabase/functions/webhook-recovery/index.ts`: primeiro busca só IDs; só lê o conteúdo completo se houver algo a reprocessar; contagem usa só `id`. Publicado e testado: HTTP 200 `{"processed":0}`.
- `src/pages/Dashboard.tsx`: após voltar do checkout, para de consultar assim que o acesso é confirmado (antes: sempre 24 consultas).
- `src/pages/PaymentProcessing.tsx`: removida leitura duplicada do perfil a cada 5 s.
- `src/contexts/AuthContext.tsx`: `checkSubscription` passa a retornar se há assinatura.
- `src/components/CourseOverview.tsx` (antes): todos os módulos visíveis, capas carregam sob demanda.

Nada de RLS, autenticação, dados ou estrutura do banco foi alterado.

## Etapa 2 — concluída (12/11/2026)
- `src/components/admin/AdminStudents.tsx`: as 4 contagens de alunos só rodam na primeira página sem busca (antes: a cada letra digitada e a cada "carregar mais"); cursos e matrículas carregam uma vez ao abrir a tela, não a cada busca. Não testado logado (sem sessão de admin aqui).

## Pendente (próximas etapas, por prioridade)
1. Testar `check-subscription` logado (pagamento e retorno do checkout).
2. (parcial) Painel admin: matrículas ainda lidas inteiras uma vez por abertura da tela.
3. Cache em memória de `course_purchases`/`courses`/`lessons` entre páginas (hoje refeitos a cada navegação).
4. Revisar índices para `lesson_progress (user_id, completed)` e `course_purchases (user_id)` com EXPLAIN.
5. Limite de tentativas/backoff quando o banco estiver lento (login travando).

## Como medir a redução
Supabase → Reports/Query Performance: comparar chamadas e tempo total das consultas acima daqui a alguns dias. Usage → Disk IO e Egress: observar a inclinação do gráfico após 29/10/2026.
