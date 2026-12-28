"use strict";

function formatarData(isoString) {
  const data = new Date(isoString);

  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0'); // Mês começa em 0
  const ano = String(data.getFullYear()).slice(-2); // Pega os 2 últimos dígitos
  
  const horas = String(data.getHours()).padStart(2, '0');
  const minutos = String(data.getMinutes()).padStart(2, '0');
  const segundos = String(data.getSeconds()).padStart(2, '0');

  return `${dia}-${mes}-${ano} ${horas}:${minutos}:${segundos}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderLayout({ title, activeNav, body }) {
  const navClass = (name) =>
    activeNav === name ? "nav-link active" : "nav-link";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} — Chave de Ouro</title>
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div class="page-wrapper">
    <div class="phone-frame">
      <header class="app-header">
        <a href="/" class="brand" aria-label="Chave de Ouro - Página inicial">
          <svg class="brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="7.5" cy="15.5" r="4.5"></circle>
            <path d="m21 2-9.6 9.6"></path>
            <path d="m15.5 7.5 3 3L22 7l-3-3"></path>
          </svg>
          <span>Chave de Ouro</span>
        </a>
        <nav class="nav-pill" aria-label="Navegação principal">
          <a href="/" class="${navClass("home")}">Home</a>
          <span class="nav-sep" aria-hidden="true">|</span>
          <a href="/novo" class="${navClass("novo")}">Novo</a>
          <span class="nav-sep" aria-hidden="true">|</span>
          <a href="/sobre" class="${navClass("sobre")}">Sobre</a>
        </nav>
      </header>
      <main class="main-content">
        ${body}
      </main>
    </div>
  </div>
  <script src="/app.js"></script>
</body>
</html>`;
}

function renderHome(messages) {
  let listHtml;
  if (messages.length === 0) {
    listHtml = `
      <div class="empty-state">
        <p><strong>Nenhum texto cifrado ainda.</strong></p>
        <p>Clique em <em>novo texto</em> abaixo para criar sua primeira mensagem protegida por senha.</p>
      </div>`;
  } else {
    const cards = messages
      .map((msg) => {
        const preview =
          msg.ciphertext.length > 22
            ? `${msg.ciphertext.slice(0, 22)}...`
            : msg.ciphertext;
        return `
          <a class="message-card" href="/${escapeHtml(msg.id)}" aria-label="Abrir texto cifrado ${escapeHtml(msg.id)}">
            <div class="message-card-top">
              <span class="message-id">ID: ${escapeHtml(msg.id)}</span>
              <span class="message-createdAt" aria-hidden="true">${formatarData( escapeHtml(msg.createdAt) )}</span>
            </div>
            <p class="cipher-preview">${escapeHtml(preview)}</p>
          </a>`;
      })
      .join("");
    listHtml = `<div class="card-list">${cards}</div>`;
  }

  return renderLayout({
    title: "Home",
    activeNav: "home",
    body: `
      ${listHtml}
      <div class="actions-stack">
        <a href="/novo" class="btn btn-neutral">🔏 novo texto</a>
      </div>
    `,
  });
}

function renderAbout() {
  return renderLayout({
    title: "Sobre",
    activeNav: "sobre",
    body: `
      <h1 class="screen-title">💡 Sobre / Como funciona</h1>
      <div class="panel-box">
        <div>
          <h2 class="about-section-title">- PARA CRIPTOGRAFAR</h2>
          <ul class="about-list">
            <li>Combine uma senha com seus amigos</li>
            <li>Clique em novo e digite um texto legível e uma senha (chave de ouro)</li>
            <li>Clique em criptografar</li>
            <li>Compartilhe o link com seus amigos</li>
          </ul>
        </div>
        <div>
          <h2 class="about-section-title">- PARA DESCRIPTOGRAFAR</h2>
          <ul class="about-list">
            <li>Acesse o link</li>
            <li>Digite a senha combinada (chave de ouro)</li>
            <li>Veja o conteúdo legível</li>
          </ul>
        </div>
        <div class="security-badge">
          Protegido com <strong>AES-256-GCM</strong> e derivação de chave <strong>scrypt</strong>. A senha nunca é armazenada no servidor.
        </div>
      </div>
    `,
  });
}

