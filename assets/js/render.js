(function () {
  'use strict';

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeAttr(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  }

  function metric(label, value, tone = '') {
    return `<div class="metric ${tone}"><div class="label">${label}</div><div class="value">${value}</div></div>`;
  }

  function renderSummary(state, totals) {
    byId('summaryGrid').innerHTML = [
      metric('Смета клиенту', AnastasCalc.formatMoney(totals.clientTotal)),
      metric('Оплачено клиентом', AnastasCalc.formatMoney(totals.clientPaid), totals.clientPaid ? 'ok' : ''),
      metric('Остаток клиента', AnastasCalc.formatMoney(totals.clientBalance), totals.clientBalance > 0 ? 'warn' : 'ok'),
      metric('Переплата клиента', AnastasCalc.formatMoney(totals.clientOverpay), totals.clientOverpay ? 'warn' : ''),
      metric('К оплате поставщикам', AnastasCalc.formatMoney(totals.supplierTotal)),
      metric('Оплачено поставщикам', AnastasCalc.formatMoney(totals.supplierPaid), totals.supplierPaid ? 'ok' : ''),
      metric('Остаток поставщикам', AnastasCalc.formatMoney(totals.supplierBalance), totals.supplierBalance > 0 ? 'warn' : 'ok'),
      metric('Маржа / разница', AnastasCalc.formatMoney(totals.margin), totals.margin < 0 ? 'danger' : 'ok'),
      metric('Количество услуг', state.services.length),
      metric('Количество проблем', totals.issueCount, totals.issueCount ? 'danger' : 'ok'),
      metric('Недостающие закрывающие', totals.missingDocs, totals.missingDocs ? 'warn' : 'ok')
    ].join('');
  }

  function renderActions(actions) {
    byId('nextActions').innerHTML = actions.map((action) => `<div class="todo-item ${action.level}">${action.text}</div>`).join('');
  }

  function renderHealth(state, totals) {
    const items = [];
    items.push({ level: state.event.title ? 'ok' : 'warn', text: state.event.title ? 'Название мероприятия заполнено' : 'Заполните название мероприятия' });
    items.push({ level: state.services.length ? 'ok' : 'danger', text: state.services.length ? `Услуг в смете: ${state.services.length}` : 'Добавьте хотя бы одну услугу' });
    items.push({ level: totals.clientBalance <= 0 ? 'ok' : 'warn', text: totals.clientBalance <= 0 ? 'По оплатам клиента нет остатка' : `Клиент должен доплатить ${AnastasCalc.formatMoney(totals.clientBalance)}` });
    items.push({ level: totals.missingDocs ? 'warn' : 'ok', text: totals.missingDocs ? `Закрывающие не получены: ${totals.missingDocs}` : 'Закрывающие отмечены полученными' });
    byId('healthList').innerHTML = items.map((item) => `<div class="status-item ${item.level}">${item.text}</div>`).join('');
  }

  function fillEventForm(state) {
    const form = byId('eventForm');
    Object.entries(state.event).forEach(([key, value]) => {
      if (form.elements[key]) form.elements[key].value = value;
    });
  }

  function readEventForm(state) {
    const form = byId('eventForm');
    Object.keys(state.event).forEach((key) => {
      if (form.elements[key]) state.event[key] = form.elements[key].value;
    });
  }

  function createServiceCard(service, result) {
    const template = byId('serviceTemplate').content.firstElementChild.cloneNode(true);
    template.dataset.id = service.id;
    template.querySelector('[data-role="service-title"]').textContent = service.name || 'Новая услуга';
    template.querySelector('[data-role="service-subtitle"]').textContent = `${service.supplier || 'поставщик не указан'} · ${AnastasCalc.formatMoney(result.client.totalGross)} клиенту`;

    const selectMaps = {
      type: AnastasTemplates.serviceTypes,
      unit: AnastasTemplates.units.map((unit) => [unit, unit]),
      supplierPriceMode: AnastasTemplates.supplierPriceModes,
      supplierVatMode: AnastasTemplates.vatModes,
      clientPriceMode: AnastasTemplates.clientPriceModes,
      clientVatMode: AnastasTemplates.vatModes,
      documentStatus: AnastasTemplates.documentStatuses
    };

    template.querySelectorAll('[data-field]').forEach((field) => {
      const name = field.dataset.field;
      if (selectMaps[name]) {
        field.innerHTML = AnastasTemplates.options(selectMaps[name], service[name]);
      }
      field.value = service[name] ?? '';
    });

    template.querySelector('[data-role="line-totals"]').innerHTML = [
      `<div><strong>Клиенту</strong>${AnastasCalc.formatMoney(result.client.totalGross)}</div>`,
      `<div><strong>НДС клиенту</strong>${AnastasCalc.formatMoney(result.client.totalVat)}</div>`,
      `<div><strong>Поставщик</strong>${AnastasCalc.formatMoney(result.supplier.totalGross)}</div>`,
      `<div><strong>Маржа</strong>${AnastasCalc.formatMoney(result.margin)}</div>`
    ].join('');

    return template;
  }

  function renderServices(state, totals) {
    const list = byId('serviceList');
    list.innerHTML = '';
    totals.serviceResults.forEach(({ service, result }) => {
      list.appendChild(createServiceCard(service, result));
    });
  }

  function renderPaymentList(containerId, payments, type) {
    const container = byId(containerId);
    if (!payments.length) {
      container.innerHTML = '<p class="muted">Пока нет оплат.</p>';
      return;
    }
    container.innerHTML = payments.map((payment, index) => `
      <div class="payment-row" data-payment-row="${type}" data-index="${index}">
        <label>Комментарий<input data-payment-field="comment" value="${escapeAttr(payment.comment || '')}"></label>
        <label>Сумма<input data-payment-field="amount" type="number" step="0.01" value="${escapeAttr(payment.amount || 0)}"></label>
        <label>Дата<input data-payment-field="date" type="date" value="${escapeAttr(payment.date || '')}"></label>
        <button class="icon-button" type="button" data-payment-remove="${type}" data-index="${index}" title="Удалить">×</button>
      </div>
    `).join('');
  }

  function renderPayments(state) {
    renderPaymentList('clientPayments', state.clientPayments, 'client');
    renderPaymentList('supplierPayments', state.supplierPayments, 'supplier');
  }

  function renderDocuments(state, totals) {
    byId('documentsList').innerHTML = totals.serviceResults.map(({ service, result }) => {
      const ok = service.documentStatus === 'received';
      return `
        <div class="doc-item ${ok ? 'ok' : ''}">
          <strong>${service.lineId || service.id}: ${service.name || 'без названия'}</strong><br>
          Статус: ${service.documentStatus}. Сумма поставщика: ${AnastasCalc.formatMoney(result.supplier.totalGross)}.
          ${service.oneCComment ? `<br>Комментарий для 1С: ${service.oneCComment}` : ''}
        </div>
      `;
    }).join('');
  }

  function renderReport(state, totals, actions) {
    byId('reportText').value = AnastasExport.buildReport(state, totals, actions);
  }

  function renderLegacy(result, formData) {
    byId('legacySummary').innerHTML = [
      metric('Поставщик с НДС', AnastasCalc.formatMoney(result.supplierGrossTotal)),
      metric('База поставщика', AnastasCalc.formatMoney(result.supplierBaseTotal)),
      metric('Клиенту с НДС', AnastasCalc.formatMoney(result.clientGross)),
      metric('НДС реализации', AnastasCalc.formatMoney(result.clientVat))
    ].join('');
    byId('legacyAdvice').textContent = Math.abs(result.delta) > 0.02
      ? `При расчёте по цене за единицу возникает разница ${AnastasCalc.formatMoney(result.delta)}. Для точного итога лучше заводить общей суммой.`
      : 'Копеечное округление не даёт существенной разницы.';
    byId('legacySplit').innerHTML = `
      <table>
        <thead>
          <tr><th>Вариант</th><th>Сумма без НДС</th><th>Количество</th><th>Итого с НДС</th></tr>
        </thead>
        <tbody>
          ${result.splitRows.map((row) => `<tr><td>${row.label}</td><td>${AnastasCalc.formatMoney(row.net)}</td><td>${row.quantity}</td><td>${AnastasCalc.formatMoney(row.gross)}</td></tr>`).join('')}
        </tbody>
      </table>
    `;
    byId('legacyComment').value = [
      `Услуга: ${formData.serviceType}.`,
      `Цена поставщика за единицу с НДС: ${AnastasCalc.formatMoney(formData.supplierPrice)}`,
      `Количество: ${formData.quantity}`,
      `Итого поставщик с НДС: ${AnastasCalc.formatMoney(result.supplierGrossTotal)}`,
      `База реализации без НДС: ${AnastasCalc.formatMoney(result.clientBase)}`,
      `НДС реализации: ${AnastasCalc.formatMoney(result.clientVat)}`,
      `Итого клиенту с НДС: ${AnastasCalc.formatMoney(result.clientGross)}`,
      `Цена за единицу без НДС для 1С: ${AnastasCalc.formatMoney(result.perUnitBase)}`
    ].join('\n');
  }

  window.AnastasRender = {
    byId,
    renderSummary,
    renderActions,
    renderHealth,
    fillEventForm,
    readEventForm,
    renderServices,
    renderPayments,
    renderDocuments,
    renderReport,
    renderLegacy
  };
})();
