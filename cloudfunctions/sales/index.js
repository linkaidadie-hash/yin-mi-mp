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

// 创建销售单（草稿）
async function createOrder(event) {
  const { order } = event
  const now = new Date()
  const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')
  const orderNo = `SO-${dateStr}-${rand}`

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

  // 确认后扣库存 + 更新客户欠款
  await processStockAndBalance(res._id, order)

  return { code: 0, data: { id: res._id, order_no: orderNo } }
}

// 扣库存 + 更新欠款
async function processStockAndBalance(orderId, order) {
  const now = new Date()

  // 扣库存
  for (const item of order.items) {
    // 查当前库存
    const stockRes = await db.collection('stock_records')
      .where({ product_id: item.product_id })
      .get()
    let currentQty = 0
    stockRes.data.forEach(r => { currentQty += (r.quantity || 0) })

    const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
    const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')

    await db.collection('stock_records').add({
      data: {
        record_no: `ST-${dateStr}-${rand}`,
        product_id: item.product_id,
        warehouse_id: 1,
        type: 'out',
        related_type: 'sales_order',
        related_id: orderId,
        quantity: -Number(item.quantity),
        before_qty: currentQty,
        after_qty: currentQty - Number(item.quantity),
        remark: `销售出库 单号:${order.order_no || ''}`,
        created_at: now
      }
    })
  }

  // 更新客户欠款
  if (order.owe_amount > 0 && order.customer_id) {
    const custRes = await db.collection('customers').doc(order.customer_id).get()
    const oldBalance = custRes.data.balance || 0
    await db.collection('customers').doc(order.customer_id).update({
      data: { balance: oldBalance + Number(order.owe_amount) }
    })
  }
}

async function listOrders(event) {
  const { startDate, endDate, customerId, status, page = 1, pageSize = 20 } = event
  let where = {}
  if (startDate) where.order_date = _.gte(new Date(startDate))
  if (endDate) {
    const end = new Date(endDate + ' 23:59:59')
    where.order_date = endDate ? _.and([_.gte(new Date(startDate || '2000-01-01')), _.lte(end)]) : where.order_date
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
  // 小程序版创建即确认，这里保留兼容
  return { code: 0, data: { message: '已确认' } }
}

async function voidOrder(event) {
  const { id } = event
  const orderRes = await db.collection('sales_orders').doc(id).get()
  const order = orderRes.data

  if (order.status === 'voided') {
    return { code: 1, message: '已作废' }
  }

  // 回退库存
  for (const item of (order.items || [])) {
    const stockRes = await db.collection('stock_records')
      .where({ related_id: id, product_id: item.product_id })
      .get()
    if (stockRes.data.length > 0) {
      // 添加回退记录
      const now = new Date()
      const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
      const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')

      let currentQty = 0
      const allStock = await db.collection('stock_records').where({ product_id: item.product_id }).get()
      allStock.data.forEach(r => { currentQty += (r.quantity || 0) })

      await db.collection('stock_records').add({
        data: {
          record_no: `ST-${dateStr}-${rand}`,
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
  }

  // 回退客户欠款
  if (order.owe_amount > 0 && order.customer_id) {
    const custRes = await db.collection('customers').doc(order.customer_id).get()
    const oldBalance = custRes.data.balance || 0
    await db.collection('customers').doc(order.customer_id).update({
      data: { balance: Math.max(0, oldBalance - Number(order.owe_amount)) }
    })
  }

  await db.collection('sales_orders').doc(id).update({
    data: { status: 'voided', updated_at: new Date() }
  })

  return { code: 0, data: { message: '已作废' } }
}
