/* ========== چارطاق کافه — Admin Panel ========== */

const API = '';
let token = localStorage.getItem('cafe-token');
let data = { settings: {}, categories: [], products: [], orders: [], calls: [] };
let currentPage = 'dashboard';
let unsubscribeSSE = null;

// --- Auth ---
function doLogin() {
  const pw = document.getElementById('loginPassword').value;
  CafeAPI.request('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: pw })
  })
  .then(r => r.json())
  .then(d => {
    if (d.success) {
      token = d.token;
      localStorage.setItem('cafe-token', token);
      showAdmin();
    } else {
      showToast(d.error || 'رمز اشتباه است', 'error');
    }
  })
  .catch(() => showToast('خطا در ارتباط', 'error'));
}

function doLogout() {
  token = null;
  localStorage.removeItem('cafe-token');
  document.getElementById('adminLayout').style.display = 'none';
  document.getElementById('loginPage').style.display = 'flex';
  if (unsubscribeSSE) unsubscribeSSE();
}

function showAdmin() {
  document.getElementById('loginPage').style.display = 'none';
  document.getElementById('adminLayout').style.display = 'flex';
  loadAllData();
  connectSSE();
}

// --- Data ---
async function loadAllData() {
  try {
    const [menuRes, ordersRes, callsRes] = await Promise.all([
      CafeAPI.request('/api/menu').then(r => r.json()),
      CafeAPI.request('/api/orders').then(r => r.json()),
      CafeAPI.request('/api/calls').then(r => r.json())
    ]);
    if (ordersRes && ordersRes.error) { doLogout(); showToast('نشست منقضی شده؛ دوباره وارد شوید', 'error'); return; }
    data.settings = menuRes.settings;
    data.categories = menuRes.categories;
    data.products = menuRes.products;
    data.orders = ordersRes;
    data.calls = callsRes;
    updateBadges();
    renderPage();
  } catch (e) {
    showToast('خطا در بارگذاری', 'error');
  }
}

function updateBadges() {
  const pendingOrders = data.orders.filter(o => o.status === 'pending').length;
  const unseenCalls = data.calls.filter(c => !c.seen).length;
  const oEl = document.getElementById('ordersCount');
  const cEl = document.getElementById('callsCount');
  oEl.textContent = pendingOrders;
  oEl.style.display = pendingOrders > 0 ? 'inline-flex' : 'none';
  cEl.textContent = unseenCalls;
  cEl.style.display = unseenCalls > 0 ? 'inline-flex' : 'none';
}

// --- SSE ---
async function connectSSE() {
  if (unsubscribeSSE) unsubscribeSSE();
  unsubscribeSSE = await CafeAPI.subscribe((msg) => {
    if (msg.type === 'order') {
      data.orders.unshift(msg.data);
      updateBadges();
      if (currentPage === 'orders' || currentPage === 'dashboard') renderPage();
      showToast(`سفارش جدید از میز ${msg.data.tableNumber}!`, 'success');
      playNotifSound();
    }
    if (msg.type === 'call') {
      data.calls.unshift(msg.data);
      updateBadges();
      if (currentPage === 'calls' || currentPage === 'dashboard') renderPage();
      showToast(`میز ${msg.data.tableNumber} گارسون خواست!`, 'success');
      playNotifSound();
    }
  });
}

function playNotifSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    gain.gain.value = 0.3;
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.frequency.value = 1000;
      gain2.gain.value = 0.3;
      osc2.start();
      osc2.stop(ctx.currentTime + 0.2);
    }, 200);
  } catch {}
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

