// pages/customers/edit/edit.js
const { call } = require('../../../utils/cloud')

const LEVELS = ['普通', '会员', 'VIP']
const PRICE_TYPES = ['零售', '批发']

Page({
  data: {
    isEdit: false,
    customerId: '',
    form: {
      name: '',
      contact: '',
      phone: '',
      address: '',
      level: '普通',
      price_type: '零售',
      remark: ''
    },
    levelOptions: LEVELS,
    levelIndex: 0,
    priceTypeOptions: PRICE_TYPES,
    priceTypeIndex: 0,
    saving: false
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ isEdit: true, customerId: options.id })
      this.loadCustomer(options.id)
    }
  },

  async loadCustomer(id) {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('customer', { action: 'get', id })
      const levelIdx = LEVELS.indexOf(data.level)
      const priceIdx = PRICE_TYPES.indexOf(data.price_type)
      this.setData({
        form: {
          name: data.name || '',
          contact: data.contact || '',
          phone: data.phone || '',
          address: data.address || '',
          level: data.level || '普通',
          price_type: data.price_type || '零售',
          remark: data.remark || ''
        },
        levelIndex: levelIdx >= 0 ? levelIdx : 0,
        priceTypeIndex: priceIdx >= 0 ? priceIdx : 0
      })
    } catch (err) {
      console.error(err)
    } finally {
      wx.hideLoading()
    }
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },

  onLevelChange(e) {
    const idx = Number(e.detail.value)
    this.setData({ levelIndex: idx, 'form.level': LEVELS[idx] })
  },

  onPriceTypeChange(e) {
    const idx = Number(e.detail.value)
    this.setData({ priceTypeIndex: idx, 'form.price_type': PRICE_TYPES[idx] })
  },

  async onSave() {
    const { form, isEdit, customerId } = this.data
    if (!form.name) {
      wx.showToast({ title: '请填写客户名称', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      if (isEdit) {
        await call('customer', { action: 'update', id: customerId, data: form })
      } else {
        await call('customer', { action: 'create', data: form })
      }
      wx.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1000)
    } catch (err) {
      console.error(err)
    } finally {
      this.setData({ saving: false })
    }
  },

  onDelete() {
    wx.showModal({
      title: '确认',
      content: '确定停用此客户吗？',
      success: async (res) => {
        if (res.confirm) {
          await call('customer', { action: 'delete', id: this.data.customerId })
          wx.showToast({ title: '已停用', icon: 'success' })
          setTimeout(() => wx.navigateBack(), 1000)
        }
      }
    })
  }
})
