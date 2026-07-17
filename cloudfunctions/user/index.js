// cloudfunctions/user/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { action } = event
  const _ = db.command

  switch (action) {
    case 'login':
      return await login(event)
    case 'init':
      return await initDB(event)
    default:
      return { code: 1, message: '未知操作' }
  }
}

async function login(event) {
  const { username, password } = event
  if (!username || !password) {
    return { code: 1, message: '用户名和密码不能为空' }
  }
  // password 已经是 sha256 hash
  const res = await db.collection('users').where({
    username,
    password,
    is_active: 1
  }).get()

  if (res.data.length === 0) {
    return { code: 1, message: '用户名或密码错误' }
  }

  const user = res.data[0]
  return {
    code: 0,
    data: {
      id: user._id,
      username: user.username,
      role: user.role,
      name: user.name,
      phone: user.phone
    }
  }
}

async function initDB(event) {
  // 初始化默认管理员
  const existing = await db.collection('users').where({ username: 'admin' }).get()
  if (existing.data.length === 0) {
    const crypto = require('crypto')
    const hash = crypto.createHash('sha256').update('123456').digest('hex')
    await db.collection('users').add({
      data: {
        username: 'admin',
        password: hash,
        role: 'boss',
        name: '管理员',
        phone: '',
        is_active: 1,
        created_at: db.serverDate(),
        updated_at: db.serverDate()
      }
    })
  }
  return { code: 0, data: { message: '初始化完成' } }
}
