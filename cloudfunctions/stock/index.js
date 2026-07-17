// cloudfunctions/stock/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'snapshot': return await getSnapshot(event)
    case 'history': return await getHistory(event)
    case 'records': return await listRecords(event)
    case 'initStock': return await initStock(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function getSnapshot(event) {
  const { keyword } = event
  // 获取所有商品
  let productWhere = { is_active: 1 }
  if (keyword) {
    productWhere = _.and([
      { is_active: 1 },
      _.or([
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { code: db.RegExp({ regexp: keyword, options: 'i' }) }
      ])
    ])
  }
  const productRes = await db.collection('products').where(productWhere).limit(100).get()

  // 批量查库存
  const productIds = productRes.data.map(p => p._id)
  let stockMap = {}
  if (productIds.length > 0) {
    // 分批查询（每次最多20条 where in）
    for (let i = 0; i < productIds.length; i += 20) {
      const batch = productIds.slice(i, i + 20)
      const stockRes = await db.collection('stock_records').where({
        product_id: _.in(batch)
      }).get()
      stockRes.data.forEach(r => {
        stockMap[r.product_id] = (stockMap[r.product_id] || 0) + (r.quantity || 0)
      })
    }
  }

  const list = productRes.data.map(p => ({
    product_id: p._id,
    code: p.code,
    name: p.name,
    category: p.category,
    unit: p.unit,
    sale_price: p.sale_price,
    cost_price: p.cost_price,
    stock_min: p.stock_min,
    current_qty: stockMap[p._id] || 0,
    is_low: (stockMap[p._id] || 0) <= (p.stock_min || 0)
  }))

  return { code: 0, data: { list } }
}

async function getHistory(event) {
  const { productId, limit = 50 } = event
  const res = await db.collection('stock_records')
    .where({ product_id: productId })
    .orderBy('created_at', 'desc')
    .limit(limit)
    .get()
  return { code: 0, data: { list: res.data } }
}

async function listRecords(event) {
  const { productId, type, startDate, endDate, page = 1, pageSize = 50 } = event
  let where = {}
  if (productId) where.product_id = productId
  if (type) where.type = type
  if (startDate || endDate) {
    const dateCond = {}
    if (startDate) dateCond.$gte = new Date(startDate)
    if (endDate) dateCond.$lte = new Date(endDate + ' 23:59:59')
    where.created_at = dateCond.$gte ? _.gte(new Date(startDate)) : where.created_at
    if (startDate && endDate) {
      where.created_at = _.and([_.gte(new Date(startDate)), _.lte(new Date(endDate + ' 23:59:59'))])
    }
  }
  const countRes = await db.collection('stock_records').where(where).count()
  const res = await db.collection('stock_records')
    .where(where)
    .orderBy('created_at', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()
  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function initStock(event) {
  const { productId, quantity } = event
  const now = new Date()
  const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
  const rand = String(Math.floor(Math.random()*1000)).padStart(3,'0')

  // 查当前库存
  const stockRes = await db.collection('stock_records').where({ product_id: productId }).get()
  let currentQty = 0
  stockRes.data.forEach(r => { currentQty += (r.quantity || 0) })

  await db.collection('stock_records').add({
    data: {
      record_no: `ST-${dateStr}-${rand}`,
      product_id: productId,
      warehouse_id: 1,
      type: 'adjust_in',
      related_type: 'init',
      quantity: Number(quantity),
      before_qty: currentQty,
      after_qty: currentQty + Number(quantity),
      remark: '初始化库存',
      created_at: now
    }
  })
  return { code: 0, data: { message: '初始化成功' } }
}
