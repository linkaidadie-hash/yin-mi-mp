// cloudfunctions/report/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'daily': return await dailySales(event)
    case 'productRank': return await productRanking(event)
    case 'customerRank': return await customerRanking(event)
    case 'profit': return await profitReport(event)
    case 'arap': return await arapSummary(event)
    case 'cashFlow': return await cashFlow(event)
    case 'dashboard': return await dashboard(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function dailySales(event) {
  const { startDate, endDate } = event
  const res = await db.collection('sales_orders')
    .where({
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .get()

  // 按日期分组
  const dayMap = {}
  res.data.forEach(order => {
    const day = new Date(order.order_date).toISOString().slice(0, 10)
    if (!dayMap[day]) dayMap[day] = { sale_date: day, order_count: 0, total_amount: 0, paid_amount: 0, owe_amount: 0 }
    dayMap[day].order_count++
    dayMap[day].total_amount += order.total_amount || 0
    dayMap[day].paid_amount += order.paid_amount || 0
    dayMap[day].owe_amount += order.owe_amount || 0
  })

  return { code: 0, data: { list: Object.values(dayMap).sort((a, b) => a.sale_date.localeCompare(b.sale_date)) } }
}

async function productRanking(event) {
  const { startDate, endDate, limit = 20 } = event
  const res = await db.collection('sales_orders')
    .where({
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .get()

  const prodMap = {}
  res.data.forEach(order => {
    (order.items || []).forEach(item => {
      if (!prodMap[item.product_id]) {
        prodMap[item.product_id] = { name: item.product_name, code: item.product_code, total_qty: 0, total_amount: 0 }
      }
      prodMap[item.product_id].total_qty += item.quantity || 0
      prodMap[item.product_id].total_amount += item.amount || 0
    })
  })

  const list = Object.values(prodMap).sort((a, b) => b.total_amount - a.total_amount).slice(0, limit)
  return { code: 0, data: { list } }
}

async function customerRanking(event) {
  const { startDate, endDate, limit = 20 } = event
  const res = await db.collection('sales_orders')
    .where({
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .get()

  const custMap = {}
  res.data.forEach(order => {
    const id = order.customer_id
    if (!id) return
    if (!custMap[id]) custMap[id] = { name: order.customer_name, total_amount: 0, total_paid: 0, total_owe: 0 }
    custMap[id].total_amount += order.total_amount || 0
    custMap[id].total_paid += order.paid_amount || 0
    custMap[id].total_owe += order.owe_amount || 0
  })

  const list = Object.values(custMap).sort((a, b) => b.total_amount - a.total_amount).slice(0, limit)
  return { code: 0, data: { list } }
}

async function profitReport(event) {
  const { startDate, endDate } = event
  const ordersRes = await db.collection('sales_orders')
    .where({
      status: 'confirmed',
      order_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .get()

  const prodIds = new Set()
  ordersRes.data.forEach(o => (o.items || []).forEach(i => prodIds.add(i.product_id)))

  const productMap = {}
  for (const id of prodIds) {
    const pRes = await db.collection('products').doc(id).get()
    productMap[id] = pRes.data
  }

  const profitMap = {}
  ordersRes.data.forEach(order => {
    (order.items || []).forEach(item => {
      const product = productMap[item.product_id]
      if (!product) return
      if (!profitMap[item.product_id]) {
        profitMap[item.product_id] = {
          name: item.product_name,
          code: item.product_code,
          unit: product.unit,
          total_qty: 0,
          total_sales: 0,
          total_cost: 0,
          total_profit: 0
        }
      }
      profitMap[item.product_id].total_qty += item.quantity || 0
      profitMap[item.product_id].total_sales += item.amount || 0
      profitMap[item.product_id].total_cost += (item.quantity || 0) * (product.cost_price || 0)
      profitMap[item.product_id].total_profit = profitMap[item.product_id].total_sales - profitMap[item.product_id].total_cost
    })
  })

  const list = Object.values(profitMap).sort((a, b) => b.total_profit - a.total_profit)
  return { code: 0, data: { list } }
}

async function arapSummary(event) {
  const custRes = await db.collection('customers').where({ balance: _.gt(0), is_active: 1 }).get()
  const supRes = await db.collection('suppliers').where({ balance: _.gt(0), is_active: 1 }).get()

  let totalReceivable = 0
  custRes.data.forEach(c => { totalReceivable += c.balance || 0 })

  let totalPayable = 0
  supRes.data.forEach(s => { totalPayable += s.balance || 0 })

  return { code: 0, data: { total_receivable: totalReceivable, total_payable: totalPayable } }
}

async function cashFlow(event) {
  const { startDate, endDate } = event
  const res = await db.collection('payments')
    .where({
      pay_date: _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    })
    .get()

  const dayMap = {}
  res.data.forEach(p => {
    const day = new Date(p.pay_date).toISOString().slice(0, 10)
    if (!dayMap[day]) dayMap[day] = { pay_date: day, receive: 0, pay: 0 }
    if (p.type === 'receive') dayMap[day].receive += p.amount || 0
    else dayMap[day].pay += p.amount || 0
  })

  return { code: 0, data: { list: Object.values(dayMap).sort((a, b) => a.pay_date.localeCompare(b.pay_date)) } }
}

async function dashboard(event) {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  // 今日销售
  const todaySales = await db.collection('sales_orders')
    .where({ status: 'confirmed', order_date: _.gte(todayStart) })
    .get()
  let todayAmount = 0
  todaySales.data.forEach(o => { todayAmount += o.total_amount || 0 })

  // 本月销售
  const monthSales = await db.collection('sales_orders')
    .where({ status: 'confirmed', order_date: _.gte(monthStart) })
    .get()
  let monthAmount = 0
  monthSales.data.forEach(o => { monthAmount += o.total_amount || 0 })

  // 应收应付
  const arapRes = await arapSummary(event)

  // 低库存预警
  const productRes = await db.collection('products').where({ is_active: 1 }).limit(100).get()
  const productIds = productRes.data.map(p => p._id)
  let lowStockCount = 0
  for (let i = 0; i < productIds.length; i += 20) {
    const batch = productIds.slice(i, i + 20)
    for (const pid of batch) {
      const stockRes = await db.collection('stock_records').where({ product_id: pid }).get()
      let qty = 0
      stockRes.data.forEach(r => { qty += r.quantity || 0 })
      const product = productRes.data.find(p => p._id === pid)
      if (qty <= (product.stock_min || 0)) lowStockCount++
    }
  }

  return {
    code: 0,
    data: {
      today_amount: todayAmount,
      today_count: todaySales.data.length,
      month_amount: monthAmount,
      month_count: monthSales.data.length,
      total_receivable: arapRes.data.total_receivable,
      total_payable: arapRes.data.total_payable,
      low_stock_count: lowStockCount
    }
  }
}
