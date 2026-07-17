// pages/sales/detail/detail.js
const { call } = require('../../../utils/cloud')

Page({
  data: { order: null },

  onLoad(options) {
    if (options.id) this.loadOrder(options.id)
  },

  async loadOrder(id) {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('sales', { action: 'detail', id })
      this.setData({ order: data })
    } catch (err) {
      console.error(err)
    } finally {
      wx.hideLoading()
    }
  },

  onVoid() {
    wx.showModal({
      title: '确认作废',
      content: '作废后库存将回退，客户欠款将减少。确认操作？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' })
          try {
            await call('sales', { action: 'void', id: this.data.order._id })
            wx.showToast({ title: '已作废', icon: 'success' })
            this.loadOrder(this.data.order._id)
          } catch (err) {
            console.error(err)
          } finally {
            wx.hideLoading()
          }
        }
      }
    })
  }
})
