const { call } = require('../../../utils/cloud')
const { formatMoney, todayStr } = require('../../../utils/format')

Page({
  data: {
    list: [], totalReceive: '0.00', totalPay: '0.00',
    showModal: false, modalType: 'receive',
    targetId: '', targetName: '',
    amount: '', methodIndex: 0, methods: ['现金', '微信', '银行', '其他'],
    payDate: todayStr(), remark: '', submitting: false
  },

  onShow() { this.loadList() },

  async loadList() {
    try {
      const data = await call('payment', { action: 'list', pageSize: 50 })
      let rcv = 0, pay = 0
      data.list.forEach(p => { if (p.type === 'receive') rcv += p.amount || 0; else pay += p.amount || 0 })
      this.setData({ list: data.list, totalReceive: formatMoney(rcv), totalPay: formatMoney(pay) })
    } catch (err) { console.error(err) }
  },

  showAction() {
    wx.showActionSheet({
      itemList: ['收款', '付款'],
      success: (res) => {
        this.setData({ showModal: true, modalType: res.tapIndex === 0 ? 'receive' : 'pay', targetId: '', targetName: '', amount: '', remark: '' })
      }
    })
  },

  hideModal() { this.setData({ showModal: false }) },
  noop() {},

  pickTarget() {
    const url = this.data.modalType === 'receive' ? '/pages/customers/list/list?mode=select' : '/pages/suppliers/list/list?mode=select'
    wx.navigateTo({ url })
  },

  onShow() {
    // 检查选择回来的客户/供应商
    const cust = wx.getStorageSync('selectedCustomer')
    if (cust) {
      this.setData({ targetId: cust._id, targetName: cust.name })
      wx.removeStorageSync('selectedCustomer')
    }
    const sup = wx.getStorageSync('selectedSupplier')
    if (sup) {
      this.setData({ targetId: sup._id, targetName: sup.name })
      wx.removeStorageSync('selectedSupplier')
    }
    this.loadList()
  },

  onAmountInput(e) { this.setData({ amount: e.detail.value }) },
  onMethodChange(e) { this.setData({ methodIndex: e.detail.value }) },
  onDateChange(e) { this.setData({ payDate: e.detail.value }) },
  onRemarkInput(e) { this.setData({ remark: e.detail.value }) },

  async onSubmit() {
    const { modalType, targetId, amount, methodIndex, methods, payDate, remark } = this.data
    if (!targetId) { wx.showToast({ title: '请选择客户/供应商', icon: 'none' }); return }
    if (!amount || Number(amount) <= 0) { wx.showToast({ title: '请输入金额', icon: 'none' }); return }

    const methodMap = ['cash', 'wechat', 'bank', 'other']
    this.setData({ submitting: true })
    try {
      if (modalType === 'receive') {
        await call('payment', { action: 'receive', customerId: targetId, amount, method: methodMap[methodIndex], payDate, remark })
      } else {
        await call('payment', { action: 'pay', supplierId: targetId, amount, method: methodMap[methodIndex], payDate, remark })
      }
      wx.showToast({ title: '成功', icon: 'success' })
      this.setData({ showModal: false })
      this.loadList()
    } catch (err) { console.error(err) }
    finally { this.setData({ submitting: false }) }
  }
})
