// pages/products/edit/edit.js
const { call } = require('../../../utils/cloud')

Page({
  data: {
    isEdit: false,
    productId: '',
    form: {
      code: '', barcode: '', name: '', category: '', spec: '',
      unit: '件', cost_price: '', sale_price: '', wholesale_price: '',
      stock_min: '', stock_max: '', remark: ''
    },
    saving: false
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ isEdit: true, productId: options.id })
      this.loadProduct(options.id)
    }
  },

  async loadProduct(id) {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('product', { action: 'get', id })
      this.setData({ form: {
        code: data.code || '',
        barcode: data.barcode || '',
        name: data.name || '',
        category: data.category || '',
        spec: data.spec || '',
        unit: data.unit || '件',
        cost_price: String(data.cost_price || ''),
        sale_price: String(data.sale_price || ''),
        wholesale_price: String(data.wholesale_price || ''),
        stock_min: String(data.stock_min || ''),
        stock_max: String(data.stock_max || ''),
        remark: data.remark || ''
      }})
    } catch (err) {
      console.error(err)
    } finally {
      wx.hideLoading()
    }
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },

  async onSave() {
    const { form, isEdit, productId } = this.data
    if (!form.code || !form.name) {
      wx.showToast({ title: '请填写货号和名称', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      if (isEdit) {
        await call('product', { action: 'update', id: productId, data: form })
      } else {
        await call('product', { action: 'create', data: form })
      }
      wx.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1000)
    } catch (err) {
      console.error(err)
    } finally {
      this.setData({ saving: false })
    }
  },

  async onDelete() {
    wx.showModal({
      title: '确认',
      content: '确定停用此商品吗？',
      success: async (res) => {
        if (res.confirm) {
          await call('product', { action: 'delete', id: this.data.productId })
          wx.showToast({ title: '已停用', icon: 'success' })
          setTimeout(() => wx.navigateBack(), 1000)
        }
      }
    })
  }
})
