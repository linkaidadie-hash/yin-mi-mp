// pages/index/index.js
const { call } = require('../../utils/cloud')
const { checkLogin, getUserInfo } = require('../../utils/auth')
const { formatMoney } = require('../../utils/format')

Page({
  data: {
    todayAmount: '0.00',
    todayCount: 0,
    monthAmount: '0.00',
    monthCount: 0,
    receivable: '0.00',
    payable: '0.00',
    lowStockCount: 0,
    recentOrders: []
  },

  onLoad() {
    if (!checkLogin()) return
  },

  onShow() {
    if (!checkLogin()) return
    this.loadDashboard()
    this.loadRecentOrders()
  },

  async loadDashboard() {
    try {
      const data = await call('report', { action: 'dashboard' })
      this.setData({
        todayAmount: formatMoney(data.today_amount),
        todayCount: data.today_count,
        monthAmount: formatMoney(data.month_amount),
        monthCount: data.month_count,
        receivable: formatMoney(data.total_receivable),
        payable: formatMoney(data.total_payable),
        lowStockCount: data.low_stock_count
      })
    } catch (err) {
      console.error('dashboard error', err)
    }
  },

  async loadRecentOrders() {
    try {
      const data = await call('sales', { action: 'list', pageSize: 5 })
      this.setData({ recentOrders: data.list })
    } catch (err) {
      console.error('orders error', err)
    }
  },

  goSales() {
    wx.navigateTo({ url: '/pages/sales/create/create' })
  },
  goPurchase() {
    wx.navigateTo({ url: '/pages/purchases/create/create' })
  },
  goPayment() {
    wx.navigateTo({ url: '/pages/payments/list/list' })
  },
  goProducts() {
    wx.navigateTo({ url: '/pages/products/list/list' })
  },
  goCustomers() {
    wx.navigateTo({ url: '/pages/customers/list/list' })
  },
  goStock() {
    wx.switchTab({ url: '/pages/stock/list/list' })
  },
  goOrderDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/sales/detail/detail?id=${id}` })
  }
})
