# Verificação de acesso e pagamento — 11/12/2026

## Acesso
- Na investigação de 30/11, o domínio personalizado respondeu 403 na raiz e 404 em /login, servidor hcdn; o endereço Lovable respondeu 200.
- Em 11/12, HTTP simples respondeu 200 na raiz e /login do domínio; Chromium recebeu HTTP 403 em /login, mas renderizou a tela de login. Isso não comprova resolução do status incorreto da hospedagem externa.
- https://fresh-project-guide.lovable.app/login respondeu 200 e renderizou os campos e botão Entrar, sem erros de execução.
- O domínio não está conectado a este projeto na Lovable. DNS público usa ns1.dns-parking.com/ns2.dns-parking.com. Não há acesso ao painel da hospedagem externa para corrigir permissões ou status HTTP.
- Login autenticado não testado: a ferramenta recusou gerar sessão para o Supabase externo. Não foram solicitadas senhas.
- Nenhuma alteração em aplicativo, usuários, banco, RLS ou autenticação foi aplicada: o erro observado ocorre na hospedagem externa.

## Aviso da imagem
- ID de evento: 49842759221134040.
- Banco: recebido 10/12/2026 às 20:23:20 UTC (17:23:20 em Brasília), status security_failed, attempts=1, last_error=Missing headers.
- Payload atual contém apenas {"id":49842759221134040}; não contém data.id, tipo, referência de usuário ou pagador.
- AdminWebhooks.handleRetry envia apenas {id:eventId} a mp-webhook, sem x-signature/x-request-id; isso explica como uma tentativa manual pode gerar esse estado e substituir os detalhes via upsert. Não há evidência suficiente para afirmar quem clicou ou se houve clique neste caso.
- Consulta desse ID como pagamento no Mercado Pago: 404 Payment not found. ID de evento não deve ser tratado como ID de pagamento.
- Nenhuma renovação vinculada a esse ID nem entre 20:10 e 20:40 UTC de 10/12.

## Tentativa real próxima ao horário
- Busca Mercado Pago de 19:30 a 21:00 UTC retornou um pagamento: 194523064020.
- external_reference corresponde ao perfil Marlene Soares da Silva; a referência identifica a conta da plataforma, não necessariamente o titular do cartão.
- Plano semestral, R$ 149,90, criado 20:22:43 UTC (17:22:43 Brasília).
- rejected / cc_rejected_high_risk; date_approved=null, live_mode=true.
- A recusa é do controle de risco do Mercado Pago. Não é pagamento confirmado.
- Proximidade de horário não comprova vínculo com o evento da imagem: faltam os detalhes originais.
- Nenhum pagamento foi reprocessado e nenhum acesso foi alterado.
