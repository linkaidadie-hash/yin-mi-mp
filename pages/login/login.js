// pages/login/login.js
const { call } = require('../../utils/cloud')
const { setUserInfo } = require('../../utils/auth')

Page({
  data: {
    username: '',
    password: '',
    loading: false
  },

  onUsernameInput(e) {
    this.setData({ username: e.detail.value })
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value })
  },

  async onLogin() {
    const { username, password } = this.data
    if (!username || !password) {
      wx.showToast({ title: '请输入用户名和密码', icon: 'none' })
      return
    }

    // SHA-256 hash (小程序 npm 构建后用整体 require)
    const CryptoJS = require('crypto-js')
    const hash = CryptoJS.SHA256(password).toString()

    this.setData({ loading: true })
    try {
      const data = await call('user', { action: 'login', username, password: hash })
      setUserInfo(data)
      wx.switchTab({ url: '/pages/index/index' })
    } catch (err) {
      console.error('login error', err)
    } finally {
      this.setData({ loading: false })
    }
  }
})
