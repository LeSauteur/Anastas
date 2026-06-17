const assert = require('node:assert/strict');
const calc = require('../assets/js/calculations.js');

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`fail - ${name}`);
    throw error;
  }
}

test('разделяет сумму с НДС 20% на базу и НДС', () => {
  assert.deepEqual(calc.splitVat(1200, { hasVat: true, rate: 20 }), {
    gross: 1200,
    net: 1000,
    vat: 200
  });
});

test('считает услугу с заменой ставки НДС', () => {
  const result = calc.calculateService({
    name: 'Трансфер',
    supplier: 'Поставщик',
    quantity: 3,
    supplierInput: 3500,
    supplierPriceMode: 'unitGross',
    supplierVatMode: 'vat5',
    clientPriceMode: 'replaceVat',
    clientVatMode: 'vat20',
    supplierPaid: 0,
    documentStatus: 'missing'
  });

  assert.equal(result.supplier.totalGross, 10500);
  assert.equal(result.client.totalGross, 12000);
  assert.equal(result.margin, 1500);
});

test('собирает остатки клиента и поставщиков', () => {
  const state = {
    services: [
      {
        id: 'svc',
        name: 'Зал',
        supplier: 'Отель',
        quantity: 1,
        supplierInput: 10000,
        supplierPriceMode: 'totalGross',
        supplierVatMode: 'vat20',
        clientPriceMode: 'markupFixed',
        clientVatMode: 'vat20',
        markupFixed: 2000,
        supplierPaid: 4000,
        documentStatus: 'received'
      }
    ],
    clientPayments: [{ amount: 6000 }],
    supplierPayments: [{ amount: 2000 }]
  };
  const totals = calc.calculateTotals(state);

  assert.equal(totals.clientTotal, 12400);
  assert.equal(totals.clientBalance, 6400);
  assert.equal(totals.supplierPaid, 2000);
  assert.equal(totals.supplierBalance, 8000);
  assert.equal(totals.missingDocs, 0);
});

test('разбивает общую базу на строки без потери копеек', () => {
  const rows = calc.buildSplitRows(3, 100, { hasVat: true, rate: 20 });
  const netSum = rows.reduce((sum, row) => sum + row.net, 0);

  assert.equal(rows.length, 3);
  assert.equal(calc.round2(netSum), 100);
});
