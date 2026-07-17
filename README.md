# 商贸管账 · 微信小程序版

> 基于 [yin-mi](https://github.com/linkaidadie-hash/yin-mi) 进销存系统移植
> 原架构：Electron + Vue 3 + SQLite
> 新架构：微信小程序原生 + 云开发

## 功能模块

| 模块 | 功能 | 状态 |
|------|------|------|
| 🧾 销售开单 | 选商品/客户/数量/单价/折扣/自动算欠款/扣库存 | ✅ |
| 📥 采购入库 | 选供应商/商品/进价/入库/增库存 | ✅ |
| 📦 商品管理 | CRUD/货号条码/分类规格/价格/库存预警 | ✅ |
| 👥 客户管理 | CRUD/等级/价格类型/欠款余额 | ✅ |
| 🏭 供应商管理 | CRUD/应付余额 | ✅ |
| 🏪 库存管理 | 实时快照/低库存预警/库存流水 | ✅ |
| 💰 收付款 | 收款/付款/自动扣欠款 | ✅ |
| 📊 报表统计 | 日报/商品排行/客户排行/利润/应收应付/现金流水 | ✅ |
| 📋 销售台账 | 列表/详情/作废（库存回退） | ✅ |
| 📋 采购台账 | 列表/详情 | ✅ |
| 🧾 对账单 | 客户/供应商对账 | ✅ |
| 🔐 登录认证 | SHA-256/角色权限 | ✅ |
| 📊 Dashboard | 今日/月度销售/应收应付/低库存预警 | ✅ |

## 技术栈

- **前端**: 微信小程序原生 (WXML/WXSS/JS)
- **后端**: 微信云开发 (Cloud Functions + Cloud Database)
- **数据库**: 云数据库 (文档型，类 MongoDB)
- **认证**: SHA-256 密码 + 本地缓存

## 项目结构

```
yin-mi-mp/
├── app.js                    # 小程序入口
├── app.json                  # 全局配置 + tabBar
├── app.wxss                  # 全局样式
├── project.config.json       # 项目配置
├── package.json              # npm 依赖 (crypto-js)
├── pages/                    # 页面
│   ├── login/                # 登录
│   ├── index/                # 首页 Dashboard
│   ├── products/             # 商品管理 (list + edit)
│   ├── customers/            # 客户管理 (list + edit)
│   ├── suppliers/            # 供应商管理 (list + edit)
│   ├── sales/                # 销售 (create + list + detail)
│   ├── purchases/            # 采购 (create + list)
│   ├── stock/                # 库存 (list + records)
│   ├── payments/             # 收付款
│   ├── reports/              # 报表统计
│   ├── statement/            # 对账单 (customer + supplier)
│   └── settings/             # 设置
├── cloudfunctions/          # 云函数
│   ├── user/                 # 登录 + 初始化
│   ├── product/              # 商品 CRUD
│   ├── customer/             # 客户 CRUD
│   ├── supplier/             # 供应商 CRUD
│   ├── sales/                # 销售 创建/列表/详情/作废
│   ├── purchase/             # 采购 创建/列表/详情
│   ├── stock/                # 库存 快照/流水/初始化
│   ├── payment/              # 收付款 列表/收款/付款
│   ├── report/               # 报表 日报/排行/利润/应收应付/现金流水/Dashboard
│   └── statement/            # 对账单 客户/供应商
├── utils/                    # 工具函数
│   ├── cloud.js              # 云函数调用封装
│   ├── format.js             # 格式化(金额/日期/单号)
│   └── auth.js               # 认证工具
└── images/                   # 图标资源
```

## 快速开始

### 1. 导入项目
1. 下载微信开发者工具
2. 导入项目，选择本目录
3. 填入你的小程序 AppID

### 2. 开通云开发
1. 在开发者工具中点击「云开发」-> 开通
2. 创建环境，记下环境ID
3. 修改 `app.js` 中的 `cloudEnv` 为你的环境ID

### 3. 初始化数据库
1. 在云开发控制台创建以下集合：
   - `users`, `products`, `customers`, `suppliers`
   - `sales_orders`, `purchase_orders`, `stock_records`, `payments`
2. 设置集合权限（建议：仅创建者可读写，通过云函数操作）
3. 上传部署所有云函数

### 4. 初始化管理员
- 在小程序中打开，会自动跳转登录页
- 调用云函数 `user` action=init 初始化默认管理员
- 默认账号: admin / 123456

### 5. 构建 npm
- 工具 -> 构建 npm（用于 crypto-js）

## 数据库集合映射

| 原 SQLite 表 | 云数据库集合 |
|---------------|-------------|
| users | users |
| products | products |
| customers | customers |
| suppliers | suppliers |
| sales_orders + sales_order_items | sales_orders (items 内嵌) |
| purchase_orders + purchase_order_items | purchase_orders (items 内嵌) |
| stock_records | stock_records |
| payments | payments |

**设计决策**: 销售单/采购单的明细项内嵌在主文档中（而非独立集合），减少查询次数，适合小程序场景。

## 与原系统的差异

| 特性 | 原系统 | 小程序版 |
|------|--------|----------|
| 数据库 | SQLite (本地) | 云数据库 (云端) |
| 运行平台 | Windows/macOS 桌面 | 微信小程序 |
| 打印 | HTML -> 浏览器打印 | 暂不支持（可分享图片） |
| 授权 | license.dat 加密 | 不需要 |
| 备份 | 本地 .db 备份 | 云端自动备份 |
| 扫码 | HID 扫码枪 | 微信扫码 API |
| 多人 | 单机 | 天然支持（云数据库） |

## 待办

- [ ] 微信扫码 API 集成
- [ ] 图片上传（商品图片）
- [ ] 导出 Excel
- [ ] 分享对账单（图片）
- [ ] 消息通知
