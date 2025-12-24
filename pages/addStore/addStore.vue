<template>
  <view class="container">
    <!-- 顶部导航栏 -->
    <view class="navbar">
      <uni-icons type="left" size="30" color="#fff" @click="navBack" />
      <view class="navbar-title">商家菜品管理</view>
    </view>

    <!-- 商家顶部修改框 -->
    <view class="edit-form-container" id="editForm" v-if="isEditing">
      <view class="form-card">
        <view class="form-header">
          <text class="form-title">{{ currentEditStore.name || '编辑商家信息' }}</text>
        </view>
        <view class="form-content">
          <!-- 商家名称 -->
          <uni-forms-item label="商家名称" name="name" required>
            <uni-easyinput 
              v-model="tempStoreData.name" 
              placeholder="请输入商家名称" 
              class="form-input"
            />
          </uni-forms-item>

          <!-- 商家图片（美化预览） -->
          <uni-forms-item label="商家头像" name="avatar">
            <view class="upload-wrap" @click="chooseStoreImage">
              <image 
                :src="tempImgPath || currentEditStore.avatar || defaultAvatar" 
                mode="aspectFill" 
                class="upload-preview" 
              />
              <text class="upload-tip">{{ tempImgPath ? '已预览，待保存上传' : '点击选择图片' }}</text>
            </view>
          </uni-forms-item>

          <!-- 商家信息展示 -->
          <view class="other-info">
            <view class="info-item">
              <text class="info-label">当前评分：</text>
              <text class="info-value">{{ currentEditStore.mark || 0 }}⭐</text>
            </view>
            <view class="info-item">
              <text class="info-label">月售数量：</text>
              <text class="info-value">{{ currentEditStore.monthlySales || 0 }}+</text>
            </view>
          </view>

          <!-- 带动画的按钮 -->
          <view class="form-btns">
            <uni-button 
              type="primary" 
              class="form-btn" 
              @click="submitStoreEdit"
              :loading="submitLoading"
            >
              保存修改
            </uni-button>
            <uni-button 
              type="default" 
              class="form-btn" 
              @click="cancelEdit"
            >
              取消
            </uni-button>
          </view>
        </view>
      </view>
    </view>

    <!-- 商品顶部修改框（与商家逻辑一致） -->
    <view class="edit-form-container" id="editGoodsForm" v-if="isEditingGoods">
      <view class="form-card">
        <view class="form-header">
          <text class="form-title">{{ currentEditGoods.name || '编辑商品信息' }}</text>
        </view>
        <view class="form-content">
          <!-- 商品名称 -->
          <uni-forms-item label="商品名称" name="goodsName" required>
            <uni-easyinput 
              v-model="tempGoodsData.name" 
              placeholder="请输入商品名称" 
              class="form-input"
            />
          </uni-forms-item>

          <!-- 商品价格 -->
          <uni-forms-item label="商品价格(元)" name="goodsPrice" required>
            <uni-easyinput 
              v-model.number="tempGoodsData.price" 
              type="number" 
              placeholder="如28.00" 
              step="0.01" 
              min="0" 
              class="form-input"
            />
          </uni-forms-item>

          <!-- 商品图片（同商家预览样式） -->
          <uni-forms-item label="商品图片" name="goodsAvatar">
            <view class="upload-wrap" @click="chooseGoodsImage">
              <image 
                :src="tempGoodsImgPath || currentEditGoods.mainPic || defaultGoodsPic" 
                mode="aspectFill" 
                class="upload-preview" 
              />
              <text class="upload-tip">{{ tempGoodsImgPath ? '已预览，待保存上传' : '点击选择图片' }}</text>
            </view>
          </uni-forms-item>

          <!-- 带动画的按钮 -->
          <view class="form-btns">
            <uni-button 
              type="primary" 
              class="form-btn" 
              @click="submitGoodsEdit"
              :loading="submitLoading"
            >
              保存修改
            </uni-button>
            <uni-button 
              type="default" 
              class="form-btn" 
              @click="cancelGoodsEdit"
            >
              取消
            </uni-button>
          </view>
        </view>
      </view>
    </view>

    <!-- 主内容区 -->
    <scroll-view 
      scroll-y 
      class="content" 
      :style="{ height: `calc(100vh - ${navBarHeight}px - (isEditing || isEditingGoods ? 400rpx : 0))` }"
      scroll-into-view="editForm"
      :scroll-with-animation="true"
    >
      <!-- 商家列表 -->
      <view class="module">
        <view class="module-header">
          <text class="module-title">商家列表</text>
          <text class="module-count">{{ storeList.length }} 家商家</text>
        </view>

        <view class="store-list" v-if="!storeLoading && storeList.length">
          <view class="store-card" v-for="store in storeList" :key="store.id">
            <!-- 商家信息 -->
            <view class="store-header">
              <view class="store-avatar">
                <image :src="store.avatar || defaultAvatar" mode="aspectFill" class="avatar-img" />
              </view>
              <view class="store-basic">
                <text class="store-name">{{ store.name }}</text>
                <view class="store-meta">
                  <text class="meta-item">评分：{{ store.mark || 0 }}⭐</text>
                  <text class="meta-item">月售：{{ store.monthlySales || 0 }}+</text>
                </view>
              </view>
              <view class="store-actions">
                <uni-button 
                  size="mini" 
                  type="primary" 
                  class="action-btn"
                  @click="editStore(store)"
                >
                  编辑
                </uni-button>
              </view>
            </view>

            <!-- 菜品列表 -->
            <view class="goods-module" v-if="activeStoreId === store.id">
              <view class="goods-header">
                <text class="goods-title">{{ store.name }} - 菜品</text>
              </view>

              <view class="goods-list" v-if="!goodsLoading && goodsList.length">
                <view class="goods-item" v-for="goods in goodsList" :key="goods.id">
                  <view class="goods-avatar">
                    <image :src="goods.mainPic || defaultGoodsPic" mode="aspectFill" class="avatar-img" />
                  </view>
                  <view class="goods-info">
                    <text class="goods-name">{{ goods.name }}</text>
                    <text class="goods-price">¥{{ goods.price.toFixed(2) }}</text>
                  </view>
                  <view class="goods-actions">
                    <uni-button 
                      size="mini" 
                      type="primary" 
                      class="action-btn"
                      @click="editGoods(goods)"
                    >
                      编辑
                    </uni-button>
                  </view>
                </view>
              </view>

              <view class="empty-state" v-if="!goodsLoading && !goodsList.length">
                <text class="empty-text">暂无菜品</text>
              </view>
            </view>

            <!-- 展开/收起菜品 -->
            <view class="toggle-btn" @click="toggleGoods(store.id)">
              <uni-icons :type="activeStoreId === store.id ? 'up' : 'down'" size="20" color="#666" />
              <text>{{ activeStoreId === store.id ? '收起菜品' : '展开菜品' }}</text>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>



