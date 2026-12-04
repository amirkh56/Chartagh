/* ========== چارطاق کافه — User App ========== */

const API = '';
let menuData = { settings: {}, categories: [], products: [] };
let cart = [];
let activeParent = '';
let activeSub = '';

let searchQuery = '';

// --- Init ---
async function init() {
  // Restore saved table number if any
  const savedTable = localStorage.getItem('cafe-table-number');
  if (savedTable) {
    const callInput = document.getElementById('callTableNumber');
    const cartInput = document.getElementById('cartTableNumber');
    if (callInput) callInput.value = savedTable;
    if (cartInput) cartInput.value = savedTable;
  }

  // Restore active order notification
  const activeOrder = localStorage.getItem('cafe-last-order');
  if (activeOrder) {
    try {
      const order = JSON.parse(activeOrder);
      const bar = document.getElementById('activeOrderBar');
      const tableSpan = document.getElementById('activeOrderTable');
      if (bar && tableSpan) {
        tableSpan.textContent = order.tableNumber;
        bar.style.display = 'flex';
      }
    } catch {}
  }

  try {
    const res = await CafeAPI.request('/api/menu');
    menuData = await res.json();
    applySettings();
    renderParentCats();
  } catch (e) {
    document.getElementById('productsGrid').innerHTML = `<div class="empty-state"><p>منو بارگذاری نشد. اتصال اینترنت رو بررسی کن.</p><button class="btn btn--sm btn--primary" onclick="location.reload()">تلاش دوباره</button></div>`;
    showToast('خطا در بارگذاری منو', 'error');
  }
}

function applySettings() {
  const s = menuData.settings;
  const brandEl = document.getElementById('brandContainer');
  if (brandEl) {
    if (s.logo) {
      brandEl.innerHTML = `<img src="${esc(s.logo)}" alt="" width="42" height="42"><span id="headerTitle">${esc(s.cafeName || 'چارطاق کافه')}</span>`;
    } else {
      brandEl.innerHTML = `<svg viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="42" height="42" rx="21" fill="#7e2414"/><text x="21" y="28" text-anchor="middle" fill="#f8ddd3" font-size="20" font-weight="900" font-family="Tahoma">چ</text></svg><span id="headerTitle">${esc(s.cafeName || 'چارطاق کافه')}</span>`;
    }
  }

  document.getElementById('heroTitle').textContent = s.cafeName || 'چارطاق کافه';
  document.getElementById('heroDesc').textContent = s.description || 'طعم هنر، عطر خلاقیت';

  if (s.banner) {
    const hero = document.getElementById('heroBanner');
    hero.style.setProperty('--hero-img', `url('${new URL(s.banner, document.baseURI).href}')`); // absolute: custom-property urls resolve against the stylesheet
    hero.classList.add('has-img');
  }

  document.title = 'منوی ' + (s.cafeName || 'چارطاق کافه');
}

function dismissActiveOrder() {
  localStorage.removeItem('cafe-last-order');
  document.getElementById('activeOrderBar').style.display = 'none';
}

function handleSearch(val) {
  searchQuery = (val || '').trim().toLowerCase();
  setTitle(searchQuery ? 'نتیجه‌ی جستجو' : '');
  const parentCatsEl = document.getElementById('parentCats');
  const subCatsEl = document.getElementById('subCats');
  if (searchQuery) {
    parentCatsEl.style.display = 'none';
    subCatsEl.style.display = 'none';
    renderSearchResults();
  } else {
    parentCatsEl.style.display = '';
    subCatsEl.style.display = '';
    setTitle(menuData.categories.find(c => c.id === activeSub)?.name || '');
    renderProducts();
  }
}

function renderSearchResults() {
  const results = menuData.products.filter(p => {
    const nameMatch = p.name.toLowerCase().includes(searchQuery);
    const ingMatch = p.ingredients.some(ing => ing.toLowerCase().includes(searchQuery));
    const cat = menuData.categories.find(c => c.id === p.categoryId);
    const catMatch = cat && (cat.name.toLowerCase().includes(searchQuery) || cat.parentCategory.toLowerCase().includes(searchQuery));
    return nameMatch || ingMatch || catMatch;
  });

  const el = document.getElementById('productsGrid');
  if (!results.length) {
    el.innerHTML = `<div class="empty-state"><p>موردی برای «${esc(searchQuery)}» پیدا نشد.</p></div>`;
    return;
  }
  renderProductCards(results, el);
}

// --- Parent categories ---
function getParentCategories() {
  const parents = [...new Set(menuData.categories.map(c => c.parentCategory).filter(Boolean))];
  return parents;
}

function renderParentCats() {
  const parents = getParentCategories();
  const el = document.getElementById('parentCats');
  el.innerHTML = parents.map(p =>
    `<button class="parent-cat-btn${activeParent === p ? ' active' : ''}" data-parent="${esc(p)}" aria-pressed="${activeParent === p}">${esc(p)}</button>`
  ).join('');

  if (!activeParent && parents.length) {
    selectParent(parents[0]);
  } else if (activeParent) {
    renderSubCats();
  }
}

