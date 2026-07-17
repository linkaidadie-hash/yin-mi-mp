const { getUserInfo, clearUserInfo } = require('../../../utils/auth')

Page({
  data: {
    userInfo: {},
    roleMap: { boss: '管理员', staff: '员工', warehouse: '仓库', finance: '财务' }
  },

  onShow() {
    this.setData({ userInfo: getUserInfo() || {} })
  },

  goProducts() { wx.navigateTo({ url: '/pages/products/list/list' }) },
  goCustomers() { wx.navigateTo({ url: '/pages/customers/list/list' }) },
  goSuppliers() { wx.navigateTo({ url: '/pages/suppliers/list/list' }) },
  goPurchases() { wx.navigateTo({ url: '/pages/purchases/list/list' }) },
  goPayments() { wx.navigateTo({ url: '/pages/payments/list/list' }) },
  goStatementCustomer() { wx.navigateTo({ url: '/pages/statement/customer/customer' }) },
  goStatementSupplier() { wx.navigateTo({ url: '/pages/statement/supplier/supplier' }) },

  onLogout() {
    wx.showModal({
      title: '确认',
      content: '确定退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          clearUserInfo()
          wx.reLaunch({ url: '/pages/login/login' })
        }
      }
    })
  }
})
