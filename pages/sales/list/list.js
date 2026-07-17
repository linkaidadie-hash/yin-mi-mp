// pages/sales/list/list.js
const { call } = require('../../../utils/cloud')

Page({
  data: {
    keyword: '',
    list: [],
    page: 1,
    hasMore: true
  },

  onLoad(options) {
    if (options.mode === 'select') {
      // 商品选择模式 - 不显示此页面
    }
  },

  onShow() {
    this.setData({ page: 1, list: [], hasMore: true })
    this.loadList()
  },

  onSearch(e) {
    this.setData({ keyword: e.detail.value })
  },

  doSearch() {
    this.setData({ page: 1, list: [], hasMore: true })
    this.loadList()
  },

  async loadList() {
    try {
      const data = await call('sales', {
        action: 'list',
        page: this.data.page,
        pageSize: 20
      })
      this.setData({
        list: this.data.page === 1 ? data.list : this.data.list.concat(data.list),
        hasMore: this.data.list.length < data.total
      })
    } catch (err) {
      console.error(err)
    }
  },

  onReachBottom() {
    if (!this.data.hasMore) return
    this.setData({ page: this.data.page + 1 })
    this.loadList()
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/sales/detail/detail?id=${id}` })
  },

  goCreate() {
    wx.navigateTo({ url: '/pages/sales/create/create' })
  }
})
