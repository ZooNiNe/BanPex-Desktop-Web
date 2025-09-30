/* global Chart, html2canvas, jspdf, Dexie */
// @ts-check

// =======================================================
//                       BANPLEX v10.1
// =======================================================

import {
    initializeApp
  } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
  import {
    getAuth,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    setPersistence,
    browserLocalPersistence
  } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
  import {
    getFirestore,
    collection,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    serverTimestamp,
    onSnapshot,
    query,
    getDocs,
    addDoc,
    orderBy,
    deleteDoc,
    where,
    runTransaction,
    writeBatch,
    increment,
    Timestamp,
    initializeFirestore,
    limit,
    startAfter
  } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";
  import {
    getStorage,
    ref,
    uploadBytesResumable,
    getDownloadURL,
    deleteObject
  } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-storage.js";
  import {
    logoData
  } from './logo-data.js';
  
  // =======================================================
  //          FLAG FITUR DESKTOP
  // =======================================================
  const DESKTOP_EXTRAS = true;
  // =======================================================
//          SEKSI 2: UTILITAS, MODAL & AUTENTIKASI
// =======================================================
const $ = (s, context = document) => context.querySelector(s);
const $$ = (s, context = document) => Array.from(context.querySelectorAll(s));
const fmtIDR = (n) => new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
}).format(Number(n || 0));
const centerTextPlugin = {
    id: 'centerText',
    afterDraw: function(chart) {
        if (chart.config.type !== 'doughnut') return;
        
        const ctx = chart.ctx;
        const chartArea = chart.chartArea;
        const centerX = (chartArea.left + chartArea.right) / 2;
        const centerY = (chartArea.top + chartArea.bottom) / 2;
        
        ctx.save();
        
        let labelToDraw = "Total";
        let textToDraw = "";
        
        const total = chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
        textToDraw = fmtIDR(total);

        const activeElements = chart.getActiveElements();
        if (activeElements.length > 0) {
            const activeIndex = activeElements[0].index;
            const activeData = chart.data.datasets[0].data[activeIndex];
            const activeLabel = chart.data.labels[activeIndex];
            
            labelToDraw = activeLabel;
            textToDraw = fmtIDR(activeData);
        }

        ctx.font = '600 0.8rem Inter';
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-dim').trim();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelToDraw, centerX, centerY - 10);

        ctx.font = '700 1.1rem Inter';
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text').trim();
        ctx.fillText(textToDraw, centerX, centerY + 12);

        ctx.restore();
    }
};
Chart.register(centerTextPlugin);

function _createFormGroupHTML(id, labelText, inputHTML) {
    const inputWithId = inputHTML.includes(' id=') ? inputHTML : inputHTML.replace(/<(\w+)/, `<$1 id="${id}"`);

    return `
        <div class="form-group">
            <label for="${id}">${labelText}</label>
            ${inputWithId}
        </div>
    `;
}

function _serializeForm(form) {
    const fd = new FormData(form);
    const data = {};
    for (const [k, v] of fd.entries()) {
        if (data[k] !== undefined) {
            if (!Array.isArray(data[k])) data[k] = [data[k]];
            data[k].push(v);
        } else {
            data[k] = v;
        }
    }
    return data;
}

async function _submitFormAsync(form) {
    const endpoint = form.getAttribute('action') || form.dataset.endpoint;
    if (!endpoint) throw new Error('Endpoint form tidak ditemukan');
    const method = (form.getAttribute('method') || 'POST').toUpperCase();
    const isMultipart = (form.getAttribute('enctype') || '').includes('multipart/form-data') || form.querySelector('input[type="file"]');
    let body;
    const headers = { 'Accept': 'application/json' };
    
    if (isMultipart) {
        body = new FormData(form);
    } else {
        headers['Content-Type'] = 'application/json';
        const built = _buildApiPayload(form);
        body = JSON.stringify(built ?? _serializeForm(form));
    }
    const res = await fetch(endpoint, { method, body, headers });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
    }
    let data = null;
    try { data = await res.json(); } catch (_) { data = await res.text().catch(() => ({})); }
    return data;
}

function _buildApiPayload(form) {
    const id = form.id;
    const type = form.dataset.type;
    const g = (sel) => form.querySelector(sel);
    const gv = (sel) => g(sel)?.value;
    if (id === 'pemasukan-form') {
        if (type === 'termin') {
            const amount = parseFormattedNumber(gv('#pemasukan-jumlah'));
            const date = new Date(gv('#pemasukan-tanggal'));
            const projectId = gv('#pemasukan-proyek');
            const feeChecks = $$('.fee-alloc-checkbox:checked');
            const feeAllocations = feeChecks.map(cb => ({ staffId: cb.dataset.staffId, amount: Number(cb.dataset.amount || 0) }));
            return { amount, date, projectId, feeAllocations };
        } else if (type === 'pinjaman') {
            return {
                amount: parseFormattedNumber(gv('#pemasukan-jumlah')),
                date: new Date(gv('#pemasukan-tanggal')),
                creditorId: gv('#pemasukan-kreditur'),
                interestType: gv('#loan-interest-type'),
                rate: Number(gv('#loan-rate') || 0),
                tenor: Number(gv('#loan-tenor') || 0)
            };
        }
    }
    if (id === 'pengeluaran-form') {
        return {
            type,
            projectId: gv('#expense-project'),
            categoryId: gv('#expense-category') || null,
            supplierId: gv('#supplier-id') || null,
            amount: parseFormattedNumber(gv('#pengeluaran-jumlah')),
            description: gv('#pengeluaran-deskripsi') || '',
            date: new Date(gv('#pengeluaran-tanggal')),
            status: form.querySelector('input[name="status"]')?.value || 'unpaid'
        };
    }
    if (id === 'material-invoice-form') {
        const items = $$('#invoice-items-container .invoice-item-row', form).map(row => {
            const mId = row.querySelector('[name="materialId"], [data-material-id]')?.value || row.dataset.materialId || null;
            const qtyRaw = row.querySelector('input[name="itemQty"], [name="quantity"], .item-qty, .qty')?.value || row.dataset.qty || 0;
            const qty = parseLocaleNumber(qtyRaw);
            const price = parseFormattedNumber(row.querySelector('input[name="itemPrice"], [name="price"], .item-price, .price')?.value || '0');
            return { materialId: mId, qty, price };
        });
        return {
            projectId: gv('#project-id'),
            supplierId: gv('#supplier-id'),
            date: new Date(gv('#pengeluaran-tanggal')),
            formType: gv('input[name="formType"]') || 'faktur',
            items
        };
    }
    if (id === 'payment-form') {
        const billId = form.dataset.id || form.dataset.billId;
        if (type === 'bill') {
            return { billId, amount: parseFormattedNumber(form.elements.amount.value), date: new Date(form.elements.date.value) };
        } else if (type === 'pinjaman' || type === 'loan') {
            return { loanId: billId, amount: parseFormattedNumber(form.elements.amount.value), date: new Date(form.elements.date.value) };
        } else if (type === 'individual-salary') {
            return {
                billId: form.dataset.billId,
                workerId: form.dataset.workerId,
                amount: parseFormattedNumber(form.elements.amount?.value || '0'),
                date: new Date(form.elements.date?.value || new Date())
            };
        }
    }
    if (id === 'stok-in-form') {
        return {
            materialId: form.dataset.id,
            quantity: Number(form.elements.quantity.value),
            price: parseFormattedNumber(form.elements.price.value),
            date: new Date(form.elements.date.value)
        };
    }
    if (id === 'stok-out-form') {
        return {
            materialId: form.dataset.id,
            quantity: Number(form.elements.quantity.value),
            projectId: form.elements.projectId.value,
            date: new Date(form.elements.date.value)
        };
    }
    if (id === 'manual-attendance-form') {
        const dateStr = gv('#manual-attendance-date');
        const projectId = gv('#manual-attendance-project');
        const records = $$('.attendance-status-selector', form).map(sel => {
            const workerId = sel.dataset.workerId;
            const status = sel.querySelector('input:checked')?.value || 'absent';
            const pay = Number(sel.closest('.manual-attendance-item')?.querySelector('.worker-wage')?.dataset?.pay || 0);
            return { workerId, status, pay };
        });
        return { projectId, date: new Date(dateStr), records };
    }
    if (id === 'edit-attendance-form') {
        const recordId = form.dataset.id;
        if (type === 'manual') {
            return { id: recordId, type, status: form.elements.status.value };
        }
        if (type === 'timestamp') {
            return { id: recordId, type, checkIn: form.elements.checkIn.value, checkOut: form.elements.checkOut.value };
        }
    }
    if (id === 'edit-stock-form') {
        const q = Number(form.elements.quantity.value);
        const payload = { id: form.dataset.id, type: form.dataset.type, quantity: q };
        if (form.dataset.type === 'out') payload.projectId = form.elements.projectId.value;
        return payload;
    }
    if (id === 'add-master-item-form') {
        const t = form.dataset.type;
        const name = form.elements.itemName.value.trim();
        const base = { type: t, name };
        if (t === 'materials') base.unit = form.elements.itemUnit.value.trim();
        if (t === 'suppliers') base.category = form.elements.itemCategory.value;
        if (t === 'projects') { base.projectType = form.elements.projectType.value; base.budget = parseFormattedNumber(form.elements.budget.value); }
        if (t === 'staff') {
            base.paymentType = form.elements.paymentType.value;
            base.salary = parseFormattedNumber(form.elements.salary.value) || 0;
            base.feePercentage = Number(form.elements.feePercentage.value) || 0;
            base.feeAmount = parseFormattedNumber(form.elements.feeAmount.value) || 0;
        }
        if (t === 'workers') {
            base.professionId = form.elements.professionId.value;
            base.status = form.elements.workerStatus.value;
            const wages = {}; appState.projects.forEach(p => { const v = parseFormattedNumber(form.elements[`project_wage_${p.id}`]?.value || '0'); if (v > 0) wages[p.id] = v; });
            base.projectWages = wages;
        }
        return base;
    }
    if (id === 'edit-master-form') {
        const t = form.dataset.type; const base = { id: form.dataset.id, type: t, name: form.elements.itemName.value.trim() };
        if (t === 'materials') { base.unit = form.elements.unit.value.trim(); base.reorderPoint = Number(form.elements.reorderPoint.value) || 0; }
        if (t === 'suppliers') base.category = form.elements.itemCategory.value;
        if (t === 'projects') { base.projectType = form.elements.projectType.value; base.budget = parseFormattedNumber(form.elements.budget.value); }
        if (t === 'staff') { base.paymentType = form.elements.paymentType.value; base.salary = parseFormattedNumber(form.elements.salary.value) || 0; base.feePercentage = Number(form.elements.feePercentage.value) || 0; base.feeAmount = parseFormattedNumber(form.elements.feeAmount.value) || 0; }
        if (t === 'workers') { base.professionId = form.elements.professionId.value; base.status = form.elements.workerStatus.value; const wages={}; appState.projects.forEach(p=>{const v=parseFormattedNumber(form.elements[`project_wage_${p.id}`]?.value || '0'); if (v>0) wages[p.id]=v;}); base.projectWages = wages; }
        return base;
    }
    if (id === 'edit-item-form') {
        const t = form.dataset.type;
        const payload = { id: form.dataset.id, type: t };
        if (t === 'expense') {
            payload.amount = parseFormattedNumber(form.elements.amount.value);
            payload.description = form.elements.description.value;
            if (form.elements.categoryId) payload.categoryId = form.elements.categoryId.value;
            payload.date = new Date(form.elements.date.value);
        } else if (t === 'loan') {
            payload.totalAmount = parseFormattedNumber(form.elements.totalAmount.value);
            payload.date = new Date(form.elements.date.value);
            payload.creditorId = form.elements.creditorId.value;
            payload.interestType = form.elements.interestType.value;
            payload.rate = Number(form.elements.rate.value || 0);
            payload.tenor = Number(form.elements.tenor.value || 0);
        } else if (t === 'fee_bill') {
            payload.description = form.elements.description.value;
            payload.amount = parseFormattedNumber(form.elements.amount.value);
        }
        return payload;
    }
    // Default fallback to JSON of form inputs
    return _serializeForm(form);
}

function _applyTheme(theme) {
    const root = document.documentElement;
    root.classList.add('theme-animating');
    root.classList.toggle('dark-theme', theme === 'dark');
    localStorage.setItem('banplex_theme', theme);
    setTimeout(() => root.classList.remove('theme-animating'), 300);
    // Update icon jika ada tombol
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
        const iconEl = btn.querySelector('.material-symbols-outlined');
        if (iconEl) iconEl.textContent = root.classList.contains('dark-theme') ? 'dark_mode' : 'light_mode';
        }
    }
function toggleTheme() {
    const isDark = document.documentElement.classList.contains('dark-theme');
    _applyTheme(isDark ? 'light' : 'dark');
}

// --- Generic API helpers for CRUD ---
async function _apiRequest(method, url, payload = null) {
    const headers = { 'Accept': 'application/json' };
    let body;
    if (payload instanceof FormData) {
        body = payload;
    } else if (payload != null) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(payload);
    }
    const res = await fetch(url, { method, headers, body });
    if (!res.ok) throw new Error(`API ${method} ${url} -> ${res.status}`);
    try { return await res.json(); } catch (_) { return null; }
}

function _mapDeleteEndpoint(entity, id) {
    if (entity === 'termin' || entity === 'income') return `/api/incomes/${id}`;
    if (entity === 'pinjaman' || entity === 'loan') return `/api/loans/${id}`;
    if (entity === 'expense') return `/api/expenses/${id}`;
    if (entity === 'bill') return `/api/bills/${id}`;
    if (entity === 'attendance') return `/api/attendance/${id}`;
    if (entity === 'stock_transaction') return `/api/stock/transactions/${id}`;
    // master: entity formatted as master:{type}
    if (entity.startsWith('master:')) {
        const t = entity.split(':')[1];
        return `/api/master/${t}/${id}`;
    }
    return null;
}

const generateUUID = () => {
    try {
        if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    } catch (_) {}
    // Fallback RFC4122 v4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0,
            v = c === 'x'?r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

async function optimisticUpdateDoc(colRef, id, partialChanges) {
    const ref = doc(colRef, id);
    await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(ref);
        if (!snap.exists()) throw new Error('Dokumen tidak ditemukan');
        const currentRev = snap.data().rev || 0;
        const nextRev = currentRev + 1;
        transaction.update(ref, { ...partialChanges,
            rev: nextRev,
            updatedAt: serverTimestamp()
        });
    });
}

// ------------------ Breadcrumbs ------------------
function setBreadcrumb(parts = []) {
    const bc = $('#breadcrumb-container');
    if (!bc) return;
    if (!(appState.activePage === 'jurnal' || appState.activePage === 'tagihan')) {
        bc.innerHTML = '';
        return;
    }
    const html = parts.filter(Boolean).map((p, i) => i === 0?`<span>${p}</span>` : `<span style="opacity:.7">/</span><span>${p}</span>`).join(' ');
    bc.innerHTML = html;
}

function updateBreadcrumbFromState(extra = []) {
    const current = ALL_NAV_LINKS.find(l => l.id === appState.activePage)?.label || '';
    setBreadcrumb([current, ...extra]);
}

async function updateSyncIndicator() {
    const el = document.getElementById('online-indicator');
    if (!el) return;
    const isOnline = navigator.onLine;
    const icon = isOnline ? 'cloud_done' : 'cloud_off';
    const color = isOnline ? 'var(--success)' : 'var(--danger)';
    const text = isOnline ? 'Online' : 'Offline';
    el.innerHTML = `<span class="material-symbols-outlined" style="font-size:18px;color:${color}">${icon}</span><span>${text}</span>`;
}

const _getJSDate = (dateObject) => {
    // 1. Jika objeknya null atau undefined, langsung kembalikan tanggal saat ini
    if (!dateObject) {
        return new Date();
    }
    // 2. Cek jika ini adalah objek Timestamp Firestore asli
    if (typeof dateObject.toDate === 'function') {
        return dateObject.toDate();
    }
    // 3. Cek jika ini adalah objek Timestamp dari IndexedDB ({seconds: ...})
    //    Penting: Cek juga apakah nilai seconds-nya valid.
    if (dateObject && typeof dateObject.seconds === 'number') {
        // Buat objek Date dari milidetik
        const d = new Date(dateObject.seconds * 1000);
        // Jika hasilnya tanggal yang tidak valid (misal, dari seconds: null), kembalikan tanggal saat ini
        if (isNaN(d.getTime())) {
            return new Date();
        }
        return d;
    }
    // 4. Cek jika ini sudah merupakan objek Date
    if (dateObject instanceof Date) {
        // Jika tanggalnya tidak valid, kembalikan tanggal saat ini
        if (isNaN(dateObject.getTime())) {
            return new Date();
        }
        return dateObject;
    }
    // 5. Sebagai fallback terakhir, coba parsing jika formatnya string. Jika gagal, kembalikan tanggal saat ini.
    const parsedDate = new Date(dateObject);
    if (isNaN(parsedDate.getTime())) {
        return new Date();
    }
    return parsedDate;
};

const parseFormattedNumber = (str) => Number(String(str).replace(/[^0-9]/g, ''));

// Parse decimal with local comma support (e.g., "0,5" -> 0.5)
function parseLocaleNumber(val) {
  if (val == null) return 0;
  let s = String(val).trim();
  if (!s) return 0;

  // If it contains a comma, we assume id-ID format.
  // Dots are thousand separators, comma is decimal.
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(/,/g, '.');
  }
  // No comma. Now it's ambiguous. Let's look at the part after the last dot.
  else if (s.includes('.')) {
    const parts = s.split('.');
    const lastPart = parts[parts.length - 1];
    // If the part after the last dot is 3 digits long, and there are other dots, it's likely a thousand separator.
    // e.g., 1.500, 1.500.000
    if (lastPart.length === 3 && parts.length > 1) {
       s = s.replace(/\./g, ''); // Treat all as thousand separators
    }
    // Otherwise, treat the last dot as a decimal.
    // e.g., 1.5, 1.50
    else {
      // This is what the original function did, more or less
      const dec = parts.pop();
      s = parts.join('') + '.' + dec;
    }
  }

  const n = Number(s);
  return isNaN(n) ? 0 : n;
}
const isViewer = () => appState.userRole === 'Viewer';
let toastTimeout = null;
let isPageTransitioning = false;

