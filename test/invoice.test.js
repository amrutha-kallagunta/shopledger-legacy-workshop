const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('invoice totals and GST breakdown match pricing for HSN-based items', () => {
  const items = [{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    qty: 1
  }];

  const billed = pricing.computeTotals(items, '');
  const invoiceFigures = invoice.computeInvoiceFigures({ items, coupon: '' });

  assert.equal(billed.tax, 5);
  assert.equal(billed.cgst, 2.5);
  assert.equal(billed.sgst, 2.5);
  assert.equal(billed.total, 105);

  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.rows[0].lineTax, billed.lines[0].tax);
  assert.equal(invoiceFigures.tax, billed.tax);
  assert.equal(invoiceFigures.cgst, billed.cgst);
  assert.equal(invoiceFigures.sgst, billed.sgst);
  assert.equal(invoiceFigures.total, billed.total);

  const html = invoice.render({ id: 1002, date: '28/11/2026', items, coupon: '', total: billed.total });
  assert.match(html, /5%/);
  assert.match(html, /₹5\.00/);
  assert.match(html, /₹105\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice applies the same coupon discount before GST as pricing', () => {
  const items = [{
    id: 2,
    sku: 'TEA-1',
    name: 'Tea',
    hsn: '0902',
    price: 100,
    qty: 1
  }];

  const billed = pricing.computeTotals(items, 'WELCOME');
  const invoiceFigures = invoice.computeInvoiceFigures({ items, coupon: 'WELCOME' });

  assert.equal(billed.subtotal, 100);
  assert.equal(billed.discount, 5);
  assert.equal(billed.tax, 17.1);
  assert.equal(billed.total, 112.1);

  assert.equal(invoiceFigures.discount, billed.discount);
  assert.equal(invoiceFigures.tax, billed.tax);
  assert.equal(invoiceFigures.cgst, billed.cgst);
  assert.equal(invoiceFigures.sgst, billed.sgst);
  assert.equal(invoiceFigures.rows[0].lineTax, billed.lines[0].tax);
  assert.equal(invoiceFigures.total, billed.total);
});

test('saved invoice totals and aggregate GST stay stable if coupon or HSN settings later change', () => {
  const wasWelcomeActive = config.coupons.WELCOME.active;
  const wasRiceSlab = config.tax.hsnSlabs['1006'];
  const order = {
    id: 1003,
    items: [{ id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: 'WELCOME',
    subtotal: 100,
    discount: 5,
    tax: 4.75,
    total: 99.75
  };

  try {
    config.coupons.WELCOME.active = false;
    config.tax.hsnSlabs['1006'] = 18;

    const figures = invoice.computeInvoiceFigures(order);

    assert.equal(figures.subtotal, order.subtotal);
    assert.equal(figures.discount, order.discount);
    assert.equal(figures.tax, order.tax);
    assert.equal(figures.cgst + figures.sgst, order.tax);
    assert.equal(figures.rows.reduce((sum, row) => sum + row.lineTax, 0), order.tax);
    assert.equal(figures.total, order.total);

    const html = invoice.render(order);
    assert.match(html, /₹4\.75/);
    assert.match(html, /₹99\.75/);
    assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  } finally {
    config.coupons.WELCOME.active = wasWelcomeActive;
    config.tax.hsnSlabs['1006'] = wasRiceSlab;
  }
});

test('GST reconciliation matches an invoice to the stored billed totals', () => {
  const db = {
    orders: [{
      id: 1001,
      date: '28/11/2026',
      customer: 'Walk-in',
      status: 'completed',
      items: [{ id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
      coupon: '',
      subtotal: 100,
      discount: 0,
      tax: 5,
      total: 105
    }]
  };

  const reconciliation = reports.getGstReconciliation(db);

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].ledgerTax, 5);
  assert.equal(reconciliation.rows[0].invoiceTax, 5);
  assert.equal(reconciliation.rows[0].ledgerTotal, 105);
  assert.equal(reconciliation.rows[0].invoiceTotal, 105);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