function renderNewForm(state = {}) {
  const errorBanner = state.error
    ? `<div class="alert alert-error" role="alert">${escapeHtml(state.error)}</div>`
    : "";
  const textoValue = state.texto ? escapeHtml(state.texto) : "";

  return renderLayout({
    title: "Novo texto",
    activeNav: "novo",
    body: `
      ${errorBanner}
      <form method="POST" action="/novo" class="main-content" data-create-form novalidate>
        <div class="field-group">
          <label for="texto-input" class="field-label">📄 Texto legível:</label>
          <textarea
            id="texto-input"
            name="texto"
            class="textarea-input"
            placeholder="Exemplo de frase"
            required
          >${textoValue}</textarea>
        </div>

        <input type="hidden" name="plan" value="free">
        <input type="hidden" name="paymentId" value="">

        <div class="field-group">
          <label for="senha-novo-input" class="field-label">🔑 Chave de ouro:</label>
          <div class="password-wrap">
            <input
              id="senha-novo-input"
              name="senha"
              type="password"
              class="text-input"
              placeholder="Digite a senha..."
              autocomplete="new-password"
              required
            >
            <button
              type="button"
              class="toggle-password-btn"
              data-toggle-password="senha-novo-input"
            >Mostrar</button>
          </div>
        </div>

        <div class="actions-stack">
          <button type="submit" class="btn btn-green">🔒 criptografar</button>
        </div>
      </form>
      <dialog class="plan-dialog" data-plan-dialog>
        <form method="dialog" class="panel-box">
          <h2>Escolha como continuar</h2>
          <label class="plan-option"><input type="radio" name="chosen-plan" value="free_limited" checked><span><strong>Grátis e limitado</strong><br>Usaremos os primeiros 50 caracteres. Leitura grátis.</span></label>
          <label class="plan-option"><input type="radio" name="chosen-plan" value="author_paid"><span><strong>Texto completo — R$ 10,00</strong><br>Você paga via Pix. Compartilhamento e leitura grátis.</span></label>
          <label class="plan-option"><input type="radio" name="chosen-plan" value="reader_paid"><span><strong>Texto completo grátis</strong><br>O leitor paga R$ 1,00 via Pix e informa a senha.</span></label>
          <div data-author-pix hidden>
            <p>Pix copia e cola</p><img class="pix-qr" alt="QR Code Pix para pagamento" data-author-pix-qr hidden><textarea class="textarea-input" readonly data-author-pix-code></textarea>
            <p data-author-payment-state role="status"></p>
          </div>
          <button type="button" class="btn btn-green" data-confirm-plan>Continuar</button>
          <button type="button" class="btn btn-neutral" data-cancel-plan>Cancelar</button>
        </form>
      </dialog>
    `,
  });
}

function renderCipherView(message) {
  const safeId = escapeHtml(message.id);
  return renderLayout({
    title: `Texto cifrado (${safeId})`,
    activeNav: "",
    body: `
      <h1 class="screen-title">🔐 Texto cifrado:</h1>
      <div class="panel-box">
        <span class="message-id">ID: ${safeId}</span>
        <p class="cipher-full">${escapeHtml(message.ciphertext)}</p>
      </div>
      <div class="actions-stack">
        <a href="/${safeId}/senha" class="btn btn-green">🔓 descriptografar</a>
        <button type="button" class="btn btn-blue" data-share-link="/${safeId}">
          🔗 compartilhar link
        </button>
      </div>
    `,
  });
}

function renderPasswordPrompt({ id, error, readerPaid = false }) {
  const safeId = escapeHtml(id);
  const errorBanner = error
    ? `<div class="alert alert-error" role="alert">${escapeHtml(error)}</div>`
    : "";

  return renderLayout({
    title: `Descriptografar (${safeId})`,
    activeNav: "",
    body: `
      ${errorBanner}
      ${readerPaid ? `<div class="alert alert-info">A senha será verificada antes de gerar um Pix de R$ 1,00. O pagamento libera uma visualização de cinco minutos.</div>` : ''}
      <form method="POST" action="/${safeId}/senha" class="panel-box" novalidate>
        <div class="field-group">
          <label for="senha-decrypt-input" class="field-label">🔑 Chave de ouro:</label>
          <div class="password-wrap">
            <input
              id="senha-decrypt-input"
              name="senha"
              type="password"
              class="text-input"
              placeholder="Digite a senha..."
              autocomplete="current-password"
              autofocus
              required
            >
            <button
              type="button"
              class="toggle-password-btn"
              data-toggle-password="senha-decrypt-input"
            >Mostrar</button>
          </div>
        </div>
        <button type="submit" class="btn btn-green">🔓 descriptografar</button>
      </form>
      <a href="/${safeId}" class="subtle-link">👈 Voltar ao texto cifrado</a>
    `,
  });
}

