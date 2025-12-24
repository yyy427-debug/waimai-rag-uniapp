<template>
  <view class="cart-container">
    <view class="page-title">我的购物车</view>
    <view class="empty-cart" v-if="true">
      <image src="https://img.icons8.com/fluency/96/cccccc/shopping-cart.png" class="empty-img"></image>
      <view class="empty-text">购物车是空的～</view>
      <view class="empty-subtext">快去首页挑选美食吧！</view>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {};
  }
};
</script>

<style scoped>
.cart-container {
  min-height: 100vh;
  padding: 30rpx;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.page-title {
  font-size: 36rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 50rpx;
}
.empty-cart {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.empty-img {
  width: 150rpx;
  height: 150rpx;
  margin-bottom: 30rpx;
  opacity: 0.6;
}
.empty-text {
  font-size: 30rpx;
  color: #333;
  margin-bottom: 15rpx;
}
.empty-subtext {
  font-size: 26rpx;
  color: #999;
}
</style>