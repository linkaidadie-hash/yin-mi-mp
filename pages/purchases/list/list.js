// pages/purchases/list/list.js
const { call } = require('../../../utils/cloud')
const { formatDate } = require('../../../utils/format')

Page({
  data: {
    keyword: '',
    list: [],
    page: 1,
    hasMore: true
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
      const data = await call('purchase', {
        action: 'list',
        page: this.data.page,
        pageSize: 20
      })
      const list = data.list.map(item => ({
        ...item,
        order_date: formatDate(item.order_date)
      }))
      this.setData({
        list: this.data.page === 1 ? list : this.data.list.concat(list),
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
    wx.navigateTo({ url: `/pages/purchases/detail/detail?id=${id}` })
  },

  goCreate() {
    wx.navigateTo({ url: '/pages/purchases/create/create' })
  }
})
