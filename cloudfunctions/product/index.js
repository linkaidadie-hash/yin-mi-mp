// cloudfunctions/product/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'list': return await listProducts(event)
    case 'get': return await getProduct(event)
    case 'create': return await createProduct(event)
    case 'update': return await updateProduct(event)
    case 'delete': return await deleteProduct(event)
    case 'getByCode': return await getProductByCode(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function listProducts(event) {
  const { keyword, category, active, page = 1, pageSize = 50 } = event
  let where = {}
  if (keyword) {
    where = _.or([
      { name: db.RegExp({ regexp: keyword, options: 'i' }) },
      { code: db.RegExp({ regexp: keyword, options: 'i' }) },
      { barcode: db.RegExp({ regexp: keyword, options: 'i' }) }
    ])
  }
  if (category) where.category = category
  if (active !== undefined) where.is_active = active

  const countRes = await db.collection('products').where(where).count()
  const total = countRes.total

  const res = await db.collection('products')
    .where(where)
    .orderBy('code', 'asc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()

  // 获取库存
  const productIds = res.data.map(p => p._id)
  let stockMap = {}
  if (productIds.length > 0) {
    const stockRes = await db.collection('stock_records')
      .where({ product_id: _.in(productIds) })
      .get()
    stockRes.data.forEach(r => {
      stockMap[r.product_id] = (stockMap[r.product_id] || 0) + (r.quantity || 0)
    })
  }

  const list = res.data.map(p => ({
    ...p,
    current_qty: stockMap[p._id] || 0,
    is_low: (stockMap[p._id] || 0) <= (p.stock_min || 0)
  }))

  return { code: 0, data: { list, total, page, pageSize } }
}

async function getProduct(event) {
  const { id } = event
  const res = await db.collection('products').doc(id).get()
  return { code: 0, data: res.data }
}

async function getProductByCode(event) {
  const { code, barcode } = event
  let where = {}
  if (code) where.code = code
  if (barcode) where.barcode = barcode
  const res = await db.collection('products').where(where).get()
  return { code: 0, data: res.data[0] || null }
}

async function createProduct(event) {
  const { data } = event
  const now = db.serverDate()
  const res = await db.collection('products').add({
    data: {
      code: data.code,
      barcode: data.barcode || '',
      name: data.name,
      category: data.category || '',
      spec: data.spec || '',
      unit: data.unit || '件',
      cost_price: Number(data.cost_price) || 0,
      sale_price: Number(data.sale_price) || 0,
      wholesale_price: Number(data.wholesale_price) || 0,
      stock_min: Number(data.stock_min) || 0,
      stock_max: Number(data.stock_max) || 0,
      is_active: 1,
      remark: data.remark || '',
      created_at: now,
      updated_at: now
    }
  })
  return { code: 0, data: { id: res._id } }
}

async function updateProduct(event) {
  const { id, data } = event
  await db.collection('products').doc(id).update({
    data: {
      code: data.code,
      barcode: data.barcode || '',
      name: data.name,
      category: data.category || '',
      spec: data.spec || '',
      unit: data.unit || '件',
      cost_price: Number(data.cost_price) || 0,
      sale_price: Number(data.sale_price) || 0,
      wholesale_price: Number(data.wholesale_price) || 0,
      stock_min: Number(data.stock_min) || 0,
      stock_max: Number(data.stock_max) || 0,
      remark: data.remark || '',
      updated_at: db.serverDate()
    }
  })
  return { code: 0, data: { message: '更新成功' } }
}

async function deleteProduct(event) {
  const { id } = event
  // 软删除：停用
  await db.collection('products').doc(id).update({
    data: { is_active: 0, updated_at: db.serverDate() }
  })
  return { code: 0, data: { message: '已停用' } }
}
