const { call } = require('../../../utils/cloud')
const { formatMoney, todayStr, formatDate } = require('../../../utils/format')

Page({
  data: {
    supplierId: '', supplierName: '',
    startDate: '', endDate: todayStr(),
    result: null, loading: false
  },

  onLoad() {
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    this.setData({ startDate: formatDate(first) })
  },

  onShow() {
    const sup = wx.getStorageSync('selectedSupplier')
    if (sup) {
      this.setData({ supplierId: sup._id, supplierName: sup.name })
      wx.removeStorageSync('selectedSupplier')
    }
  },

  pickSupplier() { wx.navigateTo({ url: '/pages/suppliers/list/list?mode=select' }) },
  onStartChange(e) { this.setData({ startDate: e.detail.value }) },
  onEndChange(e) { this.setData({ endDate: e.detail.value }) },

  async generate() {
    const { supplierId, startDate, endDate } = this.data
    if (!supplierId) { wx.showToast({ title: '请选择供应商', icon: 'none' }); return }
    this.setData({ loading: true })
    try {
      const data = await call('statement', { action: 'supplier', supplierId, startDate, endDate })
      data.purchases = data.purchases.map(p => ({ ...p, total_amount: formatMoney(p.total_amount), owe_amount: formatMoney(p.owe_amount) }))
      data.payments = data.payments.map(p => ({ ...p, amount: formatMoney(p.amount) }))
      data.totalPurchase = formatMoney(data.totalPurchase)
      data.totalPaid = formatMoney(data.totalPaid)
      data.balance = formatMoney(data.balance)
      this.setData({ result: data })
    } catch (err) { console.error(err) }
    finally { this.setData({ loading: false }) }
  }
})
