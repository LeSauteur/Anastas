(function () {
  'use strict';

  const serviceTypes = [
    ['food', 'питание / обед'],
    ['transfer', 'трансфер'],
    ['hotel', 'проживание'],
    ['visa', 'виза'],
    ['hall', 'аренда зала'],
    ['equipment', 'оборудование'],
    ['fee', 'регистрационный взнос'],
    ['tour', 'экскурсия'],
    ['courier', 'курьер'],
    ['other', 'другое']
  ];

  const units = ['чел', 'шт', 'услуга', 'день', 'ночь', 'машина', 'маршрут', 'час', 'комплект', 'другое'];

  const supplierPriceModes = [
    ['unitGross', 'цена за единицу с НДС'],
    ['unitNet', 'цена за единицу без НДС'],
    ['totalGross', 'общая сумма с НДС'],
    ['totalNet', 'общая сумма без НДС'],
    ['manual', 'ручной режим / сумма согласована']
  ];

  const clientPriceModes = [
    ['replaceVat', 'перевыставить с нашей ставкой НДС'],
    ['supplierNetVat', 'база поставщика без НДС + клиентский НДС'],
    ['supplierGrossAsBase', 'цена поставщика с НДС как база + клиентский НДС'],
    ['markupPercent', 'добавить наценку %'],
    ['markupFixed', 'добавить фиксированную наценку ₽'],
    ['manualUnit', 'ручная цена за единицу клиенту'],
    ['manualTotal', 'ручной итог клиенту'],
    ['approvedTotal', 'разложить согласованную сумму по НДС']
  ];

  const vatModes = [
    ['noVat', 'без НДС'],
    ['vat0', '0%'],
    ['vat5', '5%'],
    ['vat7', '7%'],
    ['vat10', '10%'],
    ['vat20', '20%'],
    ['vat22', '22%'],
    ['custom', 'другая ставка вручную']
  ];

  const documentStatuses = [
    ['missing', 'не получены'],
    ['requested', 'запрошены'],
    ['partial', 'получены частично'],
    ['received', 'получены'],
    ['notNeeded', 'не требуются']
  ];

  function options(items, selected) {
    return items.map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');
  }

  window.AnastasTemplates = {
    serviceTypes,
    units,
    supplierPriceModes,
    clientPriceModes,
    vatModes,
    documentStatuses,
    options
  };
})();
