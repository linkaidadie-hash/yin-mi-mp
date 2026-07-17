// pages/sales/create/create.js
const { call } = require('../../../utils/cloud')
const { formatMoney } = require('../../../utils/format')

Page({
  data: {
    customer: null,
    items: [],
    remark: '',
    discountAmount: '',
    paidAmount: '',
    totalAmount: '0.00',
    oweAmount: '0.00',
    submitting: false
  },

  onShow() {
    // 从选择页面带回来
    const customer = wx.getStorageSync('selectedCustomer')
    if (customer) {
      this.setData({ customer })
      wx.removeStorageSync('selectedCustomer')
    }
    const product = wx.getStorageSync('selectedProduct')
    if (product) {
      const items = this.data.items
      // 检查是否已添加
      const exist = items.find(i => i.product_id === product._id)
      if (!exist) {
        items.push({
          product_id: product._id,
          product_code: product.code,
          product_name: product.name,
          spec: product.spec || '',
          unit: product.unit || '件',
          quantity: '1',
          unit_price: String(product.sale_price || 0),
          discount_pct: '100',
          amount: formatMoney(product.sale_price || 0)
        })
        this.setData({ items })
        this.calcTotal()
      }
      wx.removeStorageSync('selectedProduct')
    }
  },

  pickCustomer() {
    wx.navigateTo({ url: '/pages/customers/list/list?mode=select' })
  },

  addProduct() {
    wx.navigateTo({ url: '/pages/products/list/list?mode=select' })
  },

  onQtyInput(e) {
    const idx = e.currentTarget.dataset.index
    const items = this.data.items
    items[idx].quantity = e.detail.value
    this.updateItemAmount(items, idx)
  },

  onPriceInput(e) {
    const idx = e.currentTarget.dataset.index
    const items = this.data.items
    items[idx].unit_price = e.detail.value
    this.updateItemAmount(items, idx)
  },

  onDiscountInput(e) {
    const idx = e.currentTarget.dataset.index
    const items = this.data.items
    items[idx].discount_pct = e.detail.value
    this.updateItemAmount(items, idx)
  },

  updateItemAmount(items, idx) {
    const item = items[idx]
    const qty = Number(item.quantity) || 0
    const price = Number(item.unit_price) || 0
    const discount = Number(item.discount_pct) || 100
    items[idx].amount = formatMoney(qty * price * discount / 100)
    this.setData({ items })
    this.calcTotal()
  },

  calcTotal() {
    let total = 0
    this.data.items.forEach(item => {
      total += Number(item.amount) || 0
    })
    const discount = Number(this.data.discountAmount) || 0
    const paid = Number(this.data.paidAmount) || 0
    const owe = Math.max(0, total - discount - paid)
    this.setData({
      totalAmount: formatMoney(total),
      oweAmount: formatMoney(owe)
    })
  },

  onRemarkInput(e) {
    this.setData({ remark: e.detail.value })
  },

  onDiscountAmountInput(e) {
    this.setData({ discountAmount: e.detail.value })
    this.calcTotal()
  },

  onPaidInput(e) {
    this.setData({ paidAmount: e.detail.value })
    this.calcTotal()
  },

  removeItem(e) {
    const idx = e.currentTarget.dataset.index
    const items = this.data.items
    items.splice(idx, 1)
    this.setData({ items })
    this.calcTotal()
  },

  async onSubmit() {
    const { items, customer, remark, discountAmount, paidAmount } = this.data
    if (items.length === 0) {
      wx.showToast({ title: '请添加商品', icon: 'none' })
      return
    }

    // 验证数量
    for (const item of items) {
      if (!Number(item.quantity) || Number(item.quantity) <= 0) {
        wx.showToast({ title: '数量必须大于0', icon: 'none' })
        return
      }
    }

    this.setData({ submitting: true })
    try {
      const order = {
        customer_id: customer ? customer._id : null,
        customer_name: customer ? customer.name : '',
        remark,
        discount_amount: Number(discountAmount) || 0,
        paid_amount: Number(paidAmount) || 0,
        total_amount: Number(this.data.totalAmount),
        owe_amount: Number(this.data.oweAmount),
        items: items.map(item => ({
          ...item,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          discount_pct: Number(item.discount_pct),
          amount: Number(item.amount)
        }))
      }
      const data = await call('sales', { action: 'create', order })
      wx.showToast({ title: '开单成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1500)
    } catch (err) {
      console.error(err)
    } finally {
      this.setData({ submitting: false })
    }
  }
})
