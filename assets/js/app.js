(function () {
  'use strict';

  let state = AnastasStorage.loadState();

  function saveAndRender() {
    AnastasStorage.saveState(state);
    render();
  }

  function render() {
    const totals = AnastasCalc.calculateTotals(state);
    const actions = AnastasCalc.buildNextActions(state, totals);
    AnastasRender.fillEventForm(state);
    AnastasRender.renderSummary(state, totals);
    AnastasRender.renderActions(actions);
    AnastasRender.renderHealth(state, totals);
    AnastasRender.renderServices(state, totals);
    AnastasRender.renderPayments(state);
    AnastasRender.renderDocuments(state, totals);
    AnastasRender.renderReport(state, totals, actions);
    renderLegacy();
  }

  function setTab(tabName) {
    document.querySelectorAll('.tab').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `tab-${tabName}`);
    });
  }

  function readServiceCard(card) {
    const service = state.services.find((item) => item.id === card.dataset.id);
    if (!service) return;
    card.querySelectorAll('[data-field]').forEach((field) => {
      service[field.dataset.field] = field.value;
    });
  }

  function readPayments(type) {
    const collection = type === 'client' ? state.clientPayments : state.supplierPayments;
    document.querySelectorAll(`[data-payment-row="${type}"]`).forEach((row) => {
      const payment = collection[Number(row.dataset.index)];
      if (!payment) return;
      row.querySelectorAll('[data-payment-field]').forEach((field) => {
        payment[field.dataset.paymentField] = field.value;
      });
    });
  }

  function readAllForms() {
    AnastasRender.readEventForm(state);
    document.querySelectorAll('[data-service-card]').forEach(readServiceCard);
    readPayments('client');
    readPayments('supplier');
  }

  function addPayment(type) {
    const payment = { amount: 0, date: '', comment: '' };
    if (type === 'client') state.clientPayments.push(payment);
    if (type === 'supplier') state.supplierPayments.push(payment);
    saveAndRender();
  }

  function removePayment(type, index) {
    const list = type === 'client' ? state.clientPayments : state.supplierPayments;
    list.splice(index, 1);
    saveAndRender();
  }

  function copyText(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }

  function currentTotals() {
    const totals = AnastasCalc.calculateTotals(state);
    const actions = AnastasCalc.buildNextActions(state, totals);
    return { totals, actions };
  }

  function handleAction(action) {
    readAllForms();
    if (action === 'save-event') saveAndRender();
    if (action === 'add-service') {
      state.services.push(AnastasStorage.createService({ lineId: String(state.services.length + 1) }));
      saveAndRender();
    }
    if (action === 'add-client-payment') addPayment('client');
    if (action === 'add-supplier-payment') addPayment('supplier');
    if (action === 'print') window.print();
    if (action === 'reset-demo' && confirm('Очистить локальные данные и начать заново?')) {
      state = AnastasStorage.createDefaultState();
      saveAndRender();
    }
    if (action === 'download-json') {
      AnastasExport.downloadText('anastas-event.json', JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
    }
    if (action === 'download-csv') {
      const { totals } = currentTotals();
      AnastasExport.downloadText('anastas-services.csv', AnastasExport.servicesToCsv(state, totals), 'text/csv;charset=utf-8');
    }
    if (action === 'copy-report') copyText(AnastasRender.byId('reportText').value);
    if (action === 'copy-next') {
      const { actions } = currentTotals();
      copyText(actions.map((item) => `- ${item.text}`).join('\n'));
    }
    if (action === 'legacy-example') {
      const form = AnastasRender.byId('legacyForm');
      form.elements.serviceType.value = 'transfer';
      form.elements.supplierPrice.value = '3500';
      form.elements.quantity.value = '3';
      form.elements.people.value = '3';
      form.elements.supplierVat.value = '5';
      form.elements.ourVat.value = '22';
      form.elements.calcMode.value = 'replaceVat';
      form.elements.markup.value = '0';
      form.elements.roundingMode.value = 'total';
      form.elements.comment.value = 'Пример трансфера для проверки ставки НДС и копеек.';
      renderLegacy();
    }
    if (action === 'legacy-clear') {
      const form = AnastasRender.byId('legacyForm');
      form.reset();
      form.elements.supplierPrice.value = '';
      form.elements.quantity.value = '1';
      form.elements.people.value = '1';
      form.elements.supplierVat.value = '5';
      form.elements.ourVat.value = '20';
      form.elements.markup.value = '0';
      renderLegacy();
    }
  }

  function renderLegacy() {
    const form = AnastasRender.byId('legacyForm');
    if (!form) return;
    const data = Object.fromEntries(new FormData(form).entries());
    const result = AnastasCalc.calculateLegacy(data);
    AnastasRender.renderLegacy(result, data);
  }

  document.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) setTab(tab.dataset.tab);

    const action = event.target.closest('[data-action]');
    if (action) handleAction(action.dataset.action);

    const removeService = event.target.closest('[data-role="remove-service"]');
    if (removeService) {
      const card = removeService.closest('[data-service-card]');
      state.services = state.services.filter((service) => service.id !== card.dataset.id);
      saveAndRender();
    }

    const removePaymentButton = event.target.closest('[data-payment-remove]');
    if (removePaymentButton) {
      removePayment(removePaymentButton.dataset.paymentRemove, Number(removePaymentButton.dataset.index));
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target.closest('#legacyForm')) {
      renderLegacy();
    }
  });

  document.addEventListener('change', (event) => {
    if (!event.target.closest('#legacyForm') && event.target.matches('input, select, textarea')) {
      readAllForms();
      AnastasStorage.saveState(state);
      render();
    }
  });

  AnastasRender.byId('jsonImport').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    state = AnastasStorage.normalizeState(JSON.parse(text));
    saveAndRender();
    event.target.value = '';
  });

  render();
})();
