const { call } = require('../../../utils/cloud')
const { formatMoney, todayStr, formatDate } = require('../../../utils/format')

Page({
  data: {
    customerId: '', customerName: '',
    startDate: '', endDate: todayStr(),
    result: null, loading: false
  },

  onLoad() {
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    this.setData({ startDate: formatDate(first) })
  },

  onShow() {
    const cust = wx.getStorageSync('selectedCustomer')
    if (cust) {
      this.setData({ customerId: cust._id, customerName: cust.name })
      wx.removeStorageSync('selectedCustomer')
    }
  },

  pickCustomer() { wx.navigateTo({ url: '/pages/customers/list/list?mode=select' }) },
  onStartChange(e) { this.setData({ startDate: e.detail.value }) },
  onEndChange(e) { this.setData({ endDate: e.detail.value }) },

  async generate() {
    const { customerId, startDate, endDate } = this.data
    if (!customerId) { wx.showToast({ title: '请选择客户', icon: 'none' }); return }
    this.setData({ loading: true })
    try {
      const data = await call('statement', { action: 'customer', customerId, startDate, endDate })
      // 格式化金额
      data.sales = data.sales.map(s => ({ ...s, total_amount: formatMoney(s.total_amount), owe_amount: formatMoney(s.owe_amount) }))
      data.payments = data.payments.map(p => ({ ...p, amount: formatMoney(p.amount) }))
      data.totalSales = formatMoney(data.totalSales)
      data.totalPaid = formatMoney(data.totalPaid)
      data.balance = formatMoney(data.balance)
      this.setData({ result: data })
    } catch (err) { console.error(err) }
    finally { this.setData({ loading: false }) }
  }
})
