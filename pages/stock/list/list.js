const { call } = require('../../../utils/cloud')
const { checkLogin } = require('../../../utils/auth')

Page({
  data: { keyword: '', list: [], total: 0, lowCount: 0 },

  onLoad() { if (!checkLogin()) return; this.loadList() },
  onShow() { this.loadList() },

  onSearch(e) { this.setData({ keyword: e.detail.value }) },
  doSearch() { this.loadList() },

  async loadList() {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('stock', { action: 'snapshot', keyword: this.data.keyword })
      let lowCount = 0
      data.list.forEach(p => { if (p.is_low) lowCount++ })
      this.setData({ list: data.list, total: data.list.length, lowCount })
    } catch (err) { console.error(err) }
    finally { wx.hideLoading() }
  },

  goRecords(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    wx.navigateTo({ url: `/pages/stock/records/records?productId=${id}&productName=${name}` })
  }
})
