// cloudfunctions/purchase/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'create': return await createPurchase(event)
    case 'list': return await listPurchases(event)
    case 'detail': return await getPurchaseDetail(event)
    default: return { code: 1, message: '未知操作' }
  }
}

function genOrderNo(prefix) {
  const now = new Date()
  const d = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const t = `${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')
  return `${prefix}-${d}-${t}-${rand}`
}

async function createPurchase(event) {
  const { order } = event
  const now = new Date()
  const orderNo = genOrderNo('PO')

  const res = await db.collection('purchase_orders').add({
    data: {
      order_no: orderNo,
      supplier_id: order.supplier_id || null,
      supplier_name: order.supplier_name || '',
      order_date: now,
      total_amount: Number(order.total_amount) || 0,
      paid_amount: Number(order.paid_amount) || 0,
      owe_amount: Number(order.owe_amount) || 0,
      status: 'confirmed',
      remark: order.remark || '',
      items: order.items.map((item, idx) => ({
        product_id: item.product_id,
        product_code: item.product_code,
        product_name: item.product_name,
        spec: item.spec || '',
        unit: item.unit || '件',
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        amount: Number(item.amount),
        seq: idx
      })),
      created_at: now,
      updated_at: now
    }
  })

  // 入库
  for (const item of order.items) {
    let currentQty = 0
    const stockRes = await db.collection('stock_records').where({ product_id: item.product_id }).get()
    stockRes.data.forEach(r => { currentQty += (r.quantity || 0) })

    await db.collection('stock_records').add({
      data: {
        record_no: genOrderNo('ST'),
        product_id: item.product_id,
        warehouse_id: 1,
        type: 'in',
        related_type: 'purchase_order',
        related_id: res._id,
        quantity: Number(item.quantity),
        before_qty: currentQty,
        after_qty: currentQty + Number(item.quantity),
        remark: `采购入库 单号:${orderNo}`,
        created_at: now
      }
    })
  }

  // 原子更新供应商应付
  if (Number(order.owe_amount) > 0 && order.supplier_id) {
    await db.collection('suppliers').doc(order.supplier_id).update({
      data: { balance: _.inc(Number(order.owe_amount)) }
    })
  }

  return { code: 0, data: { id: res._id, order_no: orderNo } }
}

async function listPurchases(event) {
  const { startDate, endDate, supplierId, status, page = 1, pageSize = 20 } = event
  let where = {}
  if (startDate && endDate) {
    where.order_date = _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
  } else if (startDate) {
    where.order_date = _.gte(new Date(startDate))
  } else if (endDate) {
    where.order_date = _.lte(new Date(endDate + ' 23:59:59'))
  }
  if (supplierId) where.supplier_id = supplierId
  if (status) where.status = status

  const countRes = await db.collection('purchase_orders').where(where).count()
  const res = await db.collection('purchase_orders')
    .where(where)
    .orderBy('order_date', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()

  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function getPurchaseDetail(event) {
  const { id } = event
  const res = await db.collection('purchase_orders').doc(id).get()
  return { code: 0, data: res.data }
}
