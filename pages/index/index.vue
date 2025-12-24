<template>
  <view class="app-container">
    <!-- 顶部搜索框（完全保留） -->
    <view class="header">
      <view class="search-container">
        <view class="search-box" :class="{ 'search-focus': isSearchFocus }" @click="focusSearch">
          <uni-icons type="search" size="20" color="#666" class="search-icon" />
          <input 
            type="text" 
            class="search-input" 
            ref="searchInput"
            placeholder="搜索商家、美食、地址..." 
            placeholder-style="color:#999"
            v-model="searchValue"
            @focus="onSearchFocus"
            @blur="onSearchBlur"
            @confirm="searchSubmit"
          />
          <uni-icons 
            type="clear" 
            size="18" 
            color="#999" 
            class="clear-icon" 
            v-if="searchValue"
            @click="clearSearch"
          />
        </view>
      </view>
    </view>

    <!-- 主内容区 -->
    <scroll-view scroll-y class="main-content">
      <view class="section-header">
        <view class="section-title">
          <text class="title-text">全部商家</text>
          <view class="title-tag">共{{storeList.length}}家</view>
        </view>
        <!-- 保留：展开/收起全部按钮（点击才加载全部菜品） -->
        <view class="toggle-all-btn" @click="toggleAllGoods" v-if="storeList.length > 0">
          <uni-icons :type="isAllExpand ? 'up' : 'down'" size="16" color="#FFC107" />
          <text class="toggle-all-text">{{isAllExpand ? '收起全部菜品' : '展开全部菜品'}}</text>
        </view>
      </view>

      <!-- 骨架屏（保留） -->
      <view class="skeleton-container" v-if="loading">
        <view class="skeleton-card" v-for="(item, index) in 3" :key="index">
          <view class="skeleton-logo"></view>
          <view class="skeleton-info">
            <view class="skeleton-name"></view>
            <view class="skeleton-desc"></view>
            <view class="skeleton-footer"></view>
          </view>
        </view>
      </view>

      <!-- 空数据（保留） -->
      <view class="no-store-container" v-if="!loading && storeList.length === 0">
        <image src="https://qiniu-web-assets.dcloud.net.cn/uniapp/images/no-data.png" mode="widthFix" class="no-data-img" />
        <text class="no-data-text">暂无商家数据~</text>
      </view>

      <!-- 商家列表（菜品仅点击后展示） -->
      <view class="store-wrapper" v-if="!loading && storeList.length > 0">
        <view class="store-item" v-for="(store, index) in storeList" :key="store.id">
          <!-- 商家卡片（点击才加载并展示菜品） -->
          <view 
            class="store-card" 
            :class="{ active: isStoreExpand(store.id) }"
            @click="toggleStoreGoods(store)"
          >
            <view class="store-logo">
              <image :src="store.avatar || defaultLogo" mode="aspectFill" class="logo-img" />
              <view class="distance-tag">{{store.distance}}</view>
            </view>
            <view class="store-info">
              <view class="store-name">{{store.name}}</view>
              <view class="store-meta">
                <view class="score-tag">
                  <uni-icons type="star" size="12" color="#fff" />
                  <text class="score-text">{{store.mark.toFixed(1)}}</text>
                </view>
                <text class="sales-text">月售{{store.monthlySales}}+</text>
                <text class="delivery-text" v-if="store.shippingDees === 0">免费配送</text>
                <text class="delivery-text" v-else>配送￥{{store.shippingDees}}</text>
              </view>
              <view class="store-footer">
                <text class="min-price-text">起送￥{{store.startingPrice}}</text>
                <text class="time-text">{{store.deliveryTime || '30-45分钟'}}</text>
              </view>
            </view>
            <view class="toggle-icon">
              <uni-icons 
                :type="isStoreExpand(store.id) ? 'up' : 'down'" 
                size="16" 
                color="#999" 
              />
            </view>
          </view>

          <!-- 菜品区域：仅点击商家/展开全部后才展示 -->
          <view class="goods-container" v-if="isStoreExpand(store.id)">
            <view class="goods-loading" v-if="store.goodsLoading">
              <uni-load-more type="loading" color="#FFC107" />
            </view>

            <view class="no-goods-container" v-if="!store.goodsLoading && (store.goodsList || []).length === 0">
              <image src="https://qiniu-web-assets.dcloud.net.cn/uniapp/images/no-data.png" mode="widthFix" class="no-goods-img" />
              <text class="no-goods-text">暂无菜品~</text>
            </view>

            <view class="goods-list" v-if="!store.goodsLoading && (store.goodsList || []).length > 0">
              <view class="goods-item" v-for="(goods, idx) in store.goodsList" :key="goods.id || idx">
                <view class="goods-img-wrap">
                  <image :src="goods.mainPic || defaultGoodsImg" mode="aspectFill" class="goods-img" />
                </view>
                <view class="goods-info">
                  <view class="goods-name">{{goods.name || '未知菜品'}}</view>
                  <view class="goods-price">¥{{goods.price ? goods.price.toFixed(2) : '0.00'}}</view>
                </view>
                <view class="goods-action">
                  <uni-button size="mini" type="primary" @click="addCart(goods, store)">加入购物车</uni-button>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script>
