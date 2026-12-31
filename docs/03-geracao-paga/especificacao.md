# Especificação: geração e leitura de textos com cobrança

## Estado

Implementação inicial no app. Para habilitar cobranças, execute `npm run migrate:up` e configure as credenciais de teste da AbacatePay no ambiente do servidor.

## Objetivo

Oferecer três modalidades para criar e compartilhar textos criptografados. O autor escolhe uma modalidade quando o texto ultrapassa o limite gratuito; o link continua compartilhável e a regra de cobrança define quem paga para criar ou ler a mensagem.

## Vocabulário

- **Autor**: pessoa que escreve e cria a mensagem.
- **Leitor**: pessoa que abre o link compartilhado e tenta ler a mensagem.
- **Texto curto**: até 50 caracteres, inclusive.
- **Texto longo**: mais de 50 caracteres.
- **Conteúdo integral**: texto completo originalmente enviado pelo autor.

## Regras funcionais

| Modalidade | Geração | Compartilhamento | Leitura |
| --- | --- | --- | --- |
| 1. Grátis e limitado | Gratuita; para texto longo, salva no máximo os primeiros 50 caracteres | Gratuito | Gratuita |
| 2. Autor paga | R$ 10,00 via Pix para gerar texto longo | Gratuito | Gratuita após a criação confirmada |
| 3. Leitor paga | Gratuita para texto longo | Gratuito | R$ 1,00 via Pix por mensagem/leitura, conforme a regra de cobrança definida |

Textos com até 50 caracteres seguem pela modalidade gratuita sem exibir o seletor. O limite é inclusivo: exatamente 50 caracteres é curto; 51 é longo.

## Fluxo de criação

1. O autor preenche o texto e a senha, como no fluxo atual, e aciona **Criptografar**.
2. O servidor mede o texto recebido. Para até 50 caracteres, cria a mensagem normalmente como gratuita.
3. Para mais de 50 caracteres, a interface apresenta um diálogo com as três opções e seus preços/regras:
   - **Grátis e limitado**: usar apenas os primeiros 50 caracteres.
   - **Pagar R$ 10,00**: criar o texto completo; leitura gratuita.
   - **Grátis para criar**: criar o texto completo; leitor paga R$ 1,00 para ler.
4. Cancelar o diálogo não cria mensagem nem inicia cobrança.
5. Na modalidade 2, o servidor cria uma cobrança Pix de R$ 10,00. Só após confirmação confiável do pagamento o texto completo é criptografado/persistido e o autor recebe o link. Pagamento pendente, recusado ou expirado não libera a criação paga.
6. Nas modalidades 1 e 3, a mensagem é criada sem cobrança ao autor. A opção escolhida e a política de leitura ficam associadas ao registro.
7. O link de compartilhamento funciona para qualquer modalidade e não deve revelar o texto original.

## Fluxo de leitura

1. O leitor abre o link e informa a senha combinada, conforme o fluxo atual.
2. Para modalidades 1 e 2, a leitura permanece gratuita após a senha correta.
3. Para modalidade 3, antes de liberar o conteúdo integral, o leitor recebe aviso explícito de cobrança de R$ 1,00 e inicia o Pix.
4. O conteúdo integral só é liberado após confirmação de pagamento pelo servidor e validação da senha correta. Não confiar em retorno do navegador como prova de pagamento.
5. Pagamento pendente/recusado/expirado não libera conteúdo. Permitir tentar novamente sem criar cobranças duplicadas indevidas.
6. Após pagamento confirmado, aplicar a regra de acesso definida para a mensagem (ver decisões em aberto). O pagamento deve ser vinculado à mensagem e ao estado de acesso, sem guardar texto legível.

## Integração Pix / AbacatePay

- Criar cobranças no backend usando credenciais em variáveis de ambiente; nunca expor segredo no navegador ou no repositório.
- Usar valores em centavos: `1000` para R$ 10,00 e `100` para R$ 1,00.
- Associar cada cobrança ao ID interno da mensagem, modalidade e finalidade (`criacao` ou `leitura`) por metadados/referência não sensível.
- Confirmar pagamento por webhook autenticado/validado conforme documentação vigente do provedor. Implementar idempotência para eventos repetidos.
- Manter estados explícitos, por exemplo: `pending`, `paid`, `expired`, `canceled`, `failed`.
- Não registrar senha, texto original, QR Code completo ou segredo nos logs.
- A API e o fluxo de webhook devem validar valor, finalidade e vínculo da cobrança antes de alterar acesso.
- Definir URLs de retorno/webhook e credenciais por ambiente. Testar primeiro em sandbox.

## Persistência e arquitetura

O projeto atual usa `messages.js` para regras de mensagem, `storage.js` para persistência, `pagesController.js` e `apiController.js` para rotas, e `views.js`/`public/app.js` para interface. A implementação deve se integrar a essas camadas sem armazenar texto legível.

O registro de mensagem precisará de metadados de modalidade e acesso, por exemplo:

```json
{
  "plan": "free_limited | author_paid | reader_paid",
  "access": "free | payment_required",
  "createdAt": "ISO-8601"
}
```

Os registros de cobrança devem guardar somente os identificadores do provedor, mensagem relacionada, finalidade, valor, estado e timestamps necessários. Nunca incluir plaintext nem senha. O esquema final deve considerar compatibilidade com registros atuais sem esses campos.

