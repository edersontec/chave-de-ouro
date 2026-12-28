(function () {
  'use strict';

  function showToast(message) {
    let toast = document.getElementById('app-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(function () {
      toast.classList.remove('visible');
    }, 2400);
  }

  async function copyText(text, successMessage) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
      return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
    showToast(successMessage);
  }

  function startPaymentPage() {
    const contextNode = document.getElementById('payment-context');
    if (!contextNode) return;
    let context;
    try { context = JSON.parse(contextNode.textContent); } catch { return; }
    const code = document.querySelector('[data-pix-code]');
    const qr = document.querySelector('[data-pix-qr]');
    const state = document.querySelector('[data-payment-state]');
    const finish = document.querySelector('[data-finish-button]');
    async function poll() {
      try {
        const response = await fetch('/api/payments/' + encodeURIComponent(context.id), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Não foi possível consultar a cobrança.');
        if (code && data.brCode) code.value = data.brCode;
        if (qr && typeof data.qrCode === 'string' && data.qrCode.startsWith('data:image/png;base64,')) {
          qr.src = data.qrCode;
          qr.hidden = false;
        }
        if (data.status === 'paid') {
          if (state) state.textContent = 'Pagamento confirmado. Informe a senha para liberar a leitura.';
          if (finish) finish.disabled = false;
          return;
        }
        if (state) state.textContent = data.status === 'pending' ? 'Aguardando confirmação do Pix…' : 'Cobrança: ' + data.status;
      } catch (error) { if (state) state.textContent = error.message; }
      window.setTimeout(poll, 2500);
    }
    poll();
  }

  function setupCreatePlans() {
    const form = document.querySelector('[data-create-form]');
    const dialog = document.querySelector('[data-plan-dialog]');
    if (!form || !dialog) return;
    const planInput = form.querySelector('[name="plan"]');
    const paymentInput = form.querySelector('[name="paymentId"]');
    const confirm = dialog.querySelector('[data-confirm-plan]');
    const pixPanel = dialog.querySelector('[data-author-pix]');
    const pixCode = dialog.querySelector('[data-author-pix-code]');
    const pixQr = dialog.querySelector('[data-author-pix-qr]');
    const state = dialog.querySelector('[data-author-payment-state]');
    let pendingPayment = '';

    form.addEventListener('submit', function (event) {
      const text = form.querySelector('[name="texto"]').value.normalize('NFC');
      if (Array.from(text).length <= 50 || planInput.value !== 'free') return;
      event.preventDefault();
      dialog.showModal();
    });
    dialog.querySelector('[data-cancel-plan]').addEventListener('click', function () { dialog.close(); });
    confirm.addEventListener('click', async function () {
      const selected = dialog.querySelector('[name="chosen-plan"]:checked').value;
      if (selected !== 'author_paid') {
        planInput.value = selected;
        paymentInput.value = '';
        form.requestSubmit();
        return;
      }
      if (pendingPayment) {
        const statusResponse = await fetch('/api/payments/' + encodeURIComponent(pendingPayment), { cache: 'no-store' });
        const statusData = await statusResponse.json();
        if (statusData.status === 'paid') {
          planInput.value = 'author_paid';
          paymentInput.value = pendingPayment;
          form.requestSubmit();
        } else if (state) state.textContent = 'Aguardando confirmação do Pix…';
        return;
      }
      confirm.disabled = true;
      if (state) state.textContent = 'Gerando cobrança Pix…';
      try {
        const response = await fetch('/api/payments', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ purpose: 'author_creation' }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Não foi possível gerar o Pix.');
        pendingPayment = data.id;
        pixPanel.hidden = false;
        pixCode.value = data.brCode || '';
        if (typeof data.qrCode === 'string' && data.qrCode.startsWith('data:image/png;base64,')) {
          pixQr.src = data.qrCode;
          pixQr.hidden = false;
        }
        confirm.textContent = 'Verificar pagamento';
        if (state) state.textContent = 'Aguardando confirmação do Pix…';
        const poll = async function () {
          if (!pendingPayment) return;
          try {
            const check = await fetch('/api/payments/' + encodeURIComponent(pendingPayment), { cache: 'no-store' });
            const result = await check.json();
            if (result.brCode) pixCode.value = result.brCode;
            if (typeof result.qrCode === 'string' && result.qrCode.startsWith('data:image/png;base64,')) {
              pixQr.src = result.qrCode;
              pixQr.hidden = false;
            }
            if (result.status === 'paid') {
              if (state) state.textContent = 'Pagamento confirmado. Clique em “Verificar pagamento” para criar o texto.';
              confirm.disabled = false;
              return;
            }
          } catch {}
          window.setTimeout(poll, 2500);
        };
        confirm.disabled = false;
        poll();
      } catch (error) {
        if (state) state.textContent = error.message;
        confirm.disabled = false;
      }
    });
  }

  document.addEventListener('click', async function (event) {
    const shareLinkBtn = event.target.closest('[data-share-link]');
    if (shareLinkBtn) {
      const targetUrl = window.location.origin + shareLinkBtn.getAttribute('data-share-link');
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Chave de Ouro — Texto cifrado',
            url: targetUrl,
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await copyText(targetUrl, 'Link copiado!');
      } catch {
        showToast('Não foi possível copiar o link.');
      }
      return;
    }

    const shareTextBtn = event.target.closest('[data-share-text]');
    if (shareTextBtn) {
      const sourceEl = document.getElementById('revealed-plaintext');
      const text = sourceEl ? sourceEl.textContent : '';
      if (!text) return;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Chave de Ouro — Texto revelado',
            text: text,
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await copyText(text, 'Texto copiado!');
      } catch {
        showToast('Não foi possível copiar o texto.');
      }
      return;
    }

    const toggleBtn = event.target.closest('[data-toggle-password]');
    if (toggleBtn) {
      const inputId = toggleBtn.getAttribute('data-toggle-password');
      const input = document.getElementById(inputId);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      toggleBtn.textContent = isHidden ? 'Ocultar' : 'Mostrar';
    }

    const copyPixBtn = event.target.closest('[data-copy-pix]');
    if (copyPixBtn) {
      const input = document.querySelector('[data-pix-code]');
      if (input && input.value) copyText(input.value, 'Código Pix copiado!');
    }
  });
  setupCreatePlans();
  startPaymentPage();
})();