<script>
export default {
  name: 'StoreGoodsManager',
  data() {
    return {
      // 原有数据全部保留，无新增
      navBarHeight: 44,
      defaultAvatar: 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png',
      defaultGoodsPic: 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png',
      storeLoading: false,
      goodsLoading: false,
      submitLoading: false,
      storeList: [],
      goodsList: [],
      isEditing: false,
      currentEditStore: {},
      tempStoreData: { name: '' },
      tempImgPath: '',
      isEditingGoods: false,
      currentEditGoods: {},
      tempGoodsData: { name: '', price: 0 },
      tempGoodsImgPath: '',
      activeStoreId: '',
      api: {
        storeList: 'http://localhost:8082/api/store/recommend',
        storeUpdate: 'http://localhost:8082/api/store/update',
        storeUpload: 'http://localhost:8082/api/store/upload',
        goodsList: 'http://localhost:8082/api/goods/listByStore',
        goodsUpdate: 'http://localhost:8082/api/goods/update',
        goodsUpload: 'http://localhost:8082/api/goods/upload'
      }
    };
  },
  onLoad() {
    this.navBarHeight = uni.getSystemInfoSync().statusBarHeight + 44;
    this.getStoreList();
  },
  methods: {
    // 原有通用方法（navBack/request/uploadFile）完全保留
    navBack() {
      uni.navigateBack({ delta: 1 });
    },
    request(apiUrl, method = 'POST', data = {}) {
      return new Promise((resolve, reject) => {
        uni.request({
          url: apiUrl,
          method,
          data,
          header: { 'Content-Type': 'application/json' },
          success: (res) => resolve(res.data),
          fail: (err) => reject(err)
        });
      });
    },
    uploadFile(apiUrl, filePath, formData = {}) {
      return new Promise((resolve, reject) => {
        const interceptor = uni.addInterceptor('request', { invoke(args) { args.header = {}; } });
        uni.uploadFile({
          url: apiUrl,
          filePath,
          name: 'file',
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
      this.tempImgPath = '';
      setTimeout(() => uni.pageScrollTo({ scrollTop: 0, duration: 300 }), 100);
    },
    cancelEdit() {
      this.isEditing = false;
      this.currentEditStore = {};
      this.tempStoreData = { name: '' };
      this.tempImgPath = '';
    },
    chooseStoreImage() {
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: (res) => {
          this.tempImgPath = res.tempFilePaths[0];
          uni.showToast({ title: '图片已预览', icon: 'success', duration: 1000 });
        },
        fail: (err) => uni.showToast({ title: '选择失败：' + err.errMsg, icon: 'none' })
      });
    },
    async submitStoreEdit() {
      if (!this.tempStoreData.name.trim()) {
        return uni.showToast({ title: '请输入商家名称', icon: 'none' });
      }
      this.submitLoading = true;
      try {
        let avatarUrl = this.currentEditStore.avatar;
        if (this.tempImgPath) {
          const uploadRes = await this.uploadFile(this.api.storeUpload, this.tempImgPath, { storeName: this.tempStoreData.name });
          if (uploadRes.code === 200) avatarUrl = uploadRes.data.imageUrl;
        }
        const res = await this.request(this.api.storeUpdate, 'POST', {
          id: this.currentEditStore.id,
          name: this.tempStoreData.name,
          avatar: avatarUrl,
          mark: this.currentEditStore.mark,
          monthlySales: this.currentEditStore.monthlySales
        });
        if (res.code === 200) {
          uni.showToast({ title: '已保存', icon: 'success', duration: 1500 });
          this.isEditing = false;
          this.getStoreList();
        } else {
          uni.showToast({ title: '修改失败', icon: 'none' });
        }
      } catch (err) {
        uni.showToast({ title: '网络错误', icon: 'none' });
      } finally {
        this.submitLoading = false;
      }
    },

    // ========== 修复后的商品编辑逻辑（核心修改区） ==========
    editGoods(goods) {
      this.isEditingGoods = true;
      this.isEditing = false;
      // 深拷贝确保数据独立，避免修改原数据
      this.currentEditGoods = JSON.parse(JSON.stringify(goods));
      // 价格处理：确保是数字类型，适配后端BigDecimal
      const price = Number(goods.price) || 0;
      this.tempGoodsData = { 
        name: goods.name || '', 
        price: price.toFixed(2) // 保留2位小数，避免精度丢失
      };
      this.tempGoodsImgPath = '';
      setTimeout(() => uni.pageScrollTo({ scrollTop: 0, duration: 300 }), 100);
    },
    cancelGoodsEdit() {
      this.isEditingGoods = false;
      this.currentEditGoods = {};
      this.tempGoodsData = { name: '', price: 0 };
      this.tempGoodsImgPath = '';
    },
    chooseGoodsImage() {
      // 先校验是否有归属商家ID
      if (!this.currentEditGoods.storeId) {
        return uni.showToast({ title: '菜品归属商家ID缺失，无法上传图片', icon: 'none' });
      }
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: (res) => {
          this.tempGoodsImgPath = res.tempFilePaths[0];
          uni.showToast({ title: '图片已预览', icon: 'success', duration: 1000 });
        },
        fail: (err) => uni.showToast({ title: '选择失败：' + err.errMsg, icon: 'none' })
      });
    },
    async submitGoodsEdit() {
      // 1. 完善参数校验
      if (!this.tempGoodsData.name.trim()) {
        return uni.showToast({ title: '请输入商品名称', icon: 'none' });
      }
      const price = Number(this.tempGoodsData.price);
      if (isNaN(price) || price < 0) {
        return uni.showToast({ title: '请输入有效的商品价格（≥0）', icon: 'none' });
      }
      if (!this.currentEditGoods.storeId) {
        return uni.showToast({ title: '菜品归属商家ID缺失，无法保存', icon: 'none' });
      }

      this.submitLoading = true;
      try {
        // 2. 上传菜品图片（核心修改：补充storeId参数，且转字符串）
        let goodsImgUrl = this.currentEditGoods.mainPic;
        if (this.tempGoodsImgPath) {
          const uploadRes = await this.uploadFile(
            this.api.goodsUpload, 
            this.tempGoodsImgPath, 
            { 
              goodsName: this.tempGoodsData.name.trim(), 
              storeId: String(this.currentEditGoods.storeId) // 转字符串匹配后端
            }
          );
          if (uploadRes.code === 200) {
            goodsImgUrl = uploadRes.data.imageUrl;
          } else {
            uni.showToast({ title: '图片上传失败：' + uploadRes.msg, icon: 'none' });
            return;
          }
        }

        // 3. 提交菜品修改（参数类型匹配后端）
        const res = await this.request(this.api.goodsUpdate, 'POST', {
          id: this.currentEditGoods.id,
          storeId: String(this.currentEditGoods.storeId), // 转字符串
          name: this.tempGoodsData.name.trim(),
          price: price.toFixed(2), // 保留2位小数，适配BigDecimal
          mainPic: goodsImgUrl
        });

        if (res.code === 200) {
          uni.showToast({ title: '已保存', icon: 'success', duration: 1500 });
          this.isEditingGoods = false;
          // 重新加载对应商家的菜品列表（确保storeId是字符串）
          this.getGoodsList(String(this.currentEditGoods.storeId));
        } else {
          uni.showToast({ title: '修改失败：' + (res.msg || '未知错误'), icon: 'none' });
        }
      } catch (err) {
        console.error('菜品修改失败：', err);
        uni.showToast({ title: '网络错误，修改失败', icon: 'none' });
      } finally {
        this.submitLoading = false;
      }
    },

    // ========== 原有列表加载逻辑（仅优化storeId为字符串） ==========
    async getStoreList() {
      this.storeLoading = true;
      try {
        const res = await this.request(this.api.storeList, 'POST', { pageNum: 1, pageSize: 100 });
        this.storeList = res.data?.records || [];
      } catch (err) {
        uni.showToast({ title: '加载商家失败', icon: 'none' });
      } finally {
        this.storeLoading = false;
      }
    },
    toggleGoods(storeId) {
      // 统一转字符串，避免数字/字符串匹配问题
      const storeIdStr = String(storeId);
      this.activeStoreId = this.activeStoreId === storeIdStr ? '' : storeIdStr;
      if (this.activeStoreId) this.getGoodsList(storeIdStr);
      else this.goodsList = [];
    },
    async getGoodsList(storeId) {
      this.goodsLoading = true;
      try {
        // 传递字符串类型的storeId，匹配后端
        const res = await this.request(this.api.goodsList, 'POST', { 
          storeId: String(storeId), 
          pageNum: 1, 
          pageSize: 100 
        });
        this.goodsList = res.data?.records || [];
      } catch (err) {
        uni.showToast({ title: '加载菜品失败', icon: 'none' });
      } finally {
        this.goodsLoading = false;
      }
    }
  }
};
</script>


