// pages/suppliers/edit/edit.js
const { call } = require('../../../utils/cloud')

Page({
  data: {
    isEdit: false,
    supplierId: '',
    form: {
      name: '',
      contact: '',
      phone: '',
      address: '',
      remark: ''
    },
    saving: false
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ isEdit: true, supplierId: options.id })
      this.loadSupplier(options.id)
    }
  },

  async loadSupplier(id) {
    wx.showLoading({ title: '加载中...' })
    try {
      const data = await call('supplier', { action: 'get', id })
      this.setData({
        form: {
          name: data.name || '',
          contact: data.contact || '',
          phone: data.phone || '',
          address: data.address || '',
          remark: data.remark || ''
        }
      })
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
    const { form, isEdit, supplierId } = this.data
    if (!form.name) {
      wx.showToast({ title: '请填写供应商名称', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      if (isEdit) {
        await call('supplier', { action: 'update', id: supplierId, data: form })
      } else {
        await call('supplier', { action: 'create', data: form })
      }
      wx.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1000)
    } catch (err) {
      console.error(err)
    } finally {
      this.setData({ saving: false })
    }
  },

  onDelete() {
    wx.showModal({
      title: '确认',
      content: '确定停用此供应商吗？',
      success: async (res) => {
        if (res.confirm) {
          await call('supplier', { action: 'delete', id: this.data.supplierId })
          wx.showToast({ title: '已停用', icon: 'success' })
          setTimeout(() => wx.navigateBack(), 1000)
        }
      }
    })
  }
})
