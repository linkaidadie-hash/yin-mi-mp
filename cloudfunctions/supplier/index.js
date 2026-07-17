// cloudfunctions/supplier/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  switch (action) {
    case 'list': return await listSuppliers(event)
    case 'get': return await getSupplier(event)
    case 'create': return await createSupplier(event)
    case 'update': return await updateSupplier(event)
    case 'delete': return await deleteSupplier(event)
    default: return { code: 1, message: '未知操作' }
  }
}

async function listSuppliers(event) {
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
  const countRes = await db.collection('suppliers').where(where).count()
  const res = await db.collection('suppliers')
    .where(where)
    .orderBy('name', 'asc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get()
  return { code: 0, data: { list: res.data, total: countRes.total } }
}

async function getSupplier(event) {
  const { id } = event
  const res = await db.collection('suppliers').doc(id).get()
  return { code: 0, data: res.data }
}

async function createSupplier(event) {
  const { data } = event
  const now = db.serverDate()
  const res = await db.collection('suppliers').add({
    data: {
      name: data.name,
      contact: data.contact || '',
      phone: data.phone || '',
      address: data.address || '',
      balance: 0,
      remark: data.remark || '',
      is_active: 1,
      created_at: now,
      updated_at: now
    }
  })
  return { code: 0, data: { id: res._id } }
}

async function updateSupplier(event) {
  const { id, data } = event
  await db.collection('suppliers').doc(id).update({
    data: {
      name: data.name,
      contact: data.contact || '',
      phone: data.phone || '',
      address: data.address || '',
      remark: data.remark || '',
      updated_at: db.serverDate()
    }
  })
  return { code: 0, data: { message: '更新成功' } }
}

async function deleteSupplier(event) {
  const { id } = event
  await db.collection('suppliers').doc(id).update({
    data: { is_active: 0, updated_at: db.serverDate() }
  })
  return { code: 0, data: { message: '已停用' } }
}