function renderBillingPage({ paymentId, purpose, messageId = '', texto = '', senha = '', error = '' }) {
  const safePaymentId = escapeHtml(paymentId || '');
  const safePurpose = purpose === 'author_creation' ? 'author_creation' : 'reader_view';
  const errorBanner = error ? `<div class="alert alert-error" role="alert">${escapeHtml(error)}</div>` : '';
  const isAuthor = safePurpose === 'author_creation';
  return renderLayout({
    title: 'Cobrança Pix', activeNav: '',
    body: `${errorBanner}<h1 class="screen-title">💸 Pagamento Pix</h1>
      <div class="panel-box">
        <p><strong>${isAuthor ? 'R$ 10,00 para criar seu texto completo' : 'R$ 1,00 para ler este texto'}</strong></p>
        <p>O acesso só será liberado depois da confirmação do pagamento. A mensagem continua protegida pela senha combinada.</p>
        <label for="pix-code" class="field-label">Pix copia e cola</label>
        <img class="pix-qr" alt="QR Code Pix para pagamento" data-pix-qr hidden>
        <textarea id="pix-code" class="textarea-input" readonly data-pix-code></textarea>
        <p data-payment-state role="status">Aguardando cobrança…</p>
        <button type="button" class="btn btn-blue" data-copy-pix>Copiar código Pix</button>
        <form method="POST" action="${isAuthor ? '/novo' : `/${escapeHtml(messageId)}/pagamento`}" data-payment-finish>
          ${isAuthor ? `<input type="hidden" name="texto" value="${escapeHtml(texto)}"><input type="hidden" name="senha" value="${escapeHtml(senha)}"><input type="hidden" name="plan" value="author_paid"><input type="hidden" name="paymentId" value="${safePaymentId}">` : `<input type="hidden" name="paymentId" value="${safePaymentId}"><label for="billing-password" class="field-label">Digite novamente a senha combinada</label><input id="billing-password" class="text-input" type="password" name="senha" autocomplete="current-password" required>`}
          <button type="submit" class="btn btn-green" data-finish-button disabled>${isAuthor ? 'Concluir criação' : 'Liberar leitura'}</button>
        </form>
        <a href="/cobranca" class="subtle-link">Como funcionam pagamentos, expiração e reembolso</a>
        <a href="/" class="subtle-link">Cancelar e voltar</a>
      </div>
      <script type="application/json" id="payment-context">${JSON.stringify({ id: paymentId || '', purpose: safePurpose }).replace(/</g, '\\u003c')}</script>`
  });
}

function renderBillingInfo() {
  return renderLayout({ title: 'Sobre cobranças', activeNav: '', body: `<h1 class="screen-title">Cobranças Pix</h1>
    <div class="panel-box"><p>O pagamento é confirmado pelo provedor antes de liberar a criação ou leitura.</p>
    <p>A cobrança expira 30 minutos após sua criação. Pagamentos realizados depois desse prazo não liberam acesso automaticamente; use o comprovante para solicitar suporte.</p>
    <p>Na modalidade de leitura, cada Pix libera uma visualização de até cinco minutos. Reabrir o conteúdo depois exige outra cobrança de R$ 1,00. O botão de compartilhar texto não aparece nessa modalidade.</p>
    <p>Para solicitar análise de reembolso, use o comprovante do Pix e entre em contato com o responsável pelo app. Pagamentos reembolsados não liberam novas visualizações.</p></div><a class="subtle-link" href="/">Voltar</a>` });
}

function renderRevealedText({ id, plaintext, allowShare = true }) {
  const safeId = escapeHtml(id);
  return renderLayout({
    title: `Texto revelado (${safeId})`,
    activeNav: "",
    body: `
      <h1 class="screen-title">✅ Texto revelado:</h1>
      <div class="panel-box">
        <span class="message-id">ID: ${safeId}</span>
        <p id="revealed-plaintext" class="plain-full">${escapeHtml(plaintext)}</p>
      </div>
      <div class="actions-stack">
        ${allowShare ? `<button type="button" class="btn btn-blue" data-share-text>🔗 compartilhar texto</button>` : `<p class="alert alert-info">Visualização única. Este texto não pode ser compartilhado por aqui.</p>`}
        <a href="/${safeId}" class="subtle-link">👈 Voltar ao texto cifrado</a>
      </div>
    `,
  });
}

function renderNotFound(message = "Texto cifrado não encontrado.") {
  return renderLayout({
    title: "Não encontrado",
    activeNav: "",
    body: `
      <div class="panel-box">
        <h1 class="screen-title">💥 404 — Não encontrado</h1>
        <p>${escapeHtml(message)}</p>
      </div>
      <div class="actions-stack">
        <a href="/" class="btn btn-neutral">👈 Voltar para Home</a>
      </div>
    `,
  });
}

module.exports = {
  renderHome,
  renderAbout,
  renderNewForm,
  renderCipherView,
  renderPasswordPrompt,
  renderBillingPage,
  renderBillingInfo,
  renderRevealedText,
  renderNotFound,
};