// --- Navigation ---
function goPage(page) {
  currentPage = page;
  document.querySelectorAll('.admin-nav-item').forEach(b => b.classList.remove('active'));
  document.querySelector(`.admin-nav-item[data-page="${page}"]`)?.classList.add('active');
  renderPage();
  // Close mobile sidebar
  document.getElementById('adminSidebar').classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('adminSidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('open');
}

// --- Render Pages ---
function renderPage() {
  const main = document.getElementById('adminMain');
  switch (currentPage) {
    case 'dashboard': main.innerHTML = renderDashboard(); break;
    case 'categories': main.innerHTML = renderCategories(); break;
    case 'products': main.innerHTML = renderProducts(); break;
    case 'orders': main.innerHTML = renderOrders(); break;
    case 'calls': main.innerHTML = renderCalls(); break;
    case 'settings': main.innerHTML = renderSettings(); break;
  }
  refreshIcons();
}

// --- Dashboard ---
function renderDashboard() {
  const totalProducts = data.products.length;
  const totalCats = data.categories.length;
  const pendingOrders = data.orders.filter(o => o.status === 'pending').length;
  const unseenCalls = data.calls.filter(c => !c.seen).length;
  const availProducts = data.products.filter(p => p.available).length;

  return `
    <div class="page-header"><h2><i data-lucide="layout-dashboard"></i> داشبورد</h2></div>
    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-card__icon"><i data-lucide="utensils"></i></div>
        <div><div class="stat-card__value">${totalProducts}</div><div class="stat-card__label">محصول</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon"><i data-lucide="folder-tree"></i></div>
        <div><div class="stat-card__value">${totalCats}</div><div class="stat-card__label">دسته‌بندی</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon"><i data-lucide="clipboard-list"></i></div>
        <div><div class="stat-card__value">${pendingOrders}</div><div class="stat-card__label">سفارش در انتظار</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon"><i data-lucide="bell-ring"></i></div>
        <div><div class="stat-card__value">${unseenCalls}</div><div class="stat-card__label">درخواست گارسون</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon"><i data-lucide="check-circle-2"></i></div>
        <div><div class="stat-card__value">${availProducts}</div><div class="stat-card__label">محصول موجود</div></div>
      </div>
    </div>
    ${pendingOrders > 0 ? `<h3 style="margin-bottom:16px">آخرین سفارشات در انتظار</h3>` + data.orders.filter(o => o.status === 'pending').slice(0, 5).map(o => renderOrderCard(o)).join('') : ''}
    ${unseenCalls > 0 ? `<h3 style="margin:24px 0 16px">درخواست‌های گارسون</h3>` + data.calls.filter(c => !c.seen).slice(0, 5).map(c => renderCallCard(c)).join('') : ''}
  `;
}

// --- Categories ---
const LUCIDE_CAT_ICONS = [
  ['coffee', 'قهوه و نوشیدنی گرم'],
  ['cup-soda', 'نوشیدنی سرد'],
  ['leaf', 'چای و دمنوش'],
  ['milk', 'شیک و اسموتی'],
  ['martini', 'موکتل'],
  ['pizza', 'پیتزا'],
  ['sandwich', 'برگر و ساندویچ'],
  ['drumstick', 'سوخاری و مرغ'],
  ['utensils', 'پاستا و غذا'],
  ['flame', 'استیک و گریل'],
  ['salad', 'سالاد'],
  ['soup', 'پیش‌غذا و سوپ'],
  ['cake-slice', 'کیک و دسر'],
  ['ice-cream-cone', 'بستنی'],
  ['croissant', 'وافل و پنکیک']
];

function safeIcon(icon) {
  return (icon && /^[a-z0-9-]+$/i.test(icon)) ? icon : 'utensils';
}

function renderCategories() {
  let html = `
    <div class="page-header">
      <h2><i data-lucide="folder-tree"></i> دسته‌بندی‌ها</h2>
      <button class="btn btn--primary btn--sm" onclick="openCategoryForm()"><i data-lucide="plus"></i> افزودن دسته</button>
    </div>
    <table class="data-table">
      <thead><tr><th>آیکون</th><th>نام</th><th>دسته والد</th><th>تعداد محصول</th><th>عملیات</th></tr></thead>
      <tbody>
  `;

  data.categories.sort((a, b) => a.order - b.order).forEach(c => {
    const prodCount = data.products.filter(p => p.categoryId === c.id).length;
    html += `
      <tr>
        <td data-label="آیکون" style="text-align:center"><i data-lucide="${safeIcon(c.icon)}"></i></td>
        <td data-label="نام"><strong>${c.name}</strong></td>
        <td data-label="دسته والد">${c.parentCategory}</td>
        <td data-label="تعداد محصول">${prodCount}</td>
        <td data-label="عملیات" class="data-table__actions">
          <button class="btn btn--sm btn--sand" onclick="openCategoryForm('${c.id}')"><i data-lucide="pencil"></i> ویرایش</button>
          <button class="btn btn--sm btn--danger" onclick="deleteCategory('${c.id}')"><i data-lucide="trash-2"></i> حذف</button>
        </td>
      </tr>
    `;
  });

  html += '</tbody></table>';
  return html;
}

function openCategoryForm(id) {
  const cat = id ? data.categories.find(c => c.id === id) : null;
  const parents = [...new Set(data.categories.map(c => c.parentCategory).filter(Boolean))];
  const parentOptions = parents.map(p => `<option value="${p}" ${cat && cat.parentCategory === p ? 'selected' : ''}>${p}</option>`).join('');
  const curIcon = cat ? safeIcon(cat.icon) : 'coffee';
  const iconOptions = LUCIDE_CAT_ICONS.map(([val, label]) =>
    `<option value="${val}" ${curIcon === val ? 'selected' : ''}>${label} (${val})</option>`
  ).join('');

  const html = `
    <div class="form-modal__header">
      <h3>${cat ? 'ویرایش دسته' : 'افزودن دسته جدید'}</h3>
      <button class="cart-panel__close" onclick="closeModal()" aria-label="بستن"><i data-lucide="x"></i></button>
    </div>
    <div class="form-group">
      <label>نام دسته</label>
      <input type="text" id="catName" value="${cat ? cat.name : ''}" placeholder="مثلاً: نوشیدنی گرم">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>آیکون (Lucide)</label>
        <select id="catIcon">${iconOptions}</select>
      </div>
      <div class="form-group">
        <label>دسته والد</label>
        <input type="text" id="catParent" value="${cat ? cat.parentCategory : ''}" list="parentList" placeholder="نوشیدنی، غذا، فست‌فود...">
        <datalist id="parentList">${parentOptions}</datalist>
      </div>
    </div>
    <div class="form-group">
      <label>تصویر (اختیاری)</label>
      <input type="file" id="catImage" accept="image/*" onchange="previewImage(this, 'catImgPreview')">
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
        <div class="img-preview" id="catImgPreview">${cat && cat.image ? `<img src="${cat.image}">` : '<i data-lucide="image"></i>'}</div>
        <button type="button" class="btn btn--sm btn--danger" onclick="removeImage('catImageUrl','catImgPreview','catImage')"><i data-lucide="trash-2"></i> حذف تصویر</button>
      </div>
      <input type="hidden" id="catImageUrl" value="${cat ? cat.image || '' : ''}">
    </div>
    <div class="form-actions">
      <button class="btn btn--primary" onclick="saveCategory('${id || ''}')">${cat ? 'ذخیره تغییرات' : 'افزودن'}</button>
      <button class="btn btn--ghost" onclick="closeModal()">انصراف</button>
    </div>
  `;

  document.getElementById('formModalBox').innerHTML = html;
  document.getElementById('formModal').classList.add('open');
  refreshIcons();
}

async function saveCategory(id) {
  const name = document.getElementById('catName').value.trim();
  const icon = document.getElementById('catIcon').value.trim();
  const parentCategory = document.getElementById('catParent').value.trim();
  const imageUrl = document.getElementById('catImageUrl').value;

  if (!name) return showToast('نام دسته الزامی است', 'error');
  if (!parentCategory) return showToast('دسته والد الزامی است', 'error');

  // Upload image if selected
  let image = imageUrl;
  const fileInput = document.getElementById('catImage');
  if (fileInput.files.length) {
    image = await uploadFile(fileInput.files[0]);
  }

  const body = { name, icon, parentCategory, image };
  const url = id ? `/api/categories/${id}` : '/api/categories';
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await CafeAPI.request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) {
      closeModal();
      showToast(id ? 'دسته ویرایش شد' : 'دسته اضافه شد', 'success');
      await loadAllData();
    }
  } catch { showToast('خطا', 'error'); }
}

