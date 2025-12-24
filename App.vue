<template>
  <div id="app">
    <router-view></router-view>
  </div>
</template>

<script>
export default {
  async mounted() {
    console.log('App 挂载完成');

    // 1. 监听首页推送的用户操作
    uni.$on('updateUserAction', (actionStr) => {
      this.userAction = actionStr;
      console.log('【App.vue】收到首页操作(updateUserAction)：', this.userAction);
      this.resetInputTimer();
    });
    uni.$on('userActionUpdate', (actionStr) => {
      this.userAction = actionStr;
      console.log('【App.vue】收到首页操作(userActionUpdate)：', this.userAction);
      this.resetInputTimer();
    });

    // 2. 初始化悬浮助手+启动定时器
    await this.initChatFloat();
    this.resetInputTimer();
  },
  onLaunch() {
    console.log('App 启动成功');
  },
  beforeDestroy() {
    // 清除所有定时器+事件监听+移除DOM，避免内存泄漏
    if (this.inputTimer) clearTimeout(this.inputTimer);
    uni.$off('updateUserAction');
    uni.$off('userActionUpdate');
    this.inputDom?.removeEventListener('input', this.resetInputTimer.bind(this));
    
    // 移除动态创建的DOM（仅保留悬浮按钮和对话框）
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
      isRecommendLoading: false, // 主动推荐加载状态
      isUserQueryLoading: false, // 新增：用户输入查询加载状态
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
      userAction: '',
      // 缓存数据（避免重复请求）
      storeCache: {},
      storeIdCache: {},
      goodsImageCache: {},
      // 接口配置
      defaultGoodsImg: 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png',
      goodsApiUrl: 'http://localhost:8082/api/goods/listByStore',
      recommendApiUrl: 'http://localhost:8000/api/recommend',
      // 定时器
      inputTimer: null
    };
  },
  methods: {
    // ========== 5秒无操作定时器逻辑 ==========
    resetInputTimer() {
      if (this.inputTimer) clearTimeout(this.inputTimer);
      this.inputTimer = setTimeout(() => {
        this.triggerActiveRecommend();
      }, 5000);
    },

    // 核心改造：触发主动推荐后打开对话框，隐藏初始问候
    triggerActiveRecommend() {
      if (!this.showChatWindow && !this.isRecommendLoading) {
        console.log('【App.vue】5秒无操作，触发主动推荐并打开对话框');
        // 1. 标记加载状态
        this.isRecommendLoading = true;
        // 2. 自动打开对话框（触发动画）
        this.showChatWindow = true;
        this.chatWindow.style.display = 'flex';
        // 延迟添加动画类，确保过渡生效
        setTimeout(() => {
          this.chatWindow.classList.add('chat-window-show');
        }, 10);
        this.inputDom.focus();
        
        // 3. 渲染加载提示并调用主动推荐接口
        this.renderLoadingMessage();
        this.sendActiveRecommendRequest();
      } else {
        console.log('【App.vue】对话框已打开/加载中，跳过主动推荐');
      }
    },

    // 渲染加载提示消息（临时DOM，非messages数据）
    renderLoadingMessage(isUserQuery = false) {
      const contentDom = this.chatWindow.querySelector('.chat-content');
      // 创建加载消息元素
      const loadingMsg = document.createElement('div');
      loadingMsg.className = `message message-assistant loading-message ${isUserQuery ? 'user-query-loading' : ''}`;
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
              <div style="font-size:14px; color:#666; margin-top:8px;">${isUserQuery ? '正在为您查找美味...' : '正在为您推荐美味...'}</div>
            </div>
          </div>
        </div>
      `;
      // 添加到内容区并滚动到底部
      contentDom.appendChild(loadingMsg);
      this.scrollToBottom();
    },

    // 移除加载提示消息
    removeLoadingMessage() {
      const contentDom = this.chatWindow.querySelector('.chat-content');
      const loadingMsg = contentDom.querySelector('.loading-message');
      if (loadingMsg) loadingMsg.remove();
    },

    // ========== 核心：修复推荐数据解析逻辑（关键修改） ==========
    parseRecommendContent(content) {
      if (!content) return null;
      const storeList = [];
      
      // 修复：用正则匹配多个“[商家名] - ...”的条目（适配后端同行情景）
      // 正则规则：匹配“任意非空字符 - ”开头，直到下一个“ 任意非空字符 - ”或结尾
      const storeRegex = /(\S+ - .*?)(?= \S+ - |$)/g;
      const storeLines = content.match(storeRegex) || []; // 拆分出多个商家条目
      
      storeLines.forEach(line => {
        const trimmedLine = line.trim();
        if (!trimmedLine) return;
        
        // 拆分「商家名 - 详情」
        const [storeNamePart, detailPart] = trimmedLine.split(' - ');
        if (!storeNamePart || !detailPart) return;
        const storeName = storeNamePart.trim();
        
        // 适配后端格式：提取菜品/配送/优惠（优化正则匹配规则）
        const goodsMatch = detailPart.match(/推荐商品：(.+?) \| /);
        const goods = goodsMatch ? goodsMatch[1] : '暂无菜品';
        
        const deliveryMatch = detailPart.match(/配送：(.+?) \| /);
        const delivery = deliveryMatch ? `配送${deliveryMatch[1]}` : '暂无配送信息';
        
        const discountMatch = detailPart.match(/优惠：(.+)$/);
        const discount = discountMatch ? `优惠${discountMatch[1]}` : '暂无优惠';
        
        storeList.push({ name: storeName, goods, delivery, discount });
      });
      return storeList.length > 0 ? storeList : null;
    },

    // ========== 商家/菜品资源获取（带缓存+异常处理，保留） ==========
    async getStoreIdByName(storeName) {
      if (this.storeIdCache[storeName]) return this.storeIdCache[storeName];
      try {
        const res = await uni.request({
          url: 'http://localhost:8082/api/store/getByName',
          method: 'POST',
          header: { 'Content-Type': 'application/x-www-form-urlencoded' },
          data: { name: storeName }
        });
        if (res.statusCode === 200 && res.data?.code === 200 && res.data?.data?.id) {
          const storeId = res.data.data.id;
          this.storeIdCache[storeName] = storeId;
          return storeId;
        }
        console.warn(`商家【${storeName}】无有效ID`);
        return null;
      } catch (err) {
        console.error(`获取商家【${storeName}】ID失败：`, err);
        return null;
      }
    },

    async getGoodsImageByStoreId(storeId) {
      if (!storeId || isNaN(storeId)) {
        console.warn(`商家ID【${storeId}】无效`);
        return null;
      }
      if (this.goodsImageCache[storeId]) return this.goodsImageCache[storeId];
      try {
        const res = await uni.request({
          url: this.goodsApiUrl,
          method: 'POST',
          header: { 'Content-Type': 'application/json' },
          data: { storeId: storeId, pageNum: 1, pageSize: 1 }
        });
        if (res.statusCode === 200 && res.data?.code === 200 && res.data?.data?.records?.length > 0) {
          const goodsImage = res.data.data.records[0].mainPic;
          this.goodsImageCache[storeId] = goodsImage;
          return goodsImage;
        }
        console.warn(`商家ID【${storeId}】无菜品数据`);
        return null;
      } catch (err) {
        console.error(`获取菜品图片失败：`, err);
        return null;
      }
    },

    async getStoreAvatar(storeName) {
      if (this.storeCache[storeName]) return this.storeCache[storeName];
      try {
        const res = await uni.request({
          url: 'http://localhost:8082/api/store/getByName',
          method: 'POST',
          header: { 'Content-Type': 'application/x-www-form-urlencoded' },
          data: { name: storeName }
        });
        if (res.statusCode === 200 && res.data?.code === 200 && res.data?.data) {
          this.storeCache[storeName] = res.data.data.avatar;
          return res.data.data.avatar;
        }
        return null;
      } catch (err) {
        console.error(`获取商家【${storeName}】头像失败：`, err);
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
      this.floatBtn = document.createElement('div');
      this.floatBtn.className = 'float-btn';
      this.floatBtn.innerHTML = '<img src="/static/food/jm.png" style="width:50px;height:50px;border-radius:50%;" />';
      Object.assign(this.floatBtn.style, {
        position: 'fixed', right: '30px', bottom: '30px',
        width: '60px', height: '60px', background: '#fff',
        borderRadius: '50%', zIndex: '9999998',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 20px rgba(0,0,0,0.15)', cursor: 'pointer'
      });
      // 绑定事件
      this.floatBtn.addEventListener('click', () => this.toggleChatWindow());
      this.floatBtn.addEventListener('touchstart', (e) => this.startDrag(e));
      this.floatBtn.addEventListener('touchmove', (e) => this.drag(e));
      this.floatBtn.addEventListener('touchend', (e) => this.endDrag(e));
      this.floatBtn.addEventListener('mousedown', (e) => this.startDrag(e));
      this.floatBtn.addEventListener('mousemove', (e) => this.drag(e));
      this.floatBtn.addEventListener('mouseup', (e) => this.endDrag(e));
      document.body.appendChild(this.floatBtn);
    },

    createChatWindow() {
      this.chatWindow = document.createElement('div');
      this.chatWindow.className = 'chat-window';
      // 初始样式（隐藏+动画初始状态）
      Object.assign(this.chatWindow.style, {
        position: 'fixed', right: '100px', bottom: '30px',
        width: '480px', height: '500px', background: '#fff',
        borderRadius: '10px', boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
        zIndex: '9999997', display: 'none', flexDirection: 'column',
        overflow: 'hidden',
        opacity: '0',
        transform: 'translateY(20px)',
        transition: 'opacity 0.3s ease, transform 0.3s ease'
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
      
      // 绑定输入框事件
      this.inputDom = this.chatWindow.querySelector('.chat-input');
      this.inputDom.addEventListener('input', () => this.resetInputTimer());
      
      // 绑定按钮事件
      const closeBtn = this.chatWindow.querySelector('.close-btn');
      const clearBtn = this.chatWindow.querySelector('.clear-btn');
      const sendBtn = this.chatWindow.querySelector('.send-btn');
      closeBtn.addEventListener('click', () => this.closeChatWindow());
      clearBtn.addEventListener('click', () => this.clearChatHistory());
      sendBtn.addEventListener('click', () => this.sendMessage());
      this.inputDom.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.sendMessage();
      });
    },

    // ========== 对话框交互逻辑（优化：手动打开时才显示初始问候） ==========
    toggleChatWindow() {
      this.showChatWindow = !this.showChatWindow;
      if (this.showChatWindow) {
        this.chatWindow.style.display = 'flex';
        // 触发显示动画
        setTimeout(() => {
          this.chatWindow.classList.add('chat-window-show');
        }, 10);
        
        // 仅当「非主动推荐加载中」且「无消息」时，添加初始问候
        if (this.messages.length === 0 && !this.isRecommendLoading) {
          this.messages.push({
            sender: 'assistant',
            content: '您好，请问您今天有什么想吃的吗？',
            timestamp: new Date().toISOString()
          });
          this.renderMessages();
        }
        
        this.inputDom.focus();
        this.scrollToBottom();
      } else {
        // 触发隐藏动画
        this.chatWindow.classList.remove('chat-window-show');
        // 动画结束后隐藏
        setTimeout(() => {
          this.chatWindow.style.display = 'none';
        }, 300);
        this.inputDom.value = '';
      }
    },

    closeChatWindow() {
      this.showChatWindow = false;
      // 触发隐藏动画
      this.chatWindow.classList.remove('chat-window-show');
      setTimeout(() => {
        this.chatWindow.style.display = 'none';
      }, 300);
      this.inputDom.value = '';
    },

    async clearChatHistory() {
      if (confirm('确定清空聊天记录吗？')) {
        this.messages = [];
        await this.renderMessages();
        this.saveHistoryData();
      }
    },

    async sendMessage() {
      const content = this.inputDom.value.trim();
      if (!content) return;

      // 添加用户消息
      this.messages.push({ sender: 'user', content, timestamp: new Date().toISOString() });
      this.inputDom.value = '';
      await this.renderMessages();
      this.scrollToBottom();

      // ========== 新增：用户输入回答的加载动画 ==========
      this.isUserQueryLoading = true;
      this.renderLoadingMessage(true); // 标记为用户查询的加载动画

      // 调用推荐接口
      const requestData = {
        user_query: content,
        user_purchase_history: "购买了30次烧烤",
        user_action: this.userAction || '未进行任何操作',
        weather_info: "上海晴25℃"
      };
      console.log('【App.vue】用户发送消息请求参数：', requestData);

      try {
        const res = await uni.request({
          url: this.recommendApiUrl,
          method: 'POST',
          header: { 'Content-Type': 'application/json' },
          data: requestData
        });

        // ========== 新增：请求完成后移除加载动画 ==========
        this.isUserQueryLoading = false;
        this.removeLoadingMessage();

        const replyContent = res.statusCode === 200 && res.data?.response 
          ? res.data.response 
          : "抱歉，暂时没有合适的推荐~";
        this.messages.push({ sender: 'assistant', content: replyContent, timestamp: new Date().toISOString() });
        
        await this.renderMessages();
        this.scrollToBottom();
        this.saveHistoryData();
      } catch (err) {
        // ========== 新增：请求失败也移除加载动画 ==========
        this.isUserQueryLoading = false;
        this.removeLoadingMessage();
        
        console.error('推荐请求失败：', err);
        this.messages.push({
          sender: 'assistant',
          content: "推荐请求失败，请稍后重试",
          timestamp: new Date().toISOString()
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
        user_action: this.userAction || '未进行任何操作',
        weather_info: "上海晴25℃"
      };
      console.log('【App.vue】主动推荐请求参数：', requestData);

      uni.request({
        url: this.recommendApiUrl,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: requestData,
        success: async (res) => {
          console.log('【App.vue】主动推荐响应：', res.data);
          // 结束加载状态
          this.isRecommendLoading = false;
          // 移除加载提示
          this.removeLoadingMessage();
          
          let replyContent = "抱歉，暂时没有合适的推荐~";
          if (res.statusCode === 200 && res.data?.response) {
            replyContent = res.data.response;
          }

          // 添加推荐消息到列表
          this.messages.push({
            sender: 'assistant',
            content: replyContent,
            timestamp: new Date().toISOString()
          });

          // 主动推荐结束后，补充初始问候
          this.messages.push({
            sender: 'assistant',
            content: '您好，请问您今天有什么想吃的吗？',
            timestamp: new Date().toISOString()
          });
          
          // 重新渲染消息并滚动到底部
          await this.renderMessages();
          this.scrollToBottom();
          this.saveHistoryData();
        },
        fail: async (err) => {
          console.error('主动推荐请求失败：', err);
          // 结束加载状态
          this.isRecommendLoading = false;
          // 移除加载提示
          this.removeLoadingMessage();
          
          // 添加失败提示消息
          this.messages.push({
            sender: 'assistant',
            content: "推荐请求失败，请稍后重试",
            timestamp: new Date().toISOString()
          });

          // 主动推荐结束后，补充初始问候
          this.messages.push({
            sender: 'assistant',
            content: '您好，请问您今天有什么想吃的吗？',
            timestamp: new Date().toISOString()
          });
          
          await this.renderMessages();
          this.scrollToBottom();
          this.saveHistoryData();
        }
      });
    },

    // ========== 消息渲染逻辑（保留动画） ==========
    async renderMessages() {
      const contentDom = this.chatWindow.querySelector('.chat-content');
      contentDom.innerHTML = '';
      
      for (const msg of this.messages) {
        const msgItem = document.createElement('div');
        const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        if (msg.sender === 'user') {
          // 渲染用户消息
          msgItem.style.cssText = 'display:flex; justify-content:flex-end; margin-bottom:15px;';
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
          // 渲染助手消息（主动推荐/用户提问回复共用）
          msgItem.style.cssText = 'display:flex; justify-content:flex-start; margin-bottom:15px;';
          const storeList = this.parseRecommendContent(msg.content);
          
          if (!storeList) {
            // 无推荐数据时渲染纯文本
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
            // 有推荐数据时渲染卡片（添加动画）
            const storeListWithData = await Promise.all(
              storeList.map(async (store) => {
                const avatar = await this.getStoreAvatar(store.name);
                const storeId = await this.getStoreIdByName(store.name);
                let goodsImage = null;
                if (storeId) goodsImage = await this.getGoodsImageByStoreId(storeId);
                return { ...store, avatar, storeId, goodsImage };
              })
            );
            
            let storeCardsHtml = '';
            storeListWithData.forEach((store, index) => {
              const defaultAvatar = 'https://qiniu-web-assets.dcloud.net.cn/uniapp/images/logo.png';
              const goodsImageUrl = store.goodsImage || this.defaultGoodsImg;
              const avatarUrl = store.avatar || defaultAvatar;
              const cartKey = `${store.name}-${store.goods}`;
              
              // 卡片添加动画延迟，逐个显示
              const delay = index * 0.1 + 's';
              storeCardsHtml += `
                <div class="store-card" style="background:#fff; border:1px solid #eee; border-radius:8px; padding:12px; margin-bottom:10px; box-shadow:0 2px 4px rgba(0,0,0,0.05);
                  opacity:0; transform:translateY(10px); transition:opacity 0.3s ease ${delay}, transform 0.3s ease ${delay};">
                  <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                    <img src="${avatarUrl}" style="width:40px; height:40px; border-radius:4px; object-fit:cover;" onerror="this.src='${defaultAvatar}';" />
                    <div style="font-size:15px; font-weight:600; color:#333;">${store.name}</div>
                  </div>
                  <div style="font-size:14px; color:#666; margin-bottom:8px;">
                    <span style="color:#999;">推荐菜品：</span>${store.goods || '暂无菜品'}
                  </div>
                  <div style="margin-bottom:10px; text-align:center;">
                    <img src="${goodsImageUrl}" style="width:100%; max-width:200px; height:auto; border-radius:6px; object-fit:cover;" onerror="this.src='${this.defaultGoodsImg}';" />
                  </div>
                  <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:12px;">
                    <div style="font-size:13px; color:#666;">
                      <span style="color:#999; margin-right:4px;">🚚 配送：</span>${store.delivery || '暂无配送信息'}
                    </div>
                    <div style="font-size:13px; color:#ff7a45;">
                      <span style="color:#ff7a45; margin-right:4px;">🎁 优惠：</span>${store.discount || '暂无优惠'}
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
        
        // 渲染完成后触发卡片动画
        setTimeout(() => {
          const storeCards = contentDom.querySelectorAll('.store-card');
          storeCards.forEach(card => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          });
        }, 50);
      }
    },

    scrollToBottom() {
      const contentDom = this.chatWindow.querySelector('.chat-content');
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
      if (!this.isDragging) return;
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
      this.floatBtn.style.right = 'auto';
      this.floatBtn.style.bottom = 'auto';
      this.startX = touch.clientX;
      this.startY = touch.clientY;
      e.preventDefault();
    },
    endDrag() {
      this.isDragging = false;
    },

    // ========== 聊天记录缓存（优化：初始为空） ==========
    loadHistoryData() {
      const history = localStorage.getItem('chatFloatMessages');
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
      localStorage.setItem('chatFloatMessages', JSON.stringify(this.messages));
    }
  }
};
</script>

