(function () {
  'use strict';

  const key = 'anastas-v2-state';

  function createService(overrides = {}) {
    const id = overrides.id || `svc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return {
      id,
      lineId: overrides.lineId || '',
      type: overrides.type || 'other',
      name: overrides.name || '',
      description: overrides.description || '',
      supplier: overrides.supplier || '',
      supplierInn: overrides.supplierInn || '',
      serviceDate: overrides.serviceDate || '',
      periodFrom: overrides.periodFrom || '',
      periodTo: overrides.periodTo || '',
      city: overrides.city || '',
      address: overrides.address || '',
      route: overrides.route || '',
      quantity: overrides.quantity ?? 1,
      unit: overrides.unit || 'услуга',
      people: overrides.people ?? 0,
      supplierInput: overrides.supplierInput ?? 0,
      supplierPriceMode: overrides.supplierPriceMode || 'unitGross',
      supplierVatMode: overrides.supplierVatMode || 'vat20',
      supplierVatCustom: overrides.supplierVatCustom ?? '',
      supplierVatComment: overrides.supplierVatComment || '',
      clientPriceMode: overrides.clientPriceMode || 'replaceVat',
      clientVatMode: overrides.clientVatMode || 'vat20',
      clientVatCustom: overrides.clientVatCustom ?? '',
      markupPercent: overrides.markupPercent ?? 0,
      markupFixed: overrides.markupFixed ?? 0,
      manualClientUnit: overrides.manualClientUnit ?? '',
      manualClientTotal: overrides.manualClientTotal ?? '',
      clientPriceComment: overrides.clientPriceComment || '',
      supplierPaid: overrides.supplierPaid ?? 0,
      documentStatus: overrides.documentStatus || 'missing',
      internalComment: overrides.internalComment || '',
      estimateComment: overrides.estimateComment || '',
      oneCComment: overrides.oneCComment || ''
    };
  }

  function createDefaultState() {
    return {
      event: {
        title: 'Новое мероприятие',
        client: '',
        projectNumber: '',
        city: '',
        venue: '',
        dateStart: '',
        dateEnd: '',
        manager: '',
        status: 'черновик',
        eventComment: '',
        internalNotes: '',
        clientComment: ''
      },
      services: [
        createService({
          lineId: '1',
          type: 'transfer',
          name: 'Трансфер',
          supplier: 'Поставщик транспорта',
          quantity: 3,
          unit: 'маршрут',
          people: 3,
          supplierInput: 3500,
          supplierPriceMode: 'unitGross',
          supplierVatMode: 'vat5',
          clientPriceMode: 'replaceVat',
          clientVatMode: 'vat20',
          supplierPaid: 0,
          documentStatus: 'missing',
          route: 'Отель — площадка — отель'
        })
      ],
      clientPayments: [],
      supplierPayments: []
    };
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    return {
      event: { ...base.event, ...(raw && raw.event ? raw.event : {}) },
      services: Array.isArray(raw && raw.services) && raw.services.length
        ? raw.services.map((service) => createService(service))
        : base.services,
      clientPayments: Array.isArray(raw && raw.clientPayments) ? raw.clientPayments : [],
      supplierPayments: Array.isArray(raw && raw.supplierPayments) ? raw.supplierPayments : []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(key);
      return raw ? normalizeState(JSON.parse(raw)) : createDefaultState();
    } catch (error) {
      console.warn('Не удалось прочитать localStorage', error);
      return createDefaultState();
    }
  }

  function saveState(state) {
    localStorage.setItem(key, JSON.stringify(state, null, 2));
  }

  window.AnastasStorage = {
    key,
    createService,
    createDefaultState,
    normalizeState,
    loadState,
    saveState
  };
})();