// Smoothly animate number changes inside an element (IDR formatting)
function animateNumber(element, to) {
    if (!element || to == null || isNaN(Number(to))) return;
    const currentText = element.textContent || '0';
    let from = parseFormattedNumber(currentText);
    // If equal and never animated, animate from 0 once to accentuate initial load
    if (from === to && !element.dataset.animated) {
        from = 0;
    }
    if (from === to) return;
    const duration = 600;
    const startTime = performance.now();
    element.dataset.animated = '1';

    function step(now) {
        const elapsed = now - startTime;
        if (elapsed >= duration) {
            element.textContent = fmtIDR(to);
            return;
        }
        const progress = elapsed / duration;
        const current = Math.round(from + (to - from) * progress);
        element.textContent = fmtIDR(current);
        requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

function _markInvalid(input, message) {
    input.classList.add('is-invalid');
    let msg = input.parentElement?.querySelector?.('.input-error-text');
    if (!msg) {
        msg = document.createElement('small');
        msg.className = 'input-error-text';
        input.parentElement?.appendChild(msg);
    }
    msg.textContent = message || 'Input tidak valid';
}
function _clearInvalid(input) {
    input.classList.remove('is-invalid');
    const msg = input.parentElement?.querySelector?.('.input-error-text');
    if (msg) msg.remove();
}
function _attachClientValidation(form) {
    if (!form) return;
    const validators = {
        'pengeluaran-jumlah': (el) => {
            const val = parseFormattedNumber(el.value);
            return val > 0 ? null : 'Jumlah harus lebih dari 0';
        },
        'pengeluaran-deskripsi': (el) => el.value.trim() ? null : 'Deskripsi wajib diisi',
        'pengeluaran-tanggal': (el) => el.value ? null : 'Tanggal wajib diisi'
    };
    Object.keys(validators).forEach(id => {
        const el = form.querySelector(`#${id}`);
        if (!el) return;
        el.addEventListener('blur', () => {
            const error = validators[id](el);
            if (error) _markInvalid(el, error); else _clearInvalid(el);
        });
        el.addEventListener('input', () => _clearInvalid(el));
    });
    form.addEventListener('submit', (e) => {
        let firstInvalid = null;
        Object.keys(validators).forEach(id => {
            const el = form.querySelector(`#${id}`);
            if (!el) return;
            const error = validators[id](el);
            if (error) {
                _markInvalid(el, error);
                if (!firstInvalid) firstInvalid = el;
            }
        });
        if (firstInvalid) {
            e.preventDefault();
            firstInvalid.focus();
        }
    }, true);
}

function _getEmptyStateHTML({ icon = 'inbox', title = 'Tidak Ada Data', desc = 'Belum ada data untuk ditampilkan.', action, actionLabel } = {}) {
    const btn = action && actionLabel ? `<button class="btn btn-primary" data-action="${action}">${actionLabel}</button>` : '';
    return `<div class="empty-state-card"><span class="material-symbols-outlined">${icon}</span><div class="title">${title}</div><div class="desc">${desc}</div>${btn}</div>`;
}

function animatePageEnter(container, effect = 'to-left') {
    if (!container) return;
    try {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (_) {}
    container.classList.remove('page-exit','page-exit-left','page-exit-right','page-exit-fade');
    let enterClass = 'page-enter-from-right'; 
    if (effect === 'to-right') enterClass = 'page-enter-from-left';
    else if (effect === 'fade') enterClass = 'page-enter-fade';
    else if (effect === 'up') enterClass = 'page-enter-up';
    container.classList.add(enterClass);
    requestAnimationFrame(() => requestAnimationFrame(() => container.classList.remove(enterClass)));
}

async function initializeAppSession(user) {
    appState.currentUser = user;
    const userDocRef = doc(membersCol, user.uid);
    try {
        let userDoc = await getDoc(userDocRef);
        if (!userDoc.exists()) {
            const isOwner = user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
            const initialData = {
                email: user.email,
                name: user.displayName,
                photoURL: user.photoURL,
                role: isOwner ? 'Owner' : 'Viewer',
                status: isOwner ? 'active' : 'pending',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            };
            await setDoc(userDocRef, initialData);
            userDoc = await getDoc(userDocRef);
        }
        const userData = userDoc.data();
        Object.assign(appState, {
            userRole: userData.role,
            userStatus: userData.status
        });
        attachRoleListener(userDocRef);
        if (appState.userRole === 'Owner') listenForPendingUsers();
        $('#global-loader').style.display = 'none';
        $('#app-shell').style.display = 'flex';
        
        // Langsung panggil renderUI, data akan dimuat di dalam setiap page renderer
        renderUI();
        updateSyncIndicator();
        
        if (appState.justLoggedIn) {
            let loginToastTimeout;
            const showLoginToast = () => {
                const welcomeEl = document.querySelector('.sidebar-profile-info .profile-name-sm');
                // Tunggu hingga nama pengguna benar-benar dirender di UI
                if(welcomeEl && welcomeEl.textContent.includes(userData.name)) {
                    toast('success', `Selamat datang, ${userData.name}!`);
                    if(loginToastTimeout) clearTimeout(loginToastTimeout);
                } else {
                    loginToastTimeout = setTimeout(showLoginToast, 100);
                }
            };
            showLoginToast();
            appState.justLoggedIn = false;
        }

        window.addEventListener('online', () => {
            appState.isOnline = true;
            if(!appState.justLoggedIn) { // Jangan tampilkan saat baru login
                toast('success', 'Koneksi kembali online.');
            }
            updateSyncIndicator();
            // Tidak ada lagi sync to/from server
        });
        window.addEventListener('offline', () => {
            appState.isOnline = false;
            updateSyncIndicator();
            toast('warn', 'Anda sedang offline.');
        });
        
    } catch (error) {
        console.error("Gagal inisialisasi sesi:", error);
        toast('error', 'Gagal memuat profil. Menggunakan mode terbatas.');
        $('#global-loader').style.display = 'none';
        $('#app-shell').style.display = 'flex';
        renderUI();
    }
}

function toast(type, message, duration = 4000) {
    const container = $('#popup-container');
    if (!container) return;
    if (!container.querySelector('.popup-content')) {
        container.innerHTML = `<div class="popup-content"><span id="popup-icon"></span><p id="popup-message"></p></div>`;
    }
    const iconEl = $('#popup-icon', container);
    const msgEl = $('#popup-message', container);
    if (!msgEl || !iconEl) return;
    const icons = {
        success: 'check_circle',
        error: 'error',
        info: 'info',
        warn: 'warning'
    };
    container.className = `popup-container popup-${type}`;
    msgEl.textContent = message;
    if (toastTimeout) clearTimeout(toastTimeout);
    if (type === 'syncing') {
        iconEl.className = 'spinner';
    } else {
        iconEl.className = 'material-symbols-outlined';
        iconEl.textContent = icons[type] || 'info';
        toastTimeout = setTimeout(() => container.classList.remove('show'), duration);
    }
    container.classList.add('show');
}

function createModal(id, {
    title = '',
    content = '',
    actions = [],
    isConfirm = false,
    onClose = () => {},
    size = 'md'
}) {
    let existing = document.getElementById(id + '-modal-bg');
    if (existing) existing.remove();
    const modalBg = document.createElement('div');
    modalBg.className = 'modal-bg';
    modalBg.id = id + '-modal-bg';
    const close = () => {
        modalBg.classList.remove('show');
        setTimeout(() => {
            modalBg.remove();
            if (onClose) onClose();
        }, 300);
    };
    let footerHTML = '';
    if (actions.length) {
        footerHTML = `<div class="modal-footer">${actions.map(a => `<button class="${a.class}" data-action="${a.action}">${a.label}</button>`).join('')}</div>`;
    }
    const contentClass = isConfirm ? 'confirm-modal-text' : '';
    modalBg.innerHTML = `
        <div class="modal-content modal-size-${size}" id="${id}-modal-content">
            <div class="modal-header">
                <h4>${title}</h4>
                <button class="btn-icon" data-action="close"><span class="material-symbols-outlined">close</span></button>
            </div>
            <div class="modal-body"><div class="${contentClass}">${content}</div></div>
            ${footerHTML}
        </div>
    `;
    document.getElementById('modal-container').appendChild(modalBg);
    modalBg.addEventListener('click', e => {
        const t = e.target.closest('[data-action]');
        if (t?.dataset.action === 'close' || e.target === modalBg) {
            close();
        } else if (t?.dataset.action) {
            const action = actions.find(a => a.action === t.dataset.action);
            if (action?.handler) action.handler(t);
        }
    });
    setTimeout(() => modalBg.classList.add('show'), 10);
    return {
        close,
        el: modalBg
    };
}
const confirmAction = (title, content, onConfirm, {
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal'
} = {}) => {
    createModal('confirm', {
        title,
        content,
        isConfirm: true,
        actions: [{
            label: cancelText,
            class: 'btn btn-secondary',
            action: 'close'
        }, {
            label: confirmText,
            class: 'btn btn-danger',
            action: 'confirm',
            handler: () => {
                onConfirm();
                document.getElementById('confirm-modal-bg')?.remove();
            }
        }]
    });
};

function doSignOut() {
    confirmAction("Konfirmasi Logout", "Anda yakin ingin keluar dari aplikasi?", async () => {
        try {
            await signOut(auth);
            appState.currentUser = null;
            appState.userRole = 'Guest';
            localStorage.removeItem('lastActivePage');
            window.location.reload();
        } catch (error) {
            toast('error', 'Gagal logout.');
        }
    });
}
let signInInProgress = false;
let signInTimeout = null;

async function doSignIn() {
    if (signInInProgress) return;
    signInInProgress = true;
    toast('info', 'Mengarahkan ke Google...');
    
    // Set timeout untuk pesan "masih memproses"
    signInTimeout = setTimeout(() => {
        if (signInInProgress) {
            toast('info', 'Masih memproses login...', 60000); // Tampilkan selama 1 menit
        }
    }, 5000); // Setelah 5 detik

    try {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        // Autentikasi berhasil, state akan dihandle oleh onAuthStateChanged.
        // Hapus toast proses, toast sukses akan ditampilkan setelah inisialisasi sesi.
        document.querySelector('#popup-container')?.classList.remove('show');
    } catch (error) {
        console.error("Sign-in error:", error);
        toast('error', `Login gagal: ${error.code === 'auth/popup-closed-by-user' ? 'Anda menutup jendela login' : error.message}`);
    } finally {
        signInInProgress = false;
        // Hapus timeout setelah proses selesai (baik berhasil maupun gagal)
        if (signInTimeout) {
            clearTimeout(signInTimeout);
            signInTimeout = null;
        }
    }
}


function onUserData(userData) {
    if (!userData) return;
    const {
        role,
        status
    } = userData;
    const roleChanged = role !== appState.userRole;
    const statusChanged = status !== appState.userStatus;
    if (roleChanged || statusChanged) {
        appState.userRole = role;
        appState.userStatus = status;
        renderUI();
        toast('info', 'Peran atau status Anda telah diperbarui.');
    }
}

function attachRoleListener(userDocRef) {
    if (appState.activeListeners.has('userRole')) return;
    const unsub = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) onUserData(doc.data());
    });
    appState.activeListeners.set('userRole', unsub);
}

function listenForPendingUsers() {
    if (appState.activeListeners.has('pendingUsers')) return;
    const q = query(membersCol, where("status", "==", "pending"));
    const unsub = onSnapshot(q, (snapshot) => {
        appState.pendingUsersCount = snapshot.size;
        _updatePendingUsersIndicator();
    });
    appState.activeListeners.set('pendingUsers', unsub);
}

function _updatePendingUsersIndicator() {
    const indicator = document.getElementById('pending-users-indicator');
    if (!indicator) return;
    if (appState.pendingUsersCount > 0) {
        indicator.textContent = appState.pendingUsersCount;
        indicator.style.display = 'flex';
    } else {
        indicator.style.display = 'none';
    }
}
async function logAction(action, details = {}) {
    if (isViewer()) return;
    try {
        await addDoc(logsCol, {
            action,
            details,
            userId: appState.currentUser.uid,
            userName: appState.currentUser.displayName,
            timestamp: serverTimestamp()
        });
    } catch (error) {
        console.warn("Gagal mencatat log:", error);
    }
}

function _formatDate(date, options = {}) {
    const d = _getJSDate(date);
    const defaultOptions = {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    };
    return d.toLocaleDateString('id-ID', { ...defaultOptions,
        ...options
    });
}
function _formatTime(date) {
    const d = _getJSDate(date);
    return d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}
function _formatDateTime(date) {
    const d = _getJSDate(date);
    return `${_formatDate(d)}, ${_formatTime(d)}`;
}
  const appState = {
    currentUser: null,
    userRole: 'Guest',
    userStatus: null,
    justLoggedIn: false,
    pendingUsersCount: 0,
    activePage: localStorage.getItem('lastActivePage') || 'dashboard',
    activeSubPage: new Map(),
    isOnline: navigator.onLine,
    isSyncing: false,
    comments: [],
    projects: [],
    clients: [],
    fundingCreditors: [],
    operationalCategories: [],
    materialCategories: [],
    otherCategories: [],
    suppliers: [],
    workers: [],
    professions: [],
    incomes: [],
    fundingSources: [],
    expenses: [],
    bills: [],
    attendance: new Map(),
    users: [],
    materials: [],
    stockTransactions: [],
    attendanceRecords: [],
    staff: [],
    tagihan: {
        currentList: [], 
    },
    selectionMode: {
        active: false,
        selectedIds: new Set(),
        pageContext: ''
    },
    billsFilter: {
        searchTerm: '',
        projectId: 'all',
        supplierId: 'all',
        sortBy: 'dueDate',
        sortDirection: 'desc',
        category: 'all'
    },
    pagination: {
        bills: {
            lastVisible: null,
            isLoading: false,
            hasMore: true
        }
    },
    dashboardTotals: {
        labaBersih: 0,
        totalUnpaid: 0,
    },
    pdfSettings: null,
    simulasiState: {
        selectedPayments: new Map()
    },
    activeListeners: new Map(),
    splitView: null, // Untuk melacak ID item yang ditampilkan di split view
};

  async function main() {
    // =======================================================
    //          FASE 1: KONFIGURASI & STATE GLOBAL
    // =======================================================
    const firebaseConfig = {
      apiKey: "AIzaSyBDTURKKzmhG8hZXlBryoQRdjqd70GI18c",
      authDomain: "banflex-3e7c4.firebaseapp.com",
      projectId: "banflex-3e7c4",
      storageBucket: "banflex-3e7c4.appspot.com",
      messagingSenderId: "192219628345",
      appId: "1:192219628345:web:f1caa28230a5803e681ee8"
    };

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const storage = getStorage(app);
    const db = getFirestore(app)

    setPersistence(auth, browserLocalPersistence).catch(e => console.warn("Persistence failed", e.code));
    onAuthStateChanged(auth, (user) => {
        if (user) {
            appState.justLoggedIn = !appState.currentUser;
            initializeAppSession(user);
        } else {
            $('#global-loader').style.display = 'none';
            $('#app-shell').style.display = 'none';
            renderUI();
            initGlobalListeners();
        }
    });
    const TEAM_ID = 'main';
    const OWNER_EMAIL = 'dq060412@gmail.com';
  
    const ALL_NAV_LINKS = [{
        id: 'dashboard',
        icon: 'dashboard',
        label: 'Dashboard',
        roles: ['Owner', 'Editor', 'Viewer']
    }, {
        id: 'pemasukan',
        icon: 'account_balance_wallet',
        label: 'Pemasukan',
        roles: ['Owner']
    }, {
        id: 'pengeluaran',
        icon: 'post_add',
        label: 'Pengeluaran',
        roles: ['Owner', 'Editor']
    }, {
        id: 'absensi',
        icon: 'person_check',
        label: 'Absensi',
        roles: ['Owner', 'Editor']
    }, {
        id: 'jurnal',
        icon: 'summarize',
        label: 'Jurnal',
        roles: ['Owner', 'Editor', 'Viewer']
    }, {
        id: 'stok',
        icon: 'inventory_2',
        label: 'Stok',
        roles: ['Owner', 'Editor', 'Viewer']
    }, {
        id: 'tagihan',
        icon: 'receipt_long',
        label: 'Tagihan',
        roles: ['Owner', 'Editor', 'Viewer']
    }, {
        id: 'laporan',
        icon: 'monitoring',
        label: 'Laporan',
        roles: ['Owner', 'Viewer']
    }, {
        id: 'simulasi',
        icon: 'payments',
        label: 'Simulasi Bayar',
        roles: ['Owner']
    }, {
        id: 'pengaturan',
        icon: 'settings',
        label: 'Pengaturan',
        roles: ['Owner', 'Editor', 'Viewer']
    }, ];
    
    const BOTTOM_NAV_BY_ROLE = {
        Owner: ['dashboard', 'pengeluaran', 'tagihan', 'absensi', 'pengaturan'],
        Editor: ['dashboard', 'pengeluaran', 'absensi', 'tagihan', 'pengaturan'],
        Viewer: ['dashboard', 'laporan', 'tagihan', 'stok', 'pengaturan']
    };
  
      
// =======================================================
//      SEKSI 1.7: REFERENSI KOLEKSI FIRETORE
// =======================================================
const membersCol = collection(db, 'teams', TEAM_ID, 'members');
const projectsCol = collection(db, 'teams', TEAM_ID, 'projects');
const fundingCreditorsCol = collection(db, 'teams', TEAM_ID, 'funding_creditors');
const opCatsCol = collection(db, 'teams', TEAM_ID, 'operational_categories');
const matCatsCol = collection(db, 'teams', TEAM_ID, 'material_categories');
const otherCatsCol = collection(db, 'teams', TEAM_ID, 'other_categories');
const suppliersCol = collection(db, 'teams', TEAM_ID, 'suppliers');
const workersCol = collection(db, 'teams', TEAM_ID, 'workers');
const professionsCol = collection(db, 'teams', TEAM_ID, 'professions');
const attendanceRecordsCol = collection(db, 'teams', TEAM_ID, 'attendance_records');
const incomesCol = collection(db, 'teams', TEAM_ID, 'incomes');
const fundingSourcesCol = collection(db, 'teams', TEAM_ID, 'funding_sources');
const expensesCol = collection(db, 'teams', TEAM_ID, 'expenses');
const billsCol = collection(db, 'teams', TEAM_ID, 'bills');
const logsCol = collection(db, 'teams', TEAM_ID, 'logs');
const materialsCol = collection(db, 'teams', TEAM_ID, 'materials');
const stockTransactionsCol = collection(db, 'teams', TEAM_ID, 'stock_transactions');
const staffCol = collection(db, 'teams', TEAM_ID, 'staff');
const commentsCol = collection(db, 'teams', TEAM_ID, 'comments');

let interactiveReportChart = null;

// =======================================================
//          SEKSI 3: FUNGSI RENDER UTAMA
// =======================================================
function renderUI() {
    const {
        userRole,
        userStatus
    } = appState;
    document.body.className = '';
    const pageContainer = $('#page-container');
    if (!pageContainer) return;
    if (userRole === 'Guest') {
        document.body.classList.add('guest-mode');
        pageContainer.innerHTML = `
            <div class="auth-card">
                <div class="card-header">
                    <img src="logo-main.png" alt="BanPlex Logo" width="120">
                </div>
                <div class="card-body">
                    <p>Portal Keuangan Proyek untuk manajemen transaksi, absensi, dan laporan secara efisien.</p>
                    <button class="btn btn-primary" data-action="signin">
                        <svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M21.35,11.1H12.18V13.83H18.69C18.36,17.64 15.19,19.27 12.19,19.27C8.36,19.27 5,16.25 5,12.72C5,9.19 8.36,6.17 12.19,6.17C14.43,6.17 15.92,7.01 16.78,7.8L18.88,5.82C17.06,4.19 14.84,3.31 12.19,3.31C7.03,3.31 3,7.5 3,12.72C3,17.94 7.03,22.13 12.19,22.13C17.62,22.13 21.5,18.33 21.5,13.09C21.5,12.33 21.43,11.66 21.35,11.1V11.1Z"></path></svg>
                        Masuk dengan Google
                    </button>
                </div>
            </div>`;
    } else if (userStatus === 'pending') {
        document.body.classList.add('pending-mode');
        pageContainer.innerHTML = `
            <div class="auth-card">
                <div class="card-header">
                    <h4>Akses Ditunda</h4>
                </div>
                <div class="card-body">
                    <p>Akun Anda (${appState.currentUser.email}) sedang menunggu persetujuan dari administrator.</p>
                    <div class="pending-status-msg">Silakan hubungi administrator untuk aktivasi.</div>
                    <button class="btn btn-secondary" data-action="signout" style="margin-top:1rem;">Logout</button>
                </div>
            </div>`;
    } else {
        document.body.classList.add('app-mode', `role-${userRole.toLowerCase()}`);
        renderSidebar();
        renderPageContent();
        if (DESKTOP_EXTRAS) {
            document.body.classList.add('desktop-extras-enabled');
        } else {
            document.body.classList.remove('desktop-extras-enabled');
        }
        // [IMPROVE-UI/UX]: default enter as slide-up for initial load
        animatePageEnter(document.querySelector('.page-container'), 'up');
        initHistoryNavigation();
        initGlobalListeners();
        _applyTheme(localStorage.getItem('banplex_theme') || 'light');
    }
}

function _updateActiveNav(pageId) {
    $$('.sidebar .nav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.nav === pageId);
    });
}
function _getCategoryName(type, id) {
    const list = type === 'operasional' ? appState.operationalCategories : type === 'material' ? appState.materialCategories : appState.otherCategories;
    return list.find(c => c.id === id)?.name || 'N/A';
}
function renderSidebar() {
    const {
        currentUser,
        userRole
    } = appState;
    if (!currentUser) return;
    const sidebarNav = $('#sidebar-nav');
    if (!sidebarNav) return;

    const visibleLinks = ALL_NAV_LINKS.filter(link => link.roles.includes(userRole));
    const navItems = visibleLinks.map(link => `
        <a href="#" class="nav-item ${link.id === appState.activePage ? 'active' : ''}" data-nav="${link.id}" title="${link.label}">
            <span class="material-symbols-outlined">${link.icon}</span>
            <span class="nav-text">${link.label}</span>
            ${link.id === 'pengaturan' && appState.pendingUsersCount > 0 ? `<span id="pending-users-indicator" class="pending-indicator">${appState.pendingUsersCount}</span>` : ''}
        </a>
    `).join('');

    sidebarNav.innerHTML = `
        <div class="sidebar-header">
             <img src="logo-main.png" alt="BanPlex Logo" class="sidebar-logo">
             <span class="sidebar-app-name nav-text">BanPlex</span>
        </div>
        <div class="sidebar-nav-main">
            ${navItems}
        </div>
        <div class="sidebar-footer">
            <div class="sidebar-profile">
                <img src="${currentUser.photoURL || 'icons-logo.png'}" alt="User" class="sidebar-profile-img">
                <div class="sidebar-profile-info nav-text">
                    <span class="profile-name-sm">${currentUser.displayName}</span>
                    <span class="profile-role-sm">${userRole}</span>
                </div>
            </div>
            <button id="sidebar-toggle" class="sidebar-toggle" title="Ciutkan Menu">
                <span class="material-symbols-outlined">menu_open</span>
                <span class="nav-text">Ciutkan</span>
            </button>
             <a href="#" class="nav-item" data-nav="signout" title="Logout">
                <span class="material-symbols-outlined">logout</span>
                <span class="nav-text">Logout</span>
            </a>
        </div>
    `;
}