export default {
  name: 'IndexPage',
  data() {
    return {
      // 原有核心数据（保留）
      searchValue: '',
      isSearchFocus: false,
      storeList: [],
      loading: true,
      defaultLogo: 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png',
      apiUrl: 'http://localhost:8082/api/store/recommend',
      
      // 菜品相关数据
      defaultGoodsImg: 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png', 
      goodsApiUrl: 'http://localhost:8082/api/goods/listByStore',
      
      // 展开控制（默认不展开）
      isAllExpand: false, 
      expandStoreIds: [],
      
      // 新增：用户操作日志收集（去重）
      userActionLogs: [],
      actionSet: new Set() // 避免重复记录同一操作
    };
  },
  onLoad() {
    // 仅加载商家列表，不自动加载菜品
    this.getRecommendStores();
  },
  methods: {
    // 新增：格式化并推送用户操作到App.vue（核心修改：加日志+兜底事件）
    pushUserAction() {
      // 去重后拼接成字符串
      const actionStr = Array.from(this.actionSet).join('，');
      // 新增：打印日志，便于调试确认操作是否推送
      console.log('【首页】推送用户操作到App.vue：', actionStr);
      // 实时推送给App.vue（主事件）
      uni.$emit('updateUserAction', actionStr || '未进行任何操作');
      // 新增：兜底事件，防止主事件监听失败
      uni.$emit('userActionUpdate', actionStr || '未进行任何操作');
    },

    // 判断商家是否展开（逻辑保留）
    isStoreExpand(storeId) {
      if (this.expandStoreIds.includes(storeId)) return true;
      if (this.expandStoreIds.includes(`-${storeId}`)) return false;
      return this.isAllExpand;
    },

    // 展开/收起全部（点击才批量加载菜品）
    toggleAllGoods() {
      this.isAllExpand = !this.isAllExpand;
      this.expandStoreIds = [];

      if (this.isAllExpand) {
        // 点击“展开全部”时，才批量加载所有商家的菜品
        this.storeList.forEach(store => {
          this.getGoodsByStoreId(store);
        });
        uni.showToast({ title: '已展开全部菜品', icon: 'success', duration: 1500 });
      } else {
        uni.showToast({ title: '已收起全部菜品', icon: 'success', duration: 1500 });
      }
    },

    // 获取商家列表（取消自动加载菜品）
    getRecommendStores() {
      this.loading = true;
      uni.request({
        url: this.apiUrl,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: { address: '幸福花园', pageSize: 100, pageNum: 1 },
        success: (res) => {
          this.loading = false;
          if (res.data?.code === 200) {
            // 仅初始化商家数据，不加载菜品
            this.storeList = (res.data.data?.records || []).map(store => ({
              ...store,
              goodsList: [], 
              goodsLoading: false 
            }));
          } else {
            uni.showToast({ title: res.data?.message || '获取商家失败', icon: 'none' });
          }
        },
        fail: (err) => {
          this.loading = false;
          console.error('商家请求失败：', err);
          uni.showToast({ title: '网络错误，请检查后端', icon: 'none' });
        }
      });
    },

    // 点击商家才加载并切换菜品展示（核心逻辑保留 + 新增操作记录）
    toggleStoreGoods(store) {
      const storeId = store.id;
      // 手动展开/收起记录
      if (this.expandStoreIds.includes(storeId)) {
        this.expandStoreIds = this.expandStoreIds.filter(id => id !== storeId);
        this.expandStoreIds.push(`-${storeId}`);
      } else if (this.expandStoreIds.includes(`-${storeId}`)) {
        this.expandStoreIds = this.expandStoreIds.filter(id => id !== `-${storeId}`);
        this.expandStoreIds.push(storeId);
      } else {
        if (this.isStoreExpand(storeId)) {
          this.expandStoreIds.push(`-${storeId}`);
        } else {
          this.expandStoreIds.push(storeId);
          // 点击商家时才加载该商家的菜品
          this.getGoodsByStoreId(store);
        }
      }

      // 原有统计逻辑（保留）
      uni.$emit('userAction', {
        type: 'clickStore',
        content: store.name,
        storeId: storeId,
        mark: store.mark,
        monthlySales: store.monthlySales
      });

      // 新增：记录浏览商家操作
      this.actionSet.add(`浏览了${store.name}`);
      this.pushUserAction();
    },

    // 加载指定商家的菜品（仅点击后触发 + 新增菜品浏览记录）
    getGoodsByStoreId(store) {
      if (!store.id || store.goodsLoading || store.goodsList.length > 0) return;
      
      const storeIndex = this.storeList.findIndex(item => item.id === store.id);
      if (storeIndex === -1) return;
      
      this.storeList[storeIndex].goodsLoading = true;
      
      uni.request({
        url: this.goodsApiUrl,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: { 
          storeId: store.id, 
          pageNum: 1, 
          pageSize: 100 
        },
        success: (res) => {
          this.storeList[storeIndex].goodsLoading = false;
          if (res.data?.code === 200) {
            this.storeList[storeIndex].goodsList = res.data.data?.records || [];
            // 新增：记录浏览菜品操作
            const goodsNames = this.storeList[storeIndex].goodsList.map(g => g.name).join('、');
            this.actionSet.add(`浏览了${store.name}的菜品：${goodsNames}`);
            this.pushUserAction();
          } else {
            uni.showToast({ title: `获取${store.name}菜品失败`, icon: 'none' });
            this.storeList[storeIndex].goodsList = [];
          }
        },
        fail: (err) => {
          this.storeList[storeIndex].goodsLoading = false;
          console.error(`菜品请求失败（商家ID：${store.id}）：`, err);
          uni.showToast({ title: '网络错误，菜品加载失败', icon: 'none' });
          this.storeList[storeIndex].goodsList = [];
        }
      });
    },

    // 加入购物车（保留 + 新增操作记录）
    addCart(goods, store) {
      uni.$emit('userAction', { 
        type: 'addCart', 
        content: goods.name, 
        goodsId: goods.id,
        storeId: store.id,
        storeName: store.name
      });
      uni.showToast({ title: `已加入购物车：${goods.name}`, icon: 'success' });

      // 新增：记录加入购物车操作
      this.actionSet.add(`加入购物车${goods.name}`);
      this.pushUserAction();
    },

    // 搜索相关逻辑（完全保留 + 新增操作记录）
    onSearchFocus() { this.isSearchFocus = true; },
    onSearchBlur() { this.isSearchFocus = false; },
    clearSearch() { this.searchValue = ''; },
    focusSearch() { this.$refs.searchInput?.focus(); },
    searchSubmit() {
      const keyword = this.searchValue.trim();
      if (!keyword) return;
      uni.$emit('userAction', { type: 'search', content: keyword });
      uni.showToast({ title: `搜索：${keyword}`, icon: 'none' });

      // 新增：记录搜索操作
      this.actionSet.add(`搜索了${keyword}`);
      this.pushUserAction();
    }
  }
};
</script>

