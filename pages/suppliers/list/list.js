// pages/suppliers/list/list.js
const { call } = require('../../../utils/cloud')

Page({
  data: {
    keyword: '',
    list: [],
    page: 1,
    hasMore: true,
    mode: ''
  },

  onLoad(options) {
    if (options.mode === 'select') {
      this.setData({ mode: 'select' })
      wx.setNavigationBarTitle({ title: '选择供应商' })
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
      const data = await call('supplier', {
        action: 'list',
        keyword: this.data.keyword,
        page: this.data.page,
        pageSize: 50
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

  onItemTap(e) {
    const id = e.currentTarget.dataset.id
    const supplier = this.data.list.find(s => s._id === id)
    if (this.data.mode === 'select') {
      wx.setStorageSync('selectedSupplier', supplier)
      wx.navigateBack()
    } else {
      wx.navigateTo({ url: `/pages/suppliers/edit/edit?id=${id}` })
    }
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/suppliers/edit/edit' })
  }
})
