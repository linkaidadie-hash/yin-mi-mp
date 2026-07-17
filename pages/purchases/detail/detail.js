// pages/purchases/detail/detail.js
const { call } = require('../../../utils/cloud')
const { formatDate } = require('../../../utils/format')

Page({
  data: {
    order: null,
    orderDate: ''
  },

  onLoad(options) {
    if (options.id) this.loadOrder(options.id)
  },

  async loadOrder(id) {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('purchase', { action: 'detail', id })
      this.setData({
        order: data,
        orderDate: formatDate(data.order_date)
      })
    } catch (err) {
      console.error(err)
    } finally {
      wx.hideLoading()
    }
  }
})
