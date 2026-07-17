// cloudfunctions/payment/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'list': return await listPayments(event)
    case 'receive': return await receivePayment(event)
    case 'pay': return await paySupplier(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function listPayments(event) {
  const { type, startDate, endDate, page = 1, pageSize = 50 } = event
  let where = {}
  if (type) where.type = type
  if (startDate && endDate) {
    where.pay_date = _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
  }
  const countRes = await db.collection('payments').where(where).count()
  const res = await db.collection('payments')
    .where(where)
    .orderBy('pay_date', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()
  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function receivePayment(event) {
  const { customerId, amount, method, payDate, remark } = event
  const now = new Date()
  const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')

  const res = await db.collection('payments').add({
    data: {
      payment_no: `PY-${dateStr}-${rand}`,
      type: 'receive',
      customer_id: customerId,
      amount: Number(amount),
      method: method || 'cash',
      pay_date: payDate ? new Date(payDate) : now,
      remark: remark || '',
      created_at: now
    }
  })

  // 扣减客户欠款
  const custRes = await db.collection('customers').doc(customerId).get()
  const oldBalance = custRes.data.balance || 0
  await db.collection('customers').doc(customerId).update({
    data: { balance: Math.max(0, oldBalance - Number(amount)) }
  })

  return { code: 0, data: { id: res._id, payment_no: `PY-${dateStr}-${rand}` } }
}

async function paySupplier(event) {
  const { supplierId, amount, method, payDate, remark } = event
  const now = new Date()
  const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')

  const res = await db.collection('payments').add({
    data: {
      payment_no: `PY-${dateStr}-${rand}`,
      type: 'pay',
      supplier_id: supplierId,
      amount: Number(amount),
      method: method || 'cash',
      pay_date: payDate ? new Date(payDate) : now,
      remark: remark || '',
      created_at: now
    }
  })

  // 扣减供应商应付
  const supRes = await db.collection('suppliers').doc(supplierId).get()
  const oldBalance = supRes.data.balance || 0
  await db.collection('suppliers').doc(supplierId).update({
    data: { balance: Math.max(0, oldBalance - Number(amount)) }
  })

  return { code: 0, data: { id: res._id, payment_no: `PY-${dateStr}-${rand}` } }
}
