// ============================
// State Management
// ============================
const State = {
  currentUser: null,
  sessionId: null,
  currentTab: 'dashboard',
  chatPartnerId: null,
  pumpsCache: [],
  customersCache: [],
};

// ============================
// API Helper
// ============================
const API = {
  async request(method, url, data) {
    const config = {
      method,
      url,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    if (State.sessionId) {
      config.headers['X-Session-Id'] = State.sessionId;
    }
    if (data) config.data = data;
    try {
      const res = await axios(config);
      return res.data;
    } catch (err) {
      if (err.response && err.response.data) return err.response.data;
      return { success: false, message: 'خطأ في الاتصال بالخادم' };
    }
  },
  get(url) { return this.request('GET', url); },
  post(url, data) { return this.request('POST', url, data); },
  put(url, data) { return this.request('PUT', url, data); },
  delete(url) { return this.request('DELETE', url); },
};

// ============================
// Helpers
// ============================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer') || createToastContainer();
  const icons = { success: 'check-circle', error: 'times-circle', info: 'info-circle', warning: 'exclamation-triangle' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<i class="fas fa-${icons[type]}"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function createToastContainer() {
  const c = document.createElement('div');
  c.id = 'toastContainer';
  c.className = 'fixed bottom-6 left-6 z-50 space-y-3';
  document.body.appendChild(c);
  return c;
}

function escapeHtml(text) {
  if (text == null) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function formatDate(d) {
  if (!d) return '-';
  try {
    return dayjs(d).format('YYYY/MM/DD');
  } catch { return d; }
}

function formatDateTime(d) {
  if (!d) return '-';
  try {
    return dayjs(d).format('YYYY/MM/DD HH:mm');
  } catch { return d; }
}

function formatMoney(n) {
  return (Number(n) || 0).toLocaleString() + ' د.ج';
}

function getStatusBadge(status, paymentStatus) {
  const map = {
    unrepaired: { cls: 'status-unrepaired', icon: 'clock', text: 'غير مصلحة' },
    in_progress: { cls: 'status-in_progress', icon: 'wrench', text: 'قيد التصليح' },
    ready: { cls: 'status-ready', icon: 'check-circle', text: 'جاهزة' },
    delivered: { cls: 'status-delivered', icon: 'truck', text: paymentStatus === 'paid' ? 'مسلّمة - مدفوع' : 'مسلّمة - دين' },
  };
  const s = map[status] || map.unrepaired;
  return `<span class="status-badge ${s.cls}"><i class="fas fa-${s.icon}"></i>${s.text}</span>`;
}

function showModal(html) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'currentModal';
  overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };
  overlay.innerHTML = html;
  document.body.appendChild(overlay);
}

function closeModal() {
  const m = document.getElementById('currentModal');
  if (m) m.remove();
}

function showLoading() {
  document.getElementById('mainContent').innerHTML = '<div class="flex justify-center items-center py-20"><div class="spinner"></div></div>';
}

// ============================
// Authentication
// ============================
function renderLogin() {
  document.getElementById('app').innerHTML = `
    <div class="min-h-screen flex items-center justify-center p-4">
      <div class="card p-8 w-full max-w-md">
        <div class="text-center mb-8">
          <div class="inline-flex items-center justify-center w-28 h-28 rounded-2xl overflow-hidden mb-4 shadow-lg">
            <img src="/static/logo.png" alt="ورشة شويخ" class="w-full h-full object-cover" />
          </div>
          <h1 class="text-3xl font-bold text-white mb-2">ورشة شويخ</h1>
          <p class="text-gray-400">نظام إدارة تصليح المحركات</p>
        </div>

        <div class="grid grid-cols-2 gap-2 mb-6">
          <button onclick="switchAuthTab('login')" id="tabLogin" class="py-2 rounded-lg bg-blue-500/20 text-blue-400 font-medium">
            <i class="fas fa-sign-in-alt ml-2"></i>تسجيل الدخول
          </button>
          <button onclick="switchAuthTab('register')" id="tabRegister" class="py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium">
            <i class="fas fa-user-plus ml-2"></i>حساب زبون جديد
          </button>
        </div>

        <div id="authForms"></div>
      </div>
    </div>
  `;
  switchAuthTab('login');
}

function switchAuthTab(tab) {
  const tabLogin = document.getElementById('tabLogin');
  const tabRegister = document.getElementById('tabRegister');
  if (tab === 'login') {
    tabLogin.className = 'py-2 rounded-lg bg-blue-500/20 text-blue-400 font-medium';
    tabRegister.className = 'py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium';
    renderLoginForm();
  } else {
    tabRegister.className = 'py-2 rounded-lg bg-blue-500/20 text-blue-400 font-medium';
    tabLogin.className = 'py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium';
    renderRegisterForm();
  }
}

function renderLoginForm() {
  document.getElementById('authForms').innerHTML = `
    <form onsubmit="handleLogin(event)" class="space-y-4">
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-2">رقم الهاتف أو اسم المستخدم</label>
        <input type="text" id="loginUsername" class="w-full px-4 py-3 rounded-lg" placeholder="07XXXXXXXXX أو اسم المستخدم" required autocomplete="username">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-2">كلمة المرور</label>
        <input type="password" id="loginPassword" class="w-full px-4 py-3 rounded-lg" placeholder="••••••••" required autocomplete="current-password">
      </div>
      <button type="submit" class="btn-primary w-full py-3 rounded-lg font-semibold text-white">
        <i class="fas fa-sign-in-alt ml-2"></i>تسجيل الدخول
      </button>
    </form>
  `;
}

function renderRegisterForm() {
  // التسجيل خاص بالزبائن فقط - الفني/المدير لا يستطيع إنشاء حساب من هنا
  document.getElementById('authForms').innerHTML = `
    <div class="mb-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-center">
      <i class="fas fa-user text-blue-400 text-xl mb-1"></i>
      <p class="text-sm text-blue-300">إنشاء حساب زبون جديد</p>
      <p class="text-xs text-gray-400 mt-1">حسابات الفنيين تُنشأ من قِبل المدير فقط</p>
    </div>
    <form onsubmit="handleRegister(event)" class="space-y-3">
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1">الاسم الكامل *</label>
        <input type="text" id="regFullName" class="w-full px-4 py-2 rounded-lg" required autocomplete="name">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1">رقم الهاتف *</label>
        <input type="tel" id="regPhone" class="w-full px-4 py-2 rounded-lg" placeholder="07XXXXXXXXX" required autocomplete="tel">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1">اسم المستخدم *</label>
        <input type="text" id="regUsername" class="w-full px-4 py-2 rounded-lg" required autocomplete="username">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1">كلمة المرور *</label>
        <input type="password" id="regPassword" class="w-full px-4 py-2 rounded-lg" required autocomplete="new-password">
      </div>
      <button type="submit" class="btn-success w-full py-3 rounded-lg font-semibold text-white">
        <i class="fas fa-user-plus ml-2"></i>إنشاء حساب زبون
      </button>
    </form>
  `;
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  // إرسال بدون user_type - الباك إيند سيكتشف نوع الحساب تلقائياً
  const res = await API.post('/api/auth/login', { username, password });
  if (res.success) {
    State.currentUser = res.user;
    State.sessionId = res.sessionId;
    localStorage.setItem('ws_session_id', res.sessionId);
    localStorage.setItem('ws_user', JSON.stringify(res.user));
    showToast(res.message, 'success');
    renderApp();
  } else {
    showToast(res.message, 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  // التسجيل خاص بالزبائن فقط
  const data = {
    full_name: document.getElementById('regFullName').value.trim(),
    phone: document.getElementById('regPhone').value.trim(),
    username: document.getElementById('regUsername').value.trim(),
    password: document.getElementById('regPassword').value,
  };
  const res = await API.post('/api/auth/register/customer', data);
  if (res.success) {
    showToast(res.message + ' - يمكنك تسجيل الدخول الآن', 'success');
    switchAuthTab('login');
    document.getElementById('loginUsername').value = data.username;
  } else {
    showToast(res.message, 'error');
  }
}

async function logout() {
  await API.post('/api/auth/logout');
  localStorage.removeItem('ws_session_id');
  localStorage.removeItem('ws_user');
  State.currentUser = null;
  State.sessionId = null;
  renderLogin();
  showToast('تم تسجيل الخروج', 'info');
}

// ============================
// Main App Layout
// ============================
function renderApp() {
  const userType = State.currentUser.user_type;
  const isCustomer = userType === 'customer';
  const isManager = userType === 'manager';
  const isTechnician = userType === 'technician';
  const menuItems = isCustomer ? customerMenu() : (isManager ? managerMenu() : technicianMenu());

  document.getElementById('app').innerHTML = `
    <div class="min-h-screen flex">
      <div onclick="toggleSidebar()" class="sidebar-overlay" id="sidebarOverlay"></div>

      <aside id="sidebar" class="sidebar w-72 min-h-screen flex-shrink-0">
        <div class="p-6">
          <div class="flex items-center gap-3 mb-8">
            <div class="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 shadow-lg">
              <img src="/static/logo.png" alt="ورشة شويخ" class="w-full h-full object-cover" />
            </div>
            <div>
              <h2 class="text-lg font-bold text-white">ورشة شويخ</h2>
              <p class="text-xs text-gray-400">${isCustomer ? 'حساب زبون' : (State.currentUser.user_type === 'manager' ? 'حساب مدير' : 'حساب فني')}</p>
            </div>
          </div>

          <div class="mb-6 p-3 glass-effect rounded-lg">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                ${escapeHtml((State.currentUser.full_name || 'U').charAt(0))}
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-semibold text-white truncate">${escapeHtml(State.currentUser.full_name)}</p>
                <p class="text-xs text-gray-400 truncate">@${escapeHtml(State.currentUser.username)}</p>
              </div>
            </div>
          </div>

          <nav class="space-y-2">${menuItems}</nav>

          <button onclick="logout()" class="w-full mt-8 px-4 py-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium transition">
            <i class="fas fa-sign-out-alt ml-2"></i>تسجيل الخروج
          </button>
        </div>
      </aside>

      <main class="flex-1 overflow-auto">
        <header class="glass-effect p-3 md:p-4 flex items-center justify-between sticky top-0 z-40 border-b border-slate-700/50">
          <div class="flex items-center gap-3">
            <button onclick="toggleSidebar()" class="md:hidden text-white hover:text-blue-400 transition">
              <i class="fas fa-bars text-xl"></i>
            </button>
            <div class="w-9 h-9 rounded-lg overflow-hidden md:hidden">
              <img src="/static/logo.png" alt="ورشة شويخ" class="w-full h-full object-cover" />
            </div>
            <h1 class="text-lg md:text-xl font-bold text-white">ورشة شويخ</h1>
          </div>

          <div class="flex items-center gap-2 md:gap-3">
            <button id="msgBell" onclick="showTab('messages')" title="الرسائل"
              class="relative w-10 h-10 flex items-center justify-center rounded-full bg-slate-800/60 hover:bg-blue-500/20 text-gray-300 hover:text-blue-400 transition">
              <i class="fas fa-comments text-lg"></i>
              <span id="msgBellBadge" class="hidden absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-slate-900">0</span>
            </button>

            <div class="relative">
              <button id="notifBell" onclick="toggleNotificationsDropdown(event)" title="الإشعارات"
                class="relative w-10 h-10 flex items-center justify-center rounded-full bg-slate-800/60 hover:bg-yellow-500/20 text-gray-300 hover:text-yellow-400 transition">
                <i class="fas fa-bell text-lg"></i>
                <span id="notifBellBadge" class="hidden absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-slate-900">0</span>
              </button>
            </div>
          </div>
        </header>
        <div id="mainContent" class="p-4 md:p-6"></div>
      </main>
    </div>
  `;

  // Default tab
  if (isCustomer) {
    showTab('customerHome');
  } else {
    showTab('dashboard');
  }
  checkUnreadMessages();
  setInterval(checkUnreadMessages, 15000);
}

function managerMenu() {
  // المدير يرى كل شيء + إدارة الفنيين
  return `
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="dashboard" onclick="showTab('dashboard')">
      <i class="fas fa-chart-line w-5"></i><span class="font-medium">لوحة التحكم</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="addPump" onclick="showTab('addPump')">
      <i class="fas fa-plus-circle w-5"></i><span class="font-medium">إضافة محرك جديد</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="pumps" onclick="showTab('pumps')">
      <i class="fas fa-cogs w-5"></i><span class="font-medium">المحركات قيد التصليح</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="customers" onclick="showTab('customers')">
      <i class="fas fa-users w-5"></i><span class="font-medium">الزبائن</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="technicians" onclick="showTab('technicians')">
      <i class="fas fa-user-tie w-5"></i><span class="font-medium">الفنيون</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="delivery" onclick="showTab('delivery')">
      <i class="fas fa-truck w-5"></i><span class="font-medium">التسليم</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="debts" onclick="showTab('debts')">
      <i class="fas fa-money-bill-wave w-5"></i><span class="font-medium">إدارة الديون</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="messages" onclick="showTab('messages')">
      <i class="fas fa-comments w-5"></i><span class="font-medium">الرسائل</span>
      <span id="msgUnreadBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="notifications" onclick="showTab('notifications')">
      <i class="fas fa-bell w-5"></i><span class="font-medium">الإشعارات</span>
      <span id="notifNavBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="reports" onclick="showTab('reports')">
      <i class="fas fa-file-chart w-5"></i><span class="font-medium">التقارير</span>
    </a>
  `;
}

function technicianMenu() {
  // الفني لا يرى: إدارة الديون، التقارير (خاصة بالمدير)
  return `
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="dashboard" onclick="showTab('dashboard')">
      <i class="fas fa-chart-line w-5"></i><span class="font-medium">لوحة التحكم</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="addPump" onclick="showTab('addPump')">
      <i class="fas fa-plus-circle w-5"></i><span class="font-medium">إضافة محرك جديد</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="pumps" onclick="showTab('pumps')">
      <i class="fas fa-cogs w-5"></i><span class="font-medium">المحركات قيد التصليح</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="customers" onclick="showTab('customers')">
      <i class="fas fa-users w-5"></i><span class="font-medium">الزبائن</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="delivery" onclick="showTab('delivery')">
      <i class="fas fa-truck w-5"></i><span class="font-medium">التسليم</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="messages" onclick="showTab('messages')">
      <i class="fas fa-comments w-5"></i><span class="font-medium">الرسائل</span>
      <span id="msgUnreadBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="notifications" onclick="showTab('notifications')">
      <i class="fas fa-bell w-5"></i><span class="font-medium">الإشعارات</span>
      <span id="notifNavBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
  `;
}

function customerMenu() {
  return `
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="customerHome" onclick="showTab('customerHome')">
      <i class="fas fa-home w-5"></i><span class="font-medium">الصفحة الرئيسية</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="myPumps" onclick="showTab('myPumps')">
      <i class="fas fa-cogs w-5"></i><span class="font-medium">محركاتي</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="messages" onclick="showTab('messages')">
      <i class="fas fa-comments w-5"></i><span class="font-medium">الرسائل</span>
      <span id="msgUnreadBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 relative" data-tab="notifications" onclick="showTab('notifications')">
      <i class="fas fa-bell w-5"></i><span class="font-medium">الإشعارات</span>
      <span id="notifNavBadge" class="hidden absolute left-3 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">0</span>
    </a>
    <a class="nav-item flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300" data-tab="myDebts" onclick="showTab('myDebts')">
      <i class="fas fa-money-bill-wave w-5"></i><span class="font-medium">ديوني</span>
    </a>
  `;
}

// خريطة الصلاحيات - كل تبويب وأي نوع مستخدم مسموح له بالوصول
const TAB_PERMISSIONS = {
  dashboard: ['manager', 'technician'],
  addPump: ['manager', 'technician'],
  pumps: ['manager', 'technician'],
  customers: ['manager', 'technician'],     // الفني يعرض فقط، المدير يدير
  technicians: ['manager'],                  // إدارة الفنيين للمدير فقط
  delivery: ['manager', 'technician'],
  debts: ['manager'],                        // الديون للمدير فقط
  reports: ['manager'],                      // التقارير للمدير فقط
  messages: ['manager', 'technician', 'customer'],
  notifications: ['manager', 'technician', 'customer'],
  customerHome: ['customer'],
  myPumps: ['customer'],
  myDebts: ['customer'],
};

function hasPermission(tab) {
  if (!State.currentUser) return false;
  const allowed = TAB_PERMISSIONS[tab];
  if (!allowed) return true; // تبويب غير مُعرَّف - مسموح افتراضياً
  return allowed.includes(State.currentUser.user_type);
}

function showTab(tab) {
  // التحقق من الصلاحية قبل فتح التبويب
  if (!hasPermission(tab)) {
    showToast('ليس لديك صلاحية للوصول إلى هذا القسم', 'error');
    return;
  }

  State.currentTab = tab;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navEl = document.querySelector(`.nav-item[data-tab="${tab}"]`);
  if (navEl) navEl.classList.add('active');

  if (window.innerWidth < 768) toggleSidebar(false);

  showLoading();
  switch (tab) {
    case 'dashboard': loadDashboard(); break;
    case 'addPump': loadAddPump(); break;
    case 'pumps': loadPumpsList(); break;
    case 'customers': loadCustomers(); break;
    case 'technicians': loadTechnicians(); break;
    case 'delivery': loadDelivery(); break;
    case 'debts': loadDebts(); break;
    case 'messages': loadMessages(); break;
    case 'reports': loadReports(); break;
    case 'customerHome': loadCustomerHome(); break;
    case 'myPumps': loadMyPumps(); break;
    case 'notifications': loadNotifications(); break;
    case 'myDebts': loadMyDebts(); break;
  }
}

function toggleSidebar(force) {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (force === false) {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  } else if (force === true) {
    sidebar.classList.add('open');
    overlay.classList.add('open');
  } else {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  }
}

async function checkUnreadMessages() {
  if (!State.currentUser) return;
  const [msgRes, notifRes] = await Promise.all([
    API.get(`/api/messages/unread/${State.currentUser.id}`),
    API.get(`/api/notifications/unread-count/${State.currentUser.id}`),
  ]);

  // عداد الرسائل (شارة الهيدر + شارة القائمة الجانبية)
  const msgCount = msgRes.success ? (msgRes.count || 0) : 0;
  const msgBadges = [
    document.getElementById('msgBellBadge'),
    document.getElementById('msgUnreadBadge'),
  ];
  msgBadges.forEach(el => {
    if (!el) return;
    if (msgCount > 0) {
      el.textContent = msgCount > 99 ? '99+' : msgCount;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });

  // عداد الإشعارات (شارة الهيدر + شارة القائمة الجانبية للزبون)
  const count = notifRes.success ? (notifRes.count || 0) : 0;
  const notifBadges = [
    document.getElementById('notifBellBadge'),
    document.getElementById('notifNavBadge'),
  ];
  notifBadges.forEach(el => {
    if (!el) return;
    if (count > 0) {
      el.textContent = count > 99 ? '99+' : count;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
}

// قائمة الإشعارات المنسدلة (جرس الهيدر)
async function toggleNotificationsDropdown(e) {
  if (e) e.stopPropagation();
  const existing = document.getElementById('notifDropdown');
  if (existing) { existing.remove(); return; }

  const res = await API.get(`/api/notifications/summary/${State.currentUser.id}`);
  const notifs = res.notifications || [];

  const dropdown = document.createElement('div');
  dropdown.id = 'notifDropdown';
  dropdown.className = 'absolute left-0 top-full mt-2 w-80 max-w-[90vw] glass-effect rounded-xl shadow-2xl border border-slate-700 z-50 overflow-hidden';
  dropdown.innerHTML = `
    <div class="flex items-center justify-between p-4 border-b border-slate-700">
      <h3 class="font-bold text-white flex items-center gap-2">
        <i class="fas fa-bell text-blue-400"></i>
        الإشعارات
        ${res.unread_count > 0 ? `<span class="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">${res.unread_count}</span>` : ''}
      </h3>
      <div class="flex gap-2">
        ${res.unread_count > 0 ? `<button onclick="markAllRead()" class="text-xs text-blue-400 hover:underline">قراءة الكل</button>` : ''}
      </div>
    </div>
    <div class="max-h-96 overflow-y-auto">
      ${notifs.length ? notifs.map(n => notifDropdownItem(n)).join('') : '<p class="text-gray-400 text-center py-8 text-sm">لا توجد إشعارات</p>'}
    </div>
    <div class="p-3 border-t border-slate-700 text-center">
      <button onclick="closeNotifDropdown(); showTab('notifications')" class="text-sm text-blue-400 hover:underline">
        عرض جميع الإشعارات <i class="fas fa-arrow-left mr-1"></i>
      </button>
    </div>
  `;

  const bell = e?.currentTarget || document.getElementById('notifBell');
  if (bell) {
    bell.parentElement.style.position = 'relative';
    bell.parentElement.appendChild(dropdown);
  }
}

function notifDropdownItem(n) {
  const colors = { success: 'green', warning: 'yellow', error: 'red', info: 'blue' };
  const icons = { success: 'check-circle', warning: 'exclamation-triangle', error: 'times-circle', info: 'info-circle' };
  const c = colors[n.notification_type] || 'blue';
  const icon = n.icon || icons[n.notification_type] || 'info-circle';
  const priorityBorder = n.priority === 'urgent' ? 'border-r-4 border-r-red-500' :
                         n.priority === 'high' ? 'border-r-4 border-r-orange-500' : '';
  return `
    <div onclick="markNotifRead(${n.id})" class="flex items-start gap-3 p-3 border-b border-slate-700/50 hover:bg-blue-500/5 cursor-pointer ${n.is_read ? 'opacity-60' : priorityBorder}">
      <div class="w-8 h-8 rounded-full bg-${c}-500/20 flex items-center justify-center flex-shrink-0">
        <i class="fas fa-${icon} text-${c}-400 text-sm"></i>
      </div>
      <div class="flex-1 min-w-0">
        <div class="font-semibold text-white text-sm truncate">${escapeHtml(n.title)}</div>
        <div class="text-xs text-gray-400 line-clamp-2 mt-1">${escapeHtml(n.message)}</div>
        <div class="text-xs text-gray-500 mt-1">${formatDateTime(n.created_at)}</div>
      </div>
      ${!n.is_read ? '<span class="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-2"></span>' : ''}
    </div>
  `;
}

async function markNotifRead(id) {
  await API.put(`/api/notifications/${id}/read`);
  closeNotifDropdown();
  checkUnreadMessages();
}

async function markAllRead() {
  await API.put(`/api/notifications/read-all/${State.currentUser.id}`);
  closeNotifDropdown();
  checkUnreadMessages();
  showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
  if (State.currentTab === 'notifications') loadNotifications();
}

function closeNotifDropdown() {
  const dd = document.getElementById('notifDropdown');
  if (dd) dd.remove();
}

// إغلاق القائمة عند النقر خارجها
document.addEventListener('click', (e) => {
  const dd = document.getElementById('notifDropdown');
  if (dd && !dd.contains(e.target) && !e.target.closest('#notifBell, #notifBellMobile')) {
    dd.remove();
  }
});

// ============================
// Manager/Technician: Dashboard
// ============================
async function loadDashboard() {
  const [statsRes, pumpsRes] = await Promise.all([
    API.get('/api/stats/dashboard'),
    API.get('/api/pumps'),
  ]);
  const stats = statsRes.stats || {};
  const pumps = (pumpsRes.pumps || []).slice(0, 6);

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">لوحة التحكم</h1>
      <p class="text-gray-400">نظرة عامة على الورشة والعمليات</p>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      ${statCard('إجمالي المحركات', stats.total_pumps, 'cog', 'blue')}
      ${statCard('غير مصلحة', stats.unrepaired, 'times-circle', 'red')}
      ${statCard('قيد التصليح', stats.in_progress, 'wrench', 'yellow')}
      ${statCard('جاهزة للتسليم', stats.ready, 'check-circle', 'green')}
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      ${statCard('تم التسليم', stats.delivered, 'truck', 'blue')}
      ${statCard('عدد الزبائن', stats.total_customers, 'users', 'purple')}
      ${statCard('إجمالي الديون', formatMoney(stats.total_debt), 'money-bill-wave', 'orange', true)}
      ${statCard('إجمالي الإيرادات', formatMoney(stats.total_revenue), 'dollar-sign', 'green', true)}
    </div>

    <div class="card p-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-xl font-bold text-white">المحركات الأخيرة</h2>
        <button onclick="showTab('pumps')" class="text-blue-400 text-sm hover:underline">عرض الكل</button>
      </div>
      <div class="space-y-3">
        ${pumps.length ? pumps.map(p => recentPumpCard(p)).join('') : '<p class="text-gray-400 text-center py-8">لا توجد محركات</p>'}
      </div>
    </div>
  `;
}

function statCard(label, value, icon, color, isMoney = false) {
  return `
    <div class="stat-card card p-5">
      <div class="flex items-center justify-between mb-2">
        <span class="text-gray-400 text-sm">${escapeHtml(label)}</span>
        <i class="fas fa-${icon} text-${color}-400"></i>
      </div>
      <div class="${isMoney ? 'text-xl' : 'text-3xl'} font-bold text-white">${escapeHtml(value)}</div>
    </div>
  `;
}

function recentPumpCard(p) {
  return `
    <div class="glass-effect p-4 rounded-lg flex items-center justify-between">
      <div class="flex-1 min-w-0">
        <div class="font-semibold text-white">${escapeHtml(p.customer_name || 'غير معروف')}</div>
        <div class="text-sm text-gray-400">${escapeHtml(p.pump_name)} - ${escapeHtml(p.pump_type)}</div>
        <div class="text-xs text-gray-500 mt-1">دخل: ${formatDate(p.entry_date)}</div>
      </div>
      <div class="flex flex-col items-end gap-2">
        ${getStatusBadge(p.status, p.payment_status)}
        <button onclick="viewPumpDetails(${p.id})" class="text-blue-400 text-xs hover:underline">
          <i class="fas fa-eye ml-1"></i>التفاصيل
        </button>
      </div>
    </div>
  `;
}

// ============================
// Add Pump
// ============================
async function loadAddPump() {
  const customersRes = await API.get('/api/users/customers');
  State.customersCache = customersRes.customers || [];

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">إضافة محرك جديد</h1>
      <p class="text-gray-400">تسجيل محرك جديد في الورشة</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2">
        <div class="card p-6">
          <form onsubmit="handleAddPump(event)">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">الزبون *</label>
                <div class="relative">
                  <input type="text" id="pumpCustomerSearch" class="w-full px-4 py-3 rounded-lg" placeholder="ابحث عن الزبون..." oninput="filterCustomersDropdown()" onfocus="showCustomersDropdown()" autocomplete="off">
                  <div id="customerDropdown" class="dropdown-content absolute z-30 w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg hidden shadow-xl"></div>
                </div>
                <input type="hidden" id="pumpCustomerId">
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">رقم الهاتف</label>
                <input type="tel" id="pumpCustomerPhone" class="w-full px-4 py-3 rounded-lg" placeholder="يتم تعبئته تلقائياً" readonly>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">اسم المحرك *</label>
                <input type="text" id="pumpName" class="w-full px-4 py-3 rounded-lg" placeholder="مثال: محرك المنزل" required>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">نوع المحرك *</label>
                <select id="pumpType" class="w-full px-4 py-3 rounded-lg" required>
                  <option value="">-- اختر النوع --</option>
                  <option value="محرك مياه">محرك مياه</option>
                  <option value="محرك طرد مركزي">محرك طرد مركزي</option>
                  <option value="محرك غاطس">محرك غاطس</option>
                  <option value="محرك ري">محرك ري</option>
                  <option value="محرك ضغط عالي">محرك ضغط عالي</option>
                  <option value="محرك هيدروليكي">محرك هيدروليكي</option>
                  <option value="محرك وقود">محرك وقود</option>
                  <option value="محرك ديزل">محرك ديزل</option>
                  <option value="محرك بنزين">محرك بنزين</option>
                  <option value="محرك كهربائي">محرك كهربائي</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">القوة</label>
                <input type="text" id="pumpPower" class="w-full px-4 py-3 rounded-lg" placeholder="مثال: 5 حصان">
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">السعر التقديري (د.ج)</label>
                <input type="number" id="pumpPrice" class="w-full px-4 py-3 rounded-lg" min="0" placeholder="0">
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">تاريخ الدخول</label>
                <input type="date" id="pumpEntryDate" class="w-full px-4 py-3 rounded-lg" value="${dayjs().format('YYYY-MM-DD')}">
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">تاريخ التسليم المتوقع</label>
                <input type="date" id="pumpExpectedDate" class="w-full px-4 py-3 rounded-lg">
              </div>
            </div>

            <div class="mb-4">
              <label class="block text-sm font-medium text-gray-300 mb-2">وصف العطل</label>
              <textarea id="pumpFault" class="w-full px-4 py-3 rounded-lg" rows="3" placeholder="اشرح طبيعة العطل بالتفصيل..."></textarea>
            </div>

            <div class="mb-6">
              <label class="block text-sm font-medium text-gray-300 mb-2">صور العطل (اختياري)</label>
              <div class="border-2 border-dashed border-slate-700 rounded-lg p-4 text-center cursor-pointer hover:border-blue-500 transition" onclick="document.getElementById('pumpImages').click()">
                <i class="fas fa-cloud-upload-alt text-3xl text-gray-500 mb-2"></i>
                <p class="text-sm text-gray-400">اضغط لاختيار صور أو اسحبها هنا</p>
                <input type="file" id="pumpImages" class="hidden" accept="image/*" multiple onchange="previewImages(event)">
              </div>
              <div id="imagesPreview" class="grid grid-cols-4 gap-2 mt-3"></div>
            </div>

            <!-- قطع الغيار -->
            <div class="mb-6">
              <div class="flex items-center justify-between mb-3">
                <label class="block text-sm font-medium text-gray-300">قطع الغيار الناقصة</label>
                <button type="button" onclick="addSparePartRow()" class="text-blue-400 text-sm hover:underline">
                  <i class="fas fa-plus ml-1"></i>إضافة قطعة
                </button>
              </div>
              <div id="sparePartsList" class="space-y-2"></div>
            </div>

            <button type="submit" class="btn-success w-full py-3 rounded-lg font-semibold text-white">
              <i class="fas fa-save ml-2"></i>حفظ المحرك
            </button>
          </form>
        </div>
      </div>

      <div>
        ${State.currentUser.user_type === 'manager' ? `
          <div class="card p-5 mb-4">
            <h3 class="text-lg font-bold text-white mb-3"><i class="fas fa-user-plus text-blue-400 ml-2"></i>إضافة زبون جديد</h3>
            <p class="text-sm text-gray-400 mb-4">إذا كان الزبون غير موجود، يمكنك إضافته الآن</p>
            <button onclick="showAddCustomerModal()" class="btn-primary w-full py-2 rounded-lg font-medium text-white">
              <i class="fas fa-plus ml-2"></i>زبون جديد
            </button>
          </div>
        ` : ''}

        <div class="card p-5">
          <h3 class="text-lg font-bold text-white mb-3"><i class="fas fa-info-circle text-blue-400 ml-2"></i>تعليمات</h3>
          <ul class="text-sm text-gray-400 space-y-2">
            <li><i class="fas fa-check text-green-400 ml-1"></i>اختر الزبون من القائمة${State.currentUser.user_type === 'manager' ? ' أو أضف جديداً' : ''}</li>
            <li><i class="fas fa-check text-green-400 ml-1"></i>سيتم تعبئة رقم الهاتف تلقائياً</li>
            <li><i class="fas fa-check text-green-400 ml-1"></i>اشرح العطل بدقة</li>
            <li><i class="fas fa-check text-green-400 ml-1"></i>أضف قطع الغيار الناقصة وحدد المتوفرة منها</li>
          </ul>
        </div>
      </div>
    </div>
  `;
  addSparePartRow();
}

function showCustomersDropdown() {
  filterCustomersDropdown();
}

function filterCustomersDropdown() {
  const search = document.getElementById('pumpCustomerSearch').value.toLowerCase();
  const filtered = State.customersCache.filter(c =>
    (c.full_name || '').toLowerCase().includes(search) ||
    (c.phone || '').includes(search) ||
    (c.username || '').toLowerCase().includes(search)
  );
  const dropdown = document.getElementById('customerDropdown');
  if (filtered.length === 0) {
    dropdown.innerHTML = '<div class="px-4 py-3 text-gray-400 text-center">لا يوجد زبائن</div>';
  } else {
    dropdown.innerHTML = filtered.slice(0, 50).map(c => `
      <div class="dropdown-item px-4 py-3" onclick="selectPumpCustomer(${c.id}, '${escapeHtml(c.full_name).replace(/'/g, '&#39;')}', '${escapeHtml(c.phone)}')">
        <div class="font-medium text-white">${escapeHtml(c.full_name)}</div>
        <div class="text-xs text-gray-400">${escapeHtml(c.phone)} - @${escapeHtml(c.username)}</div>
      </div>
    `).join('');
  }
  dropdown.classList.remove('hidden');
}

function selectPumpCustomer(id, name, phone) {
  document.getElementById('pumpCustomerId').value = id;
  document.getElementById('pumpCustomerSearch').value = name;
  document.getElementById('pumpCustomerPhone').value = phone;
  document.getElementById('customerDropdown').classList.add('hidden');
}

document.addEventListener('click', (e) => {
  const dd = document.getElementById('customerDropdown');
  const input = document.getElementById('pumpCustomerSearch');
  if (dd && input && !dd.contains(e.target) && e.target !== input) {
    dd.classList.add('hidden');
  }
});

let sparePartCounter = 0;
function addSparePartRow() {
  sparePartCounter++;
  const id = sparePartCounter;
  const html = `
    <div class="grid grid-cols-12 gap-2 items-center" id="sparePart-${id}">
      <input type="text" class="col-span-5 px-3 py-2 rounded-lg text-sm" placeholder="اسم القطعة" data-spare="name">
      <input type="number" class="col-span-2 px-3 py-2 rounded-lg text-sm" placeholder="الكمية" min="1" value="1" data-spare="qty">
      <input type="number" class="col-span-2 px-3 py-2 rounded-lg text-sm" placeholder="السعر" min="0" value="0" data-spare="price">
      <label class="col-span-2 flex items-center gap-1 text-xs text-gray-400 cursor-pointer">
        <input type="checkbox" class="checkbox-custom" data-spare="unavailable">
        غير متوفرة
      </label>
      <button type="button" onclick="document.getElementById('sparePart-${id}').remove()" class="col-span-1 text-red-400 hover:text-red-300">
        <i class="fas fa-trash"></i>
      </button>
    </div>
  `;
  document.getElementById('sparePartsList').insertAdjacentHTML('beforeend', html);
}

function previewImages(e) {
  const files = Array.from(e.target.files);
  const preview = document.getElementById('imagesPreview');
  preview.innerHTML = '';
  files.forEach((file, i) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      preview.insertAdjacentHTML('beforeend', `
        <div class="relative">
          <img src="${ev.target.result}" class="w-full h-20 object-cover rounded-lg">
        </div>
      `);
    };
    reader.readAsDataURL(file);
  });
}

async function handleAddPump(e) {
  e.preventDefault();
  const customer_id = document.getElementById('pumpCustomerId').value;
  if (!customer_id) { showToast('الرجاء اختيار الزبون', 'error'); return; }

  const spare_parts = [];
  document.querySelectorAll('#sparePartsList > div').forEach(row => {
    const name = row.querySelector('[data-spare="name"]').value.trim();
    if (!name) return;
    spare_parts.push({
      part_name: name,
      quantity: parseInt(row.querySelector('[data-spare="qty"]').value) || 1,
      price: parseFloat(row.querySelector('[data-spare="price"]').value) || 0,
      is_available: !row.querySelector('[data-spare="unavailable"]').checked,
    });
  });

  // قراءة الصور كـ base64 (بسيطة)
  const imagesInput = document.getElementById('pumpImages');
  const fault_images = [];
  for (const file of Array.from(imagesInput.files || [])) {
    const b64 = await new Promise(resolve => {
      const r = new FileReader();
      r.onload = ev => resolve(ev.target.result);
      r.readAsDataURL(file);
    });
    fault_images.push(b64);
  }

  const data = {
    customer_id: parseInt(customer_id),
    technician_id: State.currentUser.id,
    pump_name: document.getElementById('pumpName').value.trim(),
    pump_type: document.getElementById('pumpType').value,
    power: document.getElementById('pumpPower').value.trim(),
    fault_description: document.getElementById('pumpFault').value.trim(),
    fault_images,
    estimated_price: parseFloat(document.getElementById('pumpPrice').value) || 0,
    expected_delivery_date: document.getElementById('pumpExpectedDate').value || null,
    spare_parts,
  };

  const res = await API.post('/api/pumps', data);
  if (res.success) {
    showToast(res.message, 'success');
    showTab('pumps');
  } else {
    showToast(res.message, 'error');
  }
}

function showAddCustomerModal() {
  showModal(`
    <div class="card p-6 max-w-md w-full">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-white">إضافة زبون جديد</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>
      <form onsubmit="handleAddCustomer(event)" class="space-y-3">
        <div>
          <label class="block text-sm text-gray-300 mb-1">الاسم الكامل *</label>
          <input type="text" id="newCustName" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm text-gray-300 mb-1">رقم الهاتف *</label>
          <input type="tel" id="newCustPhone" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm text-gray-300 mb-1">اسم المستخدم *</label>
          <input type="text" id="newCustUsername" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm text-gray-300 mb-1">كلمة المرور *</label>
          <input type="password" id="newCustPassword" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <button type="submit" class="btn-success w-full py-2 rounded-lg font-medium text-white">
          <i class="fas fa-save ml-2"></i>إضافة
        </button>
      </form>
    </div>
  `);
}

async function handleAddCustomer(e) {
  e.preventDefault();
  const data = {
    full_name: document.getElementById('newCustName').value.trim(),
    phone: document.getElementById('newCustPhone').value.trim(),
    username: document.getElementById('newCustUsername').value.trim(),
    password: document.getElementById('newCustPassword').value,
  };
  // المدير يستخدم endpoint محمي، التسجيل العام للزبون عبر register/customer
  const isManager = State.currentUser?.user_type === 'manager';
  const endpoint = isManager ? '/api/users/customer' : '/api/auth/register/customer';
  const res = await API.post(endpoint, data);
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    // إعادة تحميل قائمة الزبائن
    const customersRes = await API.get('/api/users/customers');
    State.customersCache = customersRes.customers || [];
    // إذا كنا في صفحة إضافة محرك، نختار الزبون الجديد تلقائياً
    if (typeof selectPumpCustomer === 'function' && document.getElementById('pumpCustomerId')) {
      try { selectPumpCustomer(res.userId, data.full_name, data.phone); } catch(_) {}
    }
    // إذا كنا في تبويب الزبائن، نُحدّث القائمة
    if (State.currentTab === 'customers') loadCustomers();
  } else {
    showToast(res.message, 'error');
  }
}

// ============================
// Pumps List
// ============================
async function loadPumpsList() {
  const res = await API.get('/api/pumps');
  const pumps = res.pumps || [];
  State.pumpsCache = pumps;

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">المحركات قيد التصليح</h1>
      <p class="text-gray-400">جميع المحركات في الورشة</p>
    </div>

    <div class="mb-4 flex flex-wrap gap-2">
      <button onclick="filterPumps('all')" class="filter-btn px-4 py-2 rounded-lg bg-blue-500/20 text-blue-400 font-medium" data-filter="all">الكل</button>
      <button onclick="filterPumps('unrepaired')" class="filter-btn px-4 py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium" data-filter="unrepaired">غير مصلحة</button>
      <button onclick="filterPumps('in_progress')" class="filter-btn px-4 py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium" data-filter="in_progress">قيد التصليح</button>
      <button onclick="filterPumps('ready')" class="filter-btn px-4 py-2 rounded-lg bg-gray-700/50 text-gray-400 font-medium" data-filter="ready">جاهزة</button>
    </div>

    <div id="pumpsListContainer" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
  `;
  filterPumps('all');
}

function filterPumps(filter) {
  document.querySelectorAll('.filter-btn').forEach(b => {
    b.classList.remove('bg-blue-500/20', 'text-blue-400');
    b.classList.add('bg-gray-700/50', 'text-gray-400');
  });
  const activeBtn = document.querySelector(`.filter-btn[data-filter="${filter}"]`);
  if (activeBtn) {
    activeBtn.classList.remove('bg-gray-700/50', 'text-gray-400');
    activeBtn.classList.add('bg-blue-500/20', 'text-blue-400');
  }

  let pumps = State.pumpsCache.filter(p => p.status !== 'delivered');
  if (filter !== 'all') pumps = pumps.filter(p => p.status === filter);

  document.getElementById('pumpsListContainer').innerHTML = pumps.length
    ? pumps.map(p => pumpManagementCard(p)).join('')
    : '<p class="text-gray-400 text-center py-8 col-span-full">لا توجد محركات</p>';
}

function pumpManagementCard(p) {
  return `
    <div class="card p-5 engine-card">
      <div class="flex items-start justify-between mb-3">
        <div class="flex-1">
          <div class="flex items-center gap-3 mb-2 flex-wrap">
            <h3 class="text-lg font-bold text-white">${escapeHtml(p.customer_name || 'غير معروف')}</h3>
            ${getStatusBadge(p.status, p.payment_status)}
          </div>
          <p class="text-sm text-gray-300"><i class="fas fa-cog text-blue-400 ml-1"></i>${escapeHtml(p.pump_name)} - ${escapeHtml(p.pump_type)}</p>
          ${p.power ? `<p class="text-sm text-gray-400"><i class="fas fa-bolt text-yellow-400 ml-1"></i>القوة: ${escapeHtml(p.power)}</p>` : ''}
          ${p.fault_description ? `<p class="text-sm text-gray-400 mt-1"><i class="fas fa-exclamation-triangle text-orange-400 ml-1"></i>${escapeHtml(p.fault_description)}</p>` : ''}
          <p class="text-xs text-gray-500 mt-2"><i class="fas fa-calendar ml-1"></i>${formatDate(p.entry_date)}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3">
        <button onclick="viewPumpDetails(${p.id})" class="px-3 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 font-medium text-sm">
          <i class="fas fa-eye ml-1"></i>التفاصيل
        </button>
        ${p.status === 'unrepaired' ? `
          <button onclick="changePumpStatus(${p.id}, 'in_progress')" class="px-3 py-2 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 font-medium text-sm">
            <i class="fas fa-wrench ml-1"></i>بدء التصليح
          </button>
        ` : ''}
        ${(p.status === 'unrepaired' || p.status === 'in_progress') ? `
          <button onclick="markPumpReady(${p.id})" class="px-3 py-2 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-400 font-medium text-sm">
            <i class="fas fa-check ml-1"></i>تم التصليح
          </button>
        ` : ''}
        ${p.customer_id ? `
          <button onclick="openChat(${p.customer_id}, '${escapeHtml(p.customer_name || '').replace(/'/g, '&#39;')}', ${p.id})" class="px-3 py-2 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 font-medium text-sm">
            <i class="fas fa-comment ml-1"></i>مراسلة
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

async function changePumpStatus(id, status) {
  const res = await API.put(`/api/pumps/${id}/status`, { status });
  if (res.success) {
    showToast(res.message, 'success');
    loadPumpsList();
  } else {
    showToast(res.message, 'error');
  }
}

function markPumpReady(id) {
  const pump = State.pumpsCache.find(p => p.id === id);
  showModal(`
    <div class="card p-6 max-w-lg w-full">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-white">إنهاء التصليح</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>
      <form onsubmit="submitMarkReady(event, ${id})">
        <div class="mb-4">
          <label class="block text-sm text-gray-300 mb-2">المواد/القطع المستهلكة</label>
          <textarea id="repairUsedParts" class="w-full px-4 py-3 rounded-lg" rows="4" placeholder="مثال: فلتر زيت، بيرنك..."></textarea>
        </div>
        <div class="mb-6">
          <label class="block text-sm text-gray-300 mb-2">السعر النهائي (د.ج) *</label>
          <input type="number" id="repairPrice" class="w-full px-4 py-3 rounded-lg" min="1" value="${pump?.estimated_price || ''}" required>
        </div>
        <div class="flex gap-3">
          <button type="button" onclick="closeModal()" class="flex-1 px-4 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-medium">إلغاء</button>
          <button type="submit" class="flex-1 btn-success py-3 rounded-lg font-semibold text-white">حفظ</button>
        </div>
      </form>
    </div>
  `);
}

async function submitMarkReady(e, id) {
  e.preventDefault();
  const used_parts = document.getElementById('repairUsedParts').value.trim();
  const actual_price = parseFloat(document.getElementById('repairPrice').value);
  const res = await API.put(`/api/pumps/${id}/status`, { status: 'ready', used_parts, actual_price });
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    loadPumpsList();
  } else {
    showToast(res.message, 'error');
  }
}

async function viewPumpDetails(id) {
  const res = await API.get(`/api/pumps/${id}`);
  if (!res.success) { showToast(res.message, 'error'); return; }
  const p = res.pump;
  const parts = res.spare_parts || [];

  let imagesHtml = '';
  if (p.fault_images) {
    try {
      const imgs = JSON.parse(p.fault_images);
      if (imgs.length) {
        imagesHtml = `
          <div class="mb-4">
            <h4 class="text-sm font-semibold text-gray-300 mb-2">صور العطل</h4>
            <div class="grid grid-cols-3 gap-2">
              ${imgs.map(img => `<img src="${img}" class="w-full h-24 object-cover rounded-lg cursor-pointer" onclick="window.open('${img}', '_blank')">`).join('')}
            </div>
          </div>
        `;
      }
    } catch {}
  }

  showModal(`
    <div class="card p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-2xl font-bold text-white">${escapeHtml(p.pump_name)}</h2>
          ${getStatusBadge(p.status, p.payment_status)}
        </div>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>

      <div class="space-y-1 mb-4">
        <div class="pump-detail-row"><span class="pump-detail-label">الزبون</span><span class="pump-detail-value">${escapeHtml(p.customer_name || '-')}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">رقم الهاتف</span><span class="pump-detail-value">${escapeHtml(p.customer_phone || '-')}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">نوع المحرك</span><span class="pump-detail-value">${escapeHtml(p.pump_type)}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">القوة</span><span class="pump-detail-value">${escapeHtml(p.power || '-')}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">الفني المسؤول</span><span class="pump-detail-value">${escapeHtml(p.technician_name || '-')}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">تاريخ الدخول</span><span class="pump-detail-value">${formatDate(p.entry_date)}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">تاريخ التسليم المتوقع</span><span class="pump-detail-value">${formatDate(p.expected_delivery_date)}</span></div>
        <div class="pump-detail-row"><span class="pump-detail-label">السعر التقديري</span><span class="pump-detail-value text-yellow-400">${formatMoney(p.estimated_price)}</span></div>
        ${p.actual_price ? `<div class="pump-detail-row"><span class="pump-detail-label">السعر النهائي</span><span class="pump-detail-value text-green-400">${formatMoney(p.actual_price)}</span></div>` : ''}
      </div>

      ${p.fault_description ? `
        <div class="mb-4 p-3 rounded-lg bg-red-500/5 border border-red-500/20">
          <h4 class="text-sm font-semibold text-red-400 mb-1"><i class="fas fa-exclamation-triangle ml-1"></i>وصف العطل</h4>
          <p class="text-sm text-gray-300">${escapeHtml(p.fault_description)}</p>
        </div>
      ` : ''}

      ${p.used_parts ? `
        <div class="mb-4 p-3 rounded-lg bg-blue-500/5 border border-blue-500/20">
          <h4 class="text-sm font-semibold text-blue-400 mb-1"><i class="fas fa-tools ml-1"></i>المواد المستهلكة</h4>
          <p class="text-sm text-gray-300">${escapeHtml(p.used_parts)}</p>
        </div>
      ` : ''}

      ${imagesHtml}

      ${parts.length ? `
        <div class="mb-4">
          <h4 class="text-sm font-semibold text-gray-300 mb-2"><i class="fas fa-puzzle-piece ml-1"></i>قطع الغيار (${parts.length})</h4>
          <div class="space-y-2">
            ${parts.map(part => `
              <div class="flex items-center justify-between p-2 rounded-lg ${part.is_available ? 'bg-green-500/10' : 'bg-red-500/10'}">
                <div>
                  <span class="text-sm text-white font-medium">${escapeHtml(part.part_name)}</span>
                  <span class="text-xs text-gray-400 mr-2">×${part.quantity}</span>
                </div>
                <div class="flex items-center gap-2">
                  ${part.price ? `<span class="text-xs text-yellow-400">${formatMoney(part.price)}</span>` : ''}
                  <span class="text-xs ${part.is_available ? 'text-green-400' : 'text-red-400'}">
                    <i class="fas fa-${part.is_available ? 'check' : 'times'}-circle"></i>
                    ${part.is_available ? 'متوفرة' : 'غير متوفرة'}
                  </span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="grid grid-cols-2 gap-2 mt-6">
        ${State.currentUser.user_type !== 'customer' ? `
          <button onclick="closeModal(); openChat(${p.customer_id}, '${escapeHtml(p.customer_name || '').replace(/'/g, '&#39;')}', ${p.id})" class="btn-primary py-2 rounded-lg font-medium text-white">
            <i class="fas fa-comment ml-2"></i>مراسلة الزبون
          </button>
          <button onclick="closeModal()" class="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-medium">إغلاق</button>
        ` : `
          <button onclick="closeModal(); openChat(${p.technician_id || 1}, 'الفني', ${p.id})" class="btn-primary col-span-1 py-2 rounded-lg font-medium text-white">
            <i class="fas fa-comment ml-2"></i>مراسلة الفني
          </button>
          <button onclick="closeModal()" class="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-medium">إغلاق</button>
        `}
      </div>
    </div>
  `);
}

// ============================
// Customers Management
// ============================
async function loadCustomers() {
  const res = await API.get('/api/users/customers');
  const customers = res.customers || [];
  const pumpsRes = await API.get('/api/pumps');
  const pumps = pumpsRes.pumps || [];

  const isManager = State.currentUser.user_type === 'manager';
  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">إدارة الزبائن</h1>
      <p class="text-gray-400">قائمة جميع الزبائن (${customers.length})</p>
    </div>

    <div class="mb-4 flex gap-2">
      <input type="text" id="customerSearchInput" class="flex-1 px-4 py-3 rounded-lg" placeholder="ابحث عن زبون..." oninput="renderCustomersList()">
      ${isManager ? `
        <button onclick="showAddCustomerModal()" class="btn-primary px-6 rounded-lg font-medium text-white">
          <i class="fas fa-plus ml-2"></i>زبون جديد
        </button>
      ` : ''}
    </div>

    <div id="customersGrid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  `;
  State.customersCache = customers;
  State.pumpsCache = pumps;
  renderCustomersList();
}

function renderCustomersList() {
  const search = (document.getElementById('customerSearchInput')?.value || '').toLowerCase();
  const isManager = State.currentUser.user_type === 'manager';
  let customers = State.customersCache;
  if (search) {
    customers = customers.filter(c =>
      (c.full_name || '').toLowerCase().includes(search) ||
      (c.phone || '').includes(search) ||
      (c.username || '').toLowerCase().includes(search)
    );
  }
  document.getElementById('customersGrid').innerHTML = customers.length ? customers.map(c => {
    const cnt = State.pumpsCache.filter(p => p.customer_id === c.id).length;
    const safeName = escapeHtml(c.full_name).replace(/'/g, '&#39;');
    return `
      <div class="card p-5 engine-card">
        <div class="flex items-start gap-3 mb-4">
          <div class="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold flex-shrink-0">
            ${escapeHtml((c.full_name || 'U').charAt(0))}
          </div>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-bold text-white truncate">${escapeHtml(c.full_name)}</h3>
            <p class="text-sm text-gray-400"><i class="fas fa-phone ml-1"></i>${escapeHtml(c.phone)}</p>
            <p class="text-xs text-gray-500">@${escapeHtml(c.username)}</p>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-blue-400">${cnt}</div>
            <div class="text-xs text-gray-400">محرك</div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button onclick="viewCustomerPumps(${c.id}, '${safeName}')" class="px-3 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-sm font-medium">
            <i class="fas fa-eye ml-1"></i>المحركات
          </button>
          <button onclick="openChat(${c.id}, '${safeName}')" class="px-3 py-2 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-sm font-medium">
            <i class="fas fa-comment ml-1"></i>مراسلة
          </button>
        </div>
        ${isManager ? `
          <div class="grid grid-cols-2 gap-2 mt-2">
            <button onclick="showEditUserModal(${c.id}, 'customer')" class="px-3 py-2 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 text-sm font-medium">
              <i class="fas fa-edit ml-1"></i>تعديل
            </button>
            <button onclick="deleteUser(${c.id}, '${safeName}', 'customer')" class="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-medium">
              <i class="fas fa-trash ml-1"></i>حذف
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('') : '<p class="text-gray-400 text-center py-8 col-span-full">لا يوجد زبائن</p>';
}

// ============================
// إدارة الفنيين (للمدير)
// ============================
async function loadTechnicians() {
  const res = await API.get('/api/users/technicians');
  const technicians = (res.technicians || []).filter(t => t.id !== State.currentUser.id);

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2"><i class="fas fa-user-tie ml-2 text-blue-400"></i>إدارة الفنيين</h1>
      <p class="text-gray-400">قائمة جميع الفنيين (${technicians.length})</p>
    </div>

    <div class="mb-4 flex gap-2">
      <button onclick="showAddTechnicianModal()" class="btn-primary px-6 py-3 rounded-lg font-medium text-white">
        <i class="fas fa-user-plus ml-2"></i>إضافة فني جديد
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      ${technicians.length ? technicians.map(t => {
        const safeName = escapeHtml(t.full_name).replace(/'/g, '&#39;');
        return `
          <div class="card p-5">
            <div class="flex items-start gap-3 mb-4">
              <div class="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white font-bold flex-shrink-0">
                <i class="fas fa-wrench"></i>
              </div>
              <div class="flex-1 min-w-0">
                <h3 class="text-lg font-bold text-white truncate">${escapeHtml(t.full_name)}</h3>
                <p class="text-sm text-gray-400"><i class="fas fa-phone ml-1"></i>${escapeHtml(t.phone)}</p>
                <p class="text-xs text-gray-500">@${escapeHtml(t.username)}</p>
              </div>
            </div>
            <div class="space-y-1 mb-3 text-sm">
              <div class="flex justify-between">
                <span class="text-gray-400">التخصص:</span>
                <span class="text-white">${escapeHtml(t.specialty || '-')}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-400">سنوات الخبرة:</span>
                <span class="text-white">${t.experience_years || 0} سنة</span>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button onclick="showEditUserModal(${t.id}, 'technician')" class="px-3 py-2 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 text-sm font-medium">
                <i class="fas fa-edit ml-1"></i>تعديل
              </button>
              <button onclick="deleteUser(${t.id}, '${safeName}', 'technician')" class="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-medium">
                <i class="fas fa-trash ml-1"></i>حذف
              </button>
            </div>
          </div>
        `;
      }).join('') : '<p class="text-gray-400 text-center py-8 col-span-full">لا يوجد فنيون مسجلون</p>'}
    </div>
  `;
}

function showAddTechnicianModal() {
  showModal(`
    <div class="card p-6 w-full max-w-md">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-xl font-bold text-white"><i class="fas fa-user-plus ml-2 text-blue-400"></i>إضافة فني جديد</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times"></i></button>
      </div>
      <form onsubmit="handleAddTechnician(event)" class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">الاسم الكامل *</label>
          <input type="text" id="techFullName" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">رقم الهاتف *</label>
          <input type="tel" id="techPhone" class="w-full px-4 py-2 rounded-lg" placeholder="07XXXXXXXXX" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">اسم المستخدم *</label>
          <input type="text" id="techUsername" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">كلمة المرور *</label>
          <input type="password" id="techPassword" class="w-full px-4 py-2 rounded-lg" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">سنوات الخبرة</label>
          <input type="number" id="techExperience" class="w-full px-4 py-2 rounded-lg" min="0" value="0">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">التخصص *</label>
          <input type="text" id="techSpecialty" class="w-full px-4 py-2 rounded-lg" placeholder="مثال: محركات المياه، محركات الديزل..." required>
        </div>
        <div class="flex gap-2 pt-3">
          <button type="submit" class="flex-1 btn-primary py-3 rounded-lg font-semibold text-white">
            <i class="fas fa-save ml-2"></i>حفظ
          </button>
          <button type="button" onclick="closeModal()" class="px-4 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-medium">إلغاء</button>
        </div>
      </form>
    </div>
  `);
}

async function handleAddTechnician(e) {
  e.preventDefault();
  const data = {
    full_name: document.getElementById('techFullName').value.trim(),
    phone: document.getElementById('techPhone').value.trim(),
    username: document.getElementById('techUsername').value.trim(),
    password: document.getElementById('techPassword').value,
    experience_years: parseInt(document.getElementById('techExperience').value) || 0,
    specialty: document.getElementById('techSpecialty').value.trim(),
  };
  const res = await API.post('/api/auth/register/technician', data);
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    loadTechnicians();
  } else {
    showToast(res.message, 'error');
  }
}

// تعديل ملف مستخدم (المدير فقط)
async function showEditUserModal(id, type) {
  const list = type === 'customer' ? State.customersCache : null;
  let user = list ? list.find(u => u.id === id) : null;
  if (!user) {
    // جلب من الفنيين
    const res = await API.get('/api/users/technicians');
    user = (res.technicians || []).find(u => u.id === id);
  }
  if (!user) { showToast('المستخدم غير موجود', 'error'); return; }

  const isTech = type === 'technician';
  showModal(`
    <div class="card p-6 w-full max-w-md">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-xl font-bold text-white"><i class="fas fa-edit ml-2 text-yellow-400"></i>تعديل ${isTech ? 'الفني' : 'الزبون'}</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times"></i></button>
      </div>
      <form onsubmit="handleEditUser(event, ${id}, '${type}')" class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">الاسم الكامل *</label>
          <input type="text" id="editFullName" class="w-full px-4 py-2 rounded-lg" value="${escapeHtml(user.full_name || '')}" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">رقم الهاتف *</label>
          <input type="tel" id="editPhone" class="w-full px-4 py-2 rounded-lg" value="${escapeHtml(user.phone || '')}" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">اسم المستخدم *</label>
          <input type="text" id="editUsername" class="w-full px-4 py-2 rounded-lg" value="${escapeHtml(user.username || '')}" required>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">كلمة المرور <span class="text-xs text-gray-500">(اتركها فارغة إن لم تكن تريد تغييرها)</span></label>
          <input type="password" id="editPassword" class="w-full px-4 py-2 rounded-lg" placeholder="••••••••">
        </div>
        ${isTech ? `
          <div>
            <label class="block text-sm font-medium text-gray-300 mb-1">سنوات الخبرة</label>
            <input type="number" id="editExperience" class="w-full px-4 py-2 rounded-lg" min="0" value="${user.experience_years || 0}">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-300 mb-1">التخصص</label>
            <input type="text" id="editSpecialty" class="w-full px-4 py-2 rounded-lg" value="${escapeHtml(user.specialty || '')}">
          </div>
        ` : ''}
        <div class="flex gap-2 pt-3">
          <button type="submit" class="flex-1 btn-primary py-3 rounded-lg font-semibold text-white">
            <i class="fas fa-save ml-2"></i>حفظ التعديلات
          </button>
          <button type="button" onclick="closeModal()" class="px-4 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-medium">إلغاء</button>
        </div>
      </form>
    </div>
  `);
}

async function handleEditUser(e, id, type) {
  e.preventDefault();
  const data = {
    full_name: document.getElementById('editFullName').value.trim(),
    phone: document.getElementById('editPhone').value.trim(),
    username: document.getElementById('editUsername').value.trim(),
  };
  const password = document.getElementById('editPassword').value;
  if (password) data.password = password;

  if (type === 'technician') {
    data.experience_years = parseInt(document.getElementById('editExperience').value) || 0;
    data.specialty = document.getElementById('editSpecialty').value.trim();
  }

  const res = await API.put(`/api/users/${id}`, data);
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    if (type === 'customer') loadCustomers();
    else loadTechnicians();
  } else {
    showToast(res.message, 'error');
  }
}

async function deleteUser(id, name, type) {
  if (!confirm(`هل أنت متأكد من حذف ${type === 'customer' ? 'الزبون' : 'الفني'} "${name}"؟\nسيتم حذف جميع الجلسات النشطة لهذا المستخدم.`)) return;
  const res = await API.delete(`/api/users/${id}`);
  if (res.success) {
    showToast(res.message, 'success');
    if (type === 'customer') loadCustomers();
    else loadTechnicians();
  } else {
    showToast(res.message, 'error');
  }
}

async function viewCustomerPumps(id, name) {
  const res = await API.get(`/api/pumps?customer_id=${id}`);
  const pumps = res.pumps || [];
  showModal(`
    <div class="card p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-white">محركات: ${escapeHtml(name)}</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>
      <div class="space-y-3">
        ${pumps.length ? pumps.map(p => `
          <div class="glass-effect p-4 rounded-lg">
            <div class="flex items-center justify-between mb-2">
              <div>
                <div class="font-semibold text-white">${escapeHtml(p.pump_name)} - ${escapeHtml(p.pump_type)}</div>
                <div class="text-xs text-gray-400">${formatDate(p.entry_date)}</div>
              </div>
              ${getStatusBadge(p.status, p.payment_status)}
            </div>
            ${p.fault_description ? `<p class="text-sm text-gray-400 mt-1">${escapeHtml(p.fault_description)}</p>` : ''}
            <button onclick="closeModal(); viewPumpDetails(${p.id})" class="mt-2 text-xs text-blue-400 hover:underline">
              <i class="fas fa-eye ml-1"></i>عرض التفاصيل
            </button>
          </div>
        `).join('') : '<p class="text-gray-400 text-center py-8">لا توجد محركات</p>'}
      </div>
    </div>
  `);
}

// ============================
// Delivery
// ============================
async function loadDelivery() {
  const res = await API.get('/api/pumps?status=ready');
  const pumps = res.pumps || [];
  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">تسليم المحركات</h1>
      <p class="text-gray-400">المحركات الجاهزة للتسليم (${pumps.length})</p>
    </div>
    <div class="space-y-4">
      ${pumps.length ? pumps.map(p => `
        <div class="card p-5">
          <div class="flex items-start justify-between mb-4 flex-wrap gap-3">
            <div>
              <h3 class="text-lg font-bold text-white">${escapeHtml(p.customer_name || 'غير معروف')}</h3>
              <p class="text-sm text-gray-400"><i class="fas fa-phone ml-1"></i>${escapeHtml(p.customer_phone || '-')}</p>
              <p class="text-sm text-gray-300 mt-1">${escapeHtml(p.pump_name)} - ${escapeHtml(p.pump_type)}</p>
              <p class="text-sm text-green-400 font-bold mt-1">السعر: ${formatMoney(p.actual_price)}</p>
            </div>
            ${getStatusBadge(p.status, p.payment_status)}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="deliverPump(${p.id}, 'paid')" class="btn-success py-2 rounded-lg font-medium text-white">
              <i class="fas fa-money-bill ml-2"></i>تسليم كاش
            </button>
            <button onclick="deliverPump(${p.id}, 'debt')" class="btn-warning py-2 rounded-lg font-medium text-white">
              <i class="fas fa-hand-holding-usd ml-2"></i>تسليم دين
            </button>
          </div>
        </div>
      `).join('') : '<p class="text-gray-400 text-center py-8">لا توجد محركات جاهزة للتسليم</p>'}
    </div>
  `;
}

async function deliverPump(id, payment_status) {
  if (!confirm(payment_status === 'paid' ? 'تأكيد التسليم كاش؟' : 'تأكيد التسليم بالدين؟')) return;
  const res = await API.put(`/api/pumps/${id}/deliver`, { payment_status });
  if (res.success) {
    showToast(res.message, 'success');
    loadDelivery();
  } else {
    showToast(res.message, 'error');
  }
}

// ============================
// Debts
// ============================
async function loadDebts() {
  const res = await API.get('/api/debts');
  const debts = res.debts || [];
  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6 flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 class="text-3xl font-bold text-white mb-2">إدارة الديون</h1>
        <p class="text-gray-400">الزبائن الذين لديهم ديون مستحقة</p>
      </div>
      <button onclick="processAllReminders()" class="btn-warning px-4 py-2 rounded-lg text-white text-sm">
        <i class="fas fa-bell ml-2"></i>تشغيل التذكيرات المستحقة
      </button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${debts.length ? debts.map(d => {
        const pct = d.total_amount > 0 ? (d.paid_amount / d.total_amount) * 100 : 0;
        const reminderBadge = d.reminder_enabled
          ? `<span class="status-badge bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded-full">
              <i class="fas fa-bell ml-1"></i>${d.reminder_frequency === 'weekly' ? 'أسبوعي' : 'شهري'}
            </span>`
          : `<span class="status-badge bg-gray-500/20 text-gray-400 text-xs px-2 py-1 rounded-full">
              <i class="fas fa-bell-slash ml-1"></i>بدون تذكير
            </span>`;
        const nextReminder = d.next_reminder_date
          ? `<p class="text-xs text-gray-500 mt-1"><i class="fas fa-clock ml-1"></i>التذكير القادم: ${formatDate(d.next_reminder_date)}</p>`
          : '';
        return `
          <div class="card p-5">
            <div class="flex items-start justify-between mb-3">
              <div>
                <h3 class="text-lg font-bold text-white">${escapeHtml(d.customer_name)}</h3>
                <p class="text-sm text-gray-400"><i class="fas fa-phone ml-1"></i>${escapeHtml(d.customer_phone)}</p>
                <p class="text-xs text-gray-500 mt-1">المحرك: ${escapeHtml(d.pump_name || '-')}</p>
                ${nextReminder}
              </div>
              <div class="text-left">
                <div class="text-xl font-bold text-yellow-400">${formatMoney(d.remaining_amount)}</div>
                <div class="text-xs text-gray-400">متبقي</div>
                <div class="mt-2">${reminderBadge}</div>
              </div>
            </div>
            <div class="mb-3">
              <div class="flex justify-between text-xs text-gray-400 mb-1">
                <span>مدفوع: ${formatMoney(d.paid_amount)}</span>
                <span>إجمالي: ${formatMoney(d.total_amount)}</span>
              </div>
              <div class="w-full bg-gray-700 rounded-full h-2">
                <div class="bg-gradient-to-l from-green-500 to-green-400 h-2 rounded-full" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <button onclick="payDebt(${d.id}, ${d.remaining_amount})" class="btn-success py-2 rounded-lg font-medium text-white text-xs">
                <i class="fas fa-money-bill ml-1"></i>تسديد
              </button>
              <button onclick='openReminderSettings(${JSON.stringify(d).replace(/'/g, "&#39;")})' class="btn-primary py-2 rounded-lg font-medium text-white text-xs">
                <i class="fas fa-cog ml-1"></i>التذكير
              </button>
              <button onclick="sendManualReminder(${d.id})" class="btn-warning py-2 rounded-lg font-medium text-white text-xs">
                <i class="fas fa-paper-plane ml-1"></i>إرسال الآن
              </button>
            </div>
          </div>
        `;
      }).join('') : '<p class="text-gray-400 text-center py-8 col-span-full">لا توجد ديون</p>'}
    </div>
  `;
}

// فتح نافذة إعدادات التذكير
function openReminderSettings(debt) {
  const freq = debt.reminder_frequency || 'none';
  const day = debt.reminder_day || 1;
  const enabled = debt.reminder_enabled ? 1 : 0;
  const weekDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  showModal(`
    <div class="card p-6 max-w-lg w-full">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-white"><i class="fas fa-bell ml-2 text-yellow-400"></i>إعدادات التذكير</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>
      <div class="bg-gray-800/50 p-4 rounded-lg mb-5">
        <p class="text-sm text-gray-400">الزبون: <span class="text-white font-semibold">${escapeHtml(debt.customer_name)}</span></p>
        <p class="text-sm text-gray-400">المتبقي: <span class="text-yellow-400 font-bold">${formatMoney(debt.remaining_amount)}</span></p>
      </div>
      <form onsubmit="submitReminderSettings(event, ${debt.id})">
        <div class="mb-4">
          <label class="block text-sm text-gray-300 mb-2 font-semibold">تفعيل التذكير</label>
          <label class="flex items-center gap-3 cursor-pointer bg-gray-800 p-3 rounded-lg">
            <input type="checkbox" id="reminderEnabled" ${enabled ? 'checked' : ''} class="w-5 h-5">
            <span class="text-white">إرسال إشعار تلقائي للزبون بشكل دوري</span>
          </label>
        </div>
        <div class="mb-4">
          <label class="block text-sm text-gray-300 mb-2 font-semibold">تكرار التذكير</label>
          <div class="grid grid-cols-3 gap-2">
            <label class="reminder-option ${freq === 'none' ? 'selected' : ''} cursor-pointer bg-gray-800 p-3 rounded-lg text-center border-2 ${freq === 'none' ? 'border-blue-500' : 'border-transparent'}">
              <input type="radio" name="reminderFreq" value="none" ${freq === 'none' ? 'checked' : ''} class="hidden" onchange="updateFreqUI()">
              <i class="fas fa-ban text-gray-400 text-xl mb-1"></i>
              <div class="text-sm text-white">بدون</div>
            </label>
            <label class="reminder-option ${freq === 'weekly' ? 'selected' : ''} cursor-pointer bg-gray-800 p-3 rounded-lg text-center border-2 ${freq === 'weekly' ? 'border-blue-500' : 'border-transparent'}">
              <input type="radio" name="reminderFreq" value="weekly" ${freq === 'weekly' ? 'checked' : ''} class="hidden" onchange="updateFreqUI()">
              <i class="fas fa-calendar-week text-blue-400 text-xl mb-1"></i>
              <div class="text-sm text-white">أسبوعي</div>
            </label>
            <label class="reminder-option ${freq === 'monthly' ? 'selected' : ''} cursor-pointer bg-gray-800 p-3 rounded-lg text-center border-2 ${freq === 'monthly' ? 'border-blue-500' : 'border-transparent'}">
              <input type="radio" name="reminderFreq" value="monthly" ${freq === 'monthly' ? 'checked' : ''} class="hidden" onchange="updateFreqUI()">
              <i class="fas fa-calendar-alt text-purple-400 text-xl mb-1"></i>
              <div class="text-sm text-white">شهري</div>
            </label>
          </div>
        </div>
        <div id="weeklyDayWrap" class="mb-4 ${freq === 'weekly' ? '' : 'hidden'}">
          <label class="block text-sm text-gray-300 mb-2 font-semibold">اليوم من الأسبوع</label>
          <select id="weeklyDay" class="w-full px-4 py-3 rounded-lg bg-gray-800 text-white">
            ${weekDays.map((d, i) => `<option value="${i}" ${i === day ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>
        <div id="monthlyDayWrap" class="mb-6 ${freq === 'monthly' ? '' : 'hidden'}">
          <label class="block text-sm text-gray-300 mb-2 font-semibold">اليوم من الشهر (1-28)</label>
          <input type="number" id="monthlyDay" min="1" max="28" value="${Math.min(day, 28)}" class="w-full px-4 py-3 rounded-lg bg-gray-800 text-white">
        </div>
        <div class="flex gap-3">
          <button type="button" onclick="closeModal()" class="flex-1 px-4 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white">إلغاء</button>
          <button type="submit" class="flex-1 btn-primary py-3 rounded-lg font-semibold text-white">حفظ الإعدادات</button>
        </div>
      </form>
    </div>
  `);
}

function updateFreqUI() {
  const freq = document.querySelector('input[name="reminderFreq"]:checked')?.value;
  document.getElementById('weeklyDayWrap').classList.toggle('hidden', freq !== 'weekly');
  document.getElementById('monthlyDayWrap').classList.toggle('hidden', freq !== 'monthly');
  document.querySelectorAll('.reminder-option').forEach(el => {
    const v = el.querySelector('input').value;
    el.classList.toggle('border-blue-500', v === freq);
    el.classList.toggle('border-transparent', v !== freq);
  });
}

async function submitReminderSettings(e, debtId) {
  e.preventDefault();
  const enabled = document.getElementById('reminderEnabled').checked;
  const freq = document.querySelector('input[name="reminderFreq"]:checked')?.value || 'none';
  let day = 1;
  if (freq === 'weekly') day = parseInt(document.getElementById('weeklyDay').value);
  else if (freq === 'monthly') day = parseInt(document.getElementById('monthlyDay').value);
  const res = await API.put(`/api/debts/${debtId}/reminder`, {
    reminder_frequency: freq,
    reminder_day: day,
    reminder_enabled: enabled && freq !== 'none'
  });
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    loadDebts();
  } else {
    showToast(res.message || 'خطأ', 'error');
  }
}

async function sendManualReminder(debtId) {
  if (!confirm('هل تريد إرسال تذكير للزبون الآن؟')) return;
  const res = await API.post(`/api/debts/${debtId}/send-reminder`, {});
  if (res.success) {
    showToast(res.message, 'success');
    loadDebts();
  } else {
    showToast(res.message || 'خطأ', 'error');
  }
}

async function processAllReminders() {
  const res = await API.post('/api/debts/process-reminders', {});
  if (res.success) {
    showToast(res.message, 'success');
    loadDebts();
  } else {
    showToast('خطأ في معالجة التذكيرات', 'error');
  }
}

function payDebt(id, max) {
  showModal(`
    <div class="card p-6 max-w-md w-full">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-white">تسديد دفعة</h2>
        <button onclick="closeModal()" class="text-gray-400 hover:text-white"><i class="fas fa-times text-xl"></i></button>
      </div>
      <p class="text-gray-400 mb-4">المبلغ المتبقي: <span class="text-yellow-400 font-bold">${formatMoney(max)}</span></p>
      <form onsubmit="submitDebtPayment(event, ${id})">
        <div class="mb-4">
          <label class="block text-sm text-gray-300 mb-2">مبلغ الدفعة *</label>
          <input type="number" id="debtAmount" class="w-full px-4 py-3 rounded-lg" min="1" max="${max}" required>
        </div>
        <div class="mb-6">
          <label class="block text-sm text-gray-300 mb-2">ملاحظات</label>
          <input type="text" id="debtNotes" class="w-full px-4 py-3 rounded-lg" placeholder="اختياري">
        </div>
        <div class="flex gap-3">
          <button type="button" onclick="closeModal()" class="flex-1 px-4 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white">إلغاء</button>
          <button type="submit" class="flex-1 btn-success py-3 rounded-lg font-semibold text-white">تسديد</button>
        </div>
      </form>
    </div>
  `);
}

async function submitDebtPayment(e, id) {
  e.preventDefault();
  const amount = parseFloat(document.getElementById('debtAmount').value);
  const notes = document.getElementById('debtNotes').value.trim();
  const res = await API.post(`/api/debts/${id}/pay`, { amount, notes });
  if (res.success) {
    showToast(res.message, 'success');
    closeModal();
    loadDebts();
  } else {
    showToast(res.message, 'error');
  }
}

// ============================
// Messages / Chat
// ============================
async function loadMessages() {
  const res = await API.get(`/api/messages/conversations/${State.currentUser.id}`);
  const conversations = res.conversations || [];

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">الرسائل</h1>
      <p class="text-gray-400">محادثاتك مع ${State.currentUser.user_type === 'customer' ? 'الفنيين' : 'الزبائن'}</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-4 lg:col-span-1">
        <h3 class="font-bold text-white mb-3"><i class="fas fa-comments ml-2"></i>المحادثات</h3>
        <div class="space-y-2">
          ${conversations.length ? conversations.map(c => `
            <div onclick="openChat(${c.other_user_id}, '${escapeHtml(c.other_user_name).replace(/'/g, '&#39;')}')" class="glass-effect p-3 rounded-lg cursor-pointer hover:bg-blue-500/10 transition">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                  ${escapeHtml((c.other_user_name || 'U').charAt(0))}
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between">
                    <span class="font-semibold text-white truncate">${escapeHtml(c.other_user_name)}</span>
                    ${c.unread_count > 0 ? `<span class="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">${c.unread_count}</span>` : ''}
                  </div>
                  <p class="text-xs text-gray-400 truncate">${escapeHtml(c.last_message || '')}</p>
                </div>
              </div>
            </div>
          `).join('') : '<p class="text-gray-400 text-center py-8 text-sm">لا توجد محادثات</p>'}
        </div>
      </div>

      <div class="card p-4 lg:col-span-2" id="chatArea">
        <div class="flex flex-col items-center justify-center h-full py-20 text-gray-500">
          <i class="fas fa-comments text-5xl mb-3"></i>
          <p>اختر محادثة لبدء المراسلة</p>
        </div>
      </div>
    </div>
  `;
}

async function openChat(userId, userName, pumpId) {
  State.chatPartnerId = userId;
  State.chatPumpId = pumpId || null;

  // إذا كنا في صفحة الرسائل، استبدل منطقة المحادثة فقط
  if (State.currentTab !== 'messages') {
    showTab('messages');
    setTimeout(() => openChat(userId, userName, pumpId), 300);
    return;
  }

  const res = await API.get(`/api/messages/${State.currentUser.id}/${userId}${pumpId ? '?pump_id=' + pumpId : ''}`);
  const messages = res.messages || [];

  document.getElementById('chatArea').innerHTML = `
    <div class="flex items-center gap-3 pb-3 border-b border-slate-700 mb-3">
      <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
        ${escapeHtml((userName || 'U').charAt(0))}
      </div>
      <div>
        <h3 class="font-bold text-white">${escapeHtml(userName)}</h3>
        ${pumpId ? '<p class="text-xs text-gray-400">بخصوص محرك #' + pumpId + '</p>' : ''}
      </div>
    </div>

    <div class="chat-container">
      <div class="chat-messages" id="chatMessages">
        ${messages.length ? messages.map(m => renderChatMessage(m)).join('') : '<p class="text-center text-gray-500 py-8">لا توجد رسائل بعد</p>'}
      </div>
      <form onsubmit="sendChatMessage(event)" class="flex gap-2 pt-3 border-t border-slate-700">
        <input type="text" id="chatInput" class="flex-1 px-4 py-2 rounded-lg" placeholder="اكتب رسالة..." required autocomplete="off">
        <button type="submit" class="btn-primary px-5 rounded-lg text-white">
          <i class="fas fa-paper-plane"></i>
        </button>
      </form>
    </div>
  `;
  scrollChatToBottom();
}

function renderChatMessage(m) {
  const isSent = m.sender_id === State.currentUser.id;
  return `
    <div class="flex ${isSent ? 'justify-start' : 'justify-end'} mb-2">
      <div class="chat-message ${isSent ? 'chat-message-sent' : 'chat-message-received'}">
        <div>${escapeHtml(m.message_text || '')}</div>
        ${m.image_url ? `<img src="${m.image_url}" class="mt-2 rounded-lg max-w-full">` : ''}
        <div class="text-xs opacity-70 mt-1">${formatDateTime(m.created_at)}</div>
      </div>
    </div>
  `;
}

function scrollChatToBottom() {
  const cm = document.getElementById('chatMessages');
  if (cm) cm.scrollTop = cm.scrollHeight;
}

async function sendChatMessage(e) {
  e.preventDefault();
  const text = document.getElementById('chatInput').value.trim();
  if (!text) return;
  const data = {
    sender_id: State.currentUser.id,
    receiver_id: State.chatPartnerId,
    pump_id: State.chatPumpId || null,
    message_text: text,
  };
  document.getElementById('chatInput').value = '';
  const res = await API.post('/api/messages', data);
  if (res.success) {
    // إضافة الرسالة محلياً للحصول على استجابة سريعة
    const cm = document.getElementById('chatMessages');
    if (cm) {
      // أزل رسالة "لا توجد رسائل" إن وجدت
      if (cm.querySelector('p.text-center')) cm.innerHTML = '';
      cm.insertAdjacentHTML('beforeend', renderChatMessage({
        sender_id: State.currentUser.id,
        message_text: text,
        created_at: new Date().toISOString(),
      }));
      scrollChatToBottom();
    }
  } else {
    showToast(res.message, 'error');
  }
}

// ============================
// Reports
// ============================
async function loadReports() {
  const [statsRes, pumpsRes, debtsRes] = await Promise.all([
    API.get('/api/stats/dashboard'),
    API.get('/api/pumps'),
    API.get('/api/debts'),
  ]);
  const stats = statsRes.stats || {};
  const pumps = pumpsRes.pumps || [];
  const debts = debtsRes.debts || [];

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">التقارير والإحصائيات</h1>
      <p class="text-gray-400">تقارير شاملة عن أداء الورشة</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div class="card p-6">
        <h3 class="text-sm text-gray-400 mb-2">إجمالي الإيرادات</h3>
        <div class="text-3xl font-bold text-green-400">${formatMoney(stats.total_revenue)}</div>
        <p class="text-xs text-gray-500 mt-2">من المحركات المسلّمة كاش</p>
      </div>
      <div class="card p-6">
        <h3 class="text-sm text-gray-400 mb-2">إجمالي الديون</h3>
        <div class="text-3xl font-bold text-yellow-400">${formatMoney(stats.total_debt)}</div>
        <p class="text-xs text-gray-500 mt-2">من ${debts.length} زبون</p>
      </div>
      <div class="card p-6">
        <h3 class="text-sm text-gray-400 mb-2">معدل الإنجاز</h3>
        <div class="text-3xl font-bold text-blue-400">${stats.total_pumps ? Math.round((stats.delivered / stats.total_pumps) * 100) : 0}%</div>
        <p class="text-xs text-gray-500 mt-2">${stats.delivered} من ${stats.total_pumps} محرك</p>
      </div>
    </div>

    <div class="card p-6 mb-6">
      <h2 class="text-xl font-bold text-white mb-4">توزيع حالات المحركات</h2>
      <div class="space-y-3">
        ${reportBar('غير مصلحة', stats.unrepaired, stats.total_pumps, 'red')}
        ${reportBar('قيد التصليح', stats.in_progress, stats.total_pumps, 'yellow')}
        ${reportBar('جاهزة', stats.ready, stats.total_pumps, 'green')}
        ${reportBar('تم التسليم', stats.delivered, stats.total_pumps, 'blue')}
      </div>
    </div>

    <div class="card p-6">
      <h2 class="text-xl font-bold text-white mb-4">آخر المحركات المسجّلة</h2>
      <div class="space-y-2">
        ${pumps.slice(0, 10).map(p => `
          <div class="glass-effect p-3 rounded-lg flex items-center justify-between">
            <div>
              <div class="font-semibold text-white text-sm">${escapeHtml(p.pump_name)} - ${escapeHtml(p.customer_name || '-')}</div>
              <div class="text-xs text-gray-400">${formatDate(p.entry_date)}</div>
            </div>
            ${getStatusBadge(p.status, p.payment_status)}
          </div>
        `).join('') || '<p class="text-gray-400 text-center py-4">لا توجد بيانات</p>'}
      </div>
    </div>
  `;
}

function reportBar(label, value, total, color) {
  const pct = total ? (value / total) * 100 : 0;
  return `
    <div>
      <div class="flex justify-between text-sm mb-1">
        <span class="text-gray-300">${label}</span>
        <span class="text-${color}-400 font-bold">${value} (${Math.round(pct)}%)</span>
      </div>
      <div class="w-full bg-gray-700 rounded-full h-2">
        <div class="bg-${color}-500 h-2 rounded-full transition-all" style="width: ${pct}%"></div>
      </div>
    </div>
  `;
}

// ============================
// Customer: Home Dashboard
// ============================
async function loadCustomerHome() {
  const [statsRes, pumpsRes, notifRes] = await Promise.all([
    API.get(`/api/stats/customer/${State.currentUser.id}`),
    API.get(`/api/pumps?customer_id=${State.currentUser.id}`),
    API.get(`/api/notifications/${State.currentUser.id}`),
  ]);
  const stats = statsRes.stats || {};
  const pumps = pumpsRes.pumps || [];
  const notifs = (notifRes.notifications || []).slice(0, 5);

  const ready = pumps.filter(p => p.status === 'ready');
  const inRepair = pumps.filter(p => p.status === 'unrepaired' || p.status === 'in_progress');
  const history = pumps.filter(p => p.status === 'delivered');

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">مرحباً، ${escapeHtml(State.currentUser.full_name)}</h1>
      <p class="text-gray-400">متابعة حالة محركاتك في الورشة</p>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      ${statCard('إجمالي المحركات', stats.total, 'cog', 'blue')}
      ${statCard('قيد التصليح', stats.in_repair, 'wrench', 'yellow')}
      ${statCard('جاهزة', stats.ready, 'check-circle', 'green')}
      ${statCard('ديوني', formatMoney(stats.debt), 'money-bill-wave', 'orange', true)}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <div class="customer-section-green card p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
            <i class="fas fa-check-double text-green-400"></i>
          </div>
          <h2 class="text-xl font-bold text-white">جاهزة للاستلام (${ready.length})</h2>
        </div>
        <div class="space-y-3">
          ${ready.length ? ready.map(p => customerPumpMini(p)).join('') : '<p class="text-gray-400 text-center py-4">لا توجد محركات جاهزة</p>'}
        </div>
      </div>

      <div class="customer-section-red card p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
            <i class="fas fa-wrench text-red-400"></i>
          </div>
          <h2 class="text-xl font-bold text-white">قيد التصليح (${inRepair.length})</h2>
        </div>
        <div class="space-y-3">
          ${inRepair.length ? inRepair.map(p => customerPumpMini(p)).join('') : '<p class="text-gray-400 text-center py-4">لا توجد محركات قيد التصليح</p>'}
        </div>
      </div>

      <div class="customer-section-history card p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <i class="fas fa-history text-blue-400"></i>
          </div>
          <h2 class="text-xl font-bold text-white">السجل (${history.length})</h2>
        </div>
        <div class="space-y-3">
          ${history.length ? history.slice(0, 5).map(p => customerPumpMini(p)).join('') : '<p class="text-gray-400 text-center py-4">لا يوجد سجل</p>'}
        </div>
      </div>

      <div class="customer-section-debt card p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
            <i class="fas fa-bell text-yellow-400"></i>
          </div>
          <h2 class="text-xl font-bold text-white">آخر الإشعارات</h2>
        </div>
        <div class="space-y-3">
          ${notifs.length ? notifs.map(n => `
            <div class="glass-effect p-3 rounded-lg">
              <div class="font-semibold text-white text-sm">${escapeHtml(n.title)}</div>
              <div class="text-xs text-gray-400 mt-1">${escapeHtml(n.message)}</div>
              <div class="text-xs text-gray-500 mt-1">${formatDateTime(n.created_at)}</div>
            </div>
          `).join('') : '<p class="text-gray-400 text-center py-4">لا توجد إشعارات</p>'}
        </div>
      </div>
    </div>
  `;
}

function customerPumpMini(p) {
  return `
    <div class="glass-effect p-3 rounded-lg cursor-pointer hover:bg-blue-500/5" onclick="viewPumpDetails(${p.id})">
      <div class="flex items-center justify-between mb-1">
        <div class="font-semibold text-white text-sm">${escapeHtml(p.pump_name)}</div>
        ${getStatusBadge(p.status, p.payment_status)}
      </div>
      <div class="text-xs text-gray-400">${escapeHtml(p.pump_type)}${p.power ? ' - ' + escapeHtml(p.power) : ''}</div>
      ${p.actual_price ? `<div class="text-xs text-green-400 mt-1">السعر: ${formatMoney(p.actual_price)}</div>` : (p.estimated_price ? `<div class="text-xs text-yellow-400 mt-1">تقديري: ${formatMoney(p.estimated_price)}</div>` : '')}
    </div>
  `;
}

// ============================
// Customer: My Pumps
// ============================
async function loadMyPumps() {
  const res = await API.get(`/api/pumps?customer_id=${State.currentUser.id}`);
  const pumps = res.pumps || [];
  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">محركاتي</h1>
      <p class="text-gray-400">جميع محركاتك في الورشة (${pumps.length})</p>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${pumps.length ? pumps.map(p => `
        <div class="card p-5 engine-card">
          <div class="flex items-start justify-between mb-3">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-2 flex-wrap">
                <h3 class="text-lg font-bold text-white">${escapeHtml(p.pump_name)}</h3>
                ${getStatusBadge(p.status, p.payment_status)}
              </div>
              <p class="text-sm text-gray-300"><i class="fas fa-cog text-blue-400 ml-1"></i>${escapeHtml(p.pump_type)}${p.power ? ' - ' + escapeHtml(p.power) : ''}</p>
              ${p.fault_description ? `<p class="text-sm text-gray-400 mt-1"><i class="fas fa-exclamation-triangle text-orange-400 ml-1"></i>${escapeHtml(p.fault_description)}</p>` : ''}
              <p class="text-xs text-gray-500 mt-2">دخل: ${formatDate(p.entry_date)}</p>
              ${p.expected_delivery_date ? `<p class="text-xs text-gray-500">متوقع: ${formatDate(p.expected_delivery_date)}</p>` : ''}
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="viewPumpDetails(${p.id})" class="px-3 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-sm font-medium">
              <i class="fas fa-eye ml-1"></i>التفاصيل
            </button>
            ${p.technician_id ? `
              <button onclick="openChat(${p.technician_id}, '${escapeHtml(p.technician_name || 'الفني').replace(/'/g, '&#39;')}', ${p.id})" class="px-3 py-2 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-sm font-medium">
                <i class="fas fa-comment ml-1"></i>مراسلة الفني
              </button>
            ` : '<div></div>'}
          </div>
        </div>
      `).join('') : '<p class="text-gray-400 text-center py-8 col-span-full">لا توجد محركات لديك</p>'}
    </div>
  `;
}

// ============================
// Customer: Notifications
// ============================
let _notifFilter = 'all';
async function loadNotifications() {
  const res = await API.get(`/api/notifications/${State.currentUser.id}`);
  const all = res.notifications || [];
  const unreadCount = all.filter(n => !n.is_read).length;

  let notifs = all;
  if (_notifFilter === 'unread') notifs = all.filter(n => !n.is_read);
  else if (_notifFilter !== 'all') notifs = all.filter(n => n.notification_type === _notifFilter);

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6 flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 class="text-3xl font-bold text-white mb-2"><i class="fas fa-bell ml-2 text-yellow-400"></i>الإشعارات</h1>
        <p class="text-gray-400">جميع إشعاراتك (${all.length}) - غير مقروءة: <span class="text-blue-400 font-bold">${unreadCount}</span></p>
      </div>
      <div class="flex gap-2">
        ${unreadCount > 0 ? `<button onclick="customerMarkAllRead()" class="btn-primary px-3 py-2 rounded-lg text-white text-sm">
          <i class="fas fa-check-double ml-1"></i>قراءة الكل
        </button>` : ''}
        <button onclick="clearReadNotifs()" class="bg-gray-700 hover:bg-gray-600 px-3 py-2 rounded-lg text-white text-sm">
          <i class="fas fa-trash ml-1"></i>حذف المقروءة
        </button>
      </div>
    </div>

    <div class="flex gap-2 mb-4 flex-wrap">
      ${notifFilterBtn('all', 'الكل', all.length)}
      ${notifFilterBtn('unread', 'غير مقروءة', unreadCount)}
      ${notifFilterBtn('success', 'نجاح', all.filter(n => n.notification_type === 'success').length)}
      ${notifFilterBtn('warning', 'تحذير', all.filter(n => n.notification_type === 'warning').length)}
      ${notifFilterBtn('info', 'معلومة', all.filter(n => n.notification_type === 'info').length)}
      ${notifFilterBtn('error', 'خطأ', all.filter(n => n.notification_type === 'error').length)}
    </div>

    <div class="space-y-3">
      ${notifs.length ? notifs.map(n => {
        const colors = { success: 'green', warning: 'yellow', error: 'red', info: 'blue' };
        const icons = { success: 'check-circle', warning: 'exclamation-triangle', error: 'times-circle', info: 'info-circle' };
        const c = colors[n.notification_type] || 'blue';
        const iconName = n.icon || icons[n.notification_type] || 'info-circle';
        const priorityBadge = n.priority === 'urgent' ? '<span class="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full mr-2">عاجل</span>' :
                              n.priority === 'high' ? '<span class="bg-orange-500 text-white text-xs px-2 py-0.5 rounded-full mr-2">مهم</span>' : '';
        return `
          <div class="card p-4 flex items-start gap-3 ${n.is_read ? 'opacity-75' : 'border-r-4 border-r-' + c + '-500'}">
            <div class="w-12 h-12 rounded-full bg-${c}-500/20 flex items-center justify-center flex-shrink-0">
              <i class="fas fa-${iconName} text-${c}-400 text-xl"></i>
            </div>
            <div class="flex-1">
              <div class="flex items-center justify-between flex-wrap gap-2">
                <div class="font-semibold text-white">${priorityBadge}${escapeHtml(n.title)}</div>
                ${!n.is_read ? '<span class="w-2 h-2 rounded-full bg-blue-500"></span>' : ''}
              </div>
              <div class="text-sm text-gray-400 mt-1">${escapeHtml(n.message)}</div>
              <div class="flex items-center justify-between mt-2">
                <div class="text-xs text-gray-500">${formatDateTime(n.created_at)}</div>
                <div class="flex gap-2">
                  ${!n.is_read ? `<button onclick="customerMarkOneRead(${n.id})" class="text-xs text-blue-400 hover:underline"><i class="fas fa-check ml-1"></i>تحديد كمقروء</button>` : ''}
                  <button onclick="customerDeleteNotif(${n.id})" class="text-xs text-red-400 hover:underline"><i class="fas fa-trash ml-1"></i>حذف</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('') : '<p class="text-gray-400 text-center py-12"><i class="fas fa-bell-slash text-4xl mb-3 block"></i>لا توجد إشعارات في هذا التصنيف</p>'}
    </div>
  `;
}

function notifFilterBtn(key, label, count) {
  const active = _notifFilter === key;
  return `<button onclick="setNotifFilter('${key}')" class="px-3 py-2 rounded-lg text-sm ${active ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}">${label} ${count > 0 ? `<span class="text-xs opacity-75">(${count})</span>` : ''}</button>`;
}
function setNotifFilter(f) { _notifFilter = f; loadNotifications(); }

async function customerMarkOneRead(id) {
  await API.put(`/api/notifications/${id}/read`);
  loadNotifications();
  checkUnreadMessages();
}
async function customerMarkAllRead() {
  await API.put(`/api/notifications/read-all/${State.currentUser.id}`);
  showToast('تم تحديد الكل كمقروء', 'success');
  loadNotifications();
  checkUnreadMessages();
}
async function customerDeleteNotif(id) {
  if (!confirm('هل تريد حذف هذا الإشعار؟')) return;
  await API.delete(`/api/notifications/${id}`);
  loadNotifications();
  checkUnreadMessages();
}
async function clearReadNotifs() {
  if (!confirm('حذف جميع الإشعارات المقروءة؟')) return;
  await API.delete(`/api/notifications/clear-read/${State.currentUser.id}`);
  showToast('تم حذف الإشعارات المقروءة', 'success');
  loadNotifications();
}

// ============================
// Customer: My Debts
// ============================
async function loadMyDebts() {
  const res = await API.get(`/api/debts?customer_id=${State.currentUser.id}`);
  const debts = res.debts || [];
  const total = debts.reduce((s, d) => s + (d.remaining_amount || 0), 0);
  const totalPaid = debts.reduce((s, d) => s + (d.paid_amount || 0), 0);
  const totalOrig = debts.reduce((s, d) => s + (d.total_amount || 0), 0);
  const activeReminder = debts.find(d => d.reminder_enabled);

  document.getElementById('mainContent').innerHTML = `
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-white mb-2">ديوني</h1>
      <p class="text-gray-400">إجمالي الدين المستحق: <span class="text-yellow-400 font-bold">${formatMoney(total)}</span></p>
    </div>

    ${activeReminder ? `
      <div class="card p-4 mb-4 border-r-4 border-yellow-500 bg-yellow-500/10">
        <div class="flex items-center gap-3">
          <i class="fas fa-bell text-yellow-400 text-2xl"></i>
          <div class="flex-1">
            <div class="font-semibold text-white">تذكير ${activeReminder.reminder_frequency === 'weekly' ? 'أسبوعي' : 'شهري'} نشط</div>
            <div class="text-sm text-gray-300">سيتم إرسال تذكير دوري بالدين المستحق${activeReminder.next_reminder_date ? ` - التذكير القادم: ${formatDate(activeReminder.next_reminder_date)}` : ''}</div>
          </div>
        </div>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <div class="card p-4 text-center">
        <div class="text-xs text-gray-400 mb-1">الإجمالي</div>
        <div class="text-xl font-bold text-white">${formatMoney(totalOrig)}</div>
      </div>
      <div class="card p-4 text-center">
        <div class="text-xs text-gray-400 mb-1">المدفوع</div>
        <div class="text-xl font-bold text-green-400">${formatMoney(totalPaid)}</div>
      </div>
      <div class="card p-4 text-center">
        <div class="text-xs text-gray-400 mb-1">المتبقي</div>
        <div class="text-xl font-bold text-yellow-400">${formatMoney(total)}</div>
      </div>
    </div>

    <div class="space-y-4">
      ${debts.length ? debts.map(d => {
        const pct = d.total_amount > 0 ? (d.paid_amount / d.total_amount) * 100 : 0;
        const reminderInfo = d.reminder_enabled
          ? `<div class="mt-2 flex items-center gap-2 text-xs text-yellow-400">
              <i class="fas fa-bell"></i>
              <span>تذكير ${d.reminder_frequency === 'weekly' ? 'أسبوعي' : 'شهري'} مفعّل${d.next_reminder_date ? ` - القادم: ${formatDate(d.next_reminder_date)}` : ''}</span>
            </div>` : '';
        return `
          <div class="card p-5">
            <div class="flex items-start justify-between mb-3">
              <div>
                <h3 class="text-lg font-bold text-white">المحرك: ${escapeHtml(d.pump_name || '-')}</h3>
                <p class="text-xs text-gray-500 mt-1">${formatDate(d.created_at)}</p>
                ${reminderInfo}
              </div>
              <div class="text-left">
                <div class="text-xl font-bold text-yellow-400">${formatMoney(d.remaining_amount)}</div>
                <div class="text-xs text-gray-400">متبقي</div>
              </div>
            </div>
            <div>
              <div class="flex justify-between text-xs text-gray-400 mb-1">
                <span>مدفوع: ${formatMoney(d.paid_amount)} (${Math.round(pct)}%)</span>
                <span>إجمالي: ${formatMoney(d.total_amount)}</span>
              </div>
              <div class="w-full bg-gray-700 rounded-full h-2">
                <div class="bg-gradient-to-l from-green-500 to-green-400 h-2 rounded-full" style="width: ${pct}%"></div>
              </div>
            </div>
          </div>
        `;
      }).join('') : '<p class="text-gray-400 text-center py-8">لا توجد ديون عليك</p>'}
    </div>
  `;
}

// ============================
// Init
// ============================
document.addEventListener('DOMContentLoaded', async () => {
  const sessionId = localStorage.getItem('ws_session_id');
  const userStr = localStorage.getItem('ws_user');
  if (sessionId && userStr) {
    State.sessionId = sessionId;
    State.currentUser = JSON.parse(userStr);
    // التحقق من الجلسة
    const res = await API.get('/api/auth/me');
    if (res.success) {
      State.currentUser = res.user;
      renderApp();
      return;
    }
  }
  renderLogin();
});