<style>
#app {
  min-height: 100vh;
  background-color: #f8f8f8;
  overflow: visible !important; /* 避免内容被裁剪 */
}

/* 悬浮按钮样式（强制优先级） */
.float-btn {
  position: fixed !important;
  z-index: 9999998 !important;
  transition: transform 0.2s ease !important;
}
.float-btn:hover {
  transform: scale(1.05) !important;
}

/* 对话框样式（强制优先级）+ 动画 */
.chat-window {
  position: fixed !important;
  z-index: 9999997 !important;
}
/* 对话框显示动画 */
.chat-window-show {
  opacity: 1 !important;
  transform: translateY(0) !important;
}

/* 加载动画样式 */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.loading-dots {
  display: flex;
  gap: 4px;
}
.loading-dots span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #1989fa;
  animation: loading-bounce 1.4s infinite ease-in-out both;
}
.loading-dots span:nth-child(1) {
  animation-delay: -0.32s;
}
.loading-dots span:nth-child(2) {
  animation-delay: -0.16s;
}
@keyframes loading-bounce {
  0%, 80%, 100% {
    transform: scale(0);
  }
  40% {
    transform: scale(1);
  }
}

/* 商家卡片动画（增强） */
.store-cards-container {
  overflow: hidden;
}
.store-card {
  will-change: opacity, transform;
}
</style>