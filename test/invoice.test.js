const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

function riceItem() {
  return {
    id: 1,
    name: 'Indrayani Basmati Rice 5kg',
    sku: 'GRN-001',
    hsn: '1006',
    price: 640,
    qty: 1
  };
}

test('CURRENT BEHAVIOUR: order pricing uses the HSN slab and applies coupon before GST', function () {
  const totals = pricing.computeTotals([riceItem()], 'SAVE10');

  assert.equal(totals.subtotal, 640);
  assert.equal(totals.discount, 64);
  assert.equal(totals.tax, 28.8);
  assert.equal(totals.total, 604.8);
  assert.equal(totals.lines[0].gstPercent, 5);
});

test('invoice GST breakdown and total match the values used for billing', function () {
  const item = riceItem();
  const storedOrder = {
    id: 1001,
    items: [item],
    coupon: 'SAVE10',
    subtotal: 640,
    discount: 64,
    tax: 28.8,
    total: 604.8
  };

  const billed = pricing.computeTotals(storedOrder.items, storedOrder.coupon);
  const invoiceFigures = invoice.computeInvoiceFigures(storedOrder);

  assert.equal(billed.total, storedOrder.total);
  assert.equal(invoiceFigures.rows[0].gstPercent, billed.lines[0].gstPercent);
  assert.equal(invoiceFigures.rows[0].lineTax, billed.lines[0].tax);
  assert.equal(invoiceFigures.subtotal, storedOrder.subtotal);
  assert.equal(invoiceFigures.discount, storedOrder.discount);
  assert.equal(invoiceFigures.tax, storedOrder.tax);
  assert.equal(invoiceFigures.cgst, billed.cgst);
  assert.equal(invoiceFigures.sgst, billed.sgst);
  assert.equal(invoiceFigures.total, storedOrder.total);

  const html = invoice.render(storedOrder);
  assert.match(html, /class="r">5%<\/td>/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹28\.80<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹604\.80<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice uses the same HSN rate as order pricing without a coupon', function () {
  const storedOrder = {
    id: 1002,
    items: [riceItem()],
    coupon: '',
    subtotal: 640,
    discount: 0,
    tax: 32,
    total: 672
  };

  const invoiceFigures = invoice.computeInvoiceFigures(storedOrder);
  const billed = pricing.computeTotals(storedOrder.items, storedOrder.coupon);

  assert.equal(invoiceFigures.subtotal, 640);
  assert.equal(invoiceFigures.discount, 0);
  assert.equal(invoiceFigures.rows[0].gstPercent, billed.lines[0].gstPercent);
  assert.equal(invoiceFigures.tax, storedOrder.tax);
  assert.equal(invoiceFigures.cgst, billed.cgst);
  assert.equal(invoiceFigures.sgst, billed.sgst);
  assert.equal(invoiceFigures.total, storedOrder.total);
  assert.equal(storedOrder.tax, 32);
  assert.equal(storedOrder.total, 672);
});