async function deleteCategory(id) {
  if (!confirm('آیا از حذف این دسته مطمئنید؟ تمام محصولات آن نیز حذف می‌شوند.')) return;
  try {
    await CafeAPI.request(`/api/categories/${id}`, { method: 'DELETE' });
    showToast('دسته حذف شد', 'success');
    await loadAllData();
  } catch { showToast('خطا', 'error'); }
}

// --- Products ---
function renderProducts() {
  let filterHtml = '<select id="prodFilter" onchange="renderPage()" style="padding:8px 14px;border:1.5px solid var(--line);border-radius:var(--radius-xs);background:var(--bg);font-family:inherit">';
  filterHtml += '<option value="">همه دسته‌ها</option>';
  data.categories.forEach(c => filterHtml += `<option value="${c.id}">${c.parentCategory} → ${c.name}</option>`);
  filterHtml += '</select>';

  const filterVal = document.getElementById('prodFilter')?.value || '';
  const filtered = filterVal ? data.products.filter(p => p.categoryId === filterVal) : data.products;

  let html = `
    <div class="page-header">
      <h2><i data-lucide="utensils"></i> محصولات (${filtered.length})</h2>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${filterHtml}
        <button class="btn btn--primary btn--sm" onclick="openProductForm()"><i data-lucide="plus"></i> افزودن محصول</button>
      </div>
    </div>
    <table class="data-table">
      <thead><tr><th>تصویر</th><th>نام</th><th>دسته</th><th>قیمت</th><th>وضعیت</th><th>عملیات</th></tr></thead>
      <tbody>
  `;

  filtered.sort((a, b) => a.order - b.order).forEach(p => {
    const cat = data.categories.find(c => c.id === p.categoryId);
    html += `
      <tr style="${!p.available ? 'opacity:0.5' : ''}">
        <td data-label="تصویر">${p.image ? `<img class="data-table__img" src="${p.image}">` : `<div class="data-table__img" style="display:flex;align-items:center;justify-content:center;"><i data-lucide="${safeIcon(cat?.icon)}"></i></div>`}</td>
        <td data-label="نام"><div><strong>${p.name}</strong><br><small style="color:var(--ink-2)">${p.ingredients.join(' · ')}</small></div></td>
        <td data-label="دسته">${cat ? cat.name : '—'}</td>
        <td data-label="قیمت" style="white-space:nowrap;font-weight:700">${formatPrice(p.price)} <small>ت</small></td>
        <td data-label="وضعیت">
          <div class="toggle-switch ${p.available ? 'on' : ''}" onclick="toggleAvail('${p.id}', ${!p.available})" title="${p.available ? 'موجود' : 'ناموجود'}"></div>
        </td>
        <td data-label="عملیات" class="data-table__actions">
          <button class="btn btn--sm btn--sand" onclick="openProductForm('${p.id}')"><i data-lucide="pencil"></i> ویرایش</button>
          <button class="btn btn--sm btn--danger" onclick="deleteProduct('${p.id}')"><i data-lucide="trash-2"></i> حذف</button>
        </td>
      </tr>
    `;
  });

  html += '</tbody></table>';

  // Restore filter value after render
  setTimeout(() => {
    const sel = document.getElementById('prodFilter');
    if (sel && filterVal) sel.value = filterVal;
  }, 0);

  return html;
}

