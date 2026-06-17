(function () {
  'use strict';

  const globalScope = typeof window !== 'undefined' ? window : globalThis;

  const vatModes = {
    noVat: { label: 'без НДС', rate: 0, hasVat: false },
    vat0: { label: '0%', rate: 0, hasVat: true },
    vat5: { label: '5%', rate: 5, hasVat: true },
    vat7: { label: '7%', rate: 7, hasVat: true },
    vat10: { label: '10%', rate: 10, hasVat: true },
    vat20: { label: '20%', rate: 20, hasVat: true },
    vat22: { label: '22%', rate: 22, hasVat: true },
    custom: { label: 'другая ставка вручную', rate: 0, hasVat: true }
  };

  function toNumber(value, fallback = 0) {
    const number = Number(String(value ?? '').replace(',', '.'));
    return Number.isFinite(number) ? number : fallback;
  }

  function round2(value) {
    return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(value) {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: 2
    }).format(round2(value));
  }

  function getVat(mode, customRate) {
    const meta = vatModes[mode] || vatModes.noVat;
    return {
      label: meta.label,
      rate: mode === 'custom' ? toNumber(customRate) : meta.rate,
      hasVat: meta.hasVat
    };
  }

  function splitVat(gross, vat) {
    const amount = toNumber(gross);
    if (!vat.hasVat || vat.rate === 0) {
      return { gross: round2(amount), net: round2(amount), vat: 0 };
    }
    const net = amount / (1 + vat.rate / 100);
    return { gross: round2(amount), net: round2(net), vat: round2(amount - net) };
  }

  function addVat(net, vat) {
    const amount = toNumber(net);
    if (!vat.hasVat || vat.rate === 0) {
      return { gross: round2(amount), net: round2(amount), vat: 0 };
    }
    const gross = amount * (1 + vat.rate / 100);
    return { gross: round2(gross), net: round2(amount), vat: round2(gross - amount) };
  }

  function calculateSupplier(service) {
    const quantity = Math.max(toNumber(service.quantity, 1), 0);
    const input = toNumber(service.supplierInput);
    const vat = getVat(service.supplierVatMode, service.supplierVatCustom);
    const mode = service.supplierPriceMode || 'unitGross';
    let unitGross = 0;
    let unitNet = 0;
    let totalGross = 0;
    let totalNet = 0;
    let totalVat = 0;

    if (mode === 'unitGross') {
      const exactUnitNet = vat.hasVat && vat.rate ? input / (1 + vat.rate / 100) : input;
      unitGross = round2(input);
      unitNet = round2(exactUnitNet);
      totalGross = round2(input * quantity);
      totalNet = round2(exactUnitNet * quantity);
      totalVat = round2(totalGross - totalNet);
    } else if (mode === 'unitNet') {
      const exactUnitGross = vat.hasVat && vat.rate ? input * (1 + vat.rate / 100) : input;
      unitNet = round2(input);
      unitGross = round2(exactUnitGross);
      totalNet = round2(input * quantity);
      totalGross = round2(exactUnitGross * quantity);
      totalVat = round2(totalGross - totalNet);
    } else if (mode === 'totalGross' || mode === 'manual') {
      const split = splitVat(input, vat);
      totalGross = split.gross;
      totalNet = split.net;
      totalVat = split.vat;
      unitGross = quantity ? round2(totalGross / quantity) : 0;
      unitNet = quantity ? round2(totalNet / quantity) : 0;
    } else {
      const added = addVat(input, vat);
      totalNet = added.net;
      totalGross = added.gross;
      totalVat = added.vat;
      unitGross = quantity ? round2(totalGross / quantity) : 0;
      unitNet = quantity ? round2(totalNet / quantity) : 0;
    }

    return { vat, unitGross, unitNet, totalGross, totalNet, totalVat };
  }

  function calculateClient(service, supplier) {
    const quantity = Math.max(toNumber(service.quantity, 1), 0);
    const vat = getVat(service.clientVatMode, service.clientVatCustom);
    const mode = service.clientPriceMode || 'replaceVat';
    const markupPercent = toNumber(service.markupPercent);
    const markupFixed = toNumber(service.markupFixed);
    const manualUnit = toNumber(service.manualClientUnit);
    const manualTotal = toNumber(service.manualClientTotal);
    let totalNet = supplier.totalNet;

    if (mode === 'supplierNetVat') {
      totalNet = supplier.totalNet;
    } else if (mode === 'supplierGrossAsBase') {
      totalNet = supplier.totalGross;
    } else if (mode === 'markupPercent') {
      totalNet = supplier.totalNet * (1 + markupPercent / 100);
    } else if (mode === 'markupFixed') {
      totalNet = supplier.totalNet + markupFixed;
    } else if (mode === 'manualUnit') {
      totalNet = manualUnit * quantity;
    } else if (mode === 'manualTotal' || mode === 'approvedTotal') {
      return {
        vat,
        unitGross: quantity ? round2(manualTotal / quantity) : 0,
        unitNet: quantity ? splitVat(manualTotal, vat).net / Math.max(quantity, 1) : 0,
        totalGross: round2(manualTotal),
        totalNet: splitVat(manualTotal, vat).net,
        totalVat: splitVat(manualTotal, vat).vat
      };
    }

    const added = addVat(totalNet, vat);
    return {
      vat,
      unitGross: quantity ? round2(added.gross / quantity) : 0,
      unitNet: quantity ? round2(added.net / quantity) : 0,
      totalGross: added.gross,
      totalNet: added.net,
      totalVat: added.vat
    };
  }

  function calculateService(service) {
    const supplier = calculateSupplier(service);
    const client = calculateClient(service, supplier);
    const supplierPaid = toNumber(service.supplierPaid);
    const supplierBalance = round2(supplier.totalGross - supplierPaid);
    const margin = round2(client.totalGross - supplier.totalGross);
    const issues = [];

    if (!service.name) issues.push('нет названия услуги');
    if (!service.supplier) issues.push('нет поставщика');
    if (!service.supplierVatMode) issues.push('нет ставки НДС поставщика');
    if (!service.clientVatMode) issues.push('нет ставки НДС клиенту');
    if (service.supplierVatMode === 'custom' && !toNumber(service.supplierVatCustom)) issues.push('не заполнена ручная ставка НДС поставщика');
    if (service.clientVatMode === 'custom' && !toNumber(service.clientVatCustom)) issues.push('не заполнена ручная ставка НДС клиенту');
    if (supplierBalance < 0) issues.push('переплата поставщику');
    if (Math.abs(round2(client.totalGross - client.totalNet - client.totalVat)) > 0.02) issues.push('проверь копейки НДС клиенту');

    return { supplier, client, supplierPaid, supplierBalance, margin, issues };
  }

  function calculateTotals(state) {
    const serviceResults = state.services.map((service) => ({
      service,
      result: calculateService(service)
    }));
    const clientTotal = round2(serviceResults.reduce((sum, item) => sum + item.result.client.totalGross, 0));
    const supplierTotal = round2(serviceResults.reduce((sum, item) => sum + item.result.supplier.totalGross, 0));
    const clientPaid = round2(state.clientPayments.reduce((sum, payment) => sum + toNumber(payment.amount), 0));
    const supplierPaidByServices = round2(serviceResults.reduce((sum, item) => sum + item.result.supplierPaid, 0));
    const supplierPaidByPayments = round2(state.supplierPayments.reduce((sum, payment) => sum + toNumber(payment.amount), 0));
    const supplierPaid = supplierPaidByPayments > 0 ? supplierPaidByPayments : supplierPaidByServices;
    const clientBalance = round2(clientTotal - clientPaid);
    const supplierBalance = round2(supplierTotal - supplierPaid);
    const missingDocs = state.services.filter((service) => service.documentStatus !== 'received' && service.documentStatus !== 'notNeeded').length;
    const issueCount = serviceResults.reduce((sum, item) => sum + item.result.issues.length, 0);

    return {
      serviceResults,
      clientTotal,
      supplierTotal,
      clientPaid,
      supplierPaid,
      supplierPaidByServices,
      supplierPaidByPayments,
      clientBalance,
      supplierBalance,
      clientOverpay: clientBalance < 0 ? Math.abs(clientBalance) : 0,
      supplierOverpay: supplierBalance < 0 ? Math.abs(supplierBalance) : 0,
      margin: round2(clientTotal - supplierTotal),
      missingDocs,
      issueCount
    };
  }

  function buildNextActions(state, totals) {
    const actions = [];
    if (totals.clientBalance > 0) actions.push({ level: 'warn', text: `Клиенту осталось оплатить ${formatMoney(totals.clientBalance)}.` });
    if (totals.clientOverpay > 0) actions.push({ level: 'warn', text: `Есть переплата клиента ${formatMoney(totals.clientOverpay)}. Нужно зачесть или вернуть.` });
    if (totals.supplierBalance > 0) actions.push({ level: 'warn', text: `Поставщикам осталось оплатить ${formatMoney(totals.supplierBalance)}.` });
    if (totals.supplierOverpay > 0) actions.push({ level: 'danger', text: `Есть переплата поставщикам ${formatMoney(totals.supplierOverpay)}.` });
    if (totals.supplierPaidByPayments > 0 && totals.supplierPaidByServices === 0) {
      actions.push({ level: 'warn', text: 'Оплаты поставщикам внесены общей суммой. Для точного закрытия распределите их по строкам услуг.' });
    }

    totals.serviceResults.forEach(({ service, result }) => {
      if (service.documentStatus !== 'received' && service.documentStatus !== 'notNeeded') {
        actions.push({ level: 'warn', text: `Не получены закрывающие по строке ${service.lineId || service.name || service.id}.` });
      }
      result.issues.forEach((issue) => {
        actions.push({ level: 'danger', text: `Проверь строку ${service.lineId || service.name || service.id}: ${issue}.` });
      });
    });

    if (!actions.length) actions.push({ level: 'ok', text: 'Критичных хвостов не видно. Можно готовить закрытие и финальную сверку.' });
    return actions;
  }

  function calculateLegacy(data) {
    const quantity = Math.max(toNumber(data.quantity, 1), 1);
    const supplierPrice = toNumber(data.supplierPrice);
    const supplierVat = { hasVat: true, rate: toNumber(data.supplierVat), label: `${toNumber(data.supplierVat)}%` };
    const ourVat = { hasVat: true, rate: toNumber(data.ourVat), label: `${toNumber(data.ourVat)}%` };
    const supplierSplit = splitVat(supplierPrice, supplierVat);
    const supplierGrossTotal = round2(supplierPrice * quantity);
    const supplierBaseTotal = round2(supplierSplit.net * quantity);
    const markup = toNumber(data.markup);
    let baseForClient = supplierBaseTotal;

    if (data.calcMode === 'markupFromBase') baseForClient = supplierBaseTotal * (1 + markup / 100);
    if (data.calcMode === 'markupFromSupplierGross') baseForClient = supplierGrossTotal * (1 + markup / 100);
    if (data.calcMode === 'manualGrossBase') baseForClient = toNumber(data.manualGrossBase);

    const client = addVat(baseForClient, ourVat);
    const perUnitBase = round2(client.net / quantity);
    const perUnitGross = round2(perUnitBase * (1 + ourVat.rate / 100));
    const perUnitTotalGross = round2(perUnitGross * quantity);
    const delta = round2(perUnitTotalGross - client.gross);

    return {
      supplierGrossTotal,
      supplierBaseTotal,
      supplierVatTotal: round2(supplierGrossTotal - supplierBaseTotal),
      clientBase: client.net,
      clientVat: client.vat,
      clientGross: client.gross,
      perUnitBase,
      perUnitGross,
      perUnitTotalGross,
      delta,
      splitRows: buildSplitRows(quantity, client.net, ourVat)
    };
  }

  function buildSplitRows(quantity, totalNet, vat) {
    const rows = [];
    const count = Math.max(Math.round(toNumber(quantity, 1)), 1);
    const totalCents = Math.round(toNumber(totalNet) * 100);
    const basicCents = Math.floor(totalCents / count);
    let remainder = totalCents - basicCents * count;

    for (let index = 1; index <= count; index += 1) {
      const cents = basicCents + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      const net = cents / 100;
      rows.push({
        label: `Строка ${index}`,
        net: round2(net),
        quantity: 1,
        gross: addVat(net, vat).gross
      });
    }
    return rows;
  }

  globalScope.AnastasCalc = {
    vatModes,
    toNumber,
    round2,
    formatMoney,
    getVat,
    splitVat,
    addVat,
    calculateService,
    calculateTotals,
    buildNextActions,
    calculateLegacy,
    buildSplitRows
  };

  if (typeof module !== 'undefined') {
    module.exports = globalScope.AnastasCalc;
  }
})();
