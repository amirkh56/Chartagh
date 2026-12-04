/* ========== چارطاق کافه — Hybrid API / Static Demo Store ========== */
(function (global) {
  let demoMode = null; // null = undetected, true = static localStorage, false = Node server
  // bump the version whenever data/db.json changes, so returning visitors drop the stale copy
  const DB_KEY = 'chartagh-cafe-demo-db-v2';
  try { localStorage.removeItem('chartagh-cafe-demo-db'); } catch {}
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('chartagh-cafe-events') : null;

  function uid() {
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  async function detectMode() {
    if (demoMode !== null) return demoMode;
    // static hosting (no Node server): skip the probe request
    if (location.protocol === 'file:' || /(^|.)chartagh.agency$/.test(location.hostname)) {
      demoMode = true;
      return true;
    }
    try {
      const res = await fetch('api/menu', { method: 'GET' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        demoMode = false;
        return false;
      }
    } catch {}
    demoMode = true;
    return true;
  }

  async function getDemoDB() {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    const res = await fetch('data/db.json');
    const db = await res.json();
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    return db;
  }

  function saveDemoDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function broadcast(msg) {
    if (bc) bc.postMessage(msg);
  }

  async function handleDemoRequest(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    const clean = path.replace(/^\/+/, '');
    const db = await getDemoDB();

    if (clean === 'api/menu' && method === 'GET') {
      const { adminPassword, ...settings } = db.settings;
      return { settings, categories: db.categories, products: db.products };
    }

    if (clean === 'api/login' && method === 'POST') {
      if (body.password === db.settings.adminPassword) {
        return { success: true, token: 'demo-admin-' + Date.now() };
      }
      return { error: 'رمز عبور اشتباه است' };
    }

    if (clean === 'api/call' && method === 'POST') {
      if (!body.tableNumber) return { error: 'شماره میز الزامی است' };
      const call = { id: uid(), tableNumber: body.tableNumber, time: new Date().toISOString(), seen: false };
      db.calls.push(call);
      saveDemoDB(db);
      broadcast({ type: 'call', data: call });
      return { success: true, message: 'گارسون در راه است!' };
    }

    if (clean === 'api/calls' && method === 'GET') {
      return [...db.calls].reverse();
    }

    if (clean.startsWith('api/calls/') && method === 'PUT') {
      const id = clean.split('/').pop();
      const call = db.calls.find(c => c.id === id);
      if (call) call.seen = true;
      saveDemoDB(db);
      return { success: true };
    }

    if (clean.startsWith('api/calls/') && method === 'DELETE') {
      const id = clean.split('/').pop();
      db.calls = db.calls.filter(c => c.id !== id);
      saveDemoDB(db);
      return { success: true };
    }

    if (clean === 'api/orders' && method === 'POST') {
      if (!body.tableNumber) return { error: 'شماره میز الزامی است' };
      if (!body.items || !body.items.length) return { error: 'سبد خرید خالی است' };
      const order = {
        id: uid(),
        tableNumber: body.tableNumber,
        items: body.items,
        notes: body.notes || '',
        total: body.total || 0,
        status: 'pending',
        time: new Date().toISOString()
      };
      db.orders.push(order);
      saveDemoDB(db);
      broadcast({ type: 'order', data: order });
      return { success: true, order };
    }

    if (clean === 'api/orders' && method === 'GET') {
      return [...db.orders].reverse();
    }

    if (clean.startsWith('api/orders/') && method === 'PUT') {
      const id = clean.split('/').pop();
      const order = db.orders.find(o => o.id === id);
      if (!order) return { error: 'سفارش یافت نشد' };
      if (body.status) order.status = body.status;
      saveDemoDB(db);
      return order;
    }

    if (clean.startsWith('api/orders/') && method === 'DELETE') {
      const id = clean.split('/').pop();
      db.orders = db.orders.filter(o => o.id !== id);
      saveDemoDB(db);
      return { success: true };
    }

    if (clean === 'api/categories' && method === 'POST') {
      const cat = { id: uid(), name: body.name, icon: body.icon || '', image: body.image || '', parentCategory: body.parentCategory || '', order: db.categories.length + 1 };
      db.categories.push(cat);
      saveDemoDB(db);
      return cat;
    }

    if (clean.startsWith('api/categories/') && method === 'PUT') {
      const id = clean.split('/').pop();
      const cat = db.categories.find(c => c.id === id);
      if (!cat) return { error: 'دسته یافت نشد' };
      Object.assign(cat, body);
      saveDemoDB(db);
      return cat;
    }

    if (clean.startsWith('api/categories/') && method === 'DELETE') {
      const id = clean.split('/').pop();
      db.categories = db.categories.filter(c => c.id !== id);
      db.products = db.products.filter(p => p.categoryId !== id);
      saveDemoDB(db);
      return { success: true };
    }

    if (clean === 'api/products' && method === 'POST') {
      const prod = {
        id: uid(),
        categoryId: body.categoryId,
        name: body.name,
        price: Number(body.price) || 0,
        image: body.image || '',
        ingredients: body.ingredients || [],
        available: body.available !== false,
        order: db.products.filter(p => p.categoryId === body.categoryId).length + 1
      };
      db.products.push(prod);
      saveDemoDB(db);
      return prod;
    }

    if (clean.startsWith('api/products/') && method === 'PUT') {
      const id = clean.split('/').pop();
      const prod = db.products.find(p => p.id === id);
      if (!prod) return { error: 'محصول یافت نشد' };
      if (body.name !== undefined) prod.name = body.name;
      if (body.price !== undefined) prod.price = Number(body.price);
      if (body.image !== undefined) prod.image = body.image;
      if (body.ingredients !== undefined) prod.ingredients = body.ingredients;
      if (body.available !== undefined) prod.available = body.available;
      if (body.categoryId !== undefined) prod.categoryId = body.categoryId;
      if (body.order !== undefined) prod.order = body.order;
      saveDemoDB(db);
      return prod;
    }

    if (clean.startsWith('api/products/') && method === 'DELETE') {
      const id = clean.split('/').pop();
      db.products = db.products.filter(p => p.id !== id);
      saveDemoDB(db);
      return { success: true };
    }

    if (clean === 'api/settings' && method === 'PUT') {
      if (!body.adminPassword) delete body.adminPassword;
      Object.assign(db.settings, body);
      saveDemoDB(db);
      return db.settings;
    }

    return { error: 'مسیر یافت نشد' };
  }

  global.CafeAPI = {
    isDemo: async () => await detectMode(),
    request: async (path, options = {}) => {
      const isDemo = await detectMode();
      if (isDemo) {
        const data = await handleDemoRequest(path, options);
        return { ok: !data.error, json: async () => data };
      }
      const clean = path.replace(/^\/+/, '');
      const token = localStorage.getItem('cafe-token');
      const headers = Object.assign({}, options.headers, token ? { Authorization: 'Bearer ' + token } : {});
      return fetch(clean, Object.assign({}, options, { headers }));
    },
    upload: async (file) => {
      const isDemo = await detectMode();
      if (isDemo) {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target.result || '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
      }
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('cafe-token');
      const res = await fetch('api/upload', { method: 'POST', body: formData, headers: token ? { Authorization: 'Bearer ' + token } : {} });
      const data = await res.json();
      return data.url || '';
    },
    subscribe: async (onEvent) => {
      const isDemo = await detectMode();
      if (isDemo) {
        if (bc) {
          bc.onmessage = (e) => {
            if (e.data) onEvent(e.data);
          };
        }
        return () => {};
      }
      const es = new EventSource('api/events?token=' + encodeURIComponent(localStorage.getItem('cafe-token') || ''));
      es.onmessage = (e) => {
        try {
          onEvent(JSON.parse(e.data));
        } catch {}
      };
      return () => es.close();
    },
    resetDemo: async () => {
      localStorage.removeItem(DB_KEY);
      await getDemoDB();
    }
  };
})(window);