function _getPageTitle(pageId) {
    const link = ALL_NAV_LINKS.find(l => l.id === pageId);
    return link ? link.label : 'Halaman Tidak Ditemukan';
}

function _setPageTitle(title) {
    document.title = `BanPlex | ${title}`;
    const el = document.getElementById('page-label-name');
    if (el) el.textContent = title;
}

function renderPageContent() {
    const {
        activePage
    } = appState;
    if (!activePage) return;
    document.body.className = document.body.className.replace(/page-\w+/g, '');
    document.body.classList.add(`page-${activePage}`);
    const pageTitle = _getPageTitle(activePage);
    _setPageTitle(pageTitle);
    updateBreadcrumbFromState();
    switch (activePage) {
        case 'dashboard':
            return renderDashboardPage();
        case 'pemasukan':
            return renderPemasukanPage();
        case 'pengeluaran':
            return renderPengeluaranPage();
        case 'absensi':
            return renderAbsensiPage();
        case 'jurnal':
            return renderJurnalPage();
        case 'stok':
            return renderStokPage();
        case 'tagihan':
            return renderTagihanPage();
        case 'laporan':
            return renderLaporanPage();
        case 'simulasi':
            return renderSimulasiPage();
        case 'pengaturan':
            return renderPengaturanPage();
        default:
            return renderNotFoundPage();
    }
}

function renderNotFoundPage() {
    $('#page-container').innerHTML = _getEmptyStateHTML({
        icon: 'error',
        title: 'Halaman Tidak Ditemukan',
        desc: 'Halaman yang Anda minta tidak ada atau telah dipindahkan.',
        action: 'dashboard',
        actionLabel: 'Kembali ke Dashboard'
    });
}
// =======================================================
//          SEKSI 4: RENDER HALAMAN SPESIFIK
// =======================================================
function _attachListeners(container, listeners) {
    container.addEventListener('click', e => {
        const t = e.target.closest('[data-action]');
        if (t && listeners[t.dataset.action]) {
            e.preventDefault();
            listeners[t.dataset.action](t);
        }
    });
}

function _cleanupListeners() {
    appState.activeListeners.forEach(unsub => {
        if (typeof unsub === 'function') unsub();
    });
    appState.activeListeners.clear();
}
async function _fetchMasterData(types) {
    const dataMap = {
        projects: [projectsCol, 'projects'],
        funding_creditors: [fundingCreditorsCol, 'fundingCreditors'],
        operational_categories: [opCatsCol, 'operationalCategories'],
        material_categories: [matCatsCol, 'materialCategories'],
        other_categories: [otherCatsCol, 'otherCategories'],
        suppliers: [suppliersCol, 'suppliers'],
        workers: [workersCol, 'workers'],
        professions: [professionsCol, 'professions'],
        materials: [materialsCol, 'materials'],
        staff: [staffCol, 'staff'],
        users: [membersCol, 'users']
    };
    const fetches = types.filter(t => dataMap[t]).map(async t => {
        const [colRef, stateKey] = dataMap[t];
        const snapshot = await getDocs(colRef);
        appState[stateKey] = snapshot.docs.map(d => ({
            id: d.id,
            ...d.data()
        }));
    });
    await Promise.all(fetches);
}

function _setActiveListeners(types = []) {
    const dataMap = {
        projects: [projectsCol, 'projects', (data) => appState.projects = data],
        fundingCreditors: [fundingCreditorsCol, 'fundingCreditors', (data) => appState.fundingCreditors = data],
        operationalCategories: [opCatsCol, 'operationalCategories', (data) => appState.operationalCategories = data],
        materialCategories: [matCatsCol, 'materialCategories', (data) => appState.materialCategories = data],
        otherCategories: [otherCatsCol, 'otherCategories', (data) => appState.otherCategories = data],
        suppliers: [suppliersCol, 'suppliers', (data) => appState.suppliers = data],
        workers: [workersCol, 'workers', (data) => appState.workers = data],
        professions: [professionsCol, 'professions', (data) => appState.professions = data],
        materials: [materialsCol, 'materials', (data) => appState.materials = data],
        staff: [staffCol, 'staff', (data) => appState.staff = data],
        users: [membersCol, 'users', (data) => appState.users = data],
        bills: [billsCol, 'bills', (data) => {
            appState.bills = data;
            if (appState.activePage === 'dashboard') _updateDashboardTotals();
            if (appState.activePage === 'tagihan') _renderTagihanContent();
        }],
        expenses: [expensesCol, 'expenses', (data) => {
            appState.expenses = data;
            if (appState.activePage === 'dashboard') _updateDashboardTotals();
        }],
        incomes: [incomesCol, 'incomes', (data) => {
            appState.incomes = data;
            if (appState.activePage === 'dashboard') _updateDashboardTotals();
        }],
        comments: [query(commentsCol, orderBy('timestamp', 'asc')), 'comments', (data) => appState.comments = data]
    };
    types.forEach(type => {
        if (appState.activeListeners.has(type)) return;
        const [colRef, stateKey, callback] = dataMap[type];
        const q = colRef;
        const unsub = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(d => ({
                id: d.id,
                ...d.data()
            }));
            callback(data);
        }, (error) => console.error(`Gagal listen ke ${type}:`, error));
        appState.activeListeners.set(type, unsub);
    });
}
// ------------------ DASHBOARD ------------------
async function renderDashboardPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;

    await Promise.all([
        _fetchMasterData(['projects']),
        new Promise(resolve => _setActiveListeners(['bills', 'expenses', 'incomes', resolve]))
    ]);
    _updateDashboardTotals();
    
    const ownerActions = isViewer() ? '' : `
      <div class="dashboard-actions-grid center-4">
          ${_renderActionItem('pemasukan', 'account_balance_wallet', 'Pemasukan')}
          ${_renderActionItem('pengeluaran', 'post_add', 'Pengeluaran')}
          ${_renderActionItem('absensi', 'person_check', 'Absensi')}
          ${_renderActionItem('stok', 'inventory_2', 'Stok')}
      </div>`;

    container.innerHTML = `
      <div class="dashboard-balance-grid">
          <div class="dashboard-balance-card">
              <span class="label">Laba Bersih (Estimasi)</span>
              <strong class="value" id="laba-bersih-val">Memuat...</strong>
          </div>
          <div class="dashboard-balance-card clickable" data-action="view-unpaid">
              <span class="label">Tagihan & Pinjaman Belum Dibayar</span>
              <strong class="value" id="total-unpaid-val">Memuat...</strong>
          </div>
      </div>
      ${ownerActions}
       <div class="card card-pad" id="budget-summary-card">
          <h4>Ringkasan Budget Proyek</h4>
          <div id="budget-summary-content"></div>
      </div>
    `;

    _renderBudgetSummary();
    _attachListeners(container, {
        'view-unpaid': () => handleNavigation('tagihan')
    });
}

function _updateDashboardTotals() {
    const totalIncome = appState.incomes.reduce((sum, income) => sum + income.amount, 0);
    const totalExpense = appState.expenses.reduce((sum, exp) => sum + exp.amount, 0);
    appState.dashboardTotals.labaBersih = totalIncome - totalExpense;

    const totalUnpaidBills = appState.bills.filter(b => b.status === 'unpaid').reduce((sum, bill) => sum + (bill.totalAmount - (bill.paidAmount || 0)), 0);
    appState.dashboardTotals.totalUnpaid = totalUnpaidBills;

    const labaEl = $('#laba-bersih-val');
    const unpaidEl = $('#total-unpaid-val');
    
    if (labaEl) animateNumber(labaEl, appState.dashboardTotals.labaBersih);
    if (unpaidEl) animateNumber(unpaidEl, appState.dashboardTotals.totalUnpaid);
}

function _renderBudgetSummary() {
    const content = $('#budget-summary-content');
    if (!content) return;
    if (appState.projects.length === 0) {
        content.innerHTML = `<p class="text-muted">Belum ada proyek ditambahkan.</p>`;
        return;
    }
    const html = appState.projects.map(p => {
        const spent = appState.expenses.filter(e => e.projectId === p.id).reduce((sum, e) => sum + e.amount, 0);
        const remaining = p.budget - spent;
        const percentage = p.budget > 0 ? (spent / p.budget) * 100 : 0;
        return `
            <div class="budget-item">
                <div class="budget-info">
                    <span class="project-name">${p.name}</span>
                    <span class="remaining-amount ${remaining < 0 ? 'negative' : ''}">${fmtIDR(remaining)}</span>
                </div>
                <div class="progress-bar-container">
                    <div class="progress-bar" style="width:${percentage > 100 ? 100 : percentage}%"></div>
                </div>
                <div class="budget-details">
                    <span>Terpakai: ${fmtIDR(spent)}</span>
                    <span>Budget: ${fmtIDR(p.budget)}</span>
                </div>
            </div>
        `;
    }).join('');
    content.innerHTML = html;
}

