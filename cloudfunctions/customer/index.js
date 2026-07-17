// cloudfunctions/customer/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'list': return await listCustomers(event)
    case 'get': return await getCustomer(event)
    case 'create': return await createCustomer(event)
    case 'update': return await updateCustomer(event)
    case 'delete': return await deleteCustomer(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function listCustomers(event) {
  const { keyword, page = 1, pageSize = 50 } = event
  let where = { is_active: 1 }
  if (keyword) {
    where = _.and([
      { is_active: 1 },
      _.or([
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { phone: db.RegExp({ regexp: keyword, options: 'i' }) }
      ])
    ])
  }
  const countRes = await db.collection('customers').where(where).count()
  const res = await db.collection('customers')
    .where(where)
    .orderBy('name', 'asc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()
  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function getCustomer(event) {
  const { id } = event
  const res = await db.collection('customers').doc(id).get()
  return { code: 0, data: res.data }
}

async function createCustomer(event) {
  const { data } = event
  const now = db.serverDate()
  const res = await db.collection('customers').add({
    data: {
      name: data.name,
      contact: data.contact || '',
      phone: data.phone || '',
      address: data.address || '',
      level: data.level || '普通',
      price_type: data.price_type || '零售',
      balance: 0,
      remark: data.remark || '',
      is_active: 1,
      created_at: now,
      updated_at: now
    }
  })
  return { code: 0, data: { id: res._id } }
}

async function updateCustomer(event) {
  const { id, data } = event
  await db.collection('customers').doc(id).update({
    data: {
      name: data.name,
      contact: data.contact || '',
      phone: data.phone || '',
      address: data.address || '',
      level: data.level || '普通',
      price_type: data.price_type || '零售',
      remark: data.remark || '',
      updated_at: db.serverDate()
    }
  })
  return { code: 0, data: { message: '更新成功' } }
}

async function deleteCustomer(event) {
  const { id } = event
  await db.collection('customers').doc(id).update({
    data: { is_active: 0, updated_at: db.serverDate() }
  })
  return { code: 0, data: { message: '已停用' } }
}
