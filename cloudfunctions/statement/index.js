// cloudfunctions/statement/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'customer': return await customerStatement(event)
    case 'supplier': return await supplierStatement(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function customerStatement(event) {
  const { customerId, startDate, endDate } = event
  const custRes = await db.collection('customers').doc(customerId).get()
  const customer = custRes.data

  const salesRes = await db.collection('sales_orders')
    .where({
      customer_id: customerId,
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .orderBy('order_date', 'asc')
    .get()

  const payRes = await db.collection('payments')
    .where({
      customer_id: customerId,
      type: 'receive',
      pay_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .orderBy('pay_date', 'asc')
    .get()

  let totalSales = 0
  salesRes.data.forEach(s => { totalSales += s.total_amount || 0 })
  let totalPaid = 0
  payRes.data.forEach(p => { totalPaid += p.amount || 0 })

  return {
    code: 0,
    data: {
      customer,
      sales: salesRes.data,
      payments: payRes.data,
      totalSales,
      totalPaid,
      balance: customer.balance || 0
    }
  }
}

async function supplierStatement(event) {
  const { supplierId, startDate, endDate } = event
  const supRes = await db.collection('suppliers').doc(supplierId).get()
  const supplier = supRes.data

  const purRes = await db.collection('purchase_orders')
    .where({
      supplier_id: supplierId,
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .orderBy('order_date', 'asc')
    .get()

  const payRes = await db.collection('payments')
    .where({
      supplier_id: supplierId,
      type: 'pay',
      pay_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .orderBy('pay_date', 'asc')
    .get()

  let totalPurchase = 0
  purRes.data.forEach(p => { totalPurchase += p.total_amount || 0 })
  let totalPaid = 0
  payRes.data.forEach(p => { totalPaid += p.amount || 0 })

  return {
    code: 0,
    data: {
      supplier,
      purchases: purRes.data,
      payments: payRes.data,
      totalPurchase,
      totalPaid,
      balance: supplier.balance || 0
    }
  }
}
