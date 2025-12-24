"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  name: "StoreGoodsManager",
  data() {
    return {
      // 原有数据全部保留，无新增
      navBarHeight: 44,
      defaultAvatar: "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png",
      defaultGoodsPic: "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png",
      storeLoading: false,
      goodsLoading: false,
      submitLoading: false,
      storeList: [],
      goodsList: [],
      isEditing: false,
      currentEditStore: {},
      tempStoreData: { name: "" },
      tempImgPath: "",
      isEditingGoods: false,
      currentEditGoods: {},
      tempGoodsData: { name: "", price: 0 },
      tempGoodsImgPath: "",
      activeStoreId: "",
      api: {
        storeList: "http://localhost:8082/api/store/recommend",
        storeUpdate: "http://localhost:8082/api/store/update",
        storeUpload: "http://localhost:8082/api/store/upload",
        goodsList: "http://localhost:8082/api/goods/listByStore",
        goodsUpdate: "http://localhost:8082/api/goods/update",
        goodsUpload: "http://localhost:8082/api/goods/upload"
      }
    };
  },
  onLoad() {
    this.navBarHeight = common_vendor.index.getSystemInfoSync().statusBarHeight + 44;
    this.getStoreList();
  },
  methods: {
    // 原有通用方法（navBack/request/uploadFile）完全保留
    navBack() {
      common_vendor.index.navigateBack({ delta: 1 });
    },
    request(apiUrl, method = "POST", data = {}) {
      return new Promise((resolve, reject) => {
        common_vendor.index.request({
          url: apiUrl,
          method,
          data,
          header: { "Content-Type": "application/json" },
          success: (res) => resolve(res.data),
          fail: (err) => reject(err)
        });
      });
    },
    uploadFile(apiUrl, filePath, formData = {}) {
      return new Promise((resolve, reject) => {
        const interceptor = common_vendor.index.addInterceptor("request", { invoke(args) {
          args.header = {};
        } });
        common_vendor.index.uploadFile({
          url: apiUrl,
          filePath,
          name: "file",
          formData,
          header: {},
          success: (res) => {
            interceptor.dispose();
            resolve(JSON.parse(res.data));
          },
          fail: (err) => {
            interceptor.dispose();
            reject(err);
          }
        });
      });
    },
    // ========== 原有商家编辑逻辑完全保留 ==========
    editStore(store) {
      this.isEditing = true;
      this.isEditingGoods = false;
      this.currentEditStore = { ...store };
      this.tempStoreData = { name: store.name };
      this.tempImgPath = "";
      setTimeout(() => common_vendor.index.pageScrollTo({ scrollTop: 0, duration: 300 }), 100);
    },
    cancelEdit() {
      this.isEditing = false;
      this.currentEditStore = {};
      this.tempStoreData = { name: "" };
      this.tempImgPath = "";
    },
    chooseStoreImage() {
      common_vendor.index.chooseImage({
        count: 1,
        sizeType: ["compressed"],
        success: (res) => {
          this.tempImgPath = res.tempFilePaths[0];
          common_vendor.index.showToast({ title: "图片已预览", icon: "success", duration: 1e3 });
        },
        fail: (err) => common_vendor.index.showToast({ title: "选择失败：" + err.errMsg, icon: "none" })
      });
    },
    async submitStoreEdit() {
      if (!this.tempStoreData.name.trim()) {
        return common_vendor.index.showToast({ title: "请输入商家名称", icon: "none" });
      }
      this.submitLoading = true;
      try {
        let avatarUrl = this.currentEditStore.avatar;
        if (this.tempImgPath) {
          const uploadRes = await this.uploadFile(this.api.storeUpload, this.tempImgPath, { storeName: this.tempStoreData.name });
          if (uploadRes.code === 200)
            avatarUrl = uploadRes.data.imageUrl;
        }
        const res = await this.request(this.api.storeUpdate, "POST", {
          id: this.currentEditStore.id,
          name: this.tempStoreData.name,
          avatar: avatarUrl,
          mark: this.currentEditStore.mark,
          monthlySales: this.currentEditStore.monthlySales
        });
        if (res.code === 200) {
          common_vendor.index.showToast({ title: "已保存", icon: "success", duration: 1500 });
          this.isEditing = false;
          this.getStoreList();
        } else {
          common_vendor.index.showToast({ title: "修改失败", icon: "none" });
        }
      } catch (err) {
        common_vendor.index.showToast({ title: "网络错误", icon: "none" });
      } finally {
        this.submitLoading = false;
      }
    },
    // ========== 修复后的商品编辑逻辑（核心修改区） ==========
    editGoods(goods) {
      this.isEditingGoods = true;
      this.isEditing = false;
      this.currentEditGoods = JSON.parse(JSON.stringify(goods));
      const price = Number(goods.price) || 0;
      this.tempGoodsData = {
        name: goods.name || "",
        price: price.toFixed(2)
        // 保留2位小数，避免精度丢失
      };
      this.tempGoodsImgPath = "";
      setTimeout(() => common_vendor.index.pageScrollTo({ scrollTop: 0, duration: 300 }), 100);
    },
    cancelGoodsEdit() {
      this.isEditingGoods = false;
      this.currentEditGoods = {};
      this.tempGoodsData = { name: "", price: 0 };
      this.tempGoodsImgPath = "";
    },
    chooseGoodsImage() {
      if (!this.currentEditGoods.storeId) {
        return common_vendor.index.showToast({ title: "菜品归属商家ID缺失，无法上传图片", icon: "none" });
      }
      common_vendor.index.chooseImage({
        count: 1,
        sizeType: ["compressed"],
        success: (res) => {
          this.tempGoodsImgPath = res.tempFilePaths[0];
          common_vendor.index.showToast({ title: "图片已预览", icon: "success", duration: 1e3 });
        },
        fail: (err) => common_vendor.index.showToast({ title: "选择失败：" + err.errMsg, icon: "none" })
      });
    },
    async submitGoodsEdit() {
      if (!this.tempGoodsData.name.trim()) {
        return common_vendor.index.showToast({ title: "请输入商品名称", icon: "none" });
      }
      const price = Number(this.tempGoodsData.price);
      if (isNaN(price) || price < 0) {
        return common_vendor.index.showToast({ title: "请输入有效的商品价格（≥0）", icon: "none" });
      }
      if (!this.currentEditGoods.storeId) {
        return common_vendor.index.showToast({ title: "菜品归属商家ID缺失，无法保存", icon: "none" });
      }
      this.submitLoading = true;
      try {
        let goodsImgUrl = this.currentEditGoods.mainPic;
        if (this.tempGoodsImgPath) {
          const uploadRes = await this.uploadFile(
            this.api.goodsUpload,
            this.tempGoodsImgPath,
            {
              goodsName: this.tempGoodsData.name.trim(),
              storeId: String(this.currentEditGoods.storeId)
              // 转字符串匹配后端
            }
          );
          if (uploadRes.code === 200) {
            goodsImgUrl = uploadRes.data.imageUrl;
          } else {
            common_vendor.index.showToast({ title: "图片上传失败：" + uploadRes.msg, icon: "none" });
            return;
          }
        }
        const res = await this.request(this.api.goodsUpdate, "POST", {
          id: this.currentEditGoods.id,
          storeId: String(this.currentEditGoods.storeId),
          // 转字符串
          name: this.tempGoodsData.name.trim(),
          price: price.toFixed(2),
          // 保留2位小数，适配BigDecimal
          mainPic: goodsImgUrl
        });
        if (res.code === 200) {
          common_vendor.index.showToast({ title: "已保存", icon: "success", duration: 1500 });
          this.isEditingGoods = false;
          this.getGoodsList(String(this.currentEditGoods.storeId));
        } else {
          common_vendor.index.showToast({ title: "修改失败：" + (res.msg || "未知错误"), icon: "none" });
        }
      } catch (err) {
        common_vendor.index.__f__("error", "at pages/addStore/addStore.vue:442", "菜品修改失败：", err);
        common_vendor.index.showToast({ title: "网络错误，修改失败", icon: "none" });
      } finally {
        this.submitLoading = false;
      }
    },
    // ========== 原有列表加载逻辑（仅优化storeId为字符串） ==========
    async getStoreList() {
      var _a;
      this.storeLoading = true;
      try {
        const res = await this.request(this.api.storeList, "POST", { pageNum: 1, pageSize: 100 });
        this.storeList = ((_a = res.data) == null ? void 0 : _a.records) || [];
      } catch (err) {
        common_vendor.index.showToast({ title: "加载商家失败", icon: "none" });
      } finally {
        this.storeLoading = false;
      }
    },
    toggleGoods(storeId) {
      const storeIdStr = String(storeId);
      this.activeStoreId = this.activeStoreId === storeIdStr ? "" : storeIdStr;
      if (this.activeStoreId)
        this.getGoodsList(storeIdStr);
      else
        this.goodsList = [];
    },
    async getGoodsList(storeId) {
      var _a;
      this.goodsLoading = true;
      try {
        const res = await this.request(this.api.goodsList, "POST", {
          storeId: String(storeId),
          pageNum: 1,
          pageSize: 100
        });
        this.goodsList = ((_a = res.data) == null ? void 0 : _a.records) || [];
      } catch (err) {
        common_vendor.index.showToast({ title: "加载菜品失败", icon: "none" });
      } finally {
        this.goodsLoading = false;
      }
    }
  }
};
if (!Array) {
  const _component_uni_icons = common_vendor.resolveComponent("uni-icons");
  const _component_uni_easyinput = common_vendor.resolveComponent("uni-easyinput");
  const _component_uni_forms_item = common_vendor.resolveComponent("uni-forms-item");
  const _component_uni_button = common_vendor.resolveComponent("uni-button");
  (_component_uni_icons + _component_uni_easyinput + _component_uni_forms_item + _component_uni_button)();
}
function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  return common_vendor.e({
    a: common_vendor.o($options.navBack),
    b: common_vendor.p({
      type: "left",
      size: "30",
      color: "#fff"
    }),
    c: $data.isEditing
  }, $data.isEditing ? {
    d: common_vendor.t($data.currentEditStore.name || "编辑商家信息"),
    e: common_vendor.o(($event) => $data.tempStoreData.name = $event),
    f: common_vendor.p({
      placeholder: "请输入商家名称",
      modelValue: $data.tempStoreData.name
    }),
    g: common_vendor.p({
      label: "商家名称",
      name: "name",
      required: true
    }),
    h: $data.tempImgPath || $data.currentEditStore.avatar || $data.defaultAvatar,
    i: common_vendor.t($data.tempImgPath ? "已预览，待保存上传" : "点击选择图片"),
    j: common_vendor.o((...args) => $options.chooseStoreImage && $options.chooseStoreImage(...args)),
    k: common_vendor.p({
      label: "商家头像",
      name: "avatar"
    }),
    l: common_vendor.t($data.currentEditStore.mark || 0),
    m: common_vendor.t($data.currentEditStore.monthlySales || 0),
    n: common_vendor.o($options.submitStoreEdit),
    o: common_vendor.p({
      type: "primary",
      loading: $data.submitLoading
    }),
    p: common_vendor.o($options.cancelEdit),
    q: common_vendor.p({
      type: "default"
    })
  } : {}, {
    r: $data.isEditingGoods
  }, $data.isEditingGoods ? {
    s: common_vendor.t($data.currentEditGoods.name || "编辑商品信息"),
    t: common_vendor.o(($event) => $data.tempGoodsData.name = $event),
    v: common_vendor.p({
      placeholder: "请输入商品名称",
      modelValue: $data.tempGoodsData.name
    }),
    w: common_vendor.p({
      label: "商品名称",
      name: "goodsName",
      required: true
    }),
    x: common_vendor.o(common_vendor.m(($event) => $data.tempGoodsData.price = $event, {
      number: true
    }, true)),
    y: common_vendor.p({
      type: "number",
      placeholder: "如28.00",
      step: "0.01",
      min: "0",
      modelValue: $data.tempGoodsData.price
    }),
    z: common_vendor.p({
      label: "商品价格(元)",
      name: "goodsPrice",
      required: true
    }),
    A: $data.tempGoodsImgPath || $data.currentEditGoods.mainPic || $data.defaultGoodsPic,
    B: common_vendor.t($data.tempGoodsImgPath ? "已预览，待保存上传" : "点击选择图片"),
    C: common_vendor.o((...args) => $options.chooseGoodsImage && $options.chooseGoodsImage(...args)),
    D: common_vendor.p({
      label: "商品图片",
      name: "goodsAvatar"
    }),
    E: common_vendor.o($options.submitGoodsEdit),
    F: common_vendor.p({
      type: "primary",
      loading: $data.submitLoading
    }),
    G: common_vendor.o($options.cancelGoodsEdit),
    H: common_vendor.p({
      type: "default"
    })
  } : {}, {
    I: common_vendor.t($data.storeList.length),
    J: !$data.storeLoading && $data.storeList.length
  }, !$data.storeLoading && $data.storeList.length ? {
    K: common_vendor.f($data.storeList, (store, k0, i0) => {
      return common_vendor.e({
        a: store.avatar || $data.defaultAvatar,
        b: common_vendor.t(store.name),
        c: common_vendor.t(store.mark || 0),
        d: common_vendor.t(store.monthlySales || 0),
        e: common_vendor.o(($event) => $options.editStore(store), store.id),
        f: "09f75d97-13-" + i0,
        g: $data.activeStoreId === store.id
      }, $data.activeStoreId === store.id ? common_vendor.e({
        h: common_vendor.t(store.name),
        i: !$data.goodsLoading && $data.goodsList.length
      }, !$data.goodsLoading && $data.goodsList.length ? {
        j: common_vendor.f($data.goodsList, (goods, k1, i1) => {
          return {
            a: goods.mainPic || $data.defaultGoodsPic,
            b: common_vendor.t(goods.name),
            c: common_vendor.t(goods.price.toFixed(2)),
            d: common_vendor.o(($event) => $options.editGoods(goods), goods.id),
            e: "09f75d97-14-" + i0 + "-" + i1,
            f: goods.id
          };
        }),
        k: common_vendor.p({
          size: "mini",
          type: "primary"
        })
      } : {}, {
        l: !$data.goodsLoading && !$data.goodsList.length
      }, !$data.goodsLoading && !$data.goodsList.length ? {} : {}) : {}, {
        m: "09f75d97-15-" + i0,
        n: common_vendor.p({
          type: $data.activeStoreId === store.id ? "up" : "down",
          size: "20",
          color: "#666"
        }),
        o: common_vendor.t($data.activeStoreId === store.id ? "收起菜品" : "展开菜品"),
        p: common_vendor.o(($event) => $options.toggleGoods(store.id), store.id),
        q: store.id
      });
    }),
    L: common_vendor.p({
      size: "mini",
      type: "primary"
    })
  } : {}, {
    M: `calc(100vh - ${$data.navBarHeight}px - (isEditing || isEditingGoods ? 400rpx : 0))`
  });
}
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["render", _sfc_render], ["__scopeId", "data-v-09f75d97"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/addStore/addStore.js.map