function _renderActionItem(navId, icon, label) {
    return `
        <button class="dashboard-action-item" data-nav="${navId}">
            <div class="icon-wrapper"><span class="material-symbols-outlined">${icon}</span></div>
            <span class="label">${label}</span>
        </button>
    `;
}
// ------------------ PEMASUKAN ------------------
async function renderPemasukanPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    await _fetchMasterData(['projects', 'funding_creditors', 'staff']);
    const subPage = appState.activeSubPage.get('pemasukan') || 'termin';

    container.innerHTML = `
        <div class="sub-nav two-tabs">
            <button class="sub-nav-item ${subPage === 'termin' ? 'active' : ''}" data-subpage="termin">Termin Proyek</button>
            <button class="sub-nav-item ${subPage === 'pinjaman' ? 'active' : ''}" data-subpage="pinjaman">Pinjaman</button>
        </div>
        <div id="sub-page-content"></div>
    `;
    renderPemasukanSubPage(subPage);

    _attachListeners(container, {
        'submit-pemasukan': async (btn) => {
            const form = btn.closest('form');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            btn.disabled = true;
            btn.innerHTML = `<span class="spinner"></span> Menyimpan...`;
            const type = form.dataset.type;
            try {
                const payload = _buildApiPayload(form);
                const collectionName = type === 'termin' ? 'incomes' : 'funding_sources';
                const docRef = await addDoc(collection(db, 'teams', TEAM_ID, collectionName), {
                    ...payload,
                    createdBy: appState.currentUser.uid,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                
                if(type === 'termin' && payload.feeAllocations.length > 0) {
                    await _createFeeBills(docRef.id, payload.projectId, payload.date, payload.feeAllocations);
                }

                await logAction(`add_${type}`, { id: docRef.id, amount: payload.amount });
                toast('success', `${type === 'termin' ? 'Termin' : 'Pinjaman'} berhasil ditambahkan.`);
                form.reset();
                $$('input, select', form).forEach(el => _clearInvalid(el));
            } catch (error) {
                console.error(`Gagal tambah ${type}:`, error);
                toast('error', `Gagal menyimpan: ${error.message}`);
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Simpan';
            }
        },
        'calculate-loan': () => {
            const form = document.getElementById('pemasukan-form');
            const amount = parseFormattedNumber(form.elements['pemasukan-jumlah'].value);
            const interestType = form.elements['loan-interest-type'].value;
            const rate = parseFloat(form.elements['loan-rate'].value) / 100;
            const tenor = parseInt(form.elements['loan-tenor'].value, 10);
            if (!amount || !rate || !tenor) return;
            let totalReturn;
            if (interestType === 'flat') {
                totalReturn = amount * (1 + rate * tenor);
            } else { // Bunga menurun/efektif (simplified for now)
                let remaining = amount;
                let totalInterest = 0;
                const monthlyPrincipal = amount / tenor;
                for (let i = 0; i < tenor; i++) {
                    totalInterest += remaining * rate;
                    remaining -= monthlyPrincipal;
                }
                totalReturn = amount + totalInterest;
            }
            const resultEl = $('#loan-calculation-result');
            resultEl.style.display = 'block';
            resultEl.querySelector('.amount').textContent = fmtIDR(totalReturn);
        },
    });

    container.querySelector('.sub-nav').addEventListener('click', e => {
        const t = e.target.closest('[data-subpage]');
        if (t) {
            const newSubPage = t.dataset.subpage;
            appState.activeSubPage.set('pemasukan', newSubPage);
            renderPemasukanPage();
        }
    });
}

function renderPemasukanSubPage(subPage) {
    const content = $('#sub-page-content');
    if (!content) return;
    let formHTML = '';
    if (subPage === 'termin') {
        const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        const staffOptionsHTML = appState.staff.filter(s => s.paymentType === 'fee').map(staff => {
            const feeDesc = staff.feePercentage > 0 ? `${staff.feePercentage}%` : (staff.feeAmount > 0 ? `${fmtIDR(staff.feeAmount)}` : 'N/A');
            return `
                <div class="dense-list-item">
                    <label class="custom-checkbox-label">
                         <input type="checkbox" class="fee-alloc-checkbox" data-staff-id="${staff.id}" data-amount="0">
                         <span class="custom-checkbox-visual"></span>
                    </label>
                    <div class="item-main-content">
                        <div class="item-title">${staff.name}</div>
                        <div class="item-subtitle">Fee: ${feeDesc}</div>
                    </div>
                </div>`;
        }).join('');
        formHTML = `
            <form id="pemasukan-form" data-type="termin" novalidate>
                ${_createFormGroupHTML('pemasukan-jumlah', 'Jumlah Termin', '<input type="text" class="idr-input" placeholder="Rp 0" required>')}
                ${_createFormGroupHTML('pemasukan-tanggal', 'Tanggal', '<input type="date" required>')}
                ${_createFormGroupHTML('pemasukan-proyek', 'Untuk Proyek', `<select required><option value="" disabled selected>Pilih Proyek</option>${projectOptions}</select>`)}
                
                <div class="form-group" id="fee-allocation-section" style="display:none;">
                    <label>Alokasi Fee (jika ada)</label>
                    <div class="dense-list-container">${staffOptionsHTML}</div>
                </div>
                
                <div class="form-footer-actions">
                    <button type="button" class="btn btn-primary" data-action="submit-pemasukan">Simpan</button>
                </div>
            </form>
        `;
    } else { // pinjaman
        const creditorOptions = appState.fundingCreditors.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        formHTML = `
            <form id="pemasukan-form" data-type="pinjaman" novalidate>
                 ${_createFormGroupHTML('pemasukan-jumlah', 'Jumlah Pinjaman', '<input type="text" class="idr-input" placeholder="Rp 0" required>')}
                 ${_createFormGroupHTML('pemasukan-tanggal', 'Tanggal Pinjam', '<input type="date" required>')}
                 ${_createFormGroupHTML('pemasukan-kreditur', 'Sumber Dana', `<select required><option value="" disabled selected>Pilih Kreditur</option>${creditorOptions}</select>`)}
                
                <div class="project-wage-group">
                    <legend>Detail Bunga (Opsional)</legend>
                    <div class="form-group">
                        <label for="loan-interest-type">Jenis Bunga</label>
                        <select id="loan-interest-type">
                            <option value="flat">Flat</option>
                            <option value="menurun">Menurun</option>
                        </select>
                    </div>
                    <div class="role-wage-row">
                         ${_createFormGroupHTML('loan-rate', 'Suku Bunga (% per bulan)', '<input type="number" step="0.1" placeholder="cth: 1.5">')}
                         ${_createFormGroupHTML('loan-tenor', 'Tenor (bulan)', '<input type="number" placeholder="cth: 12">')}
                    </div>
                    <button type="button" class="btn btn-secondary" data-action="calculate-loan" style="margin-top: .5rem;">Hitung Total Pengembalian</button>
                    <div id="loan-calculation-result">
                        <span class="label">Estimasi Total Pengembalian</span>
                        <span class="amount">Rp 0</span>
                    </div>
                </div>

                <div class="form-footer-actions">
                    <button type="button" class="btn btn-primary" data-action="submit-pemasukan">Simpan</button>
                </div>
            </form>
        `;
    }
    content.innerHTML = `<div class="card card-pad">${formHTML}</div>`;
    initMoneyInput();
    _attachClientValidation(document.getElementById('pemasukan-form'));

    // Fee allocation logic
    const amountInput = $('#pemasukan-jumlah');
    const projectSelect = $('#pemasukan-proyek');
    const feeSection = $('#fee-allocation-section');
    if (amountInput && projectSelect && feeSection) {
        const feeCheckboxes = $$('.fee-alloc-checkbox', feeSection);
        const updateFeeAllocations = () => {
            const terminAmount = parseFormattedNumber(amountInput.value);
            feeCheckboxes.forEach(cb => {
                const staffId = cb.dataset.staffId;
                const staff = appState.staff.find(s => s.id === staffId);
                if (staff) {
                    let feeAmount = 0;
                    if (staff.paymentType === 'fee') {
                        if (staff.feePercentage > 0) {
                            feeAmount = terminAmount * (staff.feePercentage / 100);
                        } else {
                            feeAmount = staff.feeAmount || 0;
                        }
                    }
                    cb.dataset.amount = feeAmount;
                }
            });
        };
        amountInput.addEventListener('input', updateFeeAllocations);
        projectSelect.addEventListener('change', () => {
            if (projectSelect.value) {
                feeSection.style.display = 'block';
                updateFeeAllocations();
            } else {
                feeSection.style.display = 'none';
            }
        });
    }
}

async function _createFeeBills(incomeId, projectId, date, allocations) {
    const batch = writeBatch(db);
    allocations.forEach(alloc => {
        const billRef = doc(billsCol);
        const staff = appState.staff.find(s => s.id === alloc.staffId);
        batch.set(billRef, {
            type: 'fee_bill',
            description: `Fee Termin untuk ${staff?.name || 'Staf'}`,
            staffId: alloc.staffId,
            incomeId,
            projectId,
            totalAmount: alloc.amount,
            paidAmount: 0,
            dueDate: date,
            status: 'unpaid',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    });
    await batch.commit();
}
// ------------------ PENGELUARAN ------------------
async function renderPengeluaranPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    await _fetchMasterData(['projects', 'suppliers', 'operational_categories', 'material_categories', 'other_categories']);
    const subPage = appState.activeSubPage.get('pengeluaran') || 'operasional';

    container.innerHTML = `
        <div class="sub-nav">
            <button class="sub-nav-item ${subPage === 'operasional' ? 'active' : ''}" data-subpage="operasional">Operasional</button>
            <button class="sub-nav-item ${subPage === 'material' ? 'active' : ''}" data-subpage="material">Material</button>
            <button class="sub-nav-item ${subPage === 'lainnya' ? 'active' : ''}" data-subpage="lainnya">Lainnya</button>
        </div>
        <div id="sub-page-content"></div>
    `;

    renderPengeluaranSubPage(subPage);

    container.querySelector('.sub-nav').addEventListener('click', e => {
        const t = e.target.closest('[data-subpage]');
        if (t) {
            const newSubPage = t.dataset.subpage;
            appState.activeSubPage.set('pengeluaran', newSubPage);
            renderPengeluaranPage();
        }
    });
    _attachListeners(container, {
        'submit-pengeluaran': async (btn) => {
            const form = btn.closest('form');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            btn.disabled = true;
            btn.textContent = 'Menyimpan...';
            const type = form.dataset.type;

            try {
                const payload = _buildApiPayload(form);
                const expenseRef = await addDoc(expensesCol, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });

                if (payload.status === 'unpaid') {
                    await addDoc(billsCol, {
                        expenseId: expenseRef.id,
                        type: 'expense_bill',
                        description: `Tagihan untuk: ${payload.description}`,
                        totalAmount: payload.amount,
                        paidAmount: 0,
                        dueDate: payload.date,
                        status: 'unpaid',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
                
                await logAction(`add_expense_${type}`, { id: expenseRef.id, amount: payload.amount });
                toast('success', 'Pengeluaran berhasil disimpan.');
                form.reset();
                _clearInvalid(form.querySelector('#pengeluaran-jumlah'));
                _clearInvalid(form.querySelector('#pengeluaran-deskripsi'));
                
            } catch (error) {
                console.error('Gagal tambah pengeluaran:', error);
                toast('error', `Gagal menyimpan: ${error.message}`);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Simpan';
            }
        },
        'submit-material-invoice': async (btn) => {
            const form = btn.closest('form');
            btn.disabled = true;
            btn.textContent = 'Menyimpan...';

            try {
                const payload = _buildApiPayload(form);
                const batch = writeBatch(db);
                let totalAmount = 0;
                
                payload.items.forEach(item => {
                    totalAmount += item.qty * item.price;
                    // Buat 1 expense per item material
                    const expenseRef = doc(expensesCol);
                    batch.set(expenseRef, {
                        type: 'material',
                        projectId: payload.projectId,
                        supplierId: payload.supplierId,
                        materialId: item.materialId,
                        amount: item.qty * item.price,
                        description: `Pembelian material (qty: ${item.qty})`,
                        date: payload.date,
                        status: 'paid', // Asumsi faktur lunas
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                    // Buat transaksi stok masuk
                    const stockTxRef = doc(stockTransactionsCol);
                    batch.set(stockTxRef, {
                        materialId: item.materialId,
                        type: 'in',
                        quantity: item.qty,
                        price: item.price,
                        date: payload.date,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                });

                // Buat 1 bill untuk total faktur
                if (payload.formType === 'tagihan') {
                    const billRef = doc(billsCol);
                    batch.set(billRef, {
                        type: 'material_invoice',
                        description: `Tagihan material dari supplier`,
                        supplierId: payload.supplierId,
                        totalAmount: totalAmount,
                        paidAmount: 0,
                        dueDate: payload.date,
                        status: 'unpaid',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
                await batch.commit();
                toast('success', 'Faktur material berhasil disimpan.');
                form.reset();
                $('#invoice-items-container').innerHTML = '';

            } catch (error) {
                console.error('Gagal simpan faktur:', error);
                toast('error', `Gagal menyimpan: ${error.message}`);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Simpan';
            }
        },
        'add-invoice-item': async () => {
            const materialOptions = appState.materials.map(m => `<option value="${m.id}">${m.name} (${m.unit})</option>`).join('');
            const itemHTML = `
                <div class="invoice-item-row new-item">
                     <div class="form-group item-name">
                        <label>Material</label>
                        <select name="materialId">${materialOptions}</select>
                    </div>
                    <div class="item-details">
                        <div class="form-group item-price">
                            <label>Harga Satuan</label>
                            <input type="text" name="itemPrice" class="idr-input" placeholder="Rp 0">
                        </div>
                         <div class="form-group item-qty">
                            <label>Jml</label>
                            <input type="number" name="itemQty" placeholder="0">
                        </div>
                    </div>
                    <div class="item-total">Rp 0</div>
                    <button type="button" class="btn-icon btn-icon-danger remove-item-btn" data-action="remove-invoice-item"><span class="material-symbols-outlined">delete</span></button>
                </div>`;
            $('#invoice-items-container').insertAdjacentHTML('beforeend', itemHTML);
            initMoneyInput();
        },
        'remove-invoice-item': (btn) => {
            btn.closest('.invoice-item-row').remove();
        }
    });
}

function renderPengeluaranSubPage(subPage) {
    const content = $('#sub-page-content');
    if (!content) return;
    const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    let categoryOptions = '',
        supplierSection = '';
    if (subPage === 'operasional') {
        categoryOptions = appState.operationalCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    } else if (subPage === 'material') {
        categoryOptions = appState.materialCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        const supplierOptions = appState.suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        supplierSection = _createFormGroupHTML('supplier-id', 'Supplier', `<select><option value="" selected>Pilih Supplier (jika ada)</option>${supplierOptions}</select>`);
        
        const materialInvoiceForm = `
            <div class="card card-pad" style="margin-top: 1rem;">
                <h4>Input Faktur Material Cepat</h4>
                <form id="material-invoice-form">
                     ${_createFormGroupHTML('project-id', 'Proyek', `<select required>${projectOptions}</select>`)}
                     ${_createFormGroupHTML('supplier-id', 'Supplier', `<select required>${supplierOptions}</select>`)}
                     ${_createFormGroupHTML('pengeluaran-tanggal', 'Tanggal Faktur', '<input type="date" required>')}
                     <div class="form-group">
                        <label>Jenis Form</label>
                        <div class="button-group-selector">
                           <input type="radio" id="form-faktur" name="formType" value="faktur" checked>
                           <label for="form-faktur">Faktur Lunas</label>
                           <input type="radio" id="form-tagihan" name="formType" value="tagihan">
                           <label for="form-tagihan">Buat Tagihan</label>
                        </div>
                    </div>
                    <div id="invoice-items-container"></div>
                    <div class="add-item-action">
                       <button type="button" class="btn-icon" data-action="add-invoice-item"><span class="material-symbols-outlined">add_circle</span> Tambah Item</button>
                    </div>
                    <div class="form-footer-actions">
                        <button type="button" class="btn btn-primary" data-action="submit-material-invoice">Simpan Faktur</button>
                    </div>
                </form>
            </div>`;
        content.innerHTML = materialInvoiceForm;
        initMoneyInput();
        return;

    } else { // lainnya
        categoryOptions = appState.otherCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }

    const formHTML = `
        <div class="card card-pad">
            <form id="pengeluaran-form" data-type="${subPage}" novalidate>
                 ${_createFormGroupHTML('expense-project', 'Untuk Proyek', `<select required><option value="" disabled selected>Pilih Proyek</option>${projectOptions}</select>`)}
                 ${_createFormGroupHTML('expense-category', 'Kategori', `<select required><option value="" disabled selected>Pilih Kategori</option>${categoryOptions}</select>`)}
                 ${supplierSection}
                 ${_createFormGroupHTML('pengeluaran-jumlah', 'Jumlah', '<input type="text" class="idr-input" placeholder="Rp 0" required>')}
                 ${_createFormGroupHTML('pengeluaran-deskripsi', 'Deskripsi', '<input type="text" placeholder="cth: Biaya Listrik" required>')}
                 ${_createFormGroupHTML('pengeluaran-tanggal', 'Tanggal', '<input type="date" required>')}
                
                <div class="form-group">
                    <label>Status Pembayaran</label>
                    <div class="button-group-selector">
                       <input type="radio" id="status-paid" name="status" value="paid" checked>
                       <label for="status-paid">Lunas</label>
                       <input type="radio" id="status-unpaid" name="status" value="unpaid">
                       <label for="status-unpaid">Belum Lunas (Tagihan)</label>
                    </div>
                </div>

                <div class="form-footer-actions">
                    <button type="button" class="btn btn-primary" data-action="submit-pengeluaran">Simpan</button>
                </div>
            </form>
        </div>
    `;
    content.innerHTML = formHTML;
    initMoneyInput();
    _attachClientValidation(document.getElementById('pengeluaran-form'));
}
// ------------------ ABSENSI ------------------
async function renderAbsensiPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    await _fetchMasterData(['workers', 'projects']);
    const subPage = appState.activeSubPage.get('absensi') || 'harian';
    
    container.innerHTML = `
        <div class="sub-nav two-tabs">
            <button class="sub-nav-item ${subPage === 'harian' ? 'active' : ''}" data-subpage="harian">Absensi Harian</button>
            <button class="sub-nav-item ${subPage === 'manual' ? 'active' : ''}" data-subpage="manual">Input Manual</button>
        </div>
        <div id="sub-page-content"></div>
    `;
    
    renderAbsensiSubPage(subPage);

    container.querySelector('.sub-nav').addEventListener('click', e => {
        const t = e.target.closest('[data-subpage]');
        if (t) {
            const newSubPage = t.dataset.subpage;
            appState.activeSubPage.set('absensi', newSubPage);
            renderAbsensiPage();
        }
    });

    _attachListeners(container, {
        'check-in': async (btn) => {
            const workerId = btn.dataset.id;
            const projectId = btn.closest('.attendance-card').dataset.projectId;
            btn.disabled = true;
            try {
                await addDoc(attendanceRecordsCol, {
                    workerId,
                    projectId,
                    checkIn: serverTimestamp(),
                    checkOut: null,
                    status: 'present',
                    paymentStatus: 'unpaid',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                toast('success', 'Check-in berhasil.');
            } catch (error) {
                toast('error', `Gagal check-in: ${error.message}`);
            } finally {
                btn.disabled = false;
            }
        },
        'check-out': async (btn) => {
            const recordId = btn.dataset.id;
            btn.disabled = true;
            try {
                await updateDoc(doc(attendanceRecordsCol, recordId), {
                    checkOut: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                toast('success', 'Check-out berhasil.');
            } catch (error) {
                toast('error', `Gagal check-out: ${error.message}`);
            } finally {
                btn.disabled = false;
            }
        },
        'submit-manual-attendance': async (btn) => {
            const form = btn.closest('form');
            btn.disabled = true;
            try {
                const payload = _buildApiP_buildApiPayloadayload(form);
                if (payload.records.every(r => r.status === 'absent')) {
                    toast('warn', 'Tidak ada pekerja yang diabsen.');
                    return;
                }
                const batch = writeBatch(db);
                payload.records.forEach(rec => {
                    if (rec.status !== 'absent') {
                        const ref = doc(attendanceRecordsCol);
                        batch.set(ref, {
                            workerId: rec.workerId,
                            projectId: payload.projectId,
                            date: payload.date,
                            status: rec.status,
                            paymentStatus: 'unpaid',
                            isManual: true,
                            pay: rec.pay,
                            createdAt: serverTimestamp(),
                            updatedAt: serverTimestamp()
                        });
                    }
                });
                await batch.commit();
                toast('success', 'Absensi manual berhasil disimpan.');
                form.reset();
            } catch (error) {
                toast('error', `Gagal menyimpan: ${error.message}`);
            } finally {
                btn.disabled = false;
            }
        }
    });
}

function renderAbsensiSubPage(subPage) {
    const content = $('#sub-page-content');
    if (!content) return;
    if (subPage === 'harian') {
        content.innerHTML = `
            <div class="toolbar">
                <div class="search">
                    <span class="material-symbols-outlined">search</span>
                    <input type="text" id="worker-search" placeholder="Cari pekerja...">
                </div>
            </div>
            <div id="attendance-grid-container" class="attendance-grid"></div>
        `;
        const q = query(attendanceRecordsCol, where("checkOut", "==", null));
        onSnapshot(q, (snapshot) => {
            const activeRecords = snapshot.docs.map(d => ({
                id: d.id,
                ...d.data()
            }));
            _renderHarianAttendance(activeRecords);
        });
        $('#worker-search').addEventListener('input', (e) => _renderHarianAttendance(appState.attendanceRecords, e.target.value));
    } else { // manual
        const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        const today = new Date().toISOString().split('T')[0];
        content.innerHTML = `
            <div class="card card-pad">
                <form id="manual-attendance-form">
                    ${_createFormGroupHTML('manual-attendance-date', 'Tanggal', `<input type="date" value="${today}" required>`)}
                    ${_createFormGroupHTML('manual-attendance-project', 'Proyek', `<select required><option value="" disabled selected>Pilih Proyek</option>${projectOptions}</select>`)}
                    <div id="manual-worker-list"></div>
                    <div class="form-footer-actions">
                        <button type="button" class="btn btn-primary" data-action="submit-manual-attendance">Simpan Absensi</button>
                    </div>
                </form>
            </div>
        `;
        const projectSelect = $('#manual-attendance-project');
        projectSelect.addEventListener('change', () => {
            _renderManualWorkerList(projectSelect.value);
        });
    }
}

function _renderHarianAttendance(activeRecords, searchTerm = '') {
    const grid = $('#attendance-grid-container');
    if (!grid) return;
    const term = searchTerm.toLowerCase();
    const activeWorkerIds = new Set(activeRecords.map(r => r.workerId));
    const workersToDisplay = appState.workers.filter(w => w.status === 'active' && (w.name.toLowerCase().includes(term) || term === ''));

    if (workersToDisplay.length === 0) {
        grid.innerHTML = _getEmptyStateHTML({
            icon: 'person_off',
            title: 'Pekerja Tidak Ditemukan'
        });
        return;
    }

    const html = workersToDisplay.map(w => {
        const activeRecord = activeRecords.find(r => r.workerId === w.id);
        let statusHTML, actionsHTML;
        const wage = w.projectWages && Object.values(w.projectWages).length > 0 ? Object.values(w.projectWages)[0] : 0; // Simplified
        const projectId = activeRecord ? activeRecord.projectId : (appState.projects[0]?.id || '');

        if (activeRecord) {
            statusHTML = `<span class="attendance-status checked-in">Masuk: ${_formatTime(activeRecord.checkIn)}</span>`;
            actionsHTML = `<button class="btn btn-danger" data-action="check-out" data-id="${activeRecord.id}">Check-out</button>`;
        } else {
            statusHTML = `<span class="attendance-status">Belum Check-in</span>`;
            actionsHTML = `<button class="btn btn-primary" data-action="check-in" data-id="${w.id}">Check-in</button>`;
        }

        return `
            <div class="card attendance-card" data-project-id="${projectId}">
                <div class="attendance-worker-info">
                    <strong>${w.name}</strong>
                    <span>${appState.professions.find(p => p.id === w.professionId)?.name || 'N/A'}</span>
                    <span class="worker-wage">${fmtIDR(wage)} / hari</span>
                </div>
                <div class="attendance-actions">
                    ${statusHTML}
                    ${actionsHTML}
                </div>
            </div>
        `;
    }).join('');

    grid.innerHTML = html;
}

function _renderManualWorkerList(projectId) {
    const list = $('#manual-worker-list');
    if (!list) return;
    const workers = appState.workers.filter(w => w.status === 'active' && w.projectWages && w.projectWages[projectId]);
    if (workers.length === 0) {
        list.innerHTML = `<p class="text-muted" style="text-align:center;">Pilih proyek untuk menampilkan daftar pekerja.</p>`;
        return;
    }

    list.innerHTML = workers.map(w => {
        const pay = w.projectWages[projectId] || 0;
        return `
            <div class="card manual-attendance-item">
                 <div class="attendance-card-main">
                    <div class="attendance-card-left">
                        <strong>${w.name}</strong>
                        <span class="worker-wage" data-pay="${pay}">${fmtIDR(pay)} / hari</span>
                    </div>
                    <div class="attendance-card-right">
                        <div class="attendance-status-selector" data-worker-id="${w.id}">
                            <label>
                                <input type="radio" name="status-${w.id}" value="present" checked>
                                <span>Hadir</span>
                            </label>
                            <label>
                                <input type="radio" name="status-${w.id}" value="half-day">
                                <span>1/2 Hari</span>
                            </label>
                            <label>
                                <input type="radio" name="status-${w.id}" value="absent">
                                <span>Absen</span>
                            </label>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}
// ------------------ JURNAL ------------------
async function renderJurnalPage() {
    _cleanupListeners();
    const container = $('.page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;

    const q = query(attendanceRecordsCol, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const records = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    await _fetchMasterData(['workers', 'projects']);

    const groupedByDate = records.reduce((acc, record) => {
        const date = _getJSDate(record.date || record.createdAt).toISOString().split('T')[0];
        if (!acc[date]) {
            acc[date] = {
                records: [],
                totalPay: 0
            };
        }
        acc[date].records.push(record);
        let pay = 0;
        if (record.isManual) {
            if (record.status === 'present') pay = record.pay;
            if (record.status === 'half-day') pay = record.pay / 2;
        } else if (record.checkOut) {
            // Logic for timestamp based pay can be added here
            const worker = appState.workers.find(w => w.id === record.workerId);
            const projectWage = worker?.projectWages?.[record.projectId] || 0;
            pay = projectWage;
        }
        acc[date].totalPay += pay;
        return acc;
    }, {});

    const sortedDates = Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a));

    if (sortedDates.length === 0) {
        container.innerHTML = _getEmptyStateHTML({
            icon: 'event_note',
            title: 'Jurnal Absensi Kosong',
            desc: 'Belum ada catatan absensi yang tersimpan.'
        });
        return;
    }

    const journalHTML = sortedDates.map(date => {
        const data = groupedByDate[date];
        const formattedDate = _formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        return `
            <div class="card jurnal-item">
                <div class="jurnal-item-header">
                    <span>${formattedDate}</span>
                    <strong>${fmtIDR(data.totalPay)}</strong>
                </div>
                <div class="jurnal-item-details">
                    <span>${data.records.length} pekerja tercatat</span>
                    <span>Total Gaji Harian</span>
                </div>
                <div class="jurnal-item-actions">
                    <button class="btn btn-secondary btn-sm" data-action="view-jurnal-detail" data-date="${date}">Lihat Rincian</button>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `<div class="jurnal-list">${journalHTML}</div>`;
    
    _attachListeners(container, {
        'view-jurnal-detail': (btn) => {
            const date = btn.dataset.date;
            const data = groupedByDate[date];
            _showJurnalDetailModal(date, data.records);
        }
    });
}

function _showJurnalDetailModal(date, records) {
    const formattedDate = _formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    let totalPay = 0;
    
    const workerListHTML = records.map(record => {
        const worker = appState.workers.find(w => w.id === record.workerId);
        const project = appState.projects.find(p => p.id === record.projectId);
        if (!worker) return '';

        let pay = 0;
        let statusText = 'Absen';
        let statusClass = 'status-absen';

        if (record.isManual) {
            if (record.status === 'present') {
                pay = record.pay;
                statusText = 'Hadir';
                statusClass = 'status-hadir';
            } else if (record.status === 'half-day') {
                pay = record.pay / 2;
                statusText = '1/2 Hari';
                statusClass = 'status-setengah';
            }
        } else if (record.checkOut) {
            const projectWage = worker.projectWages?.[record.projectId] || 0;
            pay = projectWage;
            statusText = `Hadir (${_formatTime(record.checkIn)} - ${_formatTime(record.checkOut)})`;
            statusClass = 'status-hadir';
        } else if (record.checkIn) {
            statusText = `Masuk (${_formatTime(record.checkIn)})`;
            statusClass = 'status-hadir';
        }
        
        totalPay += pay;

        return `
            <div class="card jurnal-pekerja-item">
                <div class="jurnal-pekerja-info">
                    <strong>${worker.name}</strong>
                    <div class="jurnal-pekerja-project">
                       <span class="material-symbols-outlined" style="font-size:16px;">business_center</span>
                       <span>${project?.name || 'N/A'}</span>
                    </div>
                </div>
                <div class="jurnal-pekerja-status">
                    <strong>${fmtIDR(pay)}</strong>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>
            </div>
        `;
    }).join('');

    const modalContent = `
        <div class="jurnal-detail-header">
            <div id="jurnal-detail-summary">
                 <h4 class="summary-title">Total Gaji ${formattedDate}</h4>
                 <strong class="summary-total">${fmtIDR(totalPay)}</strong>
            </div>
        </div>
        <div class="jurnal-pekerja-list">${workerListHTML || '<p>Tidak ada data.</p>'}</div>
    `;

    createModal('jurnalDetail', {
        title: `Rincian Jurnal`,
        content: modalContent,
    });
}

// ------------------ STOK ------------------
async function renderStokPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    
    const materialsQuery = query(materialsCol, orderBy('name'));
    const stockQuery = query(stockTransactionsCol, orderBy('date', 'desc'));

    const [materialsSnapshot, stockSnapshot] = await Promise.all([getDocs(materialsQuery), getDocs(stockQuery)]);
    appState.materials = materialsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    appState.stockTransactions = stockSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    await _fetchMasterData(['projects']);

    const stockLevels = appState.materials.map(mat => {
        const txs = appState.stockTransactions.filter(tx => tx.materialId === mat.id);
        const stockIn = txs.filter(tx => tx.type === 'in').reduce((sum, tx) => sum + tx.quantity, 0);
        const stockOut = txs.filter(tx => tx.type === 'out').reduce((sum, tx) => sum + tx.quantity, 0);
        const currentStock = stockIn - stockOut;
        return { ...mat, currentStock };
    });

    if (stockLevels.length === 0) {
        container.innerHTML = _getEmptyStateHTML({ icon: 'inventory_2', title: 'Stok Material Kosong', desc: 'Tambahkan master data material terlebih dahulu.' });
        return;
    }

    const stockListHTML = stockLevels.map(mat => `
        <div class="card master-data-item">
            <div class="master-data-item-info">
                <span><strong>${mat.name}</strong> (${mat.currentStock.toLocaleString('id-ID')} ${mat.unit})</span>
            </div>
            <div class="master-data-item-actions">
                <button class="btn btn-secondary btn-sm" data-action="stock-in" data-id="${mat.id}">Stok Masuk</button>
                <button class="btn btn-primary btn-sm" data-action="stock-out" data-id="${mat.id}">Stok Keluar</button>
                <button class="btn-icon" data-action="view-stock-history" data-id="${mat.id}"><span class="material-symbols-outlined">history</span></button>
            </div>
        </div>
    `).join('');

    container.innerHTML = `<div class="master-data-list">${stockListHTML}</div>`;

    _attachListeners(container, {
        'stock-in': (btn) => {
            const id = btn.dataset.id;
            const material = appState.materials.find(m => m.id === id);
            const today = new Date().toISOString().split('T')[0];
            const content = `
                <form id="stok-in-form" data-id="${id}">
                    ${_createFormGroupHTML('quantity', 'Jumlah Masuk', `<input type="number" step="any" required>`)}
                    ${_createFormGroupHTML('price', 'Harga Satuan (Opsional)', `<input type="text" class="idr-input" placeholder="Rp 0">`)}
                    ${_createFormGroupHTML('date', 'Tanggal', `<input type="date" value="${today}" required>`)}
                </form>
            `;
            createModal('stockIn', {
                title: `Stok Masuk: ${material.name}`,
                content,
                actions: [
                    { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
                    { label: 'Simpan', action: 'submit-stock-in', class: 'btn btn-primary' }
                ]
            });
            initMoneyInput();
        },
        'submit-stock-in': async (btn) => {
            const form = btn.closest('.modal-content').querySelector('form');
            btn.disabled = true;
            try {
                const payload = _buildApiPayload(form);
                await addDoc(stockTransactionsCol, {
                    materialId: payload.materialId,
                    type: 'in',
                    quantity: payload.quantity,
                    price: payload.price,
                    date: payload.date,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                toast('success', 'Stok masuk berhasil dicatat.');
                $('#stockIn-modal-bg').remove();
                renderStokPage();
            } catch (error) {
                toast('error', `Gagal: ${error.message}`);
                btn.disabled = false;
            }
        },
        'stock-out': (btn) => {
            const id = btn.dataset.id;
            const material = appState.materials.find(m => m.id === id);
            const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
            const today = new Date().toISOString().split('T')[0];
            const content = `
                <form id="stok-out-form" data-id="${id}">
                    ${_createFormGroupHTML('quantity', 'Jumlah Keluar', `<input type="number" step="any" required>`)}
                    ${_createFormGroupHTML('projectId', 'Untuk Proyek', `<select required>${projectOptions}</select>`)}
                    ${_createFormGroupHTML('date', 'Tanggal', `<input type="date" value="${today}" required>`)}
                </form>
            `;
            createModal('stockOut', {
                title: `Stok Keluar: ${material.name}`,
                content,
                actions: [
                    { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
                    { label: 'Simpan', action: 'submit-stock-out', class: 'btn btn-primary' }
                ]
            });
        },
        'submit-stock-out': async (btn) => {
            const form = btn.closest('.modal-content').querySelector('form');
            btn.disabled = true;
            try {
                const payload = _buildApiPayload(form);
                await addDoc(stockTransactionsCol, {
                    materialId: payload.materialId,
                    type: 'out',
                    quantity: payload.quantity,
                    projectId: payload.projectId,
                    date: payload.date,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                toast('success', 'Stok keluar berhasil dicatat.');
                $('#stockOut-modal-bg').remove();
                renderStokPage();
            } catch (error) {
                toast('error', `Gagal: ${error.message}`);
                btn.disabled = false;
            }
        },
        'view-stock-history': (btn) => {
            const id = btn.dataset.id;
            const material = appState.materials.find(m => m.id === id);
            const txs = appState.stockTransactions.filter(tx => tx.materialId === id);
            
            if (txs.length === 0) {
                toast('info', 'Belum ada riwayat transaksi untuk material ini.');
                return;
            }

            const historyHTML = txs.map(tx => {
                const project = tx.projectId ? appState.projects.find(p => p.id === tx.projectId) : null;
                const sign = tx.type === 'in' ? '+' : '-';
                const color = tx.type === 'in' ? 'var(--success)' : 'var(--danger)';
                return `
                    <div class="log-item" style="border-left-color:${color}">
                        <div class="log-item-header">
                            <span class="log-user">${tx.type === 'in' ? 'Stok Masuk' : 'Stok Keluar'}</span>
                            <span class="log-time">${_formatDate(tx.date)}</span>
                        </div>
                        <p class="log-action">
                            <strong>${sign}${tx.quantity.toLocaleString('id-ID')} ${material.unit}</strong>
                            ${project ? ` untuk ${project.name}` : ''}
                            ${tx.price > 0 ? ` @ ${fmtIDR(tx.price)}` : ''}
                        </p>
                    </div>
                `;
            }).join('');

            createModal('stockHistory', {
                title: `Riwayat Stok: ${material.name}`,
                content: `<div class="log-container">${historyHTML}</div>`,
            });
        }
    });
}
// ------------------ TAGIHAN ------------------
async function renderTagihanPage() {
    _cleanupListeners();
    const container = $('.page-container');
    appState.selectionMode = { active: false, selectedIds: new Set(), pageContext: 'tagihan' };
    appState.splitView = null; // Reset state split view saat halaman dimuat

    // [BARU] Aktifkan mode split view jika fitur desktop diaktifkan
    if (DESKTOP_EXTRAS) {
        container.classList.add('split-view-enabled');
    }

    container.innerHTML = `
        <div class="toolbar sticky-toolbar">
            <div class="search">
                <span class="material-symbols-outlined">search</span>
                <input type="text" id="bill-search" placeholder="Cari tagihan...">
            </div>
            <button class="icon-btn" id="filter-btn" title="Filter"><span class="material-symbols-outlined">filter_list</span></button>
            <button class="icon-btn" id="layout-toggle-btn" title="Tampilan Tabel"><span class="material-symbols-outlined">view_list</span></button>
        </div>
        <div id="sub-page-content" class="dense-list-container">
             <div class="loader-container"><div class="spinner"></div></div>
        </div>
        <div id="detail-pane" class="detail-pane"></div>
    `;
    
    await _fetchMasterData(['projects', 'suppliers', 'staff']);
    
    // Initial fetch
    _resetAndFetchBills();

    $('#bill-search').addEventListener('input', (e) => {
        appState.billsFilter.searchTerm = e.target.value;
        _resetAndFetchBills();
    });
     $('#filter-btn').addEventListener('click', _showBillFilterModal);
    
    _setActiveListeners(['bills', 'expenses', 'comments']);
    if (DESKTOP_EXTRAS) {
        _initTableShortcuts('tagihan');
        _initTagihanInteractiveListeners(); 
        _initLayoutToggle('tagihan');
    }
}

async function _renderTagihanContent() {
    const container = $('#sub-page-content');
    if (!container) return;

    let billsToRender = [...appState.tagihan.currentList];

    // Apply sorting
    const { sortBy, sortDirection } = appState.billsFilter;
    billsToRender.sort((a, b) => {
        let valA, valB;
        if (sortBy === 'dueDate') {
            valA = _getJSDate(a.dueDate).getTime();
            valB = _getJSDate(b.dueDate).getTime();
        } else if (sortBy === 'totalAmount') {
            valA = a.totalAmount - (a.paidAmount || 0);
            valB = b.totalAmount - (b.paidAmount || 0);
        } else { // default to creation date
            valA = _getJSDate(a.createdAt).getTime();
            valB = _getJSDate(b.createdAt).getTime();
        }
        return sortDirection === 'asc' ? valA - valB : valB - valA;
    });

    if (billsToRender.length === 0) {
        container.innerHTML = _getEmptyStateHTML({ icon: 'receipt_long', title: 'Tidak Ada Tagihan', desc: 'Semua tagihan sudah lunas atau belum ada.' });
        return;
    }
    
    const isTableView = localStorage.getItem('tagihan_view') === 'table';
    if (isTableView) {
        _renderTagihanTable(billsToRender);
    } else {
        _renderTagihanCards(billsToRender);
    }
}

function _renderTagihanCards(bills) {
    const container = $('#sub-page-content');
    if (!container) return;
    const html = bills.map(bill => {
        const remainingAmount = bill.totalAmount - (bill.paidAmount || 0);
        const { sourceName, sourceType } = _getBillSourceInfo(bill);
        const dueDate = _getJSDate(bill.dueDate);
        const isOverdue = new Date() > dueDate;

        return `
            <div class="dense-list-item card-is-entering" data-id="${bill.id}" style="border-left-color: ${isOverdue ? 'var(--danger)' : 'var(--warn)'};">
                 <div class="item-main-content" data-action="open-bill-detail">
                    <div class="item-title">${bill.description}</div>
                    <div class="item-subtitle">Jatuh Tempo: ${_formatDate(dueDate)}</div>
                    <div class="item-details">
                         <span class="item-amount" style="color:${isOverdue ? 'var(--danger)' : 'var(--text)'}">${fmtIDR(remainingAmount)}</span>
                         <span class="badge">${sourceType}: ${sourceName}</span>
                    </div>
                </div>
                <div class="item-actions">
                    <button class="btn btn-primary btn-sm" data-action="pay-bill">Bayar</button>
                    <button class="btn-icon" data-action="more-bill-options"><span class="material-symbols-outlined">more_vert</span></button>
                </div>
            </div>
        `;
    }).join('');
    container.innerHTML = html;
}

function _renderTagihanTable(bills) {
    const container = $('#sub-page-content');
    if (!container) return;
    const rowsHTML = bills.map(bill => {
        const remainingAmount = bill.totalAmount - (bill.paidAmount || 0);
        const { sourceName, sourceType } = _getBillSourceInfo(bill);
        const dueDate = _getJSDate(bill.dueDate);
        const isOverdue = new Date() > dueDate;

        return `
            <tr data-id="${bill.id}" class="${isOverdue ? 'overdue-row' : ''}">
                <td>
                    <div class="item-title">${bill.description}</div>
                    <div class="item-subtitle">${sourceType}: ${sourceName}</div>
                </td>
                <td>${_formatDate(dueDate)}</td>
                <td class="amount-cell">${fmtIDR(remainingAmount)}</td>
                <td>
                    <div class="item-actions">
                         <button class="btn btn-primary btn-sm" data-action="pay-bill">Bayar</button>
                         <button class="btn-icon" data-action="more-bill-options"><span class="material-symbols-outlined">more_vert</span></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    container.innerHTML = `
        <div class="table-wrapper">
            <table class="compact-table">
                <thead>
                    <tr>
                        <th>Deskripsi</th>
                        <th>Jatuh Tempo</th>
                        <th>Sisa Tagihan</th>
                        <th>Aksi</th>
                    </tr>
                </thead>
                <tbody>${rowsHTML}</tbody>
            </table>
        </div>
    `;
}


function _getBillSourceInfo(bill) {
    let sourceName = 'N/A', sourceType = 'Umum';
    if (bill.type === 'expense_bill' || bill.type === 'material_invoice') {
        const expense = appState.expenses.find(e => e.id === bill.expenseId);
        if (expense) {
            const project = appState.projects.find(p => p.id === expense.projectId);
            const supplier = appState.suppliers.find(s => s.id === expense.supplierId);
            sourceName = supplier?.name || project?.name || 'N/A';
            sourceType = supplier ? 'Supplier' : 'Proyek';
        } else if (bill.supplierId) {
            const supplier = appState.suppliers.find(s => s.id === bill.supplierId);
            sourceName = supplier?.name || 'N/A';
            sourceType = 'Supplier';
        }
    } else if (bill.type === 'fee_bill') {
        const staff = appState.staff.find(s => s.id === bill.staffId);
        sourceName = staff?.name || 'N/A';
        sourceType = 'Fee Staf';
    }
    return { sourceName, sourceType };
}

async function _resetAndFetchBills() {
    appState.pagination.bills.lastVisible = null;
    appState.pagination.bills.hasMore = true;
    appState.tagihan.currentList = [];
    $('#sub-page-content').innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    await _fetchMoreBills();
}

async function _fetchMoreBills() {
    const {
        bills: Paging
    } = appState.pagination;
    if (Paging.isLoading || !Paging.hasMore) return;
    Paging.isLoading = true;

    const { searchTerm, projectId, supplierId, category } = appState.billsFilter;
    let q = query(billsCol, where('status', '==', 'unpaid'), limit(20));

    if (Paging.lastVisible) {
        q = query(q, startAfter(Paging.lastVisible));
    }
    // Note: Firestore limitations prevent complex filtering.
    // Client-side filtering will be applied.

    const snapshot = await getDocs(q);
    Paging.lastVisible = snapshot.docs[snapshot.docs.length - 1];
    Paging.hasMore = !snapshot.empty;
    
    let newBills = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Client-side filtering
    if (searchTerm) {
        newBills = newBills.filter(b => b.description.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (projectId !== 'all') {
         newBills = newBills.filter(b => b.projectId === projectId);
    }
     if (supplierId !== 'all') {
         newBills = newBills.filter(b => b.supplierId === supplierId);
    }

    appState.tagihan.currentList.push(...newBills);
    
    Paging.isLoading = false;
    _renderTagihanContent();
}

function _showBillFilterModal() {
    const projectOptions = appState.projects.map(p => `<option value="${p.id}" ${appState.billsFilter.projectId === p.id ? 'selected' : ''}>${p.name}</option>`).join('');
    const supplierOptions = appState.suppliers.map(s => `<option value="${s.id}" ${appState.billsFilter.supplierId === s.id ? 'selected' : ''}>${s.name}</option>`).join('');
    
    const content = `
        <form id="bill-filter-form">
            <div class="form-group">
                <label for="filter-project">Filter Proyek</label>
                <select id="filter-project">
                    <option value="all">Semua Proyek</option>
                    ${projectOptions}
                </select>
            </div>
             <div class="form-group">
                <label for="filter-supplier">Filter Supplier</label>
                <select id="filter-supplier">
                    <option value="all">Semua Supplier</option>
                    ${supplierOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Urutkan Berdasarkan</label>
                <div class="sort-options">
                    <div class="sort-option">
                         <input type="radio" id="sort-due-date" name="sortBy" value="dueDate" ${appState.billsFilter.sortBy === 'dueDate' ? 'checked' : ''}>
                         <label for="sort-due-date">Jatuh Tempo</label>
                    </div>
                    <div class="sort-option">
                         <input type="radio" id="sort-amount" name="sortBy" value="totalAmount" ${appState.billsFilter.sortBy === 'totalAmount' ? 'checked' : ''}>
                         <label for="sort-amount">Jumlah Tagihan</label>
                    </div>
                </div>
            </div>
             <div class="form-group">
                <label>Arah Urutan</label>
                <div class="sort-direction">
                     <button type="button" class="${appState.billsFilter.sortDirection === 'desc' ? 'active' : ''}" data-dir="desc"><span class="material-symbols-outlined">arrow_downward</span></button>
                     <button type="button" class="${appState.billsFilter.sortDirection === 'asc' ? 'active' : ''}" data-dir="asc"><span class="material-symbols-outlined">arrow_upward</span></button>
                </div>
            </div>
        </form>
    `;

    const modal = createModal('billFilter', {
        title: 'Filter & Urutkan Tagihan',
        content,
        actions: [
            { label: 'Reset', action: 'reset-filter', class: 'btn btn-secondary' },
            { label: 'Terapkan', action: 'apply-filter', class: 'btn btn-primary' }
        ]
    });

    const form = modal.el.querySelector('#bill-filter-form');
    modal.el.querySelector('.sort-direction').addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (btn) {
            $$('.sort-direction button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        }
    });

    modal.el.addEventListener('click', e => {
        const action = e.target.closest('[data-action]')?.dataset.action;
        if (action === 'apply-filter') {
            appState.billsFilter.projectId = form.elements['filter-project'].value;
            appState.billsFilter.supplierId = form.elements['filter-supplier'].value;
            appState.billsFilter.sortBy = form.elements['sortBy'].value;
            appState.billsFilter.sortDirection = form.querySelector('.sort-direction .active').dataset.dir;
            _resetAndFetchBills();
            modal.close();
        } else if (action === 'reset-filter') {
            appState.billsFilter = { projectId: 'all', supplierId: 'all', sortBy: 'dueDate', sortDirection: 'desc', searchTerm: '' };
            _resetAndFetchBills();
            modal.close();
        }
    });
}


async function handleOpenBillDetail(id) {
  const isDesktopSplitView = DESKTOP_EXTRAS && window.innerWidth >= 1200 && document.body.classList.contains('page-tagihan');
  
  if (isDesktopSplitView) {
      if (appState.splitView === id) {
          _closeDetailPane();
          return;
      }
      appState.splitView = id;
      _renderDetailPane(id);
      $$('#sub-page-content .dense-list-item').forEach(el => el.classList.remove('selected'));
      const listItem = $(`#sub-page-content .dense-list-item[data-id="${id}"]`);
      if(listItem) listItem.classList.add('selected');
      updateBreadcrumbFromState(['Detail']);
  } else {
      _showBillDetailModal(id);
  }
}

function _closeDetailPane() {
    const pageContainer = document.querySelector('.page-container');
    if (!pageContainer) return;
    pageContainer.classList.remove('split-view-active');
    const selectedItem = document.querySelector('#sub-page-content .dense-list-item.selected');
    if (selectedItem) selectedItem.classList.remove('selected');
    appState.splitView = null;
    updateBreadcrumbFromState();
}

async function _renderDetailPane(id) {
    const pane = $('#detail-pane');
    if (!pane) return;
    
    pane.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    $('.page-container').classList.add('split-view-active');

    const billRef = doc(billsCol, id);
    const billSnap = await getDoc(billRef);
    if (!billSnap.exists()) {
        pane.innerHTML = 'Tagihan tidak ditemukan.';
        return;
    }
    const bill = { id: billSnap.id, ...billSnap.data() };
    const contentHTML = await _getBillDetailContentHTML(bill);

    pane.innerHTML = `
        <div class="detail-pane-header">
            <h4>Detail Tagihan</h4>
            <button class="btn-icon" data-action="close-pane"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div class="detail-pane-body">${contentHTML}</div>
    `;

    _attachListeners(pane, {
        'close-pane': _closeDetailPane,
        'pay-bill': (btn) => handlePayBill(btn.closest('[data-id]').dataset.id)
    });
    initMoneyInput();
}
async function _showBillDetailModal(id) {
    const billRef = doc(billsCol, id);
    const billSnap = await getDoc(billRef);
    if (!billSnap.exists()) {
        toast('error', 'Tagihan tidak ditemukan.');
        return;
    }
    const bill = { id: billSnap.id, ...billSnap.data() };
    
    const contentHTML = await _getBillDetailContentHTML(bill);

    createModal('billDetail', {
        title: 'Detail Tagihan',
        content: contentHTML,
        actions: isViewer() ? [] : [
            { label: 'Bayar Tagihan', action: 'pay-bill', class: 'btn btn-primary' }
        ]
    });
    
    initMoneyInput();
    
    $('#billDetail-modal-bg').addEventListener('click', e => {
        const action = e.target.closest('[data-action]')?.dataset.action;
        if(action === 'pay-bill') {
            handlePayBill(id);
        }
    });
}
async function _getBillDetailContentHTML(bill) {
    const remainingAmount = bill.totalAmount - (bill.paidAmount || 0);
    const { sourceName, sourceType } = _getBillSourceInfo(bill);
    let detailsHTML = `
        <div class="detail-list">
            <div><dt>Deskripsi</dt><dd>${bill.description}</dd></div>
            <div><dt>Jumlah Total</dt><dd>${fmtIDR(bill.totalAmount)}</dd></div>
            <div><dt>Sudah Dibayar</dt><dd>${fmtIDR(bill.paidAmount || 0)}</dd></div>
            <div><dt>Sisa Tagihan</dt><dd><strong>${fmtIDR(remainingAmount)}</strong></dd></div>
            <div><dt>Jatuh Tempo</dt><dd>${_formatDate(bill.dueDate)}</dd></div>
            <div><dt>Sumber</dt><dd>${sourceType}: ${sourceName}</dd></div>
        </div>
    `;

    if (bill.type === 'material_invoice' && bill.expenseIds && bill.expenseIds.length) {
        // Fetch related expenses to show items
        // This part needs Firestore query logic
    }
    
    return detailsHTML;
}

function handlePayBill(id) {
    const bill = appState.bills.find(b => b.id === id);
    if (!bill) return;
    const remaining = bill.totalAmount - (bill.paidAmount || 0);
    const today = new Date().toISOString().split('T')[0];

    const content = `
        <div class="payment-summary">
            <div><span>Total Tagihan</span><strong>${fmtIDR(bill.totalAmount)}</strong></div>
            <div><span>Sisa Tagihan</span><strong>${fmtIDR(remaining)}</strong></div>
        </div>
        <form id="payment-form" data-id="${id}">
            ${_createFormGroupHTML('amount', 'Jumlah Pembayaran', `<input type="text" class="idr-input" value="${fmtIDR(remaining)}" required>`)}
            ${_createFormGroupHTML('date', 'Tanggal Bayar', `<input type="date" value="${today}" required>`)}
        </form>
    `;

    createModal('payment', {
        title: 'Bayar Tagihan',
        content,
        actions: [
            { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
            { label: 'Konfirmasi Bayar', action: 'submit-payment', class: 'btn btn-primary' }
        ]
    });
    initMoneyInput();
}

// Global listener for payment submission from modal
document.getElementById('modal-container').addEventListener('click', async e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'submit-payment') {
        const btn = e.target.closest('button');
        const form = btn.closest('.modal-content').querySelector('form');
        const billId = form.dataset.id;
        const amount = parseFormattedNumber(form.elements.amount.value);
        if (amount <= 0) {
            toast('error', 'Jumlah pembayaran harus lebih dari 0.');
            return;
        }

        btn.disabled = true;
        btn.innerHTML = `<span class="spinner"></span> Memproses...`;

        try {
            const billRef = doc(billsCol, billId);
            await runTransaction(db, async (transaction) => {
                const billDoc = await transaction.get(billRef);
                if (!billDoc.exists()) throw new Error("Tagihan tidak ditemukan.");
                
                const bill = billDoc.data();
                const newPaidAmount = (bill.paidAmount || 0) + amount;
                const newStatus = newPaidAmount >= bill.totalAmount ? 'paid' : 'unpaid';

                transaction.update(billRef, {
                    paidAmount: newPaidAmount,
                    status: newStatus,
                    updatedAt: serverTimestamp()
                });
            });

            await logAction('pay_bill', { billId, amount });
            toast('success', 'Pembayaran berhasil dicatat.');
            $('#payment-modal-bg')?.remove();
            $('#billDetail-modal-bg')?.remove();
             _closeDetailPane();
             // Data will refresh via listener
        } catch (error) {
            toast('error', `Gagal: ${error.message}`);
            btn.disabled = false;
            btn.innerHTML = 'Konfirmasi Bayar';
        }
    }
});

// ------------------ LAPORAN ------------------
async function renderLaporanPage() {
    const container = $('#page-container');
    const subPage = appState.activeSubPage.get('laporan') || 'ringkasan';

    container.innerHTML = `
        <div class="sub-nav">
            <button class="sub-nav-item ${subPage === 'ringkasan' ? 'active' : ''}" data-subpage="ringkasan">Ringkasan</button>
            <button class="sub-nav-item ${subPage === 'laba_rugi' ? 'active' : ''}" data-subpage="laba_rugi">Laba Rugi</button>
            <button class="sub-nav-item ${subPage === 'analisis' ? 'active' : ''}" data-subpage="analisis">Analisis</button>
            <button class="sub-nav-item ${subPage === 'interaktif' ? 'active' : ''}" data-subpage="interaktif">Interaktif</button>
             <button class="sub-nav-item ${subPage === 'gaji' ? 'active' : ''}" data-subpage="gaji">Rekap Gaji</button>
        </div>
        <div id="sub-page-content"></div>
    `;

    renderLaporanSubPage(subPage);
    
    container.querySelector('.sub-nav').addEventListener('click', e => {
        const t = e.target.closest('[data-subpage]');
        if (t) {
            const newSubPage = t.dataset.subpage;
            appState.activeSubPage.set('laporan', newSubPage);
            renderLaporanPage();
        }
    });

     _attachListeners(container, {
        'export-pdf': async (btn) => {
            const reportType = btn.dataset.report;
            toast('info', 'Mempersiapkan PDF...');
            try {
                await _generatePdfReport(reportType);
                toast('success', 'PDF berhasil dibuat.');
            } catch (error) {
                console.error("Gagal buat PDF:", error);
                toast('error', `Gagal membuat PDF: ${error.message}`);
            }
        },
    });
}

async function renderLaporanSubPage(subPage) {
    const content = $('#sub-page-content');
    content.innerHTML = `<div class.loader-container"><div class="spinner"></div></div>`;
    
    // Pastikan data terbaru sudah ada
    await _fetchMasterData(['projects', 'operational_categories', 'material_categories', 'other_categories']);
    const incomesSnapshot = await getDocs(incomesCol);
    const expensesSnapshot = await getDocs(expensesCol);
    appState.incomes = incomesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    appState.expenses = expensesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));


    if (subPage === 'ringkasan') {
        _renderLaporanRingkasan();
    } else if (subPage === 'laba_rugi') {
        _renderLaporanLabaRugi();
    } else if (subPage === 'analisis') {
        _renderLaporanAnalisis();
    } else if (subPage === 'interaktif') {
        _renderLaporanInteraktif();
    } else if (subPage === 'gaji') {
        _renderLaporanGaji();
    }
}

function _renderLaporanRingkasan() {
    const content = $('#sub-page-content');
    const totalIncome = appState.incomes.reduce((sum, i) => sum + i.amount, 0);
    const totalExpense = appState.expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = totalIncome - totalExpense;

    content.innerHTML = `
        <div class="card card-pad">
            <h4 class="report-title">Ringkasan Keuangan Proyek</h4>
            <div class="detail-list">
                <div><dt>Total Pemasukan</dt><dd class="positive">${fmtIDR(totalIncome)}</dd></div>
                <div><dt>Total Pengeluaran</dt><dd class="negative">${fmtIDR(totalExpense)}</dd></div>
                <div class="summary-row final"><dt>Laba Bersih (Estimasi)</dt><dd class="${netProfit >= 0 ? 'positive' : 'negative'}">${fmtIDR(netProfit)}</dd></div>
            </div>
            <div class="rekap-actions">
                <button class="btn btn-primary" data-action="export-pdf" data-report="ringkasan">Export PDF</button>
            </div>
        </div>
    `;
}

function _renderLaporanLabaRugi() {
    const content = $('#sub-page-content');
    const totalIncome = appState.incomes.reduce((sum, i) => sum + i.amount, 0);
    const totalOpEx = appState.expenses.filter(e => e.type === 'operasional').reduce((sum, e) => sum + e.amount, 0);
    const totalMatEx = appState.expenses.filter(e => e.type === 'material').reduce((sum, e) => sum + e.amount, 0);
    const totalOtherEx = appState.expenses.filter(e => e.type === 'lainnya').reduce((sum, e) => sum + e.amount, 0);
    const totalExpense = totalOpEx + totalMatEx + totalOtherEx;
    const netProfit = totalIncome - totalExpense;

    content.innerHTML = `
        <div class="card card-pad">
            <h4 class="report-title">Laporan Laba Rugi</h4>
            <div class="detail-list" id="laba-rugi-report">
                <div class="category-title"><dt>Pendapatan</dt><dd></dd></div>
                <div><dt>Total Pemasukan Proyek</dt><dd class="positive">${fmtIDR(totalIncome)}</dd></div>
                <div class="summary-row"><dt>Total Pendapatan</dt><dd class="positive">${fmtIDR(totalIncome)}</dd></div>

                <div class="category-title"><dt>Beban Pokok</dt><dd></dd></div>
                 <div><dt>Beban Material</dt><dd class="negative">${fmtIDR(totalMatEx)}</dd></div>
                 <div class="summary-row"><dt>Total Beban Pokok</dt><dd class="negative">${fmtIDR(totalMatEx)}</dd></div>

                <div class="category-title"><dt>Beban Operasional</dt><dd></dd></div>
                <div><dt>Beban Operasional Proyek</dt><dd class="negative">${fmtIDR(totalOpEx)}</dd></div>
                 <div><dt>Beban Lainnya</dt><dd class="negative">${fmtIDR(totalOtherEx)}</dd></div>
                <div class="summary-row"><dt>Total Beban Operasional</dt><dd class="negative">${fmtIDR(totalOpEx + totalOtherEx)}</dd></div>

                <div class="summary-row final"><dt>Laba Bersih</dt><dd class="${netProfit >= 0 ? 'positive' : 'negative'}">${fmtIDR(netProfit)}</dd></div>
            </div>
             <div class="rekap-actions">
                <button class="btn btn-primary" data-action="export-pdf" data-report="laba_rugi">Export PDF</button>
            </div>
        </div>
    `;
}

function _renderLaporanAnalisis() {
    const content = $('#sub-page-content');
    const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    
    content.innerHTML = `
         <div class="toolbar">
            <select id="analisis-project-filter" class="custom-select-trigger" style="max-width:300px;">
                <option value="all">Semua Proyek</option>
                ${projectOptions}
            </select>
        </div>
        <div id="analisis-content-container"></div>
    `;

    const filterEl = $('#analisis-project-filter');
    filterEl.addEventListener('change', () => {
        _renderAnalisisContent(filterEl.value);
    });

    _renderAnalisisContent('all');
}
function _renderAnalisisContent(projectId) {
    const container = $('#analisis-content-container');
    const expenses = projectId === 'all' ? appState.expenses : appState.expenses.filter(e => e.projectId === projectId);
    
    const byCategory = (type, categories) => {
        const categoryMap = expenses.filter(e => e.type === type).reduce((acc, e) => {
            acc[e.categoryId] = (acc[e.categoryId] || 0) + e.amount;
            return acc;
        }, {});
        
        return Object.entries(categoryMap).map(([catId, total]) => {
            const category = categories.find(c => c.id === catId);
            return { name: category?.name || 'Lainnya', total };
        }).sort((a,b) => b.total - a.total);
    };

    const opData = byCategory('operasional', appState.operationalCategories);
    const matData = byCategory('material', appState.materialCategories);

    if (opData.length === 0 && matData.length === 0) {
        container.innerHTML = _getEmptyStateHTML({title: "Belum Ada Data Analisis"});
        return;
    }

    const renderChart = (canvasId, label, labels, data) => {
        const canvas = $(`#${canvasId}`);
        if (!canvas) return;
        new Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: { labels, datasets: [{ data, backgroundColor: ['#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6'] }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { display: false }, centerText: { } } }
        });
    };
    
    container.innerHTML = `
      <div class="card card-pad analysis-card">
        <h4>Analisis Beban Operasional</h4>
        ${opData.length > 0 ? '<div style="height:250px;"><canvas id="op-chart"></canvas></div>' : '<p>Tidak ada data.</p>'}
      </div>
      <div class="card card-pad analysis-card">
        <h4>Analisis Beban Material</h4>
         ${matData.length > 0 ? '<div style="height:250px;"><canvas id="mat-chart"></canvas></div>' : '<p>Tidak ada data.</p>'}
      </div>
    `;

    if (opData.length > 0) renderChart('op-chart', 'Operasional', opData.map(d => d.name), opData.map(d => d.total));
    if (matData.length > 0) renderChart('mat-chart', 'Material', matData.map(d => d.name), matData.map(d => d.total));
}

function _renderLaporanInteraktif() {
    const content = $('#sub-page-content');
    const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    content.innerHTML = `
        <div class="toolbar">
             <select id="interactive-report-project" class="custom-select-trigger" style="max-width:300px;">
                <option value="all">Semua Proyek</option>
                ${projectOptions}
            </select>
             <select id="interactive-report-type" class="custom-select-trigger" style="max-width:300px;">
                <option value="monthly">Bulanan</option>
                <option value="daily">Harian (30 Hari Terakhir)</option>
            </select>
        </div>
        <div class="card card-pad">
             <div style="height:400px;"><canvas id="interactive-chart"></canvas></div>
        </div>
    `;

    const projectFilter = $('#interactive-report-project');
    const typeFilter = $('#interactive-report-type');

    const updateChart = () => _renderInteractiveChart(projectFilter.value, typeFilter.value);

    projectFilter.addEventListener('change', updateChart);
    typeFilter.addEventListener('change', updateChart);

    updateChart();
}

function _renderInteractiveChart(projectId, type) {
    const expenses = projectId === 'all' ? appState.expenses : appState.expenses.filter(e => e.projectId === projectId);
    const incomes = projectId === 'all' ? appState.incomes : appState.incomes.filter(i => i.projectId === projectId);

    let labels, incomeData, expenseData;

    if (type === 'monthly') {
        labels = Array.from({length: 12}, (_, i) => new Date(0, i).toLocaleString('id-ID', { month: 'short' }));
        incomeData = new Array(12).fill(0);
        expenseData = new Array(12).fill(0);
        incomes.forEach(i => { const month = _getJSDate(i.date).getMonth(); incomeData[month] += i.amount; });
        expenses.forEach(e => { const month = _getJSDate(e.date).getMonth(); expenseData[month] += e.amount; });
    } else { // Daily
        const today = new Date();
        labels = Array.from({length: 30}, (_, i) => {
            const d = new Date();
            d.setDate(today.getDate() - (29 - i));
            return d.getDate();
        });
        incomeData = new Array(30).fill(0);
        expenseData = new Array(30).fill(0);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(today.getDate() - 30);
        
        incomes.filter(i => _getJSDate(i.date) > thirtyDaysAgo).forEach(i => {
            const dayIndex = 29 - Math.floor((today - _getJSDate(i.date)) / (1000 * 60 * 60 * 24));
            if (dayIndex >= 0 && dayIndex < 30) incomeData[dayIndex] += i.amount;
        });
        expenses.filter(e => _getJSDate(e.date) > thirtyDaysAgo).forEach(e => {
             const dayIndex = 29 - Math.floor((today - _getJSDate(e.date)) / (1000 * 60 * 60 * 24));
             if (dayIndex >= 0 && dayIndex < 30) expenseData[dayIndex] += e.amount;
        });
    }

    const canvas = $('#interactive-chart');
    if (interactiveReportChart) interactiveReportChart.destroy();
    interactiveReportChart = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'Pemasukan', data: incomeData, backgroundColor: '#10b981', borderRadius: 4 },
                { label: 'Pengeluaran', data: expenseData, backgroundColor: '#ef4444', borderRadius: 4 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => fmtIDR(v).replace('Rp', '') } } },
            plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtIDR(c.raw)}` } } }
        }
    });
}
async function _renderLaporanGaji() {
    const content = $('#sub-page-content');
    content.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    
    await _fetchMasterData(['workers', 'projects']);
    const attendanceSnapshot = await getDocs(query(attendanceRecordsCol, orderBy('date', 'desc')));
    const records = attendanceSnapshot.docs.map(d => ({id: d.id, ...d.data()}));

    const workerRecap = appState.workers.map(worker => {
        const workerRecords = records.filter(r => r.workerId === worker.id);
        const totalPaid = workerRecords.filter(r => r.paymentStatus === 'paid').reduce((sum, r) => sum + (r.pay || 0), 0);
        const totalUnpaid = workerRecords.filter(r => r.paymentStatus === 'unpaid').reduce((sum, r) => sum + (r.pay || 0), 0);
        return { ...worker, totalPaid, totalUnpaid };
    });
    
    if (workerRecap.length === 0) {
        content.innerHTML = _getEmptyStateHTML({title: "Belum Ada Rekap Gaji"});
        return;
    }

    const tableRows = workerRecap.map(w => `
        <tr>
            <td>${w.name}</td>
            <td class="amount-cell positive">${fmtIDR(w.totalPaid)}</td>
            <td class="amount-cell negative">${fmtIDR(w.totalUnpaid)}</td>
            <td>
                <button class="btn btn-secondary btn-sm" data-action="view-gaji-detail" data-id="${w.id}">Detail</button>
            </td>
        </tr>
    `).join('');

    content.innerHTML = `
        <div class="card card-pad">
            <div class="table-wrapper">
                <table class="recap-table">
                    <thead><tr><th>Pekerja</th><th>Total Dibayar</th><th>Total Belum Dibayar</th><th>Aksi</th></tr></thead>
                    <tbody>${tableRows}</tbody>
                </table>
            </div>
        </div>
    `;
     _attachListeners(content, {
        'view-gaji-detail': btn => _showGajiDetailModal(btn.dataset.id, records)
    });
}
function _showGajiDetailModal(workerId, allRecords) {
    const worker = appState.workers.find(w => w.id === workerId);
    const workerRecords = allRecords.filter(r => r.workerId === workerId);
    
    const { totalPaid, totalUnpaid } = workerRecords.reduce((acc, r) => {
        const pay = (r.status === 'half-day' ? (r.pay / 2) : r.pay) || 0;
        if (r.paymentStatus === 'paid') acc.totalPaid += pay;
        else acc.totalUnpaid += pay;
        return acc;
    }, { totalPaid: 0, totalUnpaid: 0 });

    const detailItems = workerRecords.map(r => {
        const project = appState.projects.find(p => p.id === r.projectId);
        const pay = (r.status === 'half-day' ? (r.pay / 2) : r.pay) || 0;
        return `
            <div class="detail-list-item">
                <div class="item-main">
                    <span class="item-date">${_formatDate(r.date || r.createdAt)}</span>
                    <span class="item-project">${project?.name || 'N/A'}</span>
                </div>
                <div class="item-secondary">
                    <span class="item-amount">${fmtIDR(pay)}</span>
                    <span class="item-status ${r.paymentStatus}">${r.paymentStatus === 'paid' ? 'Lunas' : 'Belum Lunas'}</span>
                </div>
            </div>
        `;
    }).join('');

    const content = `
        <div class="worker-recap-summary card">
            <div><span class="label">Total Terbayar</span><strong>${fmtIDR(totalPaid)}</strong></div>
            <div><span class="label">Total Tunggakan</span><strong class="negative">${fmtIDR(totalUnpaid)}</strong></div>
            <div class="total-gaji"><span class="label">Total Pendapatan</span><strong>${fmtIDR(totalPaid + totalUnpaid)}</strong></div>
        </div>
        <div class="detail-list-container">${detailItems}</div>
    `;
    createModal('gajiDetail', { title: `Rekap Gaji: ${worker.name}`, content });
}

async function _generatePdfReport(type) {
    const {
        jsPDF
    } = window.jspdf;
    const doc = new jsPDF();
    const addHeader = () => {
        doc.setFontSize(18);
        doc.text("Laporan Keuangan BanPlex", 14, 22);
        doc.setFontSize(11);
        doc.setTextColor(100);
        doc.text(`Tanggal Cetak: ${_formatDate(new Date())}`, 14, 30);
    };
    
    addHeader();

    if (type === 'ringkasan') {
        const source = document.querySelector('.detail-list');
        doc.autoTable({
            html: source,
            startY: 40,
            theme: 'grid',
        });
    } else if (type === 'laba_rugi') {
         const source = document.querySelector('#laba-rugi-report');
         doc.autoTable({
            html: source,
            startY: 40,
            theme: 'grid'
        });
    }

    doc.save(`laporan_${type}_${new Date().toISOString().split('T')[0]}.pdf`);
}

// ------------------ SIMULASI ------------------
async function renderSimulasiPage() {
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    
    // Gunakan data tagihan yang sudah ada jika tersedia, jika tidak, fetch
    if (appState.bills.length === 0) {
        const billsSnapshot = await getDocs(query(billsCol, where('status', '==', 'unpaid')));
        appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    await _fetchMasterData(['suppliers', 'staff', 'funding_creditors']);

    _renderSimulasiContent();
    _setupSimulasiListeners();
}

function _renderSimulasiContent() {
    const container = $('#page-container');
    const { bills, suppliers, staff, fundingCreditors } = appState;

    const groupBills = (type, items, nameKey) => {
        const filteredBills = bills.filter(b => b.type === type);
        const grouped = filteredBills.reduce((acc, bill) => {
            const sourceId = bill.supplierId || bill.staffId || bill.creditorId;
            if (!acc[sourceId]) {
                const source = items.find(i => i.id === sourceId);
                acc[sourceId] = {
                    name: source ? source[nameKey] : 'Tidak Diketahui',
                    total: 0,
                    bills: []
                };
            }
            acc[sourceId].total += bill.totalAmount - (bill.paidAmount || 0);
            acc[sourceId].bills.push(bill);
            return acc;
        }, {});
        return Object.values(grouped).sort((a,b) => b.total - a.total);
    };
    
    const supplierBills = groupBills('material_invoice', suppliers, 'name');
    const feeBills = groupBills('fee_bill', staff, 'name');
    const loanBills = groupBills('loan_repayment', fundingCreditors, 'name');
    const expenseBills = bills.filter(b => b.type === 'expense_bill').sort((a,b)=>_getJSDate(b.dueDate) - _getJSDate(a.dueDate));

    const createSection = (title, total, content, id) => {
        if (content.length === 0) return '';
        return `
            <div class="simulasi-section" id="section-${id}">
                <button class="simulasi-section-header">
                    <div class="header-info">
                        <span class="header-title">${title}</span>
                        <span class="header-total">${fmtIDR(total)}</span>
                    </div>
                    <span class="material-symbols-outlined header-icon">expand_more</span>
                </button>
                <div class="simulasi-section-content">${content}</div>
            </div>
        `;
    };

    const createSubSection = (group) => {
        const billItems = group.bills.map(bill => `
            <div class="simulasi-item" data-id="${bill.id}" data-amount="${bill.totalAmount - (bill.paidAmount || 0)}">
                <div class="simulasi-info">
                    <div class="simulasi-title">${bill.description}</div>
                </div>
                <div class="simulasi-amount">${fmtIDR(bill.totalAmount - (bill.paidAmount || 0))}</div>
            </div>
        `).join('');

        return `
            <div class="simulasi-subsection">
                <button class="simulasi-subsection-header">
                    <span class="header-title">${group.name}</span>
                    <span class="header-total">${fmtIDR(group.total)}</span>
                    <span class="material-symbols-outlined header-icon">expand_more</span>
                </button>
                <div class="simulasi-subsection-content">${billItems}</div>
            </div>
        `;
    };

    const expenseContent = expenseBills.map(bill => `
         <div class="simulasi-item" data-id="${bill.id}" data-amount="${bill.totalAmount - (bill.paidAmount || 0)}">
            <div class="simulasi-info">
                <div class="simulasi-title">${bill.description}</div>
            </div>
            <div class="simulasi-amount">${fmtIDR(bill.totalAmount - (bill.paidAmount || 0))}</div>
        </div>
    `).join('');
    
    const totalSupplier = supplierBills.reduce((sum, s) => sum + s.total, 0);
    const supplierContent = supplierBills.map(createSubSection).join('');
    
    const totalFee = feeBills.reduce((sum, s) => sum + s.total, 0);
    const feeContent = feeBills.map(createSubSection).join('');

    const totalLoan = loanBills.reduce((sum, s) => sum + s.total, 0);
    const loanContent = loanBills.map(createSubSection).join('');
    
    const totalExpense = expenseBills.reduce((sum, b) => sum + (b.totalAmount - (b.paidAmount || 0)), 0);


    container.innerHTML = `
        <div id="simulasi-container">
            ${createSection('Tagihan Supplier Material', totalSupplier, supplierContent, 'supplier')}
            ${createSection('Tagihan Fee Staf', totalFee, feeContent, 'fee')}
            ${createSection('Pembayaran Pinjaman', totalLoan, loanContent, 'loan')}
            ${createSection('Tagihan Operasional & Lainnya', totalExpense, expenseContent, 'expense')}
        </div>
        <div class="simulasi-summary card card-pad">
            <div class="simulasi-totals">
                <div>
                    <span class="label">Total Terpilih</span>
                    <strong id="simulasi-total-selected">Rp 0</strong>
                </div>
                <div>
                     <span class="label">Item Terpilih</span>
                    <strong id="simulasi-item-count">0</strong>
                </div>
            </div>
             <button class="btn btn-primary" id="pay-selected-bills-btn" disabled>Bayar Tagihan Terpilih</button>
        </div>
    `;
}

function _setupSimulasiListeners() {
    const container = $('#simulasi-container');
    if (!container) return;
    
    container.addEventListener('click', e => {
        const header = e.target.closest('.simulasi-section-header, .simulasi-subsection-header');
        const item = e.target.closest('.simulasi-item');

        if (header) {
            header.parentElement.classList.toggle('open');
        } else if (item) {
            const id = item.dataset.id;
            item.classList.toggle('selected');
            if (appState.simulasiState.selectedPayments.has(id)) {
                appState.simulasiState.selectedPayments.delete(id);
            } else {
                appState.simulasiState.selectedPayments.set(id, {
                    id: id,
                    amount: parseFloat(item.dataset.amount)
                });
            }
            _updateSimulasiSummary();
        }
    });

    $('#pay-selected-bills-btn')?.addEventListener('click', async () => {
        const selected = Array.from(appState.simulasiState.selectedPayments.values());
        if (selected.length === 0) return;

        confirmAction('Konfirmasi Pembayaran', `Anda akan membayar ${selected.length} tagihan dengan total ${fmtIDR(selected.reduce((s,i)=>s+i.amount,0))}. Lanjutkan?`, async () => {
            toast('info', 'Memproses pembayaran...');
            const batch = writeBatch(db);
            selected.forEach(item => {
                const billRef = doc(billsCol, item.id);
                batch.update(billRef, { status: 'paid', paidAmount: increment(item.amount) });
            });
            await batch.commit();
            toast('success', 'Semua tagihan terpilih berhasil dibayar.');
            appState.simulasiState.selectedPayments.clear();
             // Refetch bills data
            const billsSnapshot = await getDocs(query(billsCol, where('status', '==', 'unpaid')));
            appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            _renderSimulasiContent();
        });
    });
}

function _updateSimulasiSummary() {
    const totalEl = $('#simulasi-total-selected');
    const countEl = $('#simulasi-item-count');
    const payBtn = $('#pay-selected-bills-btn');
    if (!totalEl || !countEl || !payBtn) return;

    const selectedItems = Array.from(appState.simulasiState.selectedPayments.values());
    const totalAmount = selectedItems.reduce((sum, item) => sum + item.amount, 0);
    const itemCount = selectedItems.length;

    totalEl.textContent = fmtIDR(totalAmount);
    countEl.textContent = `${itemCount}`;
    payBtn.disabled = itemCount === 0;
}
// ------------------ PENGATURAN ------------------
async function renderPengaturanPage() {
    _cleanupListeners();
    const container = $('#page-container');
    const subPage = appState.activeSubPage.get('pengaturan') || 'profil';

    const subNavItems = [
        { id: 'profil', label: 'Profil & Tema', roles: ['Owner', 'Editor', 'Viewer'] },
        { id: 'master_data', label: 'Master Data', roles: ['Owner'] },
        { id: 'pengguna', label: 'Manajemen Pengguna', roles: ['Owner'] },
        { id: 'log_aktivitas', label: 'Log Aktivitas', roles: ['Owner'] }
    ].filter(item => item.roles.includes(appState.userRole));

    container.innerHTML = `
        <div class="sub-nav">
            ${subNavItems.map(item => `<button class="sub-nav-item ${subPage === item.id ? 'active' : ''}" data-subpage="${item.id}">${item.label}</button>`).join('')}
        </div>
        <div id="sub-page-content"></div>
    `;

    renderPengaturanSubPage(subPage);

     container.querySelector('.sub-nav').addEventListener('click', e => {
        const t = e.target.closest('[data-subpage]');
        if (t) {
            const newSubPage = t.dataset.subpage;
            appState.activeSubPage.set('pengaturan', newSubPage);
            renderPengaturanPage();
        }
    });
}

async function renderPengaturanSubPage(subPage) {
    const content = $('#sub-page-content');
    content.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;

    if (subPage === 'profil') {
        _renderPengaturanProfil();
    } else if (subPage === 'master_data') {
        await _fetchMasterData(['projects', 'suppliers', 'workers', 'professions', 'materials', 'staff', 'funding_creditors', 'operational_categories', 'material_categories', 'other_categories']);
        _renderPengaturanMasterData();
    } else if (subPage === 'pengguna') {
        await _fetchMasterData(['users']);
        _renderPengaturanPengguna();
    } else if (subPage === 'log_aktivitas') {
        _renderPengaturanLog();
    }
}

function _renderPengaturanProfil() {
    const content = $('#sub-page-content');
    const { currentUser, userRole } = appState;
    content.innerHTML = `
        <div class="profile-card-settings">
            <img src="${currentUser.photoURL || 'icons-logo.png'}" alt="Avatar" class="profile-avatar">
            <h4 class="profile-name">${currentUser.displayName}</h4>
            <p class="profile-email">${currentUser.email}</p>
            <span class="profile-role-badge">${userRole}</span>
        </div>
        <div class="settings-list">
            <div class="settings-list-item" data-action="toggle-theme">
                <div class="icon-wrapper"><span class="material-symbols-outlined">${document.documentElement.classList.contains('dark-theme') ? 'dark_mode' : 'light_mode'}</span></div>
                <span class="label">Ubah Tema</span>
            </div>
             <div class="settings-list-item" data-action="signout">
                <div class="icon-wrapper"><span class="material-symbols-outlined">logout</span></div>
                <span class="label">Logout</span>
            </div>
        </div>
    `;
    _attachListeners(content, {
        'toggle-theme': toggleTheme,
        'signout': doSignOut
    });
}
function _renderPengaturanMasterData() {
    const content = $('#sub-page-content');
    const masterDataTypes = [
        { type: 'projects', title: 'Proyek', count: appState.projects.length },
        { type: 'suppliers', title: 'Supplier', count: appState.suppliers.length },
        { type: 'workers', title: 'Pekerja', count: appState.workers.length },
        { type: 'professions', title: 'Jabatan Pekerja', count: appState.professions.length },
        { type: 'materials', title: 'Material', count: appState.materials.length },
        { type: 'staff', title: 'Staf', count: appState.staff.length },
        { type: 'funding_creditors', title: 'Sumber Dana Pinjaman', count: appState.fundingCreditors.length },
        { type: 'operational_categories', title: 'Kategori Operasional', count: appState.operationalCategories.length },
        { type: 'material_categories', title: 'Kategori Material', count: appState.materialCategories.length },
        { type: 'other_categories', title: 'Kategori Lainnya', count: appState.otherCategories.length },
    ];

    content.innerHTML = `
        <div class="master-data-list">
            ${masterDataTypes.map(item => `
                <div class="card master-data-item clickable" data-action="view-master-list" data-type="${item.type}">
                    <div class="master-data-item-info">
                        <span>${item.title}</span>
                    </div>
                    <div class="master-data-item-actions">
                         <span class="badge">${item.count} item</span>
                         <span class="material-symbols-outlined">chevron_right</span>
                    </div>
                </div>
            `).join('')}
        </div>`;
    
    _attachListeners(content, { 'view-master-list': (btn) => _renderMasterDataList(btn.dataset.type) });
}

function _renderPengaturanPengguna() {
    const content = $('#sub-page-content');
    const users = appState.users.sort((a,b) => (a.status === 'pending' ? -1 : 1));
    content.innerHTML = `
        <div class="master-data-list">
            ${users.map(u => `
                <div class="card master-data-item">
                    <div class="master-data-item-info">
                        <img src="${u.photoURL}" alt="${u.name}" style="width:32px;height:32px;border-radius:50%;">
                        <div class="user-info-container">
                            <strong>${u.name}</strong>
                            <span class="user-email">${u.email}</span>
                            <div class="user-badges">
                                <span class="user-badge role-${u.role.toLowerCase()}">${u.role}</span>
                                <span class="user-badge status-${u.status.toLowerCase()}">${u.status}</span>
                            </div>
                        </div>
                    </div>
                    <div class="master-data-item-actions">
                        ${u.email !== OWNER_EMAIL ? `<button class="btn-icon" data-action="edit-user" data-id="${u.id}"><span class="material-symbols-outlined">edit</span></button>` : ''}
                    </div>
                </div>`).join('')}
        </div>`;
    _attachListeners(content, { 'edit-user': (btn) => _showUserEditModal(btn.dataset.id) });
}

function _showUserEditModal(userId) {
    const user = appState.users.find(u => u.id === userId);
    if (!user) return;
    const content = `
        <form id="edit-user-form" data-id="${userId}">
            <div class="form-group">
                <label>Nama Pengguna</label>
                <input type="text" value="${user.name}" disabled>
            </div>
            <div class="form-group">
                <label for="user-role">Peran</label>
                <select id="user-role">
                    <option value="Viewer" ${user.role === 'Viewer' ? 'selected' : ''}>Viewer</option>
                    <option value="Editor" ${user.role === 'Editor' ? 'selected' : ''}>Editor</option>
                    <option value="Owner" ${user.role === 'Owner' ? 'selected' : ''}>Owner</option>
                </select>
            </div>
            <div class="form-group">
                <label for="user-status">Status</label>
                <select id="user-status">
                    <option value="pending" ${user.status === 'pending' ? 'selected' : ''}>Pending</option>
                    <option value="active" ${user.status === 'active' ? 'selected' : ''}>Aktif</option>
                    <option value="inactive" ${user.status === 'inactive' ? 'selected' : ''}>Nonaktif</option>
                </select>
            </div>
        </form>
    `;
    createModal('editUser', {
        title: `Edit Pengguna: ${user.name}`,
        content,
        actions: [
            { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
            { label: 'Simpan', action: 'submit-user-edit', class: 'btn btn-primary' }
        ]
    }).el.addEventListener('click', async e => {
        if (e.target.closest('[data-action="submit-user-edit"]')) {
            const form = $('#edit-user-form');
            const newRole = form.elements['user-role'].value;
            const newStatus = form.elements['user-status'].value;
            try {
                await updateDoc(doc(membersCol, userId), { role: newRole, status: newStatus });
                toast('success', 'Peran pengguna berhasil diperbarui.');
                _renderPengaturanPengguna(); // Re-render list
                $('#editUser-modal-bg').remove();
            } catch (error) {
                toast('error', `Gagal: ${error.message}`);
            }
        }
    });
}
async function _renderPengaturanLog() {
    const content = $('#sub-page-content');
    const logsSnapshot = await getDocs(query(logsCol, orderBy('timestamp', 'desc'), limit(50)));
    const logs = logsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    if (logs.length === 0) {
        content.innerHTML = _getEmptyStateHTML({ icon: 'history', title: 'Log Aktivitas Kosong' });
        return;
    }
    content.innerHTML = `
        <div class="log-container">
            ${logs.map(log => `
                <div class="log-item">
                    <div class="log-item-header">
                        <span class="log-user">${log.userName}</span>
                        <span class="log-time">${_formatDateTime(log.timestamp)}</span>
                    </div>
                    <p class="log-action">${log.action}</p>
                </div>
            `).join('')}
        </div>
    `;
}
function _renderMasterDataList(type) {
    _setPageTitle(`Master: ${type}`);
    updateBreadcrumbFromState([`Master: ${type}`]);
    const container = $('#page-container');
    const data = appState[type] || [];
    const titles = { projects: 'Proyek', suppliers: 'Supplier', workers: 'Pekerja', professions: 'Jabatan', materials: 'Material', staff: 'Staf', funding_creditors: 'Sumber Pinjaman', operational_categories: 'Kategori Operasional', material_categories: 'Kategori Material', other_categories: 'Kategori Lainnya' };
    
    container.innerHTML = `
        <div class="toolbar">
            <button class="btn-icon" data-action="back-to-settings"><span class="material-symbols-outlined">arrow_back</span></button>
            <h4 style="margin:0;flex-grow:1;">${titles[type]}</h4>
            <button class="btn btn-primary" data-action="add-master-item" data-type="${type}"><span class="material-symbols-outlined">add</span> Tambah Baru</button>
        </div>
        <div class="master-data-list" id="master-data-list-content">
            ${data.length > 0 ? data.map(item => `
                <div class="card master-data-item">
                    <span style="flex-grow:1;">${item.name} ${item.unit ? `(${item.unit})` : ''}</span>
                    <div class="master-data-item-actions">
                        <button class="btn-icon" data-action="edit-master-item" data-type="${type}" data-id="${item.id}"><span class="material-symbols-outlined">edit</span></button>
                        <button class="btn-icon btn-icon-danger" data-action="delete-master-item" data-type="${type}" data-id="${item.id}"><span class="material-symbols-outlined">delete</span></button>
                    </div>
                </div>
            `).join('') : _getEmptyStateHTML({})}
        </div>
    `;
    _attachListeners(container, {
        'back-to-settings': () => {
            handleNavigation('pengaturan');
            appState.activeSubPage.set('pengaturan', 'master_data');
        },
        'add-master-item': (btn) => _showMasterDataEditModal(btn.dataset.type),
        'edit-master-item': (btn) => _showMasterDataEditModal(btn.dataset.type, btn.dataset.id),
        'delete-master-item': (btn) => {
             confirmAction('Hapus Item?', `Anda yakin ingin menghapus item ini? Tindakan ini tidak dapat diurungkan.`, async () => {
                try {
                    await deleteDoc(doc(db, 'teams', TEAM_ID, type, btn.dataset.id));
                    toast('success', 'Item berhasil dihapus.');
                    await _fetchMasterData([type]);
                    _renderMasterDataList(type);
                } catch(e) {
                    toast('error', `Gagal hapus: ${e.message}`);
                }
            });
        }
    });
}

function _showMasterDataEditModal(type, id = null) {
    const item = id ? appState[type].find(i => i.id === id) : null;
    let content = '', title = `Tambah ${type}`;
    if(item) title = `Edit: ${item.name}`;

    let extraFields = '';
    if (type === 'materials') {
        extraFields = _createFormGroupHTML('unit', 'Satuan', `<input type="text" value="${item?.unit || ''}" required>`);
    } else if (type === 'suppliers') {
        extraFields = _createFormGroupHTML('itemCategory', 'Kategori', `<input type="text" value="${item?.category || ''}">`);
    } else if (type === 'projects') {
        extraFields = `
            ${_createFormGroupHTML('projectType', 'Jenis', `<input type="text" value="${item?.projectType || ''}">`)}
            ${_createFormGroupHTML('budget', 'Budget', `<input type="text" class="idr-input" value="${fmtIDR(item?.budget || 0)}">`)}
        `;
    } else if (type === 'workers') {
        const professionOptions = appState.professions.map(p => `<option value="${p.id}" ${item?.professionId === p.id ? 'selected' : ''}>${p.name}</option>`).join('');
        const projectWages = appState.projects.map(p => 
            _createFormGroupHTML(`project_wage_${p.id}`, `Gaji Proyek: ${p.name}`, `<input type="text" class="idr-input" value="${fmtIDR(item?.projectWages?.[p.id] || 0)}">`)
        ).join('');
        extraFields = `
            ${_createFormGroupHTML('professionId', 'Jabatan', `<select>${professionOptions}</select>`)}
            ${_createFormGroupHTML('workerStatus', 'Status', `<select><option value="active" ${item?.status === 'active' ? 'selected' : ''}>Aktif</option><option value="inactive" ${item?.status === 'inactive' ? 'selected' : ''}>Nonaktif</option></select>`)}
            <div class="project-wage-group"><legend>Gaji per Proyek</legend>${projectWages}</div>
        `;
    } else if (type === 'staff') {
        extraFields = `
            <div class="form-group">
                <label>Tipe Pembayaran</label>
                <select name="paymentType">
                    <option value="salary" ${item?.paymentType === 'salary' ? 'selected' : ''}>Gaji Bulanan</option>
                    <option value="fee" ${item?.paymentType === 'fee' ? 'selected' : ''}>Fee per Termin</option>
                </select>
            </div>
            ${_createFormGroupHTML('salary', 'Gaji Bulanan', `<input type="text" class="idr-input" value="${fmtIDR(item?.salary || 0)}">`)}
            ${_createFormGroupHTML('feePercentage', 'Fee (%)', `<input type="number" step="0.1" value="${item?.feePercentage || 0}">`)}
            ${_createFormGroupHTML('feeAmount', 'Fee (Rp)', `<input type="text" class="idr-input" value="${fmtIDR(item?.feeAmount || 0)}">`)}
        `;
    }
    
    content = `
        <form id="${id ? 'edit' : 'add'}-master-item-form" data-type="${type}" ${id ? `data-id="${id}"` : ''}>
            ${_createFormGroupHTML('itemName', 'Nama', `<input type="text" value="${item?.name || ''}" required>`)}
            ${extraFields}
        </form>
    `;
    
    createModal('editMaster', { title, content, actions: [{label: 'Batal', action: 'close', class: 'btn btn-secondary'}, {label: 'Simpan', action: 'submit-master', class: 'btn btn-primary'}] })
    .el.addEventListener('click', async e => {
        if (e.target.closest('[data-action="submit-master"]')) {
            const form = $('#' + (id ? 'edit' : 'add') + '-master-item-form');
            const payload = _buildApiPayload(form);
            try {
                if (id) {
                    await updateDoc(doc(db, 'teams', TEAM_ID, type, id), payload);
                } else {
                    await addDoc(collection(db, 'teams', TEAM_ID, type), { ...payload, createdAt: serverTimestamp() });
                }
                toast('success', 'Data berhasil disimpan.');
                await _fetchMasterData([type]);
                _renderMasterDataList(type);
                $('#editMaster-modal-bg').remove();
            } catch (err) {
                toast('error', `Gagal: ${err.message}`);
            }
        }
    });
    initMoneyInput();
}
// =======================================================
//          SEKSI 5: NAVIGASI & EVENT LISTENERS
// =======================================================
function initMoneyInput() {
    $$('.idr-input').forEach(el => {
        const format = () => {
            const val = parseFormattedNumber(el.value);
            el.value = fmtIDR(val);
        };
        el.addEventListener('blur', format);
        el.addEventListener('focus', () => {
            el.value = parseFormattedNumber(el.value) || '';
        });
        format(); // Initial format
    });
}
function handleNavigation(pageId, replace = false) {
    if (isPageTransitioning) return;
    if (pageId === 'signout') {
        doSignOut();
        return;
    }
    const targetEl = document.querySelector(`.nav-item[data-nav="${pageId}"]`);
    if (!targetEl) {
        console.warn(`Elemen navigasi tidak ditemukan untuk: ${pageId}`);
        return;
    }
    const oldPage = appState.activePage;
    if (oldPage === pageId) return;
    isPageTransitioning = true;
    appState.activePage = pageId;
    localStorage.setItem('lastActivePage', pageId);
    _updateActiveNav(pageId);
    const pageContainer = $('#page-container');
    const oldNavIndex = ALL_NAV_LINKS.findIndex(l => l.id === oldPage);
    const newNavIndex = ALL_NAV_LINKS.findIndex(l => l.id === pageId);
    const direction = newNavIndex > oldNavIndex ? 'to-left' : 'to-right';

    pageContainer.classList.add('page-exit', `page-exit-${direction === 'to-left' ? 'left' : 'right'}`);

    setTimeout(() => {
        renderPageContent();
        animatePageEnter(pageContainer, direction);
        setTimeout(() => {
            pageContainer.classList.remove('page-exit', `page-exit-${direction === 'to-left' ? 'left' : 'right'}`);
            isPageTransitioning = false;
        }, 250);
    }, 200);

    const url = new URL(window.location);
    url.searchParams.set('page', pageId);
    const historyMethod = replace ? 'replaceState' : 'pushState';
    window.history[historyMethod]({ page: pageId }, '', url);
}

function initHistoryNavigation() {
    window.onpopstate = (event) => {
        if (event.state && event.state.page) {
            handleNavigation(event.state.page, true);
        } else {
            const params = new URLSearchParams(window.location.search);
            const page = params.get('page');
            if (page) handleNavigation(page, true);
        }
    };
    const initialParams = new URLSearchParams(window.location.search);
    const initialPage = initialParams.get('page');
    if (initialPage && ALL_NAV_LINKS.some(l => l.id === initialPage)) {
        appState.activePage = initialPage;
    }
}
function initGlobalListeners() {
    document.body.addEventListener('click', e => {
        const t = e.target.closest('[data-nav]');
        if (t) {
            e.preventDefault();
            handleNavigation(t.dataset.nav);
        }
    });
    // Listener global untuk format input uang saat dibuat dinamis
    document.addEventListener('focusin', (e) => {
        if (e.target.matches('.idr-input:not([data-money-initialized])')) {
            const el = e.target;
            el.dataset.moneyInitialized = 'true';
             const format = () => {
                const val = parseFormattedNumber(el.value);
                el.value = fmtIDR(val);
            };
            el.addEventListener('blur', format);
            el.addEventListener('focus', () => {
                el.value = parseFormattedNumber(el.value) || '';
            });
            format();
        }
    });
}
// =======================================================
//          SEKSI 7: HELPER & INISIALISASI DESKTOP
// =======================================================
function initSidebar() {
    const sidebar = document.getElementById('sidebar-nav');
    const toggleBtn = document.getElementById('sidebar-toggle');
        if (!sidebar || !toggleBtn) return;
    
        const isCollapsed = localStorage.getItem('sidebar_collapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
        }
    
        toggleBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            localStorage.setItem('sidebar_collapsed', sidebar.classList.contains('collapsed'));
        });
    }
    
    function initCommandPalette() {
        const overlay = document.getElementById('command-palette-overlay');
        const palette = document.getElementById('command-palette');
        const input = document.getElementById('command-palette-input');
        const list = document.getElementById('command-palette-list');
        if (!palette || !input || !list || !overlay) return;

        const navLinks = ALL_NAV_LINKS.filter(link => link.roles.includes(appState.userRole));

        const openPalette = () => {
            list.innerHTML = navLinks.map(link => `<li role="option" data-nav="${link.id}">${link.label}</li>`).join('');
            palette.style.display = 'block';
            overlay.style.display = 'block';
            input.focus();
        };

        const closePalette = () => {
            palette.style.display = 'none';
            overlay.style.display = 'none';
            input.value = '';
        };

        window.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                    openPalette();
                }
            }
        });
    }

} // <-- Kurung kurawal ini menutup 'async function main()'

main(); // <-- Ini memanggil fungsi main untuk menjalankan seluruh aplikasi