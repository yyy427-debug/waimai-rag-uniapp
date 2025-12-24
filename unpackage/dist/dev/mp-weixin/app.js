"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const common_vendor = require("./common/vendor.js");
if (!Math) {
  "./pages/index/index.js";
  "./pages/addStore/addStore.js";
  "./pages/cart/cart.js";
}
const _sfc_main = {
  async mounted() {
    common_vendor.index.__f__("log", "at App.vue:10", "App 挂载完成");
    common_vendor.index.$on("updateUserAction", (actionStr) => {
      this.userAction = actionStr;
      common_vendor.index.__f__("log", "at App.vue:15", "【App.vue】收到首页操作(updateUserAction)：", this.userAction);
      this.resetInputTimer();
    });
    common_vendor.index.$on("userActionUpdate", (actionStr) => {
      this.userAction = actionStr;
      common_vendor.index.__f__("log", "at App.vue:20", "【App.vue】收到首页操作(userActionUpdate)：", this.userAction);
      this.resetInputTimer();
    });
    await this.initChatFloat();
    this.resetInputTimer();
  },
  onLaunch() {
    common_vendor.index.__f__("log", "at App.vue:29", "App 启动成功");
  },
  beforeDestroy() {
    var _a;
    if (this.inputTimer)
      clearTimeout(this.inputTimer);
    common_vendor.index.$off("updateUserAction");
    common_vendor.index.$off("userActionUpdate");
    (_a = this.inputDom) == null ? void 0 : _a.removeEventListener("input", this.resetInputTimer.bind(this));
    if (this.floatBtn && this.floatBtn.parentNode) {
      document.body.removeChild(this.floatBtn);
    }
    if (this.chatWindow && this.chatWindow.parentNode) {
      document.body.removeChild(this.chatWindow);
    }
  },
  data() {
    return {
      // 状态控制
      showChatWindow: false,
      isRecommendLoading: false,
      // 主动推荐加载状态
      isUserQueryLoading: false,
      // 新增：用户输入查询加载状态
      // 消息相关：初始为空，避免提前显示问候
      messages: [],
      // DOM引用
      floatBtn: null,
      chatWindow: null,
      inputDom: null,
      // 拖拽相关
      isDragging: false,
      startX: 0,
      startY: 0,
      // 业务数据
      userAction: "",
      // 缓存数据（避免重复请求）
      storeCache: {},
      storeIdCache: {},
      goodsImageCache: {},
      // 接口配置
      defaultGoodsImg: "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png",
      goodsApiUrl: "http://localhost:8082/api/goods/listByStore",
      recommendApiUrl: "http://localhost:8000/api/recommend",
      // 定时器
      inputTimer: null
    };
  },
  methods: {
    // ========== 5秒无操作定时器逻辑 ==========
    resetInputTimer() {
      if (this.inputTimer)
        clearTimeout(this.inputTimer);
      this.inputTimer = setTimeout(() => {
        this.triggerActiveRecommend();
      }, 5e3);
    },
    // 核心改造：触发主动推荐后打开对话框，隐藏初始问候
    triggerActiveRecommend() {
      if (!this.showChatWindow && !this.isRecommendLoading) {
        common_vendor.index.__f__("log", "at App.vue:88", "【App.vue】5秒无操作，触发主动推荐并打开对话框");
        this.isRecommendLoading = true;
        this.showChatWindow = true;
        this.chatWindow.style.display = "flex";
        setTimeout(() => {
          this.chatWindow.classList.add("chat-window-show");
        }, 10);
        this.inputDom.focus();
        this.renderLoadingMessage();
        this.sendActiveRecommendRequest();
      } else {
        common_vendor.index.__f__("log", "at App.vue:104", "【App.vue】对话框已打开/加载中，跳过主动推荐");
      }
    },
    // 渲染加载提示消息（临时DOM，非messages数据）
    renderLoadingMessage(isUserQuery = false) {
      const contentDom = this.chatWindow.querySelector(".chat-content");
      const loadingMsg = document.createElement("div");
      loadingMsg.className = `message message-assistant loading-message ${isUserQuery ? "user-query-loading" : ""}`;
      loadingMsg.innerHTML = `
        <div style="width:40px; height:40px; border-radius:50%; background:#f0f0f0; margin-right:10px; overflow:hidden;">
          <img src="/static/food/jm.png" style="width:100%; height:100%; object-fit:cover;" />
        </div>
        <div style="max-width:80%;">
          <div style="background:#fff; border:1px solid #e0e0e0; padding:12px 15px; border-radius:15px; border-bottom-left-radius:5px;">
            <div class="loading-container">
              <div class="loading-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <div style="font-size:14px; color:#666; margin-top:8px;">${isUserQuery ? "正在为您查找美味..." : "正在为您推荐美味..."}</div>
            </div>
          </div>
        </div>
      `;
      contentDom.appendChild(loadingMsg);
      this.scrollToBottom();
    },
    // 移除加载提示消息
    removeLoadingMessage() {
      const contentDom = this.chatWindow.querySelector(".chat-content");
      const loadingMsg = contentDom.querySelector(".loading-message");
      if (loadingMsg)
        loadingMsg.remove();
    },
    // ========== 核心：修复推荐数据解析逻辑（关键修改） ==========
    parseRecommendContent(content) {
      if (!content)
        return null;
      const storeList = [];
      const storeRegex = /(\S+ - .*?)(?= \S+ - |$)/g;
      const storeLines = content.match(storeRegex) || [];
      storeLines.forEach((line) => {
        const trimmedLine = line.trim();
        if (!trimmedLine)
          return;
        const [storeNamePart, detailPart] = trimmedLine.split(" - ");
        if (!storeNamePart || !detailPart)
          return;
        const storeName = storeNamePart.trim();
        const goodsMatch = detailPart.match(/推荐商品：(.+?) \| /);
        const goods = goodsMatch ? goodsMatch[1] : "暂无菜品";
        const deliveryMatch = detailPart.match(/配送：(.+?) \| /);
        const delivery = deliveryMatch ? `配送${deliveryMatch[1]}` : "暂无配送信息";
        const discountMatch = detailPart.match(/优惠：(.+)$/);
        const discount = discountMatch ? `优惠${discountMatch[1]}` : "暂无优惠";
        storeList.push({ name: storeName, goods, delivery, discount });
      });
      return storeList.length > 0 ? storeList : null;
    },
    // ========== 商家/菜品资源获取（带缓存+异常处理，保留） ==========
    async getStoreIdByName(storeName) {
      var _a, _b, _c;
      if (this.storeIdCache[storeName])
        return this.storeIdCache[storeName];
      try {
        const res = await common_vendor.index.request({
          url: "http://localhost:8082/api/store/getByName",
          method: "POST",
          header: { "Content-Type": "application/x-www-form-urlencoded" },
          data: { name: storeName }
        });
        if (res.statusCode === 200 && ((_a = res.data) == null ? void 0 : _a.code) === 200 && ((_c = (_b = res.data) == null ? void 0 : _b.data) == null ? void 0 : _c.id)) {
          const storeId = res.data.data.id;
          this.storeIdCache[storeName] = storeId;
          return storeId;
        }
        common_vendor.index.__f__("warn", "at App.vue:192", `商家【${storeName}】无有效ID`);
        return null;
      } catch (err) {
        common_vendor.index.__f__("error", "at App.vue:195", `获取商家【${storeName}】ID失败：`, err);
        return null;
      }
    },
    async getGoodsImageByStoreId(storeId) {
      var _a, _b, _c, _d;
      if (!storeId || isNaN(storeId)) {
        common_vendor.index.__f__("warn", "at App.vue:202", `商家ID【${storeId}】无效`);
        return null;
      }
      if (this.goodsImageCache[storeId])
        return this.goodsImageCache[storeId];
      try {
        const res = await common_vendor.index.request({
          url: this.goodsApiUrl,
          method: "POST",
          header: { "Content-Type": "application/json" },
          data: { storeId, pageNum: 1, pageSize: 1 }
        });
        if (res.statusCode === 200 && ((_a = res.data) == null ? void 0 : _a.code) === 200 && ((_d = (_c = (_b = res.data) == null ? void 0 : _b.data) == null ? void 0 : _c.records) == null ? void 0 : _d.length) > 0) {
          const goodsImage = res.data.data.records[0].mainPic;
          this.goodsImageCache[storeId] = goodsImage;
          return goodsImage;
        }
        common_vendor.index.__f__("warn", "at App.vue:218", `商家ID【${storeId}】无菜品数据`);
        return null;
      } catch (err) {
        common_vendor.index.__f__("error", "at App.vue:221", `获取菜品图片失败：`, err);
        return null;
      }
    },
    async getStoreAvatar(storeName) {
      var _a, _b;
      if (this.storeCache[storeName])
        return this.storeCache[storeName];
      try {
        const res = await common_vendor.index.request({
          url: "http://localhost:8082/api/store/getByName",
          method: "POST",
          header: { "Content-Type": "application/x-www-form-urlencoded" },
          data: { name: storeName }
        });
        if (res.statusCode === 200 && ((_a = res.data) == null ? void 0 : _a.code) === 200 && ((_b = res.data) == null ? void 0 : _b.data)) {
          this.storeCache[storeName] = res.data.data.avatar;
          return res.data.data.avatar;
        }
        return null;
      } catch (err) {
        common_vendor.index.__f__("error", "at App.vue:241", `获取商家【${storeName}】头像失败：`, err);
        return null;
      }
    },
    // ========== 悬浮助手初始化（保留原有拖拽/交互逻辑） ==========
    async initChatFloat() {
      this.createFloatBtn();
      this.createChatWindow();
      this.loadHistoryData();
      await this.renderMessages();
    },
    createFloatBtn() {
      this.floatBtn = document.createElement("div");
      this.floatBtn.className = "float-btn";
      this.floatBtn.innerHTML = '<img src="/static/food/jm.png" style="width:50px;height:50px;border-radius:50%;" />';
      Object.assign(this.floatBtn.style, {
        position: "fixed",
        right: "30px",
        bottom: "30px",
        width: "60px",
        height: "60px",
        background: "#fff",
        borderRadius: "50%",
        zIndex: "9999998",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
        cursor: "pointer"
      });
      this.floatBtn.addEventListener("click", () => this.toggleChatWindow());
      this.floatBtn.addEventListener("touchstart", (e) => this.startDrag(e));
      this.floatBtn.addEventListener("touchmove", (e) => this.drag(e));
      this.floatBtn.addEventListener("touchend", (e) => this.endDrag(e));
      this.floatBtn.addEventListener("mousedown", (e) => this.startDrag(e));
      this.floatBtn.addEventListener("mousemove", (e) => this.drag(e));
      this.floatBtn.addEventListener("mouseup", (e) => this.endDrag(e));
      document.body.appendChild(this.floatBtn);
    },
    createChatWindow() {
      this.chatWindow = document.createElement("div");
      this.chatWindow.className = "chat-window";
      Object.assign(this.chatWindow.style, {
        position: "fixed",
        right: "100px",
        bottom: "30px",
        width: "480px",
        height: "500px",
        background: "#fff",
        borderRadius: "10px",
        boxShadow: "0 10px 40px rgba(0,0,0,0.2)",
        zIndex: "9999997",
        display: "none",
        flexDirection: "column",
        overflow: "hidden",
        opacity: "0",
        transform: "translateY(20px)",
        transition: "opacity 0.3s ease, transform 0.3s ease"
      });
      this.chatWindow.innerHTML = `
        <div style="padding:15px; background:#f5f5f5; border-bottom:1px solid #e0e0e0; display:flex; justify-content:space-between; align-items:center;">
          <div style="font-weight:bold; font-size:16px;">猜你想吃</div>
          <div style="display:flex; gap:10px;">
            <div class="clear-btn" style="padding:5px 10px; background:#eee; border-radius:5px; font-size:12px; cursor:pointer;">清空</div>
            <div class="close-btn" style="width:30px; height:30px; line-height:30px; text-align:center; background:#fff1f0; color:#f5222d; border-radius:50%; cursor:pointer;">×</div>
          </div>
        </div>
        <div class="chat-content" style="flex:1; padding:15px; background:#fafafa; overflow-y:auto; max-height:380px;"></div>
        <div style="padding:10px; display:flex; gap:10px; align-items:center; border-top:1px solid #e0e0e0;">
          <input type="text" class="chat-input" style="flex:1; height:40px; padding:0 10px; border-radius:20px; border:1px solid #e0e0e0; outline:none;" placeholder="您有什么想吃的吗？" maxlength="500">
          <button class="send-btn" style="width:80px; height:40px; background:#1989fa; color:#fff; border:none; border-radius:20px; cursor:pointer; font-size:14px;">发送</button>
        </div>
      `;
      document.body.appendChild(this.chatWindow);
      this.inputDom = this.chatWindow.querySelector(".chat-input");
      this.inputDom.addEventListener("input", () => this.resetInputTimer());
      const closeBtn = this.chatWindow.querySelector(".close-btn");
      const clearBtn = this.chatWindow.querySelector(".clear-btn");
      const sendBtn = this.chatWindow.querySelector(".send-btn");
      closeBtn.addEventListener("click", () => this.closeChatWindow());
      clearBtn.addEventListener("click", () => this.clearChatHistory());
      sendBtn.addEventListener("click", () => this.sendMessage());
      this.inputDom.addEventListener("keydown", (e) => {
        if (e.key === "Enter")
          this.sendMessage();
      });
    },
    // ========== 对话框交互逻辑（优化：手动打开时才显示初始问候） ==========
    toggleChatWindow() {
      this.showChatWindow = !this.showChatWindow;
      if (this.showChatWindow) {
        this.chatWindow.style.display = "flex";
        setTimeout(() => {
          this.chatWindow.classList.add("chat-window-show");
        }, 10);
        if (this.messages.length === 0 && !this.isRecommendLoading) {
          this.messages.push({
            sender: "assistant",
            content: "您好，请问您今天有什么想吃的吗？",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          this.renderMessages();
        }
        this.inputDom.focus();
        this.scrollToBottom();
      } else {
        this.chatWindow.classList.remove("chat-window-show");
        setTimeout(() => {
          this.chatWindow.style.display = "none";
        }, 300);
        this.inputDom.value = "";
      }
    },
    closeChatWindow() {
      this.showChatWindow = false;
      this.chatWindow.classList.remove("chat-window-show");
      setTimeout(() => {
        this.chatWindow.style.display = "none";
      }, 300);
      this.inputDom.value = "";
    },
    async clearChatHistory() {
      if (confirm("确定清空聊天记录吗？")) {
        this.messages = [];
        await this.renderMessages();
        this.saveHistoryData();
      }
    },
    async sendMessage() {
      var _a;
      const content = this.inputDom.value.trim();
      if (!content)
        return;
      this.messages.push({ sender: "user", content, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
      this.inputDom.value = "";
      await this.renderMessages();
      this.scrollToBottom();
      this.isUserQueryLoading = true;
      this.renderLoadingMessage(true);
      const requestData = {
        user_query: content,
        user_purchase_history: "购买了30次烧烤",
        user_action: this.userAction || "未进行任何操作",
        weather_info: "上海晴25℃"
      };
      common_vendor.index.__f__("log", "at App.vue:394", "【App.vue】用户发送消息请求参数：", requestData);
      try {
        const res = await common_vendor.index.request({
          url: this.recommendApiUrl,
          method: "POST",
          header: { "Content-Type": "application/json" },
          data: requestData
        });
        this.isUserQueryLoading = false;
        this.removeLoadingMessage();
        const replyContent = res.statusCode === 200 && ((_a = res.data) == null ? void 0 : _a.response) ? res.data.response : "抱歉，暂时没有合适的推荐~";
        this.messages.push({ sender: "assistant", content: replyContent, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
        await this.renderMessages();
        this.scrollToBottom();
        this.saveHistoryData();
      } catch (err) {
        this.isUserQueryLoading = false;
        this.removeLoadingMessage();
        common_vendor.index.__f__("error", "at App.vue:421", "推荐请求失败：", err);
        this.messages.push({
          sender: "assistant",
          content: "推荐请求失败，请稍后重试",
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        });
        await this.renderMessages();
        this.scrollToBottom();
        this.saveHistoryData();
      }
      this.resetInputTimer();
    },
    // ========== 主动推荐接口请求（优化：结束后添加初始问候） ==========
    sendActiveRecommendRequest() {
      const requestData = {
        user_query: "",
        user_purchase_history: "购买了30次烧烤",
        user_action: this.userAction || "未进行任何操作",
        weather_info: "上海晴25℃"
      };
      common_vendor.index.__f__("log", "at App.vue:443", "【App.vue】主动推荐请求参数：", requestData);
      common_vendor.index.request({
        url: this.recommendApiUrl,
        method: "POST",
        header: { "Content-Type": "application/json" },
        data: requestData,
        success: async (res) => {
          var _a;
          common_vendor.index.__f__("log", "at App.vue:451", "【App.vue】主动推荐响应：", res.data);
          this.isRecommendLoading = false;
          this.removeLoadingMessage();
          let replyContent = "抱歉，暂时没有合适的推荐~";
          if (res.statusCode === 200 && ((_a = res.data) == null ? void 0 : _a.response)) {
            replyContent = res.data.response;
          }
          this.messages.push({
            sender: "assistant",
            content: replyContent,
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          this.messages.push({
            sender: "assistant",
            content: "您好，请问您今天有什么想吃的吗？",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          await this.renderMessages();
          this.scrollToBottom();
          this.saveHistoryData();
        },
        fail: async (err) => {
          common_vendor.index.__f__("error", "at App.vue:482", "主动推荐请求失败：", err);
          this.isRecommendLoading = false;
          this.removeLoadingMessage();
          this.messages.push({
            sender: "assistant",
            content: "推荐请求失败，请稍后重试",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          this.messages.push({
            sender: "assistant",
            content: "您好，请问您今天有什么想吃的吗？",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          await this.renderMessages();
          this.scrollToBottom();
          this.saveHistoryData();
        }
      });
    },
    // ========== 消息渲染逻辑（保留动画） ==========
    async renderMessages() {
      const contentDom = this.chatWindow.querySelector(".chat-content");
      contentDom.innerHTML = "";
      for (const msg of this.messages) {
        const msgItem = document.createElement("div");
        const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        if (msg.sender === "user") {
          msgItem.style.cssText = "display:flex; justify-content:flex-end; margin-bottom:15px;";
          msgItem.innerHTML = `
            <div style="max-width:80%;">
              <div style="background:#1989fa; color:#fff; padding:10px 15px; border-radius:15px; border-bottom-right-radius:5px;">
                <div>${msg.content}</div>
                <div style="font-size:10px; opacity:0.7; margin-top:5px; text-align:right;">${time}</div>
              </div>
            </div>
            <div style="width:40px; height:40px; border-radius:50%; background:#f0f0f0; margin-left:10px; display:flex; align-items:center; justify-content:center;">👤</div>
          `;
        } else {
          msgItem.style.cssText = "display:flex; justify-content:flex-start; margin-bottom:15px;";
          const storeList = this.parseRecommendContent(msg.content);
          if (!storeList) {
            msgItem.innerHTML = `
              <div style="width:40px; height:40px; border-radius:50%; background:#f0f0f0; margin-right:10px; overflow:hidden;">
                <img src="/static/food/jm.png" style="width:100%; height:100%; object-fit:cover;" />
              </div>
              <div style="max-width:80%;">
                <div style="background:#fff; border:1px solid #e0e0e0; padding:10px 15px; border-radius:15px; border-bottom-left-radius:5px;">
                  <div>${msg.content}</div>
                  <div style="font-size:10px; opacity:0.7; margin-top:5px;">${time}</div>
                </div>
              </div>
            `;
          } else {
            const storeListWithData = await Promise.all(
              storeList.map(async (store) => {
                const avatar = await this.getStoreAvatar(store.name);
                const storeId = await this.getStoreIdByName(store.name);
                let goodsImage = null;
                if (storeId)
                  goodsImage = await this.getGoodsImageByStoreId(storeId);
                return { ...store, avatar, storeId, goodsImage };
              })
            );
            let storeCardsHtml = "";
            storeListWithData.forEach((store, index) => {
              const defaultAvatar = "https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png";
              const goodsImageUrl = store.goodsImage || this.defaultGoodsImg;
              const avatarUrl = store.avatar || defaultAvatar;
              const cartKey = `${store.name}-${store.goods}`;
              const delay = index * 0.1 + "s";
              storeCardsHtml += `
                <div class="store-card" style="background:#fff; border:1px solid #eee; border-radius:8px; padding:12px; margin-bottom:10px; box-shadow:0 2px 4px rgba(0,0,0,0.05);
                  opacity:0; transform:translateY(10px); transition:opacity 0.3s ease ${delay}, transform 0.3s ease ${delay};">
                  <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                    <img src="${avatarUrl}" style="width:40px; height:40px; border-radius:4px; object-fit:cover;" onerror="this.src='${defaultAvatar}';" />
                    <div style="font-size:15px; font-weight:600; color:#333;">${store.name}</div>
                  </div>
                  <div style="font-size:14px; color:#666; margin-bottom:8px;">
                    <span style="color:#999;">推荐菜品：</span>${store.goods || "暂无菜品"}
                  </div>
                  <div style="margin-bottom:10px; text-align:center;">
                    <img src="${goodsImageUrl}" style="width:100%; max-width:200px; height:auto; border-radius:6px; object-fit:cover;" onerror="this.src='${this.defaultGoodsImg}';" />
                  </div>
                  <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:12px;">
                    <div style="font-size:13px; color:#666;">
                      <span style="color:#999; margin-right:4px;">🚚 配送：</span>${store.delivery || "暂无配送信息"}
                    </div>
                    <div style="font-size:13px; color:#ff7a45;">
                      <span style="color:#ff7a45; margin-right:4px;">🎁 优惠：</span>${store.discount || "暂无优惠"}
                    </div>
                  </div>
                  <button style="width:100%; background:#1677ff; color:#fff; border:none; border-radius:6px; padding:8px 0; font-size:14px; cursor:pointer; transition:background 0.2s;"
                          onclick="this.innerText='已加入'; this.style.background='#69b1ff'; uni.$emit('userAction', {type: 'addCart', content: '${cartKey}'})">
                    加入购物车
                  </button>
                </div>
              `;
            });
            msgItem.innerHTML = `
              <div style="width:40px; height:40px; border-radius:50%; background:#f0f0f0; margin-right:10px; overflow:hidden;">
                <img src="/static/food/jm.png" style="width:100%; height:100%; object-fit:cover;" />
              </div>
              <div style="max-width:80%;">
                <div style="background:#fff; border:1px solid #e0e0e0; padding:12px 15px; border-radius:15px; border-bottom-left-radius:5px;">
                  <div style="margin-bottom:8px; font-size:14px;">为您推荐：</div>
                  <div class="store-cards-container">${storeCardsHtml}</div>
                  <div style="font-size:10px; opacity:0.7; margin-top:8px;">${time}</div>
                </div>
              </div>
            `;
          }
        }
        contentDom.appendChild(msgItem);
        setTimeout(() => {
          const storeCards = contentDom.querySelectorAll(".store-card");
          storeCards.forEach((card) => {
            card.style.opacity = "1";
            card.style.transform = "translateY(0)";
          });
        }, 50);
      }
    },
    scrollToBottom() {
      const contentDom = this.chatWindow.querySelector(".chat-content");
      contentDom.scrollTop = contentDom.scrollHeight;
    },
    // ========== 悬浮按钮拖拽逻辑（保留） ==========
    startDrag(e) {
      this.isDragging = true;
      const touch = e.touches ? e.touches[0] : e;
      this.startX = touch.clientX;
      this.startY = touch.clientY;
      e.preventDefault();
    },
    drag(e) {
      if (!this.isDragging)
        return;
      const touch = e.touches ? e.touches[0] : e;
      const deltaX = touch.clientX - this.startX;
      const deltaY = touch.clientY - this.startY;
      const rect = this.floatBtn.getBoundingClientRect();
      const winWidth = window.innerWidth;
      const winHeight = window.innerHeight;
      const finalLeft = Math.max(0, Math.min(rect.left + deltaX, winWidth - 60));
      const finalTop = Math.max(0, Math.min(rect.top + deltaY, winHeight - 60));
      this.floatBtn.style.left = `${finalLeft}px`;
      this.floatBtn.style.top = `${finalTop}px`;
      this.floatBtn.style.right = "auto";
      this.floatBtn.style.bottom = "auto";
      this.startX = touch.clientX;
      this.startY = touch.clientY;
      e.preventDefault();
    },
    endDrag() {
      this.isDragging = false;
    },
    // ========== 聊天记录缓存（优化：初始为空） ==========
    loadHistoryData() {
      const history = localStorage.getItem("chatFloatMessages");
      if (history) {
        try {
          this.messages = JSON.parse(history);
        } catch (e) {
          this.messages = [];
        }
      } else {
        this.messages = [];
      }
    },
    saveHistoryData() {
      localStorage.setItem("chatFloatMessages", JSON.stringify(this.messages));
    }
  }
};
if (!Array) {
  const _component_router_view = common_vendor.resolveComponent("router-view");
  _component_router_view();
}
function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  return {};
}
const App = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["render", _sfc_render]]);
function createApp() {
  const app = common_vendor.createSSRApp(App);
  return {
    app
  };
}
createApp().app.mount("#app");
exports.createApp = createApp;
//# sourceMappingURL=../.sourcemap/mp-weixin/app.js.map
