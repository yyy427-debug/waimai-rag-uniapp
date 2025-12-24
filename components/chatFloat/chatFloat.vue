<!-- components/chatFloat/chatFloat.vue 最终强制显示版 -->
<template>
  <view class="float-btn">
    <text style="color:white; font-size:12px;">测试</text>
  </view>
</template>

<script>
export default {
  name: 'chatFloat'
}
</script>

<style scoped>
.float-btn {
  /* 原有样式保留 */
  position: fixed !important;
  right: 30px !important;
  bottom: 30px !important;
  width: 80px !important;
  height: 80px !important;
  background: red !important;
  border-radius: 50% !important;
  z-index: 9999999 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  border: 3px solid black !important;
  
  /* 👇 新增以下属性，强制H5端渲染 */
  transform: translateZ(0) !important; /* 提升渲染层级 */
  pointer-events: auto !important; /* 确保可点击 */
  box-sizing: border-box !important; /* 避免尺寸偏移 */
  opacity: 1 !important; /* 强制不透明 */
}

/* 新增：穿透scoped样式（H5端可能需要） */
:deep(.float-btn) {
  all: unset !important;
  position: fixed !important;
  right: 30px !important;
  bottom: 30px !important;
  width: 80px !important;
  height: 80px !important;
  background: red !important;
  border-radius: 50% !important;
  z-index: 9999999 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  border: 3px solid black !important;
  color: white !important;
  font-size: 12px !important;
}
</style>