function openProductForm(id) {
  const prod = id ? data.products.find(p => p.id === id) : null;
  const catOptions = data.categories.map(c =>
    `<option value="${c.id}" ${prod && prod.categoryId === c.id ? 'selected' : ''}>${c.parentCategory} → ${c.name}</option>`
  ).join('');

  const html = `
    <div class="form-modal__header">
      <h3>${prod ? 'ویرایش محصول' : 'افزودن محصول جدید'}</h3>
      <button class="cart-panel__close" onclick="closeModal()" aria-label="بستن"><i data-lucide="x"></i></button>
    </div>
    <div class="form-group">
      <label>نام محصول</label>
      <input type="text" id="prodName" value="${prod ? prod.name : ''}" placeholder="مثلاً: کاپوچینو">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>دسته‌بندی</label>
        <select id="prodCategory">${catOptions}</select>
      </div>
      <div class="form-group">
        <label>قیمت (تومان)</label>
        <input type="number" id="prodPrice" value="${prod ? prod.price : ''}" placeholder="120000">
      </div>
    </div>
    <div class="form-group">
      <label>مواد تشکیل‌دهنده (با کاما جدا کنید)</label>
      <input type="text" id="prodIngredients" value="${prod ? prod.ingredients.join('، ') : ''}" placeholder="اسپرسو، شیر، فوم شیر">
    </div>
    <div class="form-check">
      <input type="checkbox" id="prodAvailable" ${!prod || prod.available ? 'checked' : ''}>
      <label for="prodAvailable">موجود</label>
    </div>
    <div class="form-group">
      <label>تصویر (اختیاری)</label>
      <input type="file" id="prodImage" accept="image/*" onchange="previewImage(this, 'prodImgPreview')">
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
        <div class="img-preview" id="prodImgPreview">${prod && prod.image ? `<img src="${prod.image}">` : '<i data-lucide="image"></i>'}</div>
        <button type="button" class="btn btn--sm btn--danger" onclick="removeImage('prodImageUrl','prodImgPreview','prodImage')"><i data-lucide="trash-2"></i> حذف تصویر</button>
      </div>
      <input type="hidden" id="prodImageUrl" value="${prod ? prod.image || '' : ''}">
    </div>
    <div class="form-actions">
      <button class="btn btn--primary" onclick="saveProduct('${id || ''}')">${prod ? 'ذخیره تغییرات' : 'افزودن'}</button>
      <button class="btn btn--ghost" onclick="closeModal()">انصراف</button>
    </div>
  `;

  document.getElementById('formModalBox').innerHTML = html;
  document.getElementById('formModal').classList.add('open');
  refreshIcons();
}

