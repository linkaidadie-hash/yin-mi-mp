// cloudfunctions/sales/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'create': return await createOrder(event)
    case 'list': return await listOrders(event)
    case 'detail': return await getOrderDetail(event)
    case 'confirm': return await confirmOrder(event)
    case 'void': return await voidOrder(event)
    default: return { code: 1, message: '未知操作' }
  }
}

// 生成唯一单号: SO-YYYYMMDD-HHmmss-rrr
function genOrderNo(prefix) {
  const now = new Date()
  const d = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const t = `${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')
  return `${prefix}-${d}-${t}-${rand}`
}

async function createOrder(event) {
  const { order } = event
  const now = new Date()
  const orderNo = genOrderNo('SO')

  const res = await db.collection('sales_orders').add({
    data: {
      order_no: orderNo,
      customer_id: order.customer_id || null,
      customer_name: order.customer_name || '',
      order_date: now,
      total_amount: Number(order.total_amount) || 0,
      discount_amount: Number(order.discount_amount) || 0,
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
        discount_pct: Number(item.discount_pct) || 100,
        amount: Number(item.amount),
        seq: idx
      })),
      created_at: now,
      updated_at: now
    }
  })

  // 扣库存 + 更新欠款
  await processStockAndBalance(res._id, order, orderNo, now)

  return { code: 0, data: { id: res._id, order_no: orderNo } }
}

async function processStockAndBalance(orderId, order, orderNo, now) {
  // 扣库存（逐条，记录 before/after）
  for (const item of order.items) {
    const stockRes = await db.collection('stock_records')
      .where({ product_id: item.product_id })
      .get()
    let currentQty = 0
    stockRes.data.forEach(r => { currentQty += (r.quantity || 0) })

    await db.collection('stock_records').add({
      data: {
        record_no: genOrderNo('ST'),
        product_id: item.product_id,
        warehouse_id: 1,
        type: 'out',
        related_type: 'sales_order',
        related_id: orderId,
        quantity: -Number(item.quantity),
        before_qty: currentQty,
        after_qty: currentQty - Number(item.quantity),
        remark: `销售出库 单号:${orderNo}`,
        created_at: now
      }
    })
  }

  // 原子更新客户欠款
  if (Number(order.owe_amount) > 0 && order.customer_id) {
    await db.collection('customers').doc(order.customer_id).update({
      data: { balance: _.inc(Number(order.owe_amount)) }
    })
  }
}

async function listOrders(event) {
  const { startDate, endDate, customerId, status, page = 1, pageSize = 20 } = event
  let where = {}
  if (startDate && endDate) {
    where.order_date = _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
  } else if (startDate) {
    where.order_date = _.gte(new Date(startDate))
  } else if (endDate) {
    where.order_date = _.lte(new Date(endDate + ' 23:59:59'))
  }
  if (customerId) where.customer_id = customerId
  if (status) where.status = status

  const countRes = await db.collection('sales_orders').where(where).count()
  const res = await db.collection('sales_orders')
    .where(where)
    .orderBy('order_date', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()

  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function getOrderDetail(event) {
  const { id } = event
  const res = await db.collection('sales_orders').doc(id).get()
  return { code: 0, data: res.data }
}

async function confirmOrder(event) {
  return { code: 0, data: { message: '已确认' } }
}

async function voidOrder(event) {
  const { id } = event
  const orderRes = await db.collection('sales_orders').doc(id).get()
  const order = orderRes.data

  if (order.status === 'voided') {
    return { code: 1, message: '已作废' }
  }

  const now = new Date()

  // 回退库存
  for (const item of (order.items || [])) {
    let currentQty = 0
    const allStock = await db.collection('stock_records').where({ product_id: item.product_id }).get()
    allStock.data.forEach(r => { currentQty += (r.quantity || 0) })

    await db.collection('stock_records').add({
      data: {
        record_no: genOrderNo('ST'),
        product_id: item.product_id,
        warehouse_id: 1,
        type: 'adjust_in',
        related_type: 'sales_void',
        related_id: id,
        quantity: Number(item.quantity),
        before_qty: currentQty,
        after_qty: currentQty + Number(item.quantity),
        remark: `销售作废回退 单号:${order.order_no}`,
        created_at: now
      }
    })
  }

  // 原子回退客户欠款
  if (Number(order.owe_amount) > 0 && order.customer_id) {
    await db.collection('customers').doc(order.customer_id).update({
      data: { balance: _.inc(-Number(order.owe_amount)) }
    })
  }

  await db.collection('sales_orders').doc(id).update({
    data: { status: 'voided', updated_at: now }
  })

  return { code: 0, data: { message: '已作废' } }
}
