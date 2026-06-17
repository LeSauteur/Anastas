(function () {
  'use strict';

  function downloadText(filename, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function csvEscape(value) {
    const text = String(value ?? '');
    return /[;"\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  function servicesToCsv(state, totals) {
    const rows = [
      ['ID', 'Тип', 'Название', 'Поставщик', 'Количество', 'Сумма клиенту', 'Сумма поставщика', 'Оплачено поставщику', 'Документы', 'Проблемы']
    ];
    totals.serviceResults.forEach(({ service, result }) => {
      rows.push([
        service.lineId || service.id,
        service.type,
        service.name,
        service.supplier,
        service.quantity,
        result.client.totalGross,
        result.supplier.totalGross,
        result.supplierPaid,
        service.documentStatus,
        result.issues.join(', ')
      ]);
    });
    return rows.map((row) => row.map(csvEscape).join(';')).join('\n');
  }

  function buildReport(state, totals, actions) {
    const lines = [];
    lines.push(`Мероприятие: ${state.event.title || 'без названия'}`);
    lines.push(`Клиент: ${state.event.client || 'не указан'}`);
    lines.push(`Статус: ${state.event.status}`);
    lines.push('');
    lines.push(`Смета клиенту: ${AnastasCalc.formatMoney(totals.clientTotal)}`);
    lines.push(`Оплачено клиентом: ${AnastasCalc.formatMoney(totals.clientPaid)}`);
    lines.push(`Остаток клиента: ${AnastasCalc.formatMoney(totals.clientBalance)}`);
    lines.push(`К оплате поставщикам: ${AnastasCalc.formatMoney(totals.supplierTotal)}`);
    lines.push(`Оплачено поставщикам: ${AnastasCalc.formatMoney(totals.supplierPaid)}`);
    lines.push(`Остаток поставщикам: ${AnastasCalc.formatMoney(totals.supplierBalance)}`);
    lines.push(`Маржа / разница: ${AnastasCalc.formatMoney(totals.margin)}`);
    lines.push('');
    lines.push('Что сделать дальше:');
    actions.forEach((action) => lines.push(`- ${action.text}`));
    lines.push('');
    lines.push('Услуги:');
    totals.serviceResults.forEach(({ service, result }) => {
      lines.push(`- ${service.lineId || service.id}: ${service.name || 'без названия'} — клиенту ${AnastasCalc.formatMoney(result.client.totalGross)}, поставщик ${AnastasCalc.formatMoney(result.supplier.totalGross)}, документы: ${service.documentStatus}`);
    });
    return lines.join('\n');
  }

  window.AnastasExport = {
    downloadText,
    servicesToCsv,
    buildReport
  };
})();