async function saveProduct(id) {
  const name = document.getElementById('prodName').value.trim();
  const categoryId = document.getElementById('prodCategory').value;
  const price = Number(document.getElementById('prodPrice').value);
  const ingredientsRaw = document.getElementById('prodIngredients').value;
  const available = document.getElementById('prodAvailable').checked;
  const imageUrl = document.getElementById('prodImageUrl').value;

  if (!name) return showToast('نام محصول الزامی است', 'error');
  if (!price) return showToast('قیمت الزامی است', 'error');

  // Parse ingredients
  const ingredients = ingredientsRaw.split(/[,،]/).map(s => s.trim()).filter(Boolean);

  // Upload image if selected
  let image = imageUrl;
  const fileInput = document.getElementById('prodImage');
  if (fileInput.files.length) {
    image = await uploadFile(fileInput.files[0]);
  }

  const body = { name, categoryId, price, ingredients, available, image };
  const url = id ? `/api/products/${id}` : '/api/products';
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await CafeAPI.request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) {
      closeModal();
      showToast(id ? 'محصول ویرایش شد' : 'محصول اضافه شد', 'success');
      await loadAllData();
    }
  } catch { showToast('خطا', 'error'); }
}

async function deleteProduct(id) {
  if (!confirm('آیا از حذف این محصول مطمئنید؟')) return;
  try {
    await CafeAPI.request(`/api/products/${id}`, { method: 'DELETE' });
    showToast('محصول حذف شد', 'success');
    await loadAllData();
  } catch { showToast('خطا', 'error'); }
}

