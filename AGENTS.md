# Guia para agentes e contribuidores

Este arquivo descreve como implementar funcionalidades novas na Chave de Ouro. Leia também o `README.md` e, quando a mudança afetar uma funcionalidade especificada, os documentos correspondentes em `docs/`.

## Visão estrutural

O projeto usa Node.js (18 ou superior) e CommonJS. O servidor principal é HTTP nativo; não há framework de rotas. A aplicação segue uma separação simples por responsabilidades:

| Caminho | Responsabilidade |
| --- | --- |
| `server.js` | Carrega `.env`, configura host/porta e inicia o servidor da aplicação. |
| `src/app.js` | Cria o servidor, instancia dependências e declara a tabela de rotas e arquivos estáticos. |
| `src/controllers/pagesController.js` | Fluxos das páginas HTML e formulários. |
| `src/controllers/apiController.js` | Endpoints JSON em `/api/*`. |
| `src/models/` | Regras de domínio, criptografia, persistência e integrações externas. |
| `src/http/helpers.js` | Leitura e limite de tamanho do corpo, cookies, respostas HTML/JSON e redirecionamentos. |
| `src/views/views.js` | Templates HTML gerados no servidor. |
| `public/app.js` | Interações no navegador. |
| `public/styles.css` | Estilos. |
| `migrations/` | Migrações versionadas do esquema PostgreSQL, executadas com `node-pg-migrate`. |
| `tests/` | Testes com o executor nativo `node:test`. |
| `docs/` | Especificações, wireframes e instruções operacionais. |

As mensagens e cobranças usam PostgreSQL por meio de `pg` (`src/models/storage.js` e `src/models/payments.js`). `data/` contém dados legados/de desenvolvimento; não presuma que seja o armazenamento ativo. Migrações SQL e configuração de ambiente devem acompanhar mudanças que alterem o esquema ou integrações.

## Roteiro para implementar uma funcionalidade

1. **Defina o comportamento**: registre entradas, validações, estados, erros e critérios de aceite. Confira especificações e wireframes existentes em `docs/`. Preserve os fluxos atuais quando a mudança não os substituir.
2. **Localize a camada correta**: mantenha regra de negócio em `src/models/`, persistência e SQL no store apropriado, protocolo HTTP nos controladores/helpers, apresentação em `src/views/views.js` e comportamento interativo em `public/app.js`.
3. **Implemente o fluxo completo**: para uma página, conecte a rota em `src/app.js`, controlador, view e, se necessário, JavaScript/CSS. Para JSON, adicione a rota `/api/*` e o handler em `apiController.js`. Evite duplicar regras entre interfaces: ambas devem chamar a mesma lógica de domínio.
4. **Valide no servidor**: trate dados ausentes, tipos e limites mesmo que o navegador já valide. Use parâmetros SQL (`$1`, `$2`, etc.), nunca concatene entrada do usuário em consultas. Responda com códigos HTTP coerentes e mensagens seguras.
5. **Trate persistência e compatibilidade**: se adicionar campos ou tabelas, crie uma migration em `migrations/` e atualize consultas, mapeamento de linhas e gravação. Considere registros antigos sem o novo campo e forneça um padrão compatível quando fizer sentido.
6. **Atualize a documentação**: ajuste `README.md` para mudanças visíveis de uso/configuração e a especificação pertinente em `docs/` para regras de produto ou integração.
7. **Verifique a mudança**: rode `npm test` (ou `node --test`) e, quando houver alteração de interface/rotas, exercite o fluxo HTTP correspondente. Registre limitações de teste que dependam de PostgreSQL ou credenciais externas.

## Convenções de implementação

- Mantenha módulos pequenos e com uma responsabilidade clara; use `async`/`await` para operações de banco e rede.
- Siga o estilo do arquivo editado (há arquivos com aspas simples e outros com aspas duplas); não faça reformatação ampla sem necessidade.
- Registre as novas rotas na tabela de `src/app.js` com método e padrão explícitos. Preserve a ordem e as verificações necessárias para rotas com segmentos semelhantes.
- Use os helpers HTTP existentes para manter cabeçalhos de segurança, limites de corpo, cache e formato de resposta consistentes.
- Escape valores variáveis exibidos em HTML. Não incorpore texto do usuário como HTML confiável.
- Injete dependências quando o desenho existente permitir, para que regras e integrações possam ser exercitadas sem depender de serviços reais.
- Não adicione dependências sem necessidade; atualize `package.json` e `package-lock.json` quando adicionar uma.
- Para mudanças no esquema, use `node-pg-migrate`; não aplique SQL manualmente em produção como fluxo normal.
- Nomeie migrations em ordem cronológica e mantenha cada arquivo focado em uma mudança lógica. Mantenha `up` e `down` coerentes; uma migration de baseline que representa tabelas preexistentes pode ter `down` sem operação para evitar apagar dados que ela não criou.
- Quando uma migration precisar funcionar em bancos que já receberam a alteração manualmente, torne a operação idempotente (`IF NOT EXISTS`/`IF EXISTS`) sem esconder incompatibilidades de tipos ou estrutura.
- Não altere uma migration que já foi aplicada em um ambiente compartilhado; crie outra migration corretiva. Nunca reescreva ou apague dados existentes como efeito colateral de uma mudança de esquema.
- Não coloque texto legível, senhas, tokens ou credenciais em migrations. Use apenas DDL e dados de configuração que sejam seguros e necessários.

## Segurança e privacidade

- Texto legível e senha não devem ser gravados no banco, arquivos, logs ou respostas de listagem. Persista somente o necessário para o fluxo, como ciphertext e parâmetros criptográficos.
- Mantenha AES-256-GCM e parâmetros aleatórios por mensagem por meio de `src/models/crypto.js`; não crie criptografia própria nem reutilize IV.
- Não exponha segredos, credenciais de provedores ou configurações privadas no cliente. Leia segredos de variáveis de ambiente e não os inclua em commits.
- Pagamentos e outras concessões de acesso devem ser confirmados no servidor. Não confie em estado enviado pelo navegador; valide propósito, vínculo, valor, status e consumo de forma idempotente.
- Proteja conteúdo revelado com controles de acesso e cabeçalhos adequados, seguindo o uso existente de token temporário `HttpOnly` e `Cache-Control: no-store`.
- Use consultas parametrizadas e comparação segura para segredos/assinaturas quando aplicável. Erros públicos não devem revelar detalhes internos ou dados sensíveis.

## Comandos do projeto

```bash
npm start
npm test
npm run migrate:up
npm run migrate:down
npm run migrate:create -- nome_da_migration
```

`npm start` inicia `server.js`; `npm test` executa os testes com `node --test`. `migrate:up` aplica migrations pendentes, `migrate:down` reverte a migration mais recente e `migrate:create` cria um arquivo novo. Os comandos usam `DB_EXTERNA_DATABASE_URL` do ambiente ou de `.env`; nunca inclua o valor dessa variável em commits ou saídas de log.
