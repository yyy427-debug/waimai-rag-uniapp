"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  name: "IndexPage",
  data() {
    return {
      // 原有核心数据（保留）
      searchValue: "",
      isSearchFocus: false,
      storeList: [],
      loading: true,
      defaultLogo: "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png",
      apiUrl: "http://localhost:8082/api/store/recommend",
      // 菜品相关数据
      defaultGoodsImg: "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png",
      goodsApiUrl: "http://localhost:8082/api/goods/listByStore",
      // 展开控制（默认不展开）
      isAllExpand: false,
      expandStoreIds: [],
      // 新增：用户操作日志收集（去重）
      userActionLogs: [],
      actionSet: /* @__PURE__ */ new Set()
      // 避免重复记录同一操作
    };
  },
  onLoad() {
    this.getRecommendStores();
  },
  methods: {
    // 新增：格式化并推送用户操作到App.vue（核心修改：加日志+兜底事件）
    pushUserAction() {
      const actionStr = Array.from(this.actionSet).join("，");
      common_vendor.index.__f__("log", "at pages/index/index.vue:169", "【首页】推送用户操作到App.vue：", actionStr);
      common_vendor.index.$emit("updateUserAction", actionStr || "未进行任何操作");
      common_vendor.index.$emit("userActionUpdate", actionStr || "未进行任何操作");
    },
    // 判断商家是否展开（逻辑保留）
    isStoreExpand(storeId) {
      if (this.expandStoreIds.includes(storeId))
        return true;
      if (this.expandStoreIds.includes(`-${storeId}`))
        return false;
      return this.isAllExpand;
    },
    // 展开/收起全部（点击才批量加载菜品）
    toggleAllGoods() {
      this.isAllExpand = !this.isAllExpand;
      this.expandStoreIds = [];
      if (this.isAllExpand) {
        this.storeList.forEach((store) => {
          this.getGoodsByStoreId(store);
        });
        common_vendor.index.showToast({ title: "已展开全部菜品", icon: "success", duration: 1500 });
      } else {
        common_vendor.index.showToast({ title: "已收起全部菜品", icon: "success", duration: 1500 });
      }
    },
    // 获取商家列表（取消自动加载菜品）
    getRecommendStores() {
      this.loading = true;
      common_vendor.index.request({
        url: this.apiUrl,
        method: "POST",
        header: { "Content-Type": "application/json" },
        data: { address: "幸福花园", pageSize: 100, pageNum: 1 },
        success: (res) => {
          var _a, _b, _c;
          this.loading = false;
          if (((_a = res.data) == null ? void 0 : _a.code) === 200) {
            this.storeList = (((_b = res.data.data) == null ? void 0 : _b.records) || []).map((store) => ({
              ...store,
              goodsList: [],
              goodsLoading: false
            }));
          } else {
            common_vendor.index.showToast({ title: ((_c = res.data) == null ? void 0 : _c.message) || "获取商家失败", icon: "none" });
          }
        },
        fail: (err) => {
          this.loading = false;
          common_vendor.index.__f__("error", "at pages/index/index.vue:222", "商家请求失败：", err);
          common_vendor.index.showToast({ title: "网络错误，请检查后端", icon: "none" });
        }
      });
    },
    // 点击商家才加载并切换菜品展示（核心逻辑保留 + 新增操作记录）
    toggleStoreGoods(store) {
      const storeId = store.id;
      if (this.expandStoreIds.includes(storeId)) {
        this.expandStoreIds = this.expandStoreIds.filter((id) => id !== storeId);
        this.expandStoreIds.push(`-${storeId}`);
      } else if (this.expandStoreIds.includes(`-${storeId}`)) {
        this.expandStoreIds = this.expandStoreIds.filter((id) => id !== `-${storeId}`);
        this.expandStoreIds.push(storeId);
      } else {
        if (this.isStoreExpand(storeId)) {
          this.expandStoreIds.push(`-${storeId}`);
        } else {
          this.expandStoreIds.push(storeId);
          this.getGoodsByStoreId(store);
        }
      }
      common_vendor.index.$emit("userAction", {
        type: "clickStore",
        content: store.name,
        storeId,
        mark: store.mark,
        monthlySales: store.monthlySales
      });
      this.actionSet.add(`浏览了${store.name}`);
      this.pushUserAction();
    },
    // 加载指定商家的菜品（仅点击后触发 + 新增菜品浏览记录）
    getGoodsByStoreId(store) {
      if (!store.id || store.goodsLoading || store.goodsList.length > 0)
        return;
      const storeIndex = this.storeList.findIndex((item) => item.id === store.id);
      if (storeIndex === -1)
        return;
      this.storeList[storeIndex].goodsLoading = true;
      common_vendor.index.request({
        url: this.goodsApiUrl,
        method: "POST",
        header: { "Content-Type": "application/json" },
        data: {
          storeId: store.id,
          pageNum: 1,
          pageSize: 100
        },
        success: (res) => {
          var _a, _b;
          this.storeList[storeIndex].goodsLoading = false;
          if (((_a = res.data) == null ? void 0 : _a.code) === 200) {
            this.storeList[storeIndex].goodsList = ((_b = res.data.data) == null ? void 0 : _b.records) || [];
            const goodsNames = this.storeList[storeIndex].goodsList.map((g) => g.name).join("、");
            this.actionSet.add(`浏览了${store.name}的菜品：${goodsNames}`);
            this.pushUserAction();
          } else {
            common_vendor.index.showToast({ title: `获取${store.name}菜品失败`, icon: "none" });
            this.storeList[storeIndex].goodsList = [];
          }
        },
        fail: (err) => {
          this.storeList[storeIndex].goodsLoading = false;
          common_vendor.index.__f__("error", "at pages/index/index.vue:295", `菜品请求失败（商家ID：${store.id}）：`, err);
          common_vendor.index.showToast({ title: "网络错误，菜品加载失败", icon: "none" });
          this.storeList[storeIndex].goodsList = [];
        }
      });
    },
    // 加入购物车（保留 + 新增操作记录）
    addCart(goods, store) {
      common_vendor.index.$emit("userAction", {
        type: "addCart",
        content: goods.name,
        goodsId: goods.id,
        storeId: store.id,
        storeName: store.name
      });
      common_vendor.index.showToast({ title: `已加入购物车：${goods.name}`, icon: "success" });
      this.actionSet.add(`加入购物车${goods.name}`);
      this.pushUserAction();
    },
    // 搜索相关逻辑（完全保留 + 新增操作记录）
    onSearchFocus() {
      this.isSearchFocus = true;
    },
    onSearchBlur() {
      this.isSearchFocus = false;
    },
    clearSearch() {
      this.searchValue = "";
    },
    focusSearch() {
      var _a;
      (_a = this.$refs.searchInput) == null ? void 0 : _a.focus();
    },
    searchSubmit() {
      const keyword = this.searchValue.trim();
      if (!keyword)
        return;
      common_vendor.index.$emit("userAction", { type: "search", content: keyword });
      common_vendor.index.showToast({ title: `搜索：${keyword}`, icon: "none" });
      this.actionSet.add(`搜索了${keyword}`);
      this.pushUserAction();
    }
  }
};
if (!Array) {
  const _component_uni_icons = common_vendor.resolveComponent("uni-icons");
  const _component_uni_load_more = common_vendor.resolveComponent("uni-load-more");
  const _component_uni_button = common_vendor.resolveComponent("uni-button");
  (_component_uni_icons + _component_uni_load_more + _component_uni_button)();
}
function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  return common_vendor.e({
    a: common_vendor.p({
      type: "search",
      size: "20",
      color: "#666"
    }),
    b: common_vendor.o((...args) => $options.onSearchFocus && $options.onSearchFocus(...args)),
    c: common_vendor.o((...args) => $options.onSearchBlur && $options.onSearchBlur(...args)),
    d: common_vendor.o((...args) => $options.searchSubmit && $options.searchSubmit(...args)),
    e: $data.searchValue,
    f: common_vendor.o(($event) => $data.searchValue = $event.detail.value),
    g: $data.searchValue
  }, $data.searchValue ? {
    h: common_vendor.o($options.clearSearch),
    i: common_vendor.p({
      type: "clear",
      size: "18",
      color: "#999"
    })
  } : {}, {
    j: $data.isSearchFocus ? 1 : "",
    k: common_vendor.o((...args) => $options.focusSearch && $options.focusSearch(...args)),
    l: common_vendor.t($data.storeList.length),
    m: $data.storeList.length > 0
  }, $data.storeList.length > 0 ? {
    n: common_vendor.p({
      type: $data.isAllExpand ? "up" : "down",
      size: "16",
      color: "#FFC107"
    }),
    o: common_vendor.t($data.isAllExpand ? "收起全部菜品" : "展开全部菜品"),
    p: common_vendor.o((...args) => $options.toggleAllGoods && $options.toggleAllGoods(...args))
  } : {}, {
    q: $data.loading
  }, $data.loading ? {
    r: common_vendor.f(3, (item, index, i0) => {
      return {
        a: index
      };
    })
  } : {}, {
    s: !$data.loading && $data.storeList.length === 0
  }, !$data.loading && $data.storeList.length === 0 ? {} : {}, {
    t: !$data.loading && $data.storeList.length > 0
  }, !$data.loading && $data.storeList.length > 0 ? {
    v: common_vendor.f($data.storeList, (store, index, i0) => {
      return common_vendor.e({
        a: store.avatar || $data.defaultLogo,
        b: common_vendor.t(store.distance),
        c: common_vendor.t(store.name),
        d: "1cf27b2a-3-" + i0,
        e: common_vendor.t(store.mark.toFixed(1)),
        f: common_vendor.t(store.monthlySales),
        g: store.shippingDees === 0
      }, store.shippingDees === 0 ? {} : {
        h: common_vendor.t(store.shippingDees)
      }, {
        i: common_vendor.t(store.startingPrice),
        j: common_vendor.t(store.deliveryTime || "30-45分钟"),
        k: "1cf27b2a-4-" + i0,
        l: common_vendor.p({
          type: $options.isStoreExpand(store.id) ? "up" : "down",
          size: "16",
          color: "#999"
        }),
        m: $options.isStoreExpand(store.id) ? 1 : "",
        n: common_vendor.o(($event) => $options.toggleStoreGoods(store), store.id),
        o: $options.isStoreExpand(store.id)
      }, $options.isStoreExpand(store.id) ? common_vendor.e({
        p: store.goodsLoading
      }, store.goodsLoading ? {
        q: "1cf27b2a-5-" + i0,
        r: common_vendor.p({
          type: "loading",
          color: "#FFC107"
        })
      } : {}, {
        s: !store.goodsLoading && (store.goodsList || []).length === 0
      }, !store.goodsLoading && (store.goodsList || []).length === 0 ? {} : {}, {
        t: !store.goodsLoading && (store.goodsList || []).length > 0
      }, !store.goodsLoading && (store.goodsList || []).length > 0 ? {
        v: common_vendor.f(store.goodsList, (goods, idx, i1) => {
          return {
            a: goods.mainPic || $data.defaultGoodsImg,
            b: common_vendor.t(goods.name || "未知菜品"),
            c: common_vendor.t(goods.price ? goods.price.toFixed(2) : "0.00"),
            d: common_vendor.o(($event) => $options.addCart(goods, store), goods.id || idx),
            e: "1cf27b2a-6-" + i0 + "-" + i1,
            f: goods.id || idx
          };
        }),
        w: common_vendor.p({
          size: "mini",
          type: "primary"
        })
      } : {}) : {}, {
        x: store.id
      });
    }),
    w: common_vendor.p({
      type: "star",
      size: "12",
      color: "#fff"
    })
  } : {});
}
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["render", _sfc_render], ["__scopeId", "data-v-1cf27b2a"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/index/index.js.map
