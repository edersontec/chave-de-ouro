# Chave de Ouro

Aplicação web em **Node.js** desenvolvida a partir dos wireframes em Excalidraw ([`docs/02-app-wireframes`](docs/02-app-wireframes)), permitindo criptografar textos com senha combinada, compartilhar um link único e descriptografar apenas com a senha correta.

## Telas e Rotas

1. **Home (`/`)**: Lista os textos cifrados armazenados (`ID` + prévia em hexadecimal) e exibe o botão `novo texto`.
2. **Sobre (`/sobre`)**: Explica o passo a passo para criptografar e descriptografar.
3. **Novo Texto (`/novo`)**: Formulário com `Texto legível:` e `Senha:` para cifrar a mensagem.
4. **Texto Cifrado (`/:id`)**: Exibe o `ID`, o texto cifrado completo e os botões `descriptografar` e `compartilhar link`.
5. **Informar Senha (`/:id/senha`)**: Solicita a senha combinada para liberar o conteúdo.
6. **Texto Revelado (`/:id/texto`)**: Exibe o texto original descriptografado (protegido por token temporário em memória/cookie `HttpOnly`) e o botão `compartilhar texto`.

## Segurança

- Criptografia autenticada **AES-256-GCM** usando módulos nativos do Node.js (`node:crypto`).
- Derivação de chave via **scrypt** com `salt` aleatório de 16 bytes e `iv` único de 12 bytes por mensagem.
- Senhas e textos legíveis **nunca** são persistidos em disco (`data/messages.json` armazena apenas `id`, `ciphertext`, `salt`, `iv`, `authTag` e `createdAt`).
- Sem dependências externas (zero `node_modules`).

## Como executar

Requisito: **Node.js >= 18**

```bash
# Iniciar servidor (padrão: http://localhost:3000)
npm start
# ou
node server.js

# Executar testes automatizados
npm test
# ou
node --test

# Aplicar migrations ao PostgreSQL configurado em DB_EXTERNA_DATABASE_URL
npm run migrate:up
```

Configure `DB_EXTERNA_DATABASE_URL` no ambiente ou no arquivo `.env` antes de executar as migrations. Para criar uma migration, use `npm run migrate:create -- nome_da_migration`. Para reverter a migration mais recente, use `npm run migrate:down`.

Variáveis de ambiente:
- `PORT`: porta HTTP (padrão `3000`)
- `HOST`: endereço de bind (padrão `0.0.0.0`)
- `DB_EXTERNA_DATABASE_URL`: URL de conexão do PostgreSQL usado pela aplicação e pelas migrations

## Arquitetura (MVC)

```
src/
  models/       crypto.js, storage.js, messages.js (regras), revealTokens.js
  views/        views.js (templates HTML)
  controllers/  pagesController.js (telas), apiController.js (/api/*)
  http/         helpers.js (body, cookies, respostas)
  app.js        tabela de rotas [método, regex, handler]
```

## Modalidades de geração e cobrança Pix

Textos de até 50 caracteres seguem gratuitos. Para textos maiores, o autor pode limitar a mensagem aos primeiros 50 caracteres, pagar R$ 10,00 para criar a mensagem completa ou criar gratuitamente e cobrar R$ 1,00 do leitor por visualização única de cinco minutos. O leitor continua precisando da senha combinada.

Antes de iniciar uma versão com as modalidades, execute `npm run migrate:up` no ambiente conectado ao PostgreSQL. As migrations criam a estrutura original e adicionam o esquema de pagamentos. Configure `ABACATEPAY_API_KEY` e `ABACATEPAY_WEBHOOK_SECRET` no ambiente do servidor. A chave de teste da AbacatePay pode ser usada para simular Pix; o webhook deve assinar o evento `transparent.completed` e apontar para `/webhooks/abacatepay`. A cobrança expira após 30 minutos. Consulte a [especificação da funcionalidade](docs/03-geracao-paga/especificacao.md) para fluxo, estados e critérios.

Sem as credenciais, os modos gratuitos continuam disponíveis e as cobranças respondem com aviso de configuração ausente.
