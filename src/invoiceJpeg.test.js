import test from 'node:test'
import assert from 'node:assert/strict'
import { createInvoiceSvg } from './invoiceJpeg.js'
import { dateOnly } from './format.js'
import { invoiceDueDate } from './invoice.js'

test('creates a branded JPEG source with invoice and sale details', () => {
  const svg = createInvoiceSvg({
    id: 14,
    createdAt: '2026-10-26T12:00:00.000Z',
    customerName: 'Agus Salim',
    expedition: 'JNE',
    paymentType: 'cash',
    items: [{ name: 'Tas Slingbag Tactical', qty: 1, unit: 'pcs', price: 15000 }],
    total: 15000,
    paidAmount: 15000,
    payment: 20000,
    change: 5000
  })

  assert.match(svg, /<svg[^>]+width="1240"/)
  assert.match(svg, /FAKTUR PENJUALAN/)
  assert.match(svg, /INV-20261026-14/)
  assert.match(svg, new RegExp(`<text x="1164" y="171"[^>]*>${dateOnly('2026-10-26T12:00:00.000Z')}</text>`))
  assert.doesNotMatch(svg, /Ekspedisi|JNE/)
  assert.match(svg, /Tas Slingbag Tactical/)
  assert.match(svg, /<text x="700" y="625"[^>]*>QTY<\/text>/)
  assert.match(svg, /<rect x="76" y="646" width="1088" height="56"/)
  assert.match(svg, /<text x="101" y="682"[^>]*font-size="20"/)
  assert.match(svg, /Tunai diterima/)
  assert.match(svg, /Kembalian/)
})

test('escapes customer and item text in the generated invoice', () => {
  const svg = createInvoiceSvg({
    id: 1,
    createdAt: '2026-10-26T12:00:00.000Z',
    customerName: '<script>alert("x")</script>',
    paymentType: 'credit',
    items: [{ name: 'Tas & Dompet', qty: 2, unit: 'pcs', price: 10000 }],
    total: 20000,
    paidAmount: 5000,
    balanceDue: 15000,
    payments: [{ date: '2026-10-26T12:00:00.000Z', amount: 5000 }]
  })

  assert.match(svg, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
  assert.match(svg, /Tas &amp; Dompet/)
  assert.match(svg, /Sisa tagihan/)
  assert.match(svg, /RIWAYAT PEMBAYARAN/)
  assert.doesNotMatch(svg, /<script>/)
})

test('includes partial payment history and the current outstanding balance', () => {
  const svg = createInvoiceSvg({
    id: 22,
    createdAt: '2026-11-17T10:00:00.000Z',
    customerName: 'Pelanggan',
    paymentType: 'credit',
    items: [{ name: 'Tas', qty: 1, unit: 'pcs', price: 100000 }],
    total: 100000,
    paidAmount: 40000,
    balanceDue: 60000,
    payments: [
      { date: '2026-11-17T10:00:00.000Z', amount: 10000 },
      { date: '2026-11-18T10:00:00.000Z', amount: 30000 }
    ]
  })

  assert.match(svg, /Sudah dibayar<\/text>[\s\S]*?Rp\s?40\.000/)
  assert.match(svg, /Sisa tagihan<\/text>[\s\S]*?Rp\s?60\.000/)
  assert.match(svg, /RIWAYAT PEMBAYARAN/)
  assert.match(svg, /Rp\s?10\.000/)
  assert.match(svg, /Rp\s?30\.000/)
})

test('shows a 30-day due date on credit invoices', () => {
  const createdAt = '2026-11-17T10:00:00.000Z'
  const svg = createInvoiceSvg({
    id: 22,
    createdAt,
    customerName: 'Pelanggan',
    paymentType: 'credit',
    items: [{ name: 'Tas', qty: 1, unit: 'pcs', price: 100000 }],
    total: 100000,
    paidAmount: 0,
    balanceDue: 100000
  })

  assert.match(svg, new RegExp('Jatuh tempo</text>[\\s\\S]*?' + dateOnly(invoiceDueDate(createdAt))))
  assert.match(svg, /<rect x="642" y="472" width="522" height="44" rx="8" fill="url\(#mustardDueDate\)"/)
  assert.match(svg, /<text x="660" y="500"[^>]*>Jatuh tempo<\/text>/)
  assert.match(svg, new RegExp('<text x="1132" y="500"[^>]*>' + dateOnly(invoiceDueDate(createdAt)) + '</text>'))
})

test('omits fully returned product lines but preserves return history, reduced total, and refund', () => {
  const svg = createInvoiceSvg({
    id: 21,
    createdAt: '2026-11-17T10:00:00.000Z',
    customerName: 'Pelanggan',
    paymentType: 'cash',
    items: [
      { name: 'Barang A', qty: 50, unit: 'pcs', price: 4000 },
      { name: 'Barang B', qty: 25, unit: 'pcs', price: 4000 }
    ],
    total: 200000,
    paidAmount: 200000,
    payment: 300000,
    change: 0,
    returns: [{
      requestId: 'return-1',
      date: '2026-11-17T11:00:00.000Z',
      amount: 100000,
      refundAmount: 100000,
      items: [{ lineIndex: 1, name: 'Barang B', qty: 25, unit: 'pcs', price: 4000 }]
    }]
  })

  assert.match(svg, /Barang A/)
  assert.match(svg, /Barang B/)
  assert.doesNotMatch(svg, />0 pcs<\/text>/)
  assert.doesNotMatch(svg, /Retur tercatat:/)
  assert.match(svg, /RETUR TERCATAT/)
  assert.match(svg, /Refund retur/)
  assert.match(svg, /-Rp/)
})
