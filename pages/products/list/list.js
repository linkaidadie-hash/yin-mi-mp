// pages/products/list/list.js
const { call } = require('../../../utils/cloud')
const { checkLogin } = require('../../../utils/auth')

Page({
  data: {
    keyword: '',
    list: [],
    total: 0,
    lowCount: 0,
    page: 1,
    hasMore: true
  },

  onLoad() {
    if (!checkLogin()) return
    this.loadList()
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
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('product', {
        action: 'list',
        keyword: this.data.keyword,
        page: this.data.page,
        pageSize: 50
      })
      let lowCount = 0
      data.list.forEach(p => { if (p.is_low) lowCount++ })
      this.setData({
        list: this.data.page === 1 ? data.list : this.data.list.concat(data.list),
        total: data.total,
        lowCount,
        hasMore: this.data.list.length < data.total
      })
    } catch (err) {
      console.error(err)
    } finally {
      wx.hideLoading()
    }
  },

  onReachBottom() {
    if (!this.data.hasMore) return
    this.setData({ page: this.data.page + 1 })
    this.loadList()
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/products/edit/edit' })
  },

  goEdit(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/products/edit/edit?id=${id}` })
  }
})