## Segurança e privacidade

- O servidor deve impor limite e modalidade; validações apenas no cliente são insuficientes.
- A senha atual continua sendo necessária para descriptografar. O pagamento não substitui nem revela a senha.
- A cobrança de leitura deve liberar apenas a mensagem correspondente, segundo a política definida; não aceitar um `messageId` arbitrário sem checagem de pagamento.
- Não devolver texto legível antes de validar senha e, quando aplicável, pagamento.
- Proteger endpoints contra repetição, adulteração de valor/status e enumeração de IDs.
- Respostas de checkout não devem incluir dados pessoais ou conteúdo da mensagem.

## Interface e mensagens

O diálogo para textos longos deve descrever claramente quem paga, quanto paga e o que recebe. Sugestão de conteúdo:

- **Grátis e limitado** — “Seu texto será reduzido aos primeiros 50 caracteres. Compartilhamento e leitura grátis.”
- **Texto completo — R$ 10,00** — “Você paga via Pix para criar o texto completo. Compartilhamento e leitura grátis para quem tiver o link e a senha.”
- **Texto completo grátis** — “Você cria e compartilha gratuitamente. O leitor paga R$ 1,00 via Pix para acessar o texto completo e também precisa da senha.”

Mostrar estado da cobrança, instruções Pix, confirmação/erro e ação para tentar novamente. Não afirmar que o pagamento foi concluído até confirmação do backend.

## Critérios de aceite

- Texto com 50 caracteres ou menos é criado sem diálogo e sem cobrança.
- Texto com 51 ou mais caracteres oferece exatamente as três modalidades.
- Na modalidade limitada, somente os primeiros 50 caracteres podem ser recuperados e compartilhados.
- A modalidade do autor exige pagamento confirmado de R$ 10,00 antes de criar a mensagem integral; a leitura não exige pagamento adicional.
- A modalidade do leitor permite criar/compartilhar sem cobrança e não libera o conteúdo integral antes da confirmação de R$ 1,00 e da senha correta.
- Falhas, cancelamentos e pagamentos pendentes não liberam recursos pagos.
- Webhooks repetidos não duplicam criação nem concessão de acesso.
- Conteúdo legível e senhas continuam fora do armazenamento persistente e dos logs.
- Mensagens antigas continuam legíveis pelo fluxo anterior.

## Decisões definidas

1. Contar pontos de código Unicode depois de normalizar em NFC; espaços e quebras de linha contam.
2. O pagamento de R$ 1,00 libera uma visualização única de cinco minutos. Reabrir exige senha e novo pagamento. A interface de leitura não oferece compartilhamento.
3. Validar a senha antes de criar a cobrança do leitor; pedir a senha novamente para consumir o pagamento e abrir a visualização.
4. Cobranças expiram em 30 minutos. A rota `/cobranca` explica expiração e como solicitar análise de reembolso.
5. Usar AbacatePay em modo teste até as credenciais serem configuradas; validar eventos no webhook assinado.
6. A modalidade limitada preserva automaticamente os primeiros 50 caracteres.

## Plano de implementação sugerido

## Configuração e operação

1. Execute `npm run migrate:up` no banco usado pela aplicação. Mensagens antigas recebem `plan = 'free'`.
2. Cadastre `ABACATEPAY_API_KEY` com permissão `TRANSPARENT:CREATE` e `ABACATEPAY_WEBHOOK_SECRET` com no mínimo 32 caracteres.
3. Cadastre o endpoint público `POST /webhooks/abacatepay` para `transparent.completed` e `transparent.refunded`.
4. Use primeiro a chave `abc_dev_` e simule pagamentos. Confirmação de navegador não libera acesso; somente webhook com segredo e HMAC válidos.
5. Cobranças pendentes expiram localmente após 30 minutos, alinhadas ao `expiresIn` enviado à API.

## Fontes da integração

- [Criar cobrança Pix transparente](https://docs.abacatepay.com/pages/transparents/create)
- [Eventos de checkout transparente](https://docs.abacatepay.com/pages/webhooks/events/transparent)
- [Segurança dos webhooks](https://docs.abacatepay.com/pages/notificacoes/seguranca)

## Simular um pagamento

O código Pix que apareceu é apenas a cobrança criada; não cole no app do banco. Para simular sem movimentar dinheiro, use uma chave da AbacatePay em Modo Teste — ela começa com abc_dev_ — e chame o endpoint de simulação com o ID da cobrança. A AbacatePay marca o Pix como pago e envia o evento transparent.completed. Documentação da simulação

O ID necessário é o provider_id salvo no banco. Você pode encontrá-lo assim:

```sql
SELECT provider_id, status, amount
FROM public.pagamentos
ORDER BY created_at DESC
LIMIT 5;
```

No PowerShell, use o provider_id da cobrança pendente:

```ps
Invoke-RestMethod -Method Post `
  -Uri "https://api.abacatepay.com/v2/transparents/simulate-payment?id=SEU_PROVIDER_ID" `
  -Headers @{ Authorization = "Bearer $env:ABACATEPAY_API_KEY" }
```

Como o app libera o acesso após receber o webhook, o webhook precisa alcançar seu computador por uma URL pública temporária, como um túnel HTTPS. Sem o túnel, a simulação pode marcar o pagamento como pago na AbacatePay, mas o app local não receberá a confirmação.