<style scoped lang="scss">
// 全局变量
$primary: #FFC107;
$gray: #666;
$light-gray: #f5f5f5;
$shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);

.container {
  background: $light-gray;
  min-height: 100vh;
}

// 导航栏
.navbar {
  padding: 0 16rpx;
  background: $primary;
  height: var(--status-bar-height);
  min-height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  position: sticky;
  top: 0;
  z-index: 99;
  
  .navbar-title {
    font-size: 36rpx;
    font-weight: 600;
  }
}

// 顶部修改框
.edit-form-container {
  padding: 20rpx;
  background: $light-gray;
  position: sticky;
  top: 88rpx;
  z-index: 90;
  
  .form-card {
    background: #fff;
    border-radius: 16rpx;
    padding: 24rpx;
    box-shadow: $shadow;
  }
  
  .form-header {
    margin-bottom: 20rpx;
    .form-title {
      font-size: 32rpx;
      font-weight: 600;
      color: #333;
    }
  }
  
  // 图片预览美化
  .upload-wrap {
    width: 100%;
    height: 220rpx;
    border-radius: 12rpx;
    overflow: hidden;
    position: relative;
    border: 1px dashed #ddd;
    margin-top: 8rpx;
    
    .upload-preview {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 12rpx; // 图片圆角
      box-shadow: inset 0 0 4rpx rgba(0,0,0,0.05); // 内阴影增强质感
    }
    
    .upload-tip {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 48rpx;
      line-height: 48rpx;
      text-align: center;
      background: rgba(0,0,0,0.6);
      color: #fff;
      font-size: 24rpx;
    }
  }
  
  .other-info {
    margin: 20rpx 0;
    .info-item {
      display: flex;
      margin-bottom: 10rpx;
      .info-label {
        font-size: 26rpx;
        color: $gray;
        width: 120rpx;
      }
      .info-value {
        font-size: 26rpx;
        color: #333;
      }
    }
  }
  
  // 按钮动画
  .form-btns {
    display: flex;
    gap: 16rpx;
    margin-top: 24rpx;
    
    .form-btn {
      flex: 1;
      height: 88rpx;
      line-height: 88rpx;
      font-size: 28rpx;
      border-radius: 12rpx;
      transition: all 0.2s ease; // 过渡动画
      
      &:active {
        transform: scale(0.98); // 点击缩放
        opacity: 0.9; // 点击透明度
      }
      
      &:hover {
        opacity: 0.95; //  hover渐变
      }
    }
  }
}