<style scoped lang="scss">
// 所有样式完全保留，无改动
.app-container {
  background-color: #f8f8f8;
  min-height: 100vh;
}

.header {
  padding: 16rpx 20rpx;
  background-color: #fff;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
  position: sticky;
  top: 0;
  z-index: 99;
}

.search-container {
  display: flex;
  justify-content: center;
}

.search-box {
  display: flex;
  align-items: center;
  width: 100%;
  height: 64rpx;
  background-color: #f5f5f5;
  border-radius: 32rpx;
  padding: 0 20rpx;
  transition: all 0.3s ease;
}

.search-focus {
  background-color: #fff;
  border: 2rpx solid #FFC107;
  box-shadow: 0 0 10rpx rgba(255, 193, 7, 0.2);
}

.search-icon {
  margin-right: 12rpx;
}

.search-input {
  flex: 1;
  height: 100%;
  font-size: 28rpx;
  color: #333;
  background: transparent;
}

.clear-icon {
  margin-left: 12rpx;
  cursor: pointer;
}

.main-content {
  padding: 20rpx;
  min-height: calc(100vh - 140rpx);
}

.section-header {
  margin-bottom: 20rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-title {
  display: flex;
  align-items: center;
}

.title-text {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
}

.title-tag {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: #FFC107;
  background-color: rgba(255, 193, 7, 0.1);
  padding: 2rpx 12rpx;
  border-radius: 16rpx;
}

.toggle-all-btn {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 24rpx;
  color: #FFC107;
  cursor: pointer;
  padding: 4rpx 12rpx;
  border-radius: 16rpx;
  background-color: rgba(255, 193, 7, 0.1);
  transition: all 0.2s ease;
  
  &:active {
    transform: scale(0.95);
    opacity: 0.9;
  }
}

.toggle-all-text {
  font-size: 24rpx;
}

.skeleton-container {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.skeleton-card {
  display: flex;
  align-items: center;
  background-color: #fff;
  border-radius: 16rpx;
  padding: 20rpx;
  gap: 20rpx;
}

.skeleton-logo {
  width: 120rpx;
  height: 120rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
  animation: skeleton-loading 1.5s infinite alternate;
}

.skeleton-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.skeleton-name {
  width: 60%;
  height: 32rpx;
  background-color: #f5f5f5;
  border-radius: 8rpx;
  animation: skeleton-loading 1.5s infinite alternate;
}

.skeleton-desc {
  width: 80%;
  height: 28rpx;
  background-color: #f5f5f5;
  border-radius: 8rpx;
  animation: skeleton-loading 1.5s infinite alternate;
  animation-delay: 0.2s;
}

.skeleton-footer {
  width: 50%;
  height: 28rpx;
  background-color: #f5f5f5;
  border-radius: 8rpx;
  animation: skeleton-loading 1.5s infinite alternate;
  animation-delay: 0.4s;
}

@keyframes skeleton-loading {
  from { background-color: #f5f5f5; }
  to { background-color: #eee; }
}

.no-store-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 100rpx 0;
}

.no-data-img {
  width: 160rpx;
  height: 160rpx;
  margin-bottom: 20rpx;
}

.no-data-text {
  font-size: 28rpx;
  color: #999;
}

.store-wrapper {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.store-item {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.store-card {
  display: flex;
  align-items: center;
  background-color: #fff;
  border-radius: 16rpx;
  padding: 20rpx;
  gap: 20rpx;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.03);
  transition: all 0.3s ease;
  cursor: pointer;
}

.store-card.active {
  background-color: #fffbe8;
  border: 1px solid #FFC107;
}

.store-card:hover {
  transform: translateY(-4rpx);
  box-shadow: 0 8rpx 20rpx rgba(0, 0, 0, 0.08);
}

.store-logo {
  position: relative;
  width: 120rpx;
  height: 120rpx;
  border-radius: 12rpx;
  overflow: hidden;
}

.logo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.distance-tag {
  position: absolute;
  bottom: 8rpx;
  right: 8rpx;
  font-size: 22rpx;
  color: #fff;
  background-color: rgba(0, 0, 0, 0.5);
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
}

.store-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12rpx;
}

.store-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.store-meta {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-wrap: wrap;
}

.score-tag {
  display: flex;
  align-items: center;
  background-color: #FFC107;
  color: #fff;
  padding: 2rpx 10rpx;
  border-radius: 14rpx;
  font-size: 22rpx;
}

.score-text {
  margin-left: 4rpx;
  font-weight: 500;
}

.sales-text, .delivery-text {
  font-size: 24rpx;
  color: #666;
}

.store-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.min-price-text, .time-text {
  font-size: 24rpx;
  color: #999;
}

.toggle-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: #f5f5f5;
}

.goods-container {
  background-color: #fff;
  border-radius: 12rpx;
  padding: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
  margin-bottom: 8rpx;
}

.goods-loading {
  padding: 20rpx 0;
  text-align: center;
}

.no-goods-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40rpx 0;
}

.no-goods-img {
  width: 120rpx;
  height: 120rpx;
  margin-bottom: 16rpx;
}

.no-goods-text {
  font-size: 26rpx;
  color: #999;
}

.goods-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.goods-item {
  display: flex;
  align-items: center;
  padding: 12rpx 0;
  border-bottom: 1px solid #f5f5f5;
}

.goods-item:last-child {
  border-bottom: none;
}

.goods-img-wrap {
  width: 80rpx;
  height: 80rpx;
  border-radius: 8rpx;
  overflow: hidden;
  margin-right: 16rpx;
}

.goods-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.goods-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.goods-name {
  font-size: 28rpx;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.goods-price {
  font-size: 26rpx;
  color: #FF5722;
  font-weight: 600;
}

.goods-action {
  margin-left: 16rpx;
}
</style>