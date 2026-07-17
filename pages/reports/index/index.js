const { call } = require('../../../utils/cloud')
const { formatMoney, todayStr, formatDate } = require('../../../utils/format')

Page({
  data: {
    startDate: '',
    endDate: todayStr(),
    activeTab: 'daily',
    dailyList: [], productRank: [], customerRank: [], profitList: [], cashList: [],
    arap: { total_receivable: '0.00', total_payable: '0.00' }
  },

  onLoad() {
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    this.setData({ startDate: formatDate(first) })
    this.loadAll()
  },

  onStartChange(e) { this.setData({ startDate: e.detail.value }); this.loadAll() },
  onEndChange(e) { this.setData({ endDate: e.detail.value }); this.loadAll() },
  switchTab(e) { this.setData({ activeTab: e.currentTarget.dataset.tab }) },

  async loadAll() {
    wx.showLoading({ title: '加载中...' })
    const { startDate, endDate } = this.data
    try {
      const [daily, product, customer, profit, arap, cash] = await Promise.all([
        call('report', { action: 'daily', startDate, endDate }),
        call('report', { action: 'productRank', startDate, endDate, limit: 20 }),
        call('report', { action: 'customerRank', startDate, endDate, limit: 20 }),
        call('report', { action: 'profit', startDate, endDate }),
        call('report', { action: 'arap' }),
        call('report', { action: 'cashFlow', startDate, endDate })
      ])
      this.setData({
        dailyList: daily.list.map(d => ({ ...d, total_amount: formatMoney(d.total_amount), owe_amount: formatMoney(d.owe_amount) })),
        productRank: product.list.map(p => ({ ...p, total_amount: formatMoney(p.total_amount) })),
        customerRank: customer.list.map(c => ({ ...c, total_amount: formatMoney(c.total_amount), total_paid: formatMoney(c.total_paid), total_owe: formatMoney(c.total_owe) })),
        profitList: profit.list.map(p => ({ ...p, total_profit: formatMoney(p.total_profit), total_sales: formatMoney(p.total_sales), total_cost: formatMoney(p.total_cost) })),
        arap: { total_receivable: formatMoney(arap.total_receivable), total_payable: formatMoney(arap.total_payable) },
        cashList: cash.list.map(c => ({ ...c, receive: formatMoney(c.receive), pay: formatMoney(c.pay) }))
      })
    } catch (err) { console.error(err) }
    finally { wx.hideLoading() }
  }
})