async function toggleAvail(id, available) {
  try {
    await CafeAPI.request(`/api/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ available })
    });
    const prod = data.products.find(p => p.id === id);
    if (prod) prod.available = available;
    renderPage();
    showToast(available ? 'محصول موجود شد' : 'محصول ناموجود شد', 'success');
  } catch { showToast('خطا', 'error'); }
}

// --- Orders ---
function renderOrders() {
  const pending = data.orders.filter(o => o.status === 'pending' || o.status === 'preparing');
  const done = data.orders.filter(o => o.status === 'done');

  let html = `<div class="page-header"><h2><i data-lucide="clipboard-list"></i> سفارشات</h2></div>`;

  if (!data.orders.length) {
    html += '<p style="text-align:center;color:var(--ink-2);padding:40px">هنوز سفارشی ثبت نشده</p>';
    return html;
  }

  if (pending.length) {
    html += '<h3 style="margin-bottom:16px">در انتظار / در حال آماده‌سازی</h3>';
    html += pending.map(o => renderOrderCard(o)).join('');
  }

  if (done.length) {
    html += '<h3 style="margin:24px 0 16px">تکمیل شده</h3>';
    html += done.slice(0, 20).map(o => renderOrderCard(o)).join('');
  }

  return html;
}

function renderOrderCard(o) {
  const statusMap = { pending: 'در انتظار', preparing: 'در حال آماده‌سازی', done: 'تکمیل شده' };
  const statusClass = { pending: 'pending', preparing: 'preparing', done: 'done' };
  const time = new Date(o.time);
  const timeStr = time.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

  return `
    <div class="order-card ${o.status === 'done' ? 'order-card--done' : ''}">
      <div class="order-card__header">
        <div class="order-card__table"><i data-lucide="armchair"></i> میز ${o.tableNumber}</div>
        <span class="status-badge status-badge--${statusClass[o.status]}">${statusMap[o.status]}</span>
        <span class="order-card__time"><i data-lucide="clock"></i> ${timeStr}</span>
      </div>
      <div class="order-card__items">
        ${o.items.map(i => `<div class="order-card__item"><span>${esc(i.name)} × ${i.qty}</span><span>${formatPrice(i.price * i.qty)} ت</span></div>`).join('')}
      </div>
      ${o.notes ? `<div class="order-card__notes"><i data-lucide="file-text"></i> ${esc(o.notes)}</div>` : ''}
      <div class="order-card__total">جمع: ${formatPrice(o.total)} تومان</div>
      <div class="order-card__actions">
        ${o.status === 'pending' ? `<button class="btn btn--sm btn--success" onclick="updateOrder('${o.id}', 'preparing')"><i data-lucide="chef-hat"></i> شروع آماده‌سازی</button>` : ''}
        ${o.status === 'preparing' ? `<button class="btn btn--sm btn--success" onclick="updateOrder('${o.id}', 'done')"><i data-lucide="check"></i> تکمیل شد</button>` : ''}
        <button class="btn btn--sm btn--sand" onclick="printOrder('${o.id}')"><i data-lucide="printer"></i> چاپ رسید</button>
        <button class="btn btn--sm btn--danger" onclick="deleteOrder('${o.id}')"><i data-lucide="trash-2"></i> حذف</button>
      </div>
    </div>
  `;
}

async function updateOrder(id, status) {
  try {
    await CafeAPI.request(`/api/orders/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const order = data.orders.find(o => o.id === id);
    if (order) order.status = status;
    updateBadges();
    renderPage();
  } catch { showToast('خطا', 'error'); }
}

async function deleteOrder(id) {
  if (!confirm('حذف شود؟')) return;
  try {
    await CafeAPI.request(`/api/orders/${id}`, { method: 'DELETE' });
    data.orders = data.orders.filter(o => o.id !== id);
    updateBadges();
    renderPage();
  } catch { showToast('خطا', 'error'); }
}

// --- Calls ---
function renderCalls() {
  let html = `<div class="page-header"><h2><i data-lucide="bell-ring"></i> درخواست گارسون</h2></div>`;

  if (!data.calls.length) {
    html += '<p style="text-align:center;color:var(--ink-2);padding:40px">درخواستی ثبت نشده</p>';
    return html;
  }

  html += data.calls.map(c => renderCallCard(c)).join('');
  return html;
}

function renderCallCard(c) {
  const time = new Date(c.time);
  const timeStr = time.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  return `
    <div class="call-card ${!c.seen ? 'unseen' : ''}">
      <div class="call-card__info">
        <span class="call-card__table"><i data-lucide="armchair"></i> میز ${c.tableNumber}</span>
        <span class="call-card__time"><i data-lucide="clock"></i> ${timeStr}</span>
      </div>
      <div class="call-card__actions">
        ${!c.seen ? `<button class="btn btn--sm btn--success" onclick="markCallSeen('${c.id}')"><i data-lucide="check"></i> رسیدگی شد</button>` : '<span class="status-badge status-badge--done">رسیدگی شده</span>'}
        <button class="btn btn--sm btn--danger" onclick="deleteCall('${c.id}')"><i data-lucide="trash-2"></i> حذف</button>
      </div>
    </div>
  `;
}

async function markCallSeen(id) {
  try {
    await CafeAPI.request(`/api/calls/${id}`, { method: 'PUT' });
    const call = data.calls.find(c => c.id === id);
    if (call) call.seen = true;
    updateBadges();
    renderPage();
  } catch { showToast('خطا', 'error'); }
}

async function deleteCall(id) {
  if (!confirm('حذف شود؟')) return;
  try {
    await CafeAPI.request(`/api/calls/${id}`, { method: 'DELETE' });
    data.calls = data.calls.filter(c => c.id !== id);
    updateBadges();
    renderPage();
  } catch { showToast('خطا', 'error'); }
}

// --- Settings ---
function renderSettings() {
  const s = data.settings;
  return `
    <div class="page-header"><h2><i data-lucide="settings"></i> تنظیمات کافه</h2></div>
    <div style="background:var(--surface);border-radius:var(--radius);padding:32px;box-shadow:var(--shadow);max-width:600px">
      <div class="form-group">
        <label>نام کافه</label>
        <input type="text" id="setCafeName" value="${s.cafeName || ''}">
      </div>
      <div class="form-group">
        <label>توضیحات</label>
        <input type="text" id="setDescription" value="${s.description || ''}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>شماره تماس</label>
          <input type="text" id="setPhone" value="${s.phone || ''}">
        </div>
        <div class="form-group">
          <label>اینستاگرام</label>
          <input type="text" id="setInstagram" value="${s.instagram || ''}">
        </div>
      </div>
      <div class="form-group">
        <label>آدرس</label>
        <input type="text" id="setAddress" value="${s.address || ''}">
      </div>
      <div class="form-group">
        <label>تعداد میزها</label>
        <input type="number" id="setTableCount" value="${s.tableCount || 20}">
      </div>
      <div class="form-group">
        <label>لوگو</label>
        <input type="file" id="setLogo" accept="image/*" onchange="previewImage(this, 'logoPreview')">
        <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
          <div class="img-preview" id="logoPreview">${s.logo ? `<img src="${s.logo}">` : '<i data-lucide="image"></i>'}</div>
          <button type="button" class="btn btn--sm btn--danger" onclick="removeImage('setLogoUrl','logoPreview','setLogo')"><i data-lucide="trash-2"></i> حذف لوگو</button>
        </div>
        <input type="hidden" id="setLogoUrl" value="${s.logo || ''}">
      </div>
      <div class="form-group">
        <label>بنر</label>
        <input type="file" id="setBanner" accept="image/*" onchange="previewImage(this, 'bannerPreview')">
        <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
          <div class="img-preview" id="bannerPreview" style="width:200px;height:80px">${s.banner ? `<img src="${s.banner}">` : '<i data-lucide="image"></i>'}</div>
          <button type="button" class="btn btn--sm btn--danger" onclick="removeImage('setBannerUrl','bannerPreview','setBanner')"><i data-lucide="trash-2"></i> حذف بنر</button>
        </div>
        <input type="hidden" id="setBannerUrl" value="${s.banner || ''}">
      </div>
      <hr style="border:none;border-top:1px solid var(--line);margin:24px 0">
      <div class="form-group">
        <label>رمز عبور پنل مدیریت</label>
        <input type="password" id="setPassword" value="" placeholder="رمز جدید" autocomplete="new-password">
        <small>برای تغییر ندادن رمز، خالی بگذارید.</small>
      </div>
      <button class="btn btn--primary" onclick="saveSettings()">ذخیره تنظیمات</button>
    </div>
  `;
}

async function saveSettings() {
  let logo = document.getElementById('setLogoUrl').value;
  let banner = document.getElementById('setBannerUrl').value;

  const logoFile = document.getElementById('setLogo');
  if (logoFile.files.length) logo = await uploadFile(logoFile.files[0]);

  const bannerFile = document.getElementById('setBanner');
  if (bannerFile.files.length) banner = await uploadFile(bannerFile.files[0]);

  const body = {
    cafeName: document.getElementById('setCafeName').value,
    description: document.getElementById('setDescription').value,
    phone: document.getElementById('setPhone').value,
    instagram: document.getElementById('setInstagram').value,
    address: document.getElementById('setAddress').value,
    tableCount: Number(document.getElementById('setTableCount').value),
    adminPassword: document.getElementById('setPassword').value,
    logo,
    banner
  };

  try {
    await CafeAPI.request('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    data.settings = { ...data.settings, ...body };
    showToast('تنظیمات ذخیره شد', 'success');
  } catch { showToast('خطا', 'error'); }
}

function removeImage(urlInputId, previewId, fileInputId) {
  const urlInput = document.getElementById(urlInputId);
  if (urlInput) urlInput.value = '';
  const preview = document.getElementById(previewId);
  if (preview) {
    preview.innerHTML = '<i data-lucide="image"></i>';
    refreshIcons();
  }
  const fileInput = document.getElementById(fileInputId);
  if (fileInput) fileInput.value = '';
  showToast('تصویر حذف شد (جهت ثبت نهایی ذخیره کنید)', 'success');
}

function printOrder(orderId) {
  const o = data.orders.find(ord => ord.id === orderId);
  if (!o) return;
  const time = new Date(o.time).toLocaleTimeString('fa-IR');
  const printWin = window.open('', '', 'width=400,height=600');
  printWin.document.write(`
    <html dir="rtl">
    <head>
      <title>فاکتور سفارش میز ${o.tableNumber}</title>
      <style>
        body { font-family: Tahoma, sans-serif; padding: 20px; font-size: 13px; line-height: 1.6; }
        .center { text-align: center; }
        .title { font-size: 18px; font-weight: bold; margin-bottom: 5px; }
        .line { border-bottom: 1px dashed #000; margin: 10px 0; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { text-align: right; padding: 6px 2px; }
        .total { font-size: 16px; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="center">
        <div class="title">${data.settings.cafeName || 'چارطاق کافه'}</div>
        <div>رسید سفارش میز: <strong>${o.tableNumber}</strong></div>
        <div>زمان: ${time}</div>
      </div>
      <div class="line"></div>
      <table>
        <thead><tr><th>مورد</th><th>تعداد</th><th>جمع</th></tr></thead>
        <tbody>
          ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${(i.price * i.qty).toLocaleString('fa-IR')} ت</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="line"></div>
      ${o.notes ? `<div><strong>توضیحات:</strong> ${esc(o.notes)}</div><div class="line"></div>` : ''}
      <div class="center total">جمع نهایی: ${o.total.toLocaleString('fa-IR')} تومان</div>
      <div class="center" style="margin-top:20px;font-size:11px">با تشکر از حضور شما</div>
      <script>window.onload = function() { window.print(); window.close(); }<\/script>
    </body>
    </html>
  `);
  printWin.document.close();
}

// --- Upload ---
async function uploadFile(file) {
  try {
    return await CafeAPI.upload(file);
  } catch {
    showToast('خطا در آپلود فایل', 'error');
    return '';
  }
}

function previewImage(input, previewId) {
  const preview = document.getElementById(previewId);
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.innerHTML = `<img src="${e.target.result}">`;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

// --- Modal ---
function closeModal() {
  document.getElementById('formModal').classList.remove('open');
}

// --- Helpers ---
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatPrice(price) {
  return Number(price).toLocaleString('fa-IR');
}

function showToast(message, type = '') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast' + (type ? ' toast--' + type : '');
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  refreshIcons();
  if (token) {
    showAdmin();
  }
});