// 主内容区
.content {
  padding: 20rpx;
  box-sizing: border-box;
}

// 商家列表
.module {
  .module-header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 20rpx;
    .module-title {
      font-size: 32rpx;
      font-weight: 600;
      color: #333;
    }
    .module-count {
      font-size: 24rpx;
      color: $gray;
    }
  }
  
  .store-list {
    .store-card {
      background: #fff;
      border-radius: 16rpx;
      padding: 20rpx;
      margin-bottom: 20rpx;
      box-shadow: $shadow;
      
      .store-header {
        display: flex;
        align-items: flex-start;
        gap: 16rpx;
        
        .store-avatar {
          width: 120rpx;
          height: 120rpx;
          border-radius: 12rpx;
          overflow: hidden;
          .avatar-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
        }
        
        .store-basic {
          flex: 1;
          .store-name {
            font-size: 32rpx;
            font-weight: 600;
            color: #333;
            margin-bottom: 8rpx;
          }
          .store-meta {
            display: flex;
            gap: 16rpx;
            margin-bottom: 4rpx;
            .meta-item {
              font-size: 24rpx;
              color: $gray;
            }
          }
        }
        
        .store-actions {
          .action-btn {
            transition: all 0.2s ease;
            &:active {
              transform: scale(0.95);
            }
          }
        }
      }
      
      .goods-module {
        margin-top: 20rpx;
        padding-top: 20rpx;
        border-top: 1px solid #eee;
        
        .goods-header {
          font-size: 28rpx;
          font-weight: 500;
          color: #333;
          margin-bottom: 16rpx;
        }
        
        .goods-list {
          .goods-item {
            display: flex;
            align-items: center;
            gap: 16rpx;
            padding: 12rpx 0;
            border-bottom: 1px solid #eee;
            
            .goods-avatar {
              width: 80rpx;
              height: 80rpx;
              border-radius: 8rpx;
              overflow: hidden;
              .avatar-img {
                width: 100%;
                height: 100%;
                object-fit: cover;
              }
            }
            
            .goods-info {
              flex: 1;
              .goods-name {
                font-size: 28rpx;
                color: #333;
              }
              .goods-price {
                font-size: 26rpx;
                color: #FF5722;
                margin-top: 4rpx;
              }
            }
            
            .goods-actions {
              .action-btn {
                transition: all 0.2s ease;
                &:active {
                  transform: scale(0.95);
                }
              }
            }
          }
        }
        
        .empty-state {
          padding: 40rpx 0;
          text-align: center;
          .empty-text {
            font-size: 28rpx;
            color: $gray;
          }
        }
      }
      
      .toggle-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8rpx;
        margin-top: 16rpx;
        font-size: 24rpx;
        color: $gray;
        cursor: pointer;
      }
    }
  }
}
</style>