function selectParent(p) {
  activeParent = p;
  activeSub = '';
  renderParentCats();
  renderSubCats();
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

// --- Sub categories ---
function renderSubCats() {
  const subs = menuData.categories.filter(c => c.parentCategory === activeParent).sort((a, b) => a.order - b.order);
  const el = document.getElementById('subCats');
  el.innerHTML = subs.map(s => {
    const iconName = (s.icon && /^[a-z0-9-]+$/i.test(s.icon)) ? s.icon : 'coffee';
    const iconOrImg = s.image
      ? `<img class="cat-thumb" src="${esc(s.image)}" alt="" width="20" height="20">`
      : `<i data-lucide="${iconName}" class="cat-icon"></i>`;
    return `<button class="sub-cat-btn${activeSub === s.id ? ' active' : ''}" data-sub="${esc(s.id)}" aria-pressed="${activeSub === s.id}">
      ${iconOrImg} <span>${esc(s.name)}</span>
    </button>`;
  }).join('');

  if (!activeSub && subs.length) {
    selectSub(subs[0].id);
  } else if (activeSub) {
    renderProducts();
  }
  refreshIcons();
}

function selectSub(id) {
  activeSub = id;
  document.querySelectorAll('.sub-cat-btn').forEach(b => {
    const on = b.dataset.sub === id;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });
  setTitle(menuData.categories.find(c => c.id === id)?.name || '');
  renderProducts();
}

// --- Products ---
function renderProducts() {
  if (searchQuery) return; // handled by search
  const products = menuData.products
    .filter(p => p.categoryId === activeSub)
    .sort((a, b) => a.order - b.order);

  const el = document.getElementById('productsGrid');
  if (!products.length) {
    el.innerHTML = '<div class="empty-state"><p>فعلاً آیتمی در این دسته نیست.</p></div>';
    return;
  }

  renderProductCards(products, el);
}

function renderProductCards(products, container) {
  container.innerHTML = products.map((p, i) => {
    const cat = menuData.categories.find(c => c.id === p.categoryId);
    const fallbackIcon = (cat && cat.icon && /^[a-z0-9-]+$/i.test(cat.icon)) ? cat.icon : 'utensils';
    const imgHtml = p.image
      ? `<img class="product-card__img" src="${esc(p.image)}" alt="${esc(p.name)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="640" height="480" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'product-card__img-placeholder\\'><i data-lucide=\\'${fallbackIcon}\\'></i></div>';if(window.lucide)lucide.createIcons();">`
      : `<div class="product-card__img-placeholder"><i data-lucide="${fallbackIcon}"></i></div>`;

    return `
      <article class="product-card${p.available ? '' : ' unavailable'}" style="--i:${Math.min(i, 8)}">
        <span class="product-card__badge">ناموجود</span>
        <div class="product-card__media">
          ${imgHtml}
        </div>
        <div class="product-card__body">
          <h3 class="product-card__name">${esc(p.name)}</h3>
          <div class="product-card__ingredients">${p.ingredients && p.ingredients.length ? esc(p.ingredients.join(' · ')) : ''}</div>
          <div class="product-card__footer">
            <div class="product-card__price">${formatPrice(p.price)} <small>تومان</small></div>
            ${p.available ? `<button class="product-card__add" onclick="addToCart('${p.id}')" aria-label="افزودن ${esc(p.name)} به سبد"><i data-lucide="plus"></i></button>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
  refreshIcons();
}

// --- Cart ---
function addToCart(productId) {
  const product = menuData.products.find(p => p.id === productId);
  if (!product || !product.available) return;

  const existing = cart.find(c => c.id === productId);
  if (existing) {
    existing.qty++;
  } else {
    cart.push({ id: productId, name: product.name, price: product.price, qty: 1 });
  }
  updateCartUI();
  const fab = document.getElementById('cartFab');
  fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump');
  showToast(`${product.name} به سبد اضافه شد`, 'success');
}

function removeFromCart(productId) {
  cart = cart.filter(c => c.id !== productId);
  updateCartUI();
}

function changeQty(productId, delta) {
  const item = cart.find(c => c.id === productId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(productId);
  } else {
    updateCartUI();
  }
}

function getCartTotal() {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function updateCartUI() {
  const countEl = document.getElementById('cartCount');
  const totalItems = cart.reduce((s, i) => s + i.qty, 0);
  countEl.textContent = totalItems;
  countEl.style.display = totalItems > 0 ? 'flex' : 'none';

  const bodyEl = document.getElementById('cartBody');
  const footerEl = document.getElementById('cartFooter');

  if (!cart.length) {
    bodyEl.innerHTML = `<div class="cart-empty"><div class="cart-empty__icon"><i data-lucide="shopping-bag"></i></div><p>سبد سفارش خالی است</p><small>از منو چیزی انتخاب کن تا اینجا بیاد.</small></div>`;
    footerEl.style.display = 'none';
    refreshIcons();
    return;
  }

  footerEl.style.display = 'block';
  bodyEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item__info">
        <div class="cart-item__name">${esc(item.name)}</div>
        <div class="cart-item__price">${formatPrice(item.price)} تومان</div>
      </div>
      <div class="cart-item__qty">
        <button onclick="changeQty('${item.id}', -1)" aria-label="کم کردن"><i data-lucide="minus"></i></button>
        <span>${formatPrice(item.qty)}</span>
        <button onclick="changeQty('${item.id}', 1)" aria-label="زیاد کردن"><i data-lucide="plus"></i></button>
      </div>
    </div>
  `).join('');

  document.getElementById('cartTotal').textContent = formatPrice(getCartTotal()) + ' تومان';
  refreshIcons();
}

function toggleCart() {
  const panel = document.getElementById('cartPanel');
  const overlay = document.getElementById('cartOverlay');
  const isOpen = panel.classList.contains('open');
  panel.classList.toggle('open');
  overlay.classList.toggle('open');
  document.getElementById('cartFab').setAttribute('aria-expanded', !isOpen);
  document.body.style.overflow = isOpen ? '' : 'hidden';
  if (!isOpen) updateCartUI();
}

async function submitOrder() {
  const tableInput = document.getElementById('cartTableNumber');
  const tableNumber = toTableNumber(tableInput.value);
  if (!tableNumber) {
    tableInput.focus();
    showToast('شماره‌ی میز رو درست وارد کن (عدد ۱ تا ۹۹۹)', 'error');
    return;
  }
  if (!cart.length) {
    showToast('سبد سفارش خالی است', 'error');
    return;
  }

  // Save table number
  localStorage.setItem('cafe-table-number', tableNumber);
  const callInput = document.getElementById('callTableNumber');
  if (callInput) callInput.value = tableNumber;

  const notes = document.getElementById('cartNotes').value;

  try {
    const res = await CafeAPI.request('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tableNumber: Number(tableNumber),
        items: cart.map(c => ({ id: c.id, name: c.name, price: c.price, qty: c.qty })),
        notes,
        total: getCartTotal()
      })
    });
    const data = await res.json();
    if (data.success) {
      // Save last order
      localStorage.setItem('cafe-last-order', JSON.stringify({ tableNumber, time: Date.now() }));
      const bar = document.getElementById('activeOrderBar');
      const tableSpan = document.getElementById('activeOrderTable');
      if (bar && tableSpan) {
        tableSpan.textContent = tableNumber;
        bar.style.display = 'flex';
      }

      cart = [];
      updateCartUI();
      toggleCart();
      document.getElementById('cartNotes').value = '';
      showToast('سفارش ثبت شد و به آشپزخانه رسید.', 'success');
    } else {
      showToast(data.error || 'خطا در ارسال سفارش', 'error');
    }
  } catch (e) {
    showToast('خطا در ارتباط با سرور', 'error');
  }
}

// --- Call Waiter ---
function openCallModal() {
  const savedTable = localStorage.getItem('cafe-table-number');
  const input = document.getElementById('callTableNumber');
  if (savedTable && input) input.value = savedTable;
  document.getElementById('callModal').classList.add('open');
  if (input) setTimeout(() => input.focus(), 50);
}

function closeCallModal() {
  document.getElementById('callModal').classList.remove('open');
}

async function submitCall() {
  const tableNumber = toTableNumber(document.getElementById('callTableNumber').value);
  if (!tableNumber) {
    showToast('شماره‌ی میز رو درست وارد کن (عدد ۱ تا ۹۹۹)', 'error');
    return;
  }

  // Save table number
  localStorage.setItem('cafe-table-number', tableNumber);
  const cartInput = document.getElementById('cartTableNumber');
  if (cartInput) cartInput.value = tableNumber;

  try {
    const res = await CafeAPI.request('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tableNumber: Number(tableNumber) })
    });
    const data = await res.json();
    if (data.success) {
      closeCallModal();
      showToast('درخواست ثبت شد؛ گارسون به‌زودی سر میزت میاد.', 'success');
    } else {
      showToast(data.error || 'خطا', 'error');
    }
  } catch (e) {
    showToast('خطا در ارتباط با سرور', 'error');
  }
}

// --- Helpers ---
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Persian/Arabic digits → table number (1–999) or 0 when invalid
function toTableNumber(v) {
  const n = Number(String(v || '').trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  return Number.isInteger(n) && n > 0 && n < 1000 ? n : 0;
}

function setTitle(t) {
  const el = document.getElementById('productsTitle');
  if (el) el.textContent = t;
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

// --- Start ---
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('parentCats').addEventListener('click', e => {
    const b = e.target.closest('[data-parent]');
    if (b) selectParent(b.dataset.parent);
  });
  document.getElementById('subCats').addEventListener('click', e => {
    const b = e.target.closest('[data-sub]');
    if (b) selectSub(b.dataset.sub);
  });
  document.getElementById('callTableNumber').addEventListener('keydown', e => { if (e.key === 'Enter') submitCall(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('callModal').classList.contains('open')) closeCallModal();
    else if (document.getElementById('cartPanel').classList.contains('open')) toggleCart();
  });
  refreshIcons();
  init();
});
