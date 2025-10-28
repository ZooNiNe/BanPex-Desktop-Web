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
import * as workbox from 'https://storage.googleapis.com/workbox-cdn/releases/6.5.4/workbox-window.prod.mjs';
import {
    logoData
} from './logo-data.js';

// =======================================================
//          FLAG FITUR DESKTOP
// =======================================================
const DESKTOP_EXTRAS = true;

// =======================================================
//          SEKSI 1: KONFIGURASI GLOBAL & FIREBASE
// =======================================================
// Konfigurasi Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBDTURKKzmhG8hZXlBryoQRdjqd70GI18c",
    authDomain: "banflex-3e7c4.firebaseapp.com",
    projectId: "banflex-3e7c4",
    storageBucket: "banflex-3e7c4.appspot.com",
    messagingSenderId: "192219628345",
    appId: "1:192219628345:web:f1caa28230a5803e681ee8"
};

// Inisialisasi Service Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const storage = getStorage(app);
const db = getFirestore(app);

// Konstanta Global Aplikasi
const TEAM_ID = 'main';
const OWNER_EMAIL = 'dq060412@gmail.com';

// Referensi Koleksi Firestore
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


// =======================================================
//          SEKSI 2: STATE & KONSTANTA APLIKASI
// =======================================================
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
    jurnalFilter: {
        paymentStatus: 'unpaid',
        projectId: 'all',
        workerId: 'all',
        startDate: null,
        endDate: null,
        sortBy: 'date',
        sortDirection: 'desc',
        searchTerm: ''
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


const masterDataConfig = {
    'projects': {
        collection: projectsCol,
        stateKey: 'projects',
        nameField: 'projectName',
        title: 'Proyek'
    },
    'creditors': {
        collection: fundingCreditorsCol,
        stateKey: 'fundingCreditors',
        nameField: 'creditorName',
        title: 'Kreditur'
    },
    'op-cats': {
        collection: opCatsCol,
        stateKey: 'operationalCategories',
        nameField: 'categoryName',
        title: 'Kategori Operasional'
    },
    'other-cats': {
        collection: otherCatsCol,
        stateKey: 'otherCategories',
        nameField: 'categoryName',
        title: 'Kategori Lainnya'
    },
    'suppliers': {
        collection: suppliersCol,
        stateKey: 'suppliers',
        nameField: 'supplierName',
        title: 'Supplier'
    },
    'professions': {
        collection: professionsCol,
        stateKey: 'professions',
        nameField: 'professionName',
        title: 'Profesi'
    },
    'workers': {
        collection: workersCol,
        stateKey: 'workers',
        nameField: 'workerName',
        title: 'Pekerja'
    },
    'staff': {
        collection: collection(db, 'teams', TEAM_ID, 'staff'),
        stateKey: 'staff',
        nameField: 'staffName',
        title: 'Staf Inti'
    },
    'materials': {
        collection: materialsCol,
        stateKey: 'materials',
        nameField: 'materialName',
        title: 'Material'
    },
};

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

const localDB = new Dexie('BanPlexDB');
localDB.version(66).stores({
    projects: 'id, projectName',
    suppliers: 'id, supplierName',
    materials: 'id, materialName, needsSync',
    operationalCategories: 'id, categoryName',
    otherCategories: 'id, categoryName',
    workers: 'id, workerName',
    professions: 'id, professionName',
    staff: 'id, staffName',
    expenses: 'id, date, projectId, needsSync, localAttachmentId',
    bills: 'id, date, status, projectId, needsSync',
    attendance_records: 'id, date, workerId, projectId, needsSync',
    stock_transactions: 'id, date, materialId, type, needsSync',
    files: 'id, addedAt', // Tabel khusus untuk menyimpan file blob
    logs: '++id, timestamp' // Auto-incrementing primary key
});
const BOTTOM_NAV_BY_ROLE = {
    Owner: ['dashboard', 'pengeluaran', 'tagihan', 'absensi', 'pengaturan'],
    Editor: ['dashboard', 'pengeluaran', 'absensi', 'tagihan', 'pengaturan'],
    Viewer: ['dashboard', 'laporan', 'tagihan', 'stok', 'pengaturan']
};


let interactiveReportChart = null;
let toastTimeout = null;
let isPageTransitioning = false;
let signInInProgress = false;
let signInTimeout = null;

// =======================================================
//          SEKSI 3: FUNGSI UTILITAS & HELPERS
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
function _attachFileUploadTrigger(container) {
    container.addEventListener('click', e => {
        const triggerBtn = e.target.closest('[data-action="trigger-file-input"]');
        if (triggerBtn) {
            e.preventDefault();
            const targetName = triggerBtn.dataset.target;
            const targetInput = container.querySelector(`input[name="${targetName}"]`);
            if (targetInput) {
                targetInput.click();
            }
        }
    });

    container.addEventListener('change', e => {
        const input = e.target;
        if (input.matches('.hidden-file-input')) {
            const displayId = input.dataset.targetDisplay;
            const displayEl = container.querySelector(`#${displayId}`);
            if (displayEl) {
                displayEl.textContent = input.files.length > 0 ? input.files[0].name : 'Belum ada file dipilih';
            }
        }
    });
}
function _getAllVisibleItemIds(context = document) {
    const container = $('#tagihan-list-container', context);
    try {
        return JSON.parse(container.dataset.visibleItemIds || '[]');
    } catch {
        return [];
    }
}

async function _compressImage(file) {
    if (!file || file.type.startsWith('image/')) {
        if (file.size < 1024 * 1024) return file;
        
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    const quality = 0.8; 
                    
                    let width = img.width;
                    let height = img.height;
                    
                    const maxWidth = 1920;
                    if (width > maxWidth) {
                        height *= maxWidth / width;
                        width = maxWidth;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    ctx.drawImage(img, 0, 0, width, height);

                    canvas.toBlob((blob) => {
                        const compressedFile = new File([blob], file.name, {
                            type: 'image/jpeg',
                            lastModified: Date.now(),
                        });
                        resolve(compressedFile);
                    }, 'image/jpeg', quality);
                };
            };
        });
    }
    return file;
}


async function _uploadFileToCloudinary(file) {
    const CLOUDINARY_CLOUD_NAME = "dcjp0fxvb"; 
    const CLOUDINARY_UPLOAD_PRESET = "BanFlex.Co-Upload";
    const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
    
    const CLOUDINARY_DELETE_ENDPOINT = 'https://api.cloudinary.com/v1_1/dcjp0fxvb/image/destroy';

    try {
        const compressedFile = await _compressImage(file);
        const formData = new FormData();
        formData.append('file', compressedFile);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
        
        toast('syncing', `Mengupload ${file.name}...`, 999999);
        
        const response = await fetch(url, {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error.message);
        }
        
        const data = await response.json();
        toast('success', `${file.name} berhasil diupload!`);
        
        return {
            url: data.secure_url,
            publicId: data.public_id
        };
        
    } catch (error) {
        console.error(`Cloudinary upload error:`, error);
        toast('error', `Upload ${file.name} gagal.`);
        return null;
    }
}

async function _deleteFileFromCloudinary(publicId) {
    if (!publicId) return;
    console.warn("Simulasi penghapusan Cloudinary (Membutuhkan API Server untuk Public ID):", publicId);
    return true; 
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
const _getRandomPlaceholder = (type) => {
    const placeholders = {
        dashboard: [
            'Memuat Arus Kas...', 
            'Menghitung Laba Bersih...', 
            'Mengambil Data Proyek...', 
            'Sinkronisasi Terakhir...'
        ],
        tagihan: [
            'Memuat Daftar Tagihan...', 
            'Menyusun Data Invoice...', 
            'Filter Tagihan Aktif...', 
            'Menghitung Total Utang...'
        ],
        pengeluaran: [
            'Memuat Form Input...', 
            'Menyiapkan Master Material...', 
            'Mencari Supplier Terakhir...', 
            'Menghitung Subtotal...'
        ],
        // Tambahkan tipe halaman lain sesuai kebutuhan
    };
    
    const list = placeholders[type] || placeholders.dashboard;
    return list[Math.floor(Math.random() * list.length)];
};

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

function initCoreUIListeners() {
    // Listener untuk Tombol Toggle Sidebar (Gaya Gemini)
    const desktopToggleBtn = document.getElementById('sidebar-toggle-btn');
    if (desktopToggleBtn) {
        desktopToggleBtn.addEventListener('click', () => {
            document.body.classList.toggle('sidebar-collapsed');
            localStorage.setItem('sidebar_collapsed', document.body.classList.contains('sidebar-collapsed'));
        });
    }

    // Terapkan preferensi collapse dari localStorage saat memuat
    if (localStorage.getItem('sidebar_collapsed') === 'true') {
        document.body.classList.add('sidebar-collapsed');
    }

    // Listener untuk sidebar mobile (jika diperlukan di masa depan)
    // Kode ini bisa dibiarkan atau dihapus jika tidak dipakai
    const sidebar = document.getElementById('sidebar-nav');
    const backdrop = document.querySelector('.mobile-backdrop');
    const mobileToggleBtn = document.querySelector('.main-header .hamburger-menu');

    if (sidebar && backdrop && mobileToggleBtn) {
        const closeMobileSidebar = () => document.body.classList.remove('mobile-sidebar-open');
        mobileToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            document.body.classList.add('mobile-sidebar-open');
        });
        backdrop.addEventListener('click', closeMobileSidebar);
        sidebar.addEventListener('click', e => {
            if (e.target.closest('.nav-item')) {
                closeMobileSidebar();
            }
        });
    }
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
async function fetchAndCacheData(key, col, order = 'createdAt') {
    try {
        const snap = await getDocs(query(col, orderBy(order, 'desc')));
        const incoming = snap.docs.map(d => ({
            id: d.id,
            ...d.data()
        }));
        
        appState[key] = incoming;
        
        // Simpan ke localDB jika tabel ada
        if (localDB[key]) {
             await localDB[key].bulkPut(incoming);
        }
    } catch (e) {
        console.error(`Gagal memuat data dari server untuk ${key}:`, e);
        // Fallback ke data lokal jika fetch gagal
        try {
            appState[key] = await localDB[key].toArray();
            toast('warning', `Gagal terhubung. Menggunakan data lokal untuk ${key}.`);
        } catch (_) {
            appState[key] = appState[key] || []; 
        }
    }
}

function _getSkeletonLoaderHTML(pageType) {
    if (pageType === 'dashboard') {
        return `
            <div class="skeleton-wrapper">
                <div class="dashboard-balance-grid skeleton-grid-2-col">
                    <div class="skeleton skeleton-card" style="height: 100px;"></div>
                    <div class="skeleton skeleton-card" style="height: 100px;"></div>
                </div>
                <div class="skeleton-charts" style="margin-top: 1.5rem;">
                    <div class="skeleton-title"></div> <div class="skeleton skeleton-card" style="height: 150px;"></div>
                </div>
                <div class="skeleton-charts" style="margin-top: 1.5rem;">
                    <div class="skeleton-title"></div> <div class="skeleton skeleton-card" style="height: 120px;"></div>
                </div>
            </div>
        `;
    }
    
    if (pageType === 'tagihan' || pageType === 'pemasukan' || pageType === 'jurnal' || pageType === 'stok' || pageType === 'pengeluaran') {
        return `
            <div class="skeleton-wrapper" style="padding: 1.5rem;">
                <div class="skeleton skeleton-title" style="width: 40%; height: 20px; margin-bottom: 1rem;"></div>
                ${Array(8).fill('').map(() => `
                    <div class="dense-list-item skeleton-list-item card" style="height: 60px;">
                        <div class="item-main-content">
                            <div class="skeleton skeleton-text" style="width: 80%;"></div>
                            <div class="skeleton skeleton-text skeleton-text-sm" style="width: 50%;"></div>
                        </div>
                        <div class="skeleton skeleton-amount"></div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    if (pageType === 'tagihan' || pageType === 'pemasukan' || pageType === 'jurnal' || pageType === 'stok') {
        // Skeleton default untuk halaman list/data hub
        return `
            <div class="skeleton-wrapper" style="padding: 1.5rem;">
                <div class="skeleton skeleton-title" style="width: 40%; height: 20px; margin-bottom: 1rem;"></div>
                ${Array(8).fill('').map(() => `
                    <div class="dense-list-item skeleton-list-item card" style="height: 60px;">
                        <div class="item-main-content">
                            <div class="skeleton skeleton-text" style="width: 80%;"></div>
                            <div class="skeleton skeleton-text skeleton-text-sm" style="width: 50%;"></div>
                        </div>
                        <div class="skeleton skeleton-amount"></div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    // Default fallback jika tipe halaman lain belum dibuat skeletonnya
    return '<div class="loader-container"><div class="spinner"></div></div>';
}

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
// GANTI SELURUH FUNGSI INI
function _getEmptyStateHTML({ icon = 'inbox', title = 'Tidak Ada Data', desc = 'Belum ada data untuk ditampilkan.', action, actionLabel }) {
    // Ilustrasi SVG yang bersih dan modern
    const svgIllustration = `
        <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M41 12L23 30H10V118H118V30H59L41 12Z" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M41.001 12H10C8.90015 12 8.00103 12.8991 8.00103 14V30H120V14C120 12.8991 119.1 12 118.001 12H59.001" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
    `;

    const btnHTML = action && actionLabel 
        ? `<div class="empty-state-action"><button class="btn btn-primary" data-action="${action}">${actionLabel}</button></div>` 
        : '';
    
    return `
        <div class="empty-state-container">
            <div class="empty-state-illustration">${svgIllustration}</div>
            <h4 class="empty-state-title">${title}</h4>
            <p class="empty-state-desc">${desc}</p>
            ${btnHTML}
        </div>
    `;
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

async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        try {
            // Perbaiki baris ini
            const wb = new workbox.Workbox('./sw-workbox.js'); 
            wb.addEventListener('waiting', (event) => {
                console.log("Service Worker baru sedang menunggu untuk diaktifkan.");
                showUpdateNotification(wb);
            });

            // Daftarkan Service Worker
            await wb.register();
            console.log('Service Worker berhasil terdaftar.');

        } catch (error) {
            console.error('Pendaftaran Service Worker gagal:', error);
        }
    }
}
function hideToast() {
    const container = $('#popup-container');
    if (container) {
        container.classList.remove('show');
    }
    if (toastTimeout) {
        clearTimeout(toastTimeout);
    }
}

function showUpdateNotification(wb) {
    const message = 'Update baru tersedia! Muat ulang untuk mendapatkan versi terbaru.';
        createModal('update-notification', {
        title: '🚀 Update Tersedia',
        content: '<p>' + message + '</p>',
        actions: [
            {
                label: 'Nanti Saja',
                class: 'btn btn-secondary',
                action: 'close'
            },
            {
                label: 'Update Sekarang',
                class: 'btn btn-primary',
                action: 'update',
                handler: () => {
                    wb.messageSkipWaiting(); 
                    window.location.reload();
                }
            }
        ]
    });
}

// =======================================================
//          SEKSI 4: LOGIKA UTAMA & FUNGSI UI
// =======================================================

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
        await loadAllLocalDataToState();
        renderUI();
        initCoreUIListeners(); 
        syncToServer();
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
            syncToServer();
        });
        window.addEventListener('offline', () => {
            appState.isOnline = false;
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

async function loadAllLocalDataToState() {
    toast('info', 'Memuat data dari perangkat...');
    try {
        const [
            projects, suppliers, materials, operationalCategories, otherCategories,
            workers, professions, staff, expenses, bills, attendance_records, stock_transactions
        ] = await Promise.all([
            localDB.projects.toArray(),
            localDB.suppliers.toArray(),
            localDB.materials.toArray(),
            localDB.operationalCategories.toArray(),
            localDB.otherCategories.toArray(),
            localDB.workers.toArray(),
            localDB.professions.toArray(),
            localDB.staff.toArray(),
            localDB.expenses.toArray(),
            localDB.bills.toArray(),
            localDB.attendance_records.toArray(),
            localDB.stock_transactions.toArray()
        ]);

        appState.projects = projects;
        appState.suppliers = suppliers;
        appState.materials = materials;
        appState.operationalCategories = operationalCategories;
        appState.otherCategories = otherCategories;
        appState.workers = workers;
        appState.professions = professions;
        appState.staff = staff;
        appState.expenses = expenses;
        appState.bills = bills;
        appState.attendanceRecords = attendance_records;
        appState.stockTransactions = stock_transactions;

        console.log('Semua data lokal berhasil dimuat ke appState.');
        hideToast();
    } catch (error) {
        console.error("Gagal memuat data lokal:", error);
        toast('error', 'Gagal memuat data dari perangkat.');
    }
}

async function syncToServer() {
    if (appState.isSyncing || !navigator.onLine) {
        return;
    }

    appState.isSyncing = true;
    toast('syncing', 'Sinkronisasi data dengan server...');
    console.log('Memulai sinkronisasi...');

    try {
        const tablesToSync = ['expenses', 'bills', 'attendance_records', 'stock_transactions', 'materials'];
        for (const table of tablesToSync) {
            const dirtyRecords = await localDB[table].where('needsSync').equals(1).toArray();
            if (dirtyRecords.length > 0) {
                console.log(`Menemukan ${dirtyRecords.length} item di '${table}' untuk di-push.`);
                const batch = writeBatch(db);
                for (const record of dirtyRecords) {
                    const { needsSync, ...serverData } = record;
                    
                    if (record.localAttachmentId && record.attachmentNeedsSync) {
                        const fileRecord = await localDB.files.get(record.localAttachmentId);
                        if (fileRecord) {
                            const uploadResult = await _uploadFileToCloudinary(fileRecord.file);
                            
                            if (uploadResult) {
                                serverData.attachmentUrl = uploadResult.url;
                                serverData.attachmentPublicId = uploadResult.publicId; // Simpan Public ID
                                serverData.attachmentNeedsSync = false;
                            } else {
                                continue; 
                            }
                        }
                    }

                    const docRef = doc(db, 'teams', TEAM_ID, table, record.id);
                    batch.set(docRef, serverData, { merge: true });
                }
                await batch.commit();

                await localDB[table].bulkUpdate(dirtyRecords.map(r => ({ key: r.id, changes: { needsSync: 0, attachmentNeedsSync: 0 } })));
            }
        }
        
        console.log('Push ke server selesai.');

        // --- TAHAP 2: PULL (Ambil Perubahan dari Server) ---
        const lastSync = localStorage.getItem('lastSyncTimestamp');
        const lastSyncTimestamp = lastSync ? new Date(lastSync) : new Date(0);

        for (const table of tablesToSync) {
            const q = query(collection(db, 'teams', TEAM_ID, table), where('updatedAt', '>', lastSyncTimestamp));
            const snapshot = await getDocs(q);
            if (!snapshot.empty) {
                const serverData = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
                console.log(`Menemukan ${serverData.length} item baru di '${table}' untuk di-pull.`);
                await localDB[table].bulkPut(serverData);
            }
        }
        
        // Simpan timestamp sinkronisasi terakhir yang berhasil
        localStorage.setItem('lastSyncTimestamp', new Date().toISOString());
        console.log('Pull dari server selesai.');

        toast('success', 'Sinkronisasi selesai!', 2000);

    } catch (error) {
        console.error("Sinkronisasi gagal:", error);
        toast('error', `Sinkronisasi gagal: ${error.message}`);
    } finally {
        appState.isSyncing = false;
    }
}

function renderDataHubLayout({ pageContext, renderSidebar, renderContent, initListeners }) {
    _cleanupListeners();
    const container = $('.page-container');
    
    // Reset state umum
    appState.selectionMode = { active: false, selectedIds: new Set(), pageContext };
    appState.splitView = null;

    container.innerHTML = `
        <div class="data-hub-layout" id="${pageContext}-hub">
            <div class="mobile-backdrop" data-action="close-overlays"></div>
            
            <aside class="data-hub-sidebar" id="${pageContext}-filter-sidebar"></aside>
            
            <div class="gutter gutter-horizontal" id="gutter-sidebar"></div>
            
            <main class="data-hub-main">
                <div class="data-hub-toolbar" id="main-toolbar">
                    <button class="btn-icon btn-toggle-filter" data-action="toggle-filter-sidebar">
                        <span class="material-symbols-outlined">filter_list</span>
                    </button>
                    <div class="search">
                        <span class="material-symbols-outlined">search</span>
                        <input type="text" id="${pageContext}-search" placeholder="Cari...">
                    </div>
                    <button class="btn-icon" id="details-pane-toggle" title="Tampilkan Detail">
                        <span class="material-symbols-outlined">info</span>
                    </button>
                </div>
                <div class="contextual-toolbar" id="contextual-toolbar"></div>
                <div class="data-hub-content" id="${pageContext}-list-container">
                    <div class="loader-container"><div class="spinner"></div></div>
                </div>
            </main>
            
            <div class="gutter gutter-horizontal" id="gutter-details"></div>

            <aside class="data-hub-details-pane" id="details-pane"></aside>
        </div>
    `;

    // Panggil fungsi-fungsi spesifik dari parameter
    renderSidebar();
    renderContent();
    initListeners();
    
    // Inisialisasi panel yang bisa digeser
    _initResizablePanes(document.getElementById(`${pageContext}-hub`));
}

function _initResizablePanes(layoutEl) {
    if (!layoutEl) return;

    layoutEl.querySelectorAll('.gutter-horizontal').forEach(gutter => {
        gutter.onmousedown = (e) => {
            e.preventDefault();
            const prevSibling = gutter.previousElementSibling;
            const nextSibling = gutter.nextElementSibling;
            if (!prevSibling || !nextSibling) return;

            const onMouseMove = (moveEvent) => {
                const totalWidth = layoutEl.offsetWidth;
                const prevWidth = moveEvent.clientX - prevSibling.getBoundingClientRect().left;
                const nextWidth = nextSibling.getBoundingClientRect().right - moveEvent.clientX;

                // Batasi lebar minimal panel
                if (prevWidth < 150 || nextWidth < 150) return;

                const prevFraction = (prevWidth / totalWidth) * 100;
                const nextFraction = (nextWidth / totalWidth) * 100;
                
                // Dapatkan semua kolom grid
                const cols = layoutEl.style.gridTemplateColumns.split(' ');
                
                // Cari index kolom yang sesuai dengan panel yang diubah
                const prevIndex = Array.from(layoutEl.children).indexOf(prevSibling);
                const nextIndex = Array.from(layoutEl.children).indexOf(nextSibling);
                
                cols[prevIndex] = `${prevFraction}%`;
                cols[nextIndex] = `${nextFraction}%`;
                
                layoutEl.style.gridTemplateColumns = cols.join(' ');
            };

            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        };
    });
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

// =======================================================
//          SEKSI 5: FUNGSI RENDER UTAMA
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
// GANTI SELURUH FUNGSI INI
function renderSidebar() {
    const { currentUser, userRole } = appState;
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
             <button id="sidebar-toggle-btn" class="btn-icon sidebar-toggle-btn" title="Menu">
                <span class="material-symbols-outlined">menu</span>
             </button>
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
             <a href="#" class="nav-item" data-nav="signout" title="Logout">
                <span class="material-symbols-outlined">logout</span>
                <span class="nav-text">Logout</span>
            </a>
        </div>
    `;
}

function renderPageContent() {
    const { activePage } = appState;
    if (!activePage) return;
    document.body.className = document.body.className.replace(/page-\w+/g, '');
    document.body.classList.add(`page-${activePage}`);
    
    const pageContainer = $('#page-container');
    
    // --- LANGKAH KRITIS 1: Tampilkan Skeleton Loader Segera ---
    if (pageContainer) {
        pageContainer.innerHTML = _getSkeletonLoaderHTML(activePage);
        
        // --- LANGKAH KRITIS 2: Setup Placeholder Dinamis ---
        const randomLabel = _getRandomPlaceholder(activePage);
        const titleEl = pageContainer.querySelector('.skeleton-wrapper .skeleton-title');
        
        if(titleEl) {
            titleEl.classList.add('dynamic-loading-text');
            // Tambahkan timeout untuk menunda penampakan teks, agar animasi berjalan halus
            setTimeout(() => {
                titleEl.textContent = randomLabel;
                titleEl.classList.add('visible');
            }, 50); 
        }
    }
    // --------------------------------------------------------

    // Panggil fungsi render spesifik (yang akan mengganti konten)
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
//          SEKSI 6: RENDER HALAMAN SPESIFIK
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
            if (appState.activePage === 'tagihan') _renderTagihanList(); // <-- PERBAIKAN DI SINI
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

    // Ambil data terbaru
    const incomesSnapshot = await getDocs(query(incomesCol, orderBy('date', 'desc')));
    const expensesSnapshot = await getDocs(query(expensesCol, orderBy('date', 'desc')));
    appState.incomes = incomesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    appState.expenses = expensesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    await _fetchMasterData(['projects', 'operational_categories']);

    // Hitung metrik utama
    const totalIncome = appState.incomes.reduce((s, i) => s + i.amount, 0);
    const totalExpense = appState.expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = totalIncome - totalExpense;
    const unpaidBills = appState.bills.filter(b => b.status === 'unpaid').reduce((s, b) => s + (b.totalAmount - (b.paidAmount || 0)), 0);

    // Render layout baru
    container.innerHTML = `
        <div class="analytics-grid">
            ${_renderScorecard('Total Pemasukan', fmtIDR(totalIncome), 'positive')}
            ${_renderScorecard('Total Pengeluaran', fmtIDR(totalExpense), 'negative')}
            ${_renderScorecard('Laba Bersih', fmtIDR(netProfit), netProfit > 0 ? 'positive' : 'negative')}
            ${_renderScorecard('Tagihan Belum Lunas', fmtIDR(unpaidBills), 'warn')}
            
            <div class="card chart-card full-width">
                <h4>Tren Keuangan (Bulanan)</h4>
                <div class="chart-container">
                    <canvas id="main-trend-chart"></canvas>
                </div>
            </div>

            <div class="card chart-card">
                 <h4>Pengeluaran per Kategori</h4>
                <div class="chart-container">
                    <canvas id="expense-category-chart"></canvas>
                </div>
            </div>
            
            <div class="card chart-card">
                 <h4>Budget Proyek</h4>
                 <div id="budget-summary-content"></div>
            </div>
        </div>
    `;

    await _fetchMasterData(['projects']);
    _setActiveListeners(['bills', 'expenses', 'incomes']);
    _updateDashboardTotals();
    _renderBudgetSummary();
    _renderMainTrendChart();
    _renderExpenseCategoryChart();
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
async function handleEditItem(id, type) {
    let item = null;
    let title = 'Edit Data';

    // 1. Tentukan item sumber (Bill, Expense, Income, Loan)
    if (type === 'bill') {
        item = appState.bills.find(b => b.id === id);
        if (item && item.expenseId) {
            type = 'expense'; 
            item = appState.expenses.find(e => e.id === item.expenseId);
        } else if (item && item.type === 'gaji') {
            toast('info', 'Tagihan Gaji tidak dapat diedit langsung. Silakan batalkan rekap absensi jika perlu.');
            return;
        }
    } else if (type === 'expense') {
        item = appState.expenses.find(i => i.id === id);
    } else if (type === 'termin' || type === 'pinjaman' || type === 'fee_bill') {
        item = (appState.incomes.find(i => i.id === id) || appState.fundingSources.find(i => i.id === id) || appState.bills.find(b => b.id === id));
    }

    if (!item) {
        toast('error', 'Data tidak ditemukan untuk diedit.');
        return;
    }

    const date = item.date?.toDate ? _getJSDate(item.date).toISOString().slice(0, 10) : item.date || new Date().toISOString().slice(0, 10);
    const itemData = { ...item, date };

    // 2. Pilih markup form berdasarkan tipe
    let formHTML;

    // A. FAKTUR MATERIAL
    if (item.type === 'material' || item.formType === 'faktur' || item.formType === 'surat_jalan') {
        formHTML = _getEditFormFakturMaterialHTML(itemData);
        title = 'Edit Faktur Material';
    } 
    // B. PENGELUARAN OPERASIONAL/LAINNYA
    else if (item.type === 'operasional' || item.type === 'lainnya') {
        let categoryOptions = [], masterType = '', categoryLabel = '';
        if (item.type === 'operasional') {
            categoryOptions = appState.operationalCategories.map(c => ({ value: c.id, text: c.categoryName }));
            masterType = 'op-cats';
            categoryLabel = 'Kategori Operasional';
        } else if (item.type === 'lainnya') {
            categoryOptions = appState.otherCategories.map(c => ({ value: c.id, text: c.categoryName }));
            masterType = 'other-cats';
            categoryLabel = 'Kategori Lainnya';
        }
        
        formHTML = `
            <form id="edit-item-form" data-id="${id}" data-type="expense">
                 <div class="form-group"><label>Jumlah</label><input type="text" name="amount" inputmode="numeric" value="${fmtIDR(item.amount)}" required></div>
                 <div class="form-group"><label>Deskripsi</label><input type="text" name="description" value="${item.description}" required></div>
                 ${createMasterDataSelect('categoryId', categoryLabel, categoryOptions, item.categoryId, masterType)}
                 <div class="form-group"><label>Tanggal</label><input type="date" name="date" value="${date}" required></div>
                 <button type="submit" class="btn btn-primary">Update Pengeluaran</button>
            </form>
        `;
        title = 'Edit Pengeluaran Operasional/Lainnya';
    } 
    // C. INCOMES & LOANS (Termin/Pinjaman) - Logika sisanya
    else if (type === 'termin' || type === 'pinjaman' || type === 'fee_bill') {
        // [Logic for Termin/Pinjaman/Fee Bill edit forms]
        // ... (Asumsi form markup untuk Termin/Pinjaman/Fee Bill sudah Anda definisikan)
        formHTML = `
            <form id="edit-item-form" data-id="${id}" data-type="${type}">
                <button type="submit" class="btn btn-primary">Update</button>
            </form>
        `;
        title = `Edit ${type.charAt(0).toUpperCase() + type.slice(1)}`;
    } else {
        toast('error', 'Tipe data tidak didukung untuk edit.');
        return;
    }

    // 3. Render Modal
    const modalEl = createModal('editItem', { title: title, content: formHTML });

    if (modalEl) {
        _initCustomSelects(modalEl);
        modalEl.querySelectorAll('input[inputmode="numeric"]').forEach(input => input.addEventListener('input', _formatNumberInput));
        const formEl = $('#edit-item-form', modalEl);
        if (formEl) {
            formEl.addEventListener('submit', async (e) => {
                e.preventDefault(); // <<< KRITIS: MENCEGAH BLINK
                const btn = e.target.querySelector('button[type="submit"]');
                btn.disabled = true;
                btn.textContent = 'Menyimpan...';

                try {
                    // Logika submit edit Faktur/Pengeluaran harus diletakkan di sini
                    const payload = _buildApiPayload(formEl);
                    const docRef = doc(db, 'teams', TEAM_ID, 'expenses', formEl.dataset.id);
                    await updateDoc(docRef, payload);
                    
                    toast('success', 'Perubahan berhasil disimpan.');
                    closeModal(modalEl);
                    await loadAllLocalDataToState(); // Refresh data
                    renderTagihanPage(); // Refresh halaman
                    
                } catch (error) {
                    toast('error', `Gagal menyimpan: ${error.message}`);
                } finally {
                    btn.disabled = false;
                    btn.textContent = 'Simpan Perubahan Faktur'; // Atau label default
                }
            });
        }
        // 4. Multi-Item/Faktur Logic (Post-Render)
        if (item.type === 'material' || item.formType === 'faktur' || item.formType === 'surat_jalan') {
            const formEl = $('#edit-item-form', modalEl);
            const itemsContainer = $('#invoice-items-container', formEl);

            if (formEl && itemsContainer) {
                itemsContainer.innerHTML = ''; // Hapus placeholder

                (item.items || []).forEach(row => {
                    // PENTING: Kirim item data lengkap agar row terisi
                    _addInvoiceItemRow(formEl, row); 
                });
                
                if ((item.items || []).length === 0) _addInvoiceItemRow(formEl); // Tambah 1 baris kosong

                _initAutocomplete(formEl);
                _updateInvoiceTotal(formEl);

                $('#add-invoice-item-btn', formEl)?.addEventListener('click', () => {
                    _addInvoiceItemRow(formEl);
                    _initAutocomplete(formEl);
                });
            }
        }
    }
}
function _getEditFormFakturMaterialHTML(itemData) {
    const item = itemData; // Item expense lengkap
    const date = item.date; 
    
    const supplierOptions = appState.suppliers
        .filter(s => s.category === 'Material')
        .map(s => ({
            value: s.id,
            text: s.supplierName
        }));
    const projectOptions = appState.projects.map(p => ({
        value: p.id,
        text: p.projectName
    }));
    
    // Markup ini hanya menyediakan kerangka. Item akan diisi oleh handleEditItem
    return `
    <form id="edit-item-form" data-id="${item.id}" data-type="expense">
        ${createMasterDataSelect('project-id', 'Proyek', projectOptions, item.projectId, 'projects')}
        <div class="form-group">
            <label>No. Faktur/Deskripsi</label>
            <input type="text" name="description" value="${item.description}" required>
        </div>
        ${createMasterDataSelect('supplier-id', 'Supplier', supplierOptions, item.supplierId, 'suppliers')}
        <div class="form-group">
            <label>Tanggal Faktur</label>
            <input type="date" name="date" value="${date}" required>
        </div>
        
        <div class="section-header-flex" id="rincian-header">
            <h5 class="invoice-section-title">Rincian Barang</h5>
            <button type="button" class="btn btn-secondary btn-sm" data-action="view-invoice-items" data-id="${item.id}" title="Lihat Rincian Faktur">
                <span class="material-symbols-outlined">list_alt</span> Rincian
            </button>
        </div>
        
        <div id="invoice-items-container"></div>
        
        <div class="add-item-action">
            <button type="button" id="add-invoice-item-btn" class="btn-icon" title="Tambah Barang">
                <span class="material-symbols-outlined">add_circle</span>
            </button>
        </div>
        
        <div class="invoice-total">
            <span>Total Faktur:</span>
            <strong id="invoice-total-amount">${fmtIDR(item.amount)}</strong>
        </div>
        
        <button type="submit" class="btn btn-primary">Simpan Perubahan Faktur</button>
    </form>
    `;
}

function handleViewInvoiceItems(expenseId) {
    const expense = appState.expenses.find(e => e.id === expenseId);
    if (!expense || !expense.items || expense.items.length === 0) {
        toast('info', 'Tidak ada rincian barang untuk faktur ini.');
        return;
    }

    const itemsHTML = expense.items.map(item => {
        const material = appState.materials.find(m => m.id === item.materialId);
        const itemName = item.name || material?.materialName || 'Barang Dihapus';
        const itemUnit = material?.unit || 'N/A';
        const total = item.price * item.qty;

        return `
            <div class="invoice-detail-item">
                <div class="item-main-info">
                    <span class="item-name">${itemName}</span>
                    <span class="item-total">${fmtIDR(total)}</span>
                </div>
                <div class="item-sub-info">
                    <span>${item.qty} ${itemUnit} x ${fmtIDR(item.price)}</span>
                </div>
            </div>`;
    }).join('');

    createModal('invoiceItemsDetail', {
        title: 'Rincian Barang',
        content: `
            <div class="invoice-detail-list">${itemsHTML}</div>
            <div class="invoice-detail-summary">
                <span>Total Faktur</span>
                <strong>${fmtIDR(expense.amount)}</strong>
            </div>
        `
    });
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
                const payload = _buildApiPayload(form);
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
// GANTI SELURUH FUNGSI INI
async function renderJurnalPage() {
    _cleanupListeners();
    const container = $('.page-container');
    
    // Reset state halaman Jurnal
    appState.selectionMode = { active: false, selectedIds: new Set(), pageContext: 'jurnal' };
    appState.splitView = null;

    // Set default tanggal: awal dan akhir bulan ini
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    appState.jurnalFilter.startDate = firstDay.toISOString().split('T')[0];
    appState.jurnalFilter.endDate = lastDay.toISOString().split('T')[0];
    
    container.innerHTML = `
        <div class="data-hub-layout" id="jurnal-hub">
            <aside class="data-hub-sidebar" id="jurnal-filter-sidebar"></aside>
            <main class="data-hub-main">
                <div class="data-hub-toolbar" id="main-toolbar">
                    <div class="search">
                        <span class="material-symbols-outlined">search</span>
                        <input type="text" id="jurnal-search" placeholder="Cari nama pekerja...">
                    </div>
                    <button class="btn-icon" id="details-pane-toggle" title="Tampilkan Detail">
                        <span class="material-symbols-outlined">info</span>
                    </button>
                </div>
                <div class="contextual-toolbar" id="contextual-toolbar">
                    <span id="selection-info-text" class="selection-info-text"></span>
                    <div style="flex-grow: 1;"></div>
                    <button class="btn btn-primary btn-sm" data-action="pay-salaries" title="Bayar Gaji Terpilih"><span class="material-symbols-outlined">payments</span>Bayar Gaji</button>
                    <button class="btn-icon" data-action="delete-attendance" title="Hapus"><span class="material-symbols-outlined">delete</span></button>
                </div>
                <div class="data-hub-content" id="jurnal-list-container">
                    <div class="loader-container"><div class="spinner"></div></div>
                </div>
            </main>
            <aside class="data-hub-details-pane" id="details-pane"></aside>
        </div>
    `;

    // Ambil semua data yang dibutuhkan
    await _fetchMasterData(['workers', 'projects', 'professions']);
    const attendanceSnapshot = await getDocs(query(attendanceRecordsCol, orderBy('date', 'desc')));
    appState.attendanceRecords = attendanceSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    renderDataHubLayout({
        pageContext: 'jurnal',
        renderSidebar: _renderJurnalFilterSidebar,
        renderContent: _renderJurnalList,
        initListeners: _initJurnalHubListeners
    });
    _renderJurnalFilterSidebar();
    _renderJurnalList();
    _initJurnalHubListeners();
}

// --- [BARU] FUNGSI HELPER UNTUK HALAMAN JURNAL (DATA HUB) ---

function _renderJurnalFilterSidebar() {
    const sidebar = $('#jurnal-filter-sidebar');
    if (!sidebar) return;

    const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    const workerOptions = appState.workers.map(w => `<option value="${w.id}">${w.name}</option>`).join('');

    sidebar.innerHTML = `
        <button class="btn btn-primary new-bill-btn" data-action="new-attendance">
            <span class="material-symbols-outlined">edit_calendar</span> Input Absensi Manual
        </button>
        <div class="filter-group">
            <h5 class="filter-group-title">Status Pembayaran</h5>
            <ul class="filter-list">
                <li class="filter-item active" data-filter-type="paymentStatus" data-filter-value="unpaid"><span class="material-symbols-outlined">pending_actions</span>Belum Lunas</li>
                <li class="filter-item" data-filter-type="paymentStatus" data-filter-value="paid"><span class="material-symbols-outlined">task_alt</span>Lunas</li>
            </ul>
        </div>
        <div class="filter-group">
            <h5 class="filter-group-title">Filter</h5>
            <div class="form-group">
                <label>Proyek</label>
                <select id="jurnal-filter-project" data-filter-type="projectId">
                    <option value="all">Semua Proyek</option>
                    ${projectOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Pekerja</label>
                <select id="jurnal-filter-worker" data-filter-type="workerId">
                    <option value="all">Semua Pekerja</option>
                    ${workerOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Dari Tanggal</label>
                <input type="date" id="jurnal-filter-start-date" data-filter-type="startDate" value="${appState.jurnalFilter.startDate}">
            </div>
            <div class="form-group">
                <label>Sampai Tanggal</label>
                <input type="date" id="jurnal-filter-end-date" data-filter-type="endDate" value="${appState.jurnalFilter.endDate}">
            </div>
        </div>
    `;
}

function _renderJurnalList() {
    const container = $('#jurnal-list-container');
    if (!container) return;

    const { paymentStatus, projectId, workerId, startDate, endDate, searchTerm, sortBy, sortDirection } = appState.jurnalFilter;

    let filteredRecords = [...appState.attendanceRecords];

    // Terapkan semua filter
    if (paymentStatus) filteredRecords = filteredRecords.filter(r => r.paymentStatus === paymentStatus);
    if (projectId !== 'all') filteredRecords = filteredRecords.filter(r => r.projectId === projectId);
    if (workerId !== 'all') filteredRecords = filteredRecords.filter(r => r.workerId === workerId);
    if (startDate) filteredRecords = filteredRecords.filter(r => _getJSDate(r.date || r.createdAt) >= new Date(startDate));
    if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); // Inklusif hingga akhir hari
        filteredRecords = filteredRecords.filter(r => _getJSDate(r.date || r.createdAt) <= end);
    }
    if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredRecords = filteredRecords.filter(r => {
            const worker = appState.workers.find(w => w.id === r.workerId);
            return worker && worker.name.toLowerCase().includes(term);
        });
    }

    // Terapkan sorting
    filteredRecords.sort((a, b) => {
        const valA = _getJSDate(a.date || a.createdAt).getTime();
        const valB = _getJSDate(b.date || b.createdAt).getTime();
        return sortDirection === 'asc' ? valA - valB : valB - valA;
    });

    if (filteredRecords.length === 0) {
        container.innerHTML = _getEmptyStateHTML({ icon: 'calendar_month', title: 'Tidak Ada Catatan', desc: 'Tidak ada data absensi yang cocok dengan filter Anda.' });
        return;
    }
    
    const rowsHTML = filteredRecords.map(rec => {
        const worker = appState.workers.find(w => w.id === rec.workerId);
        const project = appState.projects.find(p => p.id === rec.projectId);
        if (!worker) return '';

        const pay = rec.status === 'half-day' ? (rec.pay / 2) : (rec.pay || 0);
        const isSelected = appState.selectionMode.selectedIds.has(rec.id);

        return `
            <tr data-id="${rec.id}" class="${isSelected ? 'selected' : ''}">
                <td>
                    <div class="item-title">${worker.name}</div>
                    <div class="item-subtitle">${project?.name || 'N/A'}</div>
                </td>
                <td>${_formatDate(rec.date || rec.createdAt)}</td>
                <td><span class="status-badge ${rec.status === 'present' ? 'status-hadir' : 'status-setengah'}">${rec.status}</span></td>
                <td><span class="status-badge ${rec.paymentStatus}">${rec.paymentStatus}</span></td>
                <td class="amount-cell">${fmtIDR(pay)}</td>
            </tr>
        `;
    }).join('');

    container.innerHTML = `
        <table class="data-hub-table">
            <thead>
                <tr>
                    <th data-sort="workerName">Pekerja</th>
                    <th data-sort="date">Tanggal</th>
                    <th data-sort="status">Status Hadir</th>
                    <th data-sort="paymentStatus">Status Bayar</th>
                    <th data-sort="pay" class="amount-cell">Gaji</th>
                </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
        </table>
    `;
}

function _renderJurnalDetailsPane(recordId) {
    const pane = $('#details-pane');
    const layout = $('#jurnal-hub');
    if (!pane || !layout) return;

    if (!recordId) {
        layout.classList.remove('details-pane-visible');
        pane.innerHTML = '';
        appState.splitView = null;
        return;
    }

    layout.classList.add('details-pane-visible');
    const record = appState.attendanceRecords.find(r => r.id === recordId);
    if (!record) return;

    const worker = appState.workers.find(w => w.id === record.workerId);
    const project = appState.projects.find(p => p.id === record.projectId);
    const pay = record.status === 'half-day' ? (record.pay / 2) : (record.pay || 0);
    appState.splitView = recordId;

    pane.innerHTML = `
        <div class="details-pane-header">
            <span class="material-symbols-outlined">person_check</span>
            <span class="item-title" style="flex-grow:1;">Detail Absensi</span>
            <button class="btn-icon" data-action="close-pane"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div class="details-pane-body">
            <h4 style="margin-top:0;">${worker.name}</h4>
             <div class="detail-list">
                <div class="detail-list-item"><dt>Proyek</dt><dd>${project?.name || 'N/A'}</dd></div>
                <div class="detail-list-item"><dt>Tanggal</dt><dd>${_formatDate(record.date || record.createdAt)}</dd></div>
                <div class="detail-list-item"><dt>Status Hadir</dt><dd>${record.status}</dd></div>
                <div class="detail-list-item"><dt>Gaji Hari Ini</dt><dd><strong>${fmtIDR(pay)}</strong></dd></div>
                <div class="detail-list-item"><dt>Status Bayar</dt><dd>${record.paymentStatus}</dd></div>
            </div>
        </div>
    `;
}

function _initJurnalHubListeners() {
    const hub = $('#jurnal-hub');
    if (!hub) return;

    hub.addEventListener('click', e => {
        const tableRow = e.target.closest('tbody tr[data-id]');
        const actionBtn = e.target.closest('[data-action]');
        
        if (tableRow) {
            _updateSelection(tableRow.dataset.id, e.ctrlKey || e.metaKey);
            _renderJurnalDetailsPane(appState.selectionMode.selectedIds.size === 1 ? tableRow.dataset.id : null);
        } else if (actionBtn) {
            const action = actionBtn.dataset.action;
            if (action === 'close-pane') { _renderJurnalDetailsPane(null); }
            else if (action === 'new-attendance') { handleNavigation('absensi'); }
            else if (action === 'pay-salaries') { handlePaySalaries(); }
        }
    });

    // Listener untuk semua filter di sidebar
    const sidebar = $('#jurnal-filter-sidebar');
    sidebar.addEventListener('change', e => {
        const target = e.target;
        if (target.matches('select, input[type="date"]')) {
            const filterType = target.dataset.filterType;
            appState.jurnalFilter[filterType] = target.value;
            _renderJurnalList();
        }
    });

    sidebar.addEventListener('click', e => {
        const filterItem = e.target.closest('.filter-item');
        if (filterItem) {
            $$('#jurnal-filter-sidebar .filter-item').forEach(el => el.classList.remove('active'));
            filterItem.classList.add('active');
            appState.jurnalFilter.paymentStatus = filterItem.dataset.filterValue;
            _renderJurnalList();
        }
    });

    $('#details-pane-toggle').addEventListener('click', () => {
        const firstSelected = appState.selectionMode.selectedIds.values().next().value;
        if(firstSelected) {
            hub.classList.contains('details-pane-visible') ? _renderJurnalDetailsPane(null) : _renderJurnalDetailsPane(firstSelected);
        } else {
            toast('info', 'Pilih satu catatan untuk melihat detail.');
        }
    });

    $('#jurnal-search').addEventListener('input', e => {
        appState.jurnalFilter.searchTerm = e.target.value;
        _renderJurnalList();
    });
}

async function handlePaySalaries() {
    const selectedIds = Array.from(appState.selectionMode.selectedIds);
    if (selectedIds.length === 0) {
        toast('warn', 'Pilih catatan absensi yang ingin dibayar.');
        return;
    }

    const recordsToPay = selectedIds.map(id => appState.attendanceRecords.find(r => r.id === id)).filter(r => r && r.paymentStatus === 'unpaid');
    
    if (recordsToPay.length === 0) {
        toast('info', 'Semua catatan yang dipilih sudah lunas.');
        return;
    }

    const totalAmount = recordsToPay.reduce((sum, rec) => {
        const pay = rec.status === 'half-day' ? (rec.pay / 2) : (rec.pay || 0);
        return sum + pay;
    }, 0);

    confirmAction('Konfirmasi Pembayaran Gaji', `Anda akan membayar ${recordsToPay.length} catatan gaji dengan total ${fmtIDR(totalAmount)}. Lanjutkan?`, async () => {
        toast('info', 'Memproses pembayaran...');
        const batch = writeBatch(db);
        recordsToPay.forEach(rec => {
            const docRef = doc(attendanceRecordsCol, rec.id);
            batch.update(docRef, { paymentStatus: 'paid', updatedAt: serverTimestamp() });
        });
        
        try {
            await batch.commit();
            toast('success', 'Gaji berhasil dibayarkan.');
            // Refresh data lokal
            recordsToPay.forEach(rec => { rec.paymentStatus = 'paid'; });
            _renderJurnalList();
            _updateSelectionUI(); // Kosongkan seleksi
        } catch (error) {
            toast('error', `Gagal memproses: ${error.message}`);
        }
    });
}

// GANTI FUNGSI INI
function _showJurnalDetailModal(record) {
    const worker = appState.workers.find(w => w.id === record.workerId);
    const project = appState.projects.find(p => p.id === record.projectId);
    if (!worker) return;

    let pay = 0, statusText = 'Absen', statusClass = 'status-absen';
    if (record.isManual) {
        if (record.status === 'present') { pay = record.pay; statusText = 'Hadir'; statusClass = 'status-hadir'; } 
        else if (record.status === 'half-day') { pay = record.pay / 2; statusText = '1/2 Hari'; statusClass = 'status-setengah'; }
    } else if (record.checkOut) {
        pay = worker.projectWages?.[record.projectId] || 0;
        statusText = `Hadir (${_formatTime(record.checkIn)} - ${_formatTime(record.checkOut)})`;
        statusClass = 'status-hadir';
    } else if (record.checkIn) {
        statusText = `Masuk (${_formatTime(record.checkIn)})`;
        statusClass = 'status-hadir';
    }

    const modalContent = `
        <div class="jurnal-detail-header">
            <div id="jurnal-detail-summary">
                 <h4 class="summary-title">${worker.name} - ${_formatDate(record.date || record.createdAt)}</h4>
                 <strong class="summary-total">${fmtIDR(pay)}</strong>
            </div>
        </div>
        <div class="jurnal-pekerja-list">
             <div class="jurnal-pekerja-item">
                <div class="jurnal-pekerja-info">
                    <strong>Status</strong>
                </div>
                <div class="jurnal-pekerja-status">
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>
            </div>
            <div class="jurnal-pekerja-item">
                <div class="jurnal-pekerja-info">
                    <strong>Proyek</strong>
                </div>
                <div class="jurnal-pekerja-status">
                    <span>${project?.name || 'N/A'}</span>
                </div>
            </div>
        </div>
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
// =======================================================
// [ROMBAKAN TOTAL] - Halaman Tagihan (Data Hub)
// =======================================================

// MODIFIKASI FUNGSI renderTagihanPage (Sekitar Baris 716)

async function renderTagihanPage() {
    _cleanupListeners();
    const container = $('.page-container');
    
    appState.selectionMode = { active: false, selectedIds: new Set(), pageContext: 'tagihan' };
    appState.splitView = null; 
    appState.billsFilter = {
        status: 'unpaid',
        sourceId: null, 
        searchTerm: '',
        sortBy: 'dueDate',
        sortDirection: 'asc'
    };
    
    const masterDataNeeded = [];
    if (appState.projects.length === 0) masterDataNeeded.push('projects', 'suppliers', 'staff', 'expenses');
    
    if (masterDataNeeded.length > 0) {
        await _fetchMasterData(masterDataNeeded);
    }
    // ---------------------------------

    // Fetch Bills (ini biasanya harus selalu di-fetch atau di-listen)
    const billsSnapshot = await getDocs(query(billsCol, orderBy('dueDate', 'asc')));
    appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    container.innerHTML = `
        <div class="data-hub-layout" id="tagihan-hub">
            <div class="mobile-backdrop" data-action="close-overlays"></div>
            <aside class="data-hub-sidebar" id="tagihan-filter-sidebar"></aside>
            <main class="data-hub-main">
                <div class="data-hub-toolbar" id="main-toolbar">
                    <button class="btn-icon btn-toggle-filter" data-action="toggle-filter-sidebar">
                        <span class="material-symbols-outlined">filter_list</span>
                    </button>
                    <div class="search">
                        <span class="material-symbols-outlined">search</span>
                        <input type="text" id="bill-search" placeholder="Cari deskripsi...">
                    </div>
                    <button class="btn-icon" id="details-pane-toggle" title="Tampilkan Detail">
                        <span class="material-symbols-outlined">info</span>
                    </button>
                </div>
                </main>
            <aside class="data-hub-details-pane" id="details-pane"></aside>
        </div>
    `;
// GANTI FUNGSI INI
async function renderTagihanPage() {
    // Muat data yang dibutuhkan oleh halaman ini
    await _fetchMasterData(['projects', 'suppliers', 'staff', 'expenses', 'operationalCategories', 'otherCategories']);
    const billsSnapshot = await getDocs(query(billsCol, orderBy('dueDate', 'asc')));
    appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    // Panggil layout utama dengan konfigurasi untuk Tagihan
    renderDataHubLayout({
        pageContext: 'tagihan',
        renderSidebar: _renderTagihanFilterSidebar,
        renderContent: _renderTagihanList,
        initListeners: _initTagihanHubListeners
    });
}
    _renderTagihanFilterSidebar();
    _renderTagihanList(); // Render daftar tagihan
    _initTagihanHubListeners();
}

// --- [BARU] FUNGSI HELPER UNTUK HALAMAN TAGIHAN (DATA HUB) ---

function _renderTagihanFilterSidebar() {
    const sidebar = $('#tagihan-filter-sidebar');
    if (!sidebar) return;

    const allCategories = [
        ...appState.operationalCategories.map(c => ({...c, type: 'Operasional'})),
        ...appState.otherCategories.map(c => ({...c, type: 'Lainnya'}))
    ];
    
    const categoryOptions = allCategories.map(c => `
        <li class="filter-item" data-filter-type="categoryId" data-filter-value="${c.id}">
            <span class="material-symbols-outlined">category</span>${c.categoryName}
        </li>`).join('');

    const supplierOptions = appState.suppliers.map(s => `
        <li class="filter-item" data-filter-type="sourceId" data-filter-value="${s.id}">
            <span class="material-symbols-outlined">storefront</span>${s.name}
        </li>`).join('');

    const staffOptions = appState.staff.filter(s => s.paymentType === 'fee').map(s => `
        <li class="filter-item" data-filter-type="sourceId" data-filter-value="${s.id}">
            <span class="material-symbols-outlined">person</span>${s.name}
        </li>`).join('');

        sidebar.innerHTML = `
        <button class="btn btn-primary new-bill-btn" data-action="new-bill">
            <span class="material-symbols-outlined">add</span> Tambah Tagihan
        </button>
        <div class="filter-group">
            <h5 class="filter-group-title">Status</h5>
            <ul class="filter-list">
                <li class="filter-item active" data-filter-type="status" data-filter-value="unpaid"><span class="material-symbols-outlined">hourglass_top</span>Belum Lunas</li>
                </ul>
        </div>
        
        <div class="filter-group">
            <h5 class="filter-group-title">Kategori Pengeluaran</h5>
            <ul class="filter-list">
                 <li class="filter-item" data-filter-type="categoryId" data-filter-value="all"><span class="material-symbols-outlined">list</span>Semua Kategori</li>
                ${categoryOptions}
            </ul>
        </div>
        
        <div class="filter-group">
            <h5 class="filter-group-title">Supplier</h5>
            <ul class="filter-list">${supplierOptions}</ul>
        </div>
        <div class="filter-group">
            <h5 class="filter-group-title">Staf (Fee)</h5>
            <ul class="filter-list">${staffOptions}</ul>
        </div>
    `;
}

function _renderTagihanList() {
    const container = $('#tagihan-list-container');
    if (!container) return;

    const { status, sourceId, searchTerm, sortBy, sortDirection } = appState.billsFilter;
    let filteredBills = [...appState.bills];

    // --- LOGIKA FILTERING ---
    if (status !== 'all') {
        if (status === 'overdue') {
            const now = new Date();
            now.setHours(0,0,0,0);
            filteredBills = filteredBills.filter(b => b.status === 'unpaid' && _getJSDate(b.dueDate) < now);
        } else {
            filteredBills = filteredBills.filter(b => b.status === status);
        }
    }
    if (sourceId) {
        // Asumsi: Filter berdasarkan ID Supplier, Staff, atau Kreditur
        filteredBills = filteredBills.filter(b => b.supplierId === sourceId || b.staffId === sourceId || b.creditorId === sourceId);
    }
    if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredBills = filteredBills.filter(b => b.description.toLowerCase().includes(term));
    }

    // --- LOGIKA SORTING BARU ---
    filteredBills.sort((a, b) => {
        let valA, valB;
        
        // 1. Dapatkan nilai berdasarkan kunci sorting
        if (sortBy === 'description') {
            valA = a.description.toLowerCase();
            valB = b.description.toLowerCase();
            return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
            
        } else if (sortBy === 'dueDate') { 
            valA = _getJSDate(a.dueDate).getTime(); 
            valB = _getJSDate(b.dueDate).getTime();
            
        } else if (sortBy === 'amount') { 
            valA = a.totalAmount - (a.paidAmount || 0);
            valB = b.totalAmount - (b.paidAmount || 0);
        } else {
            // Default sorting jika sortBy tidak terdefinisi
            valA = _getJSDate(a.dueDate).getTime(); 
            valB = _getJSDate(b.dueDate).getTime();
        }
        
        // 2. Terapkan arah sorting untuk nilai numerik/tanggal
        if (typeof valA === 'number') {
            return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
    });

    if (filteredBills.length === 0) {
        container.innerHTML = _getEmptyStateHTML({ icon: 'receipt_long', title: 'Tidak Ada Tagihan', desc: 'Tidak ada tagihan yang cocok dengan filter Anda.' });
        return;
    }

    // --- LOGIKA IKON SORTING ---
    const getSortIcon = (key) => {
        if (sortBy !== key) return 'unfold_more';
        return sortDirection === 'asc' ? 'arrow_upward' : 'arrow_downward';
    };
    
    // Simpan ID item yang terlihat untuk digunakan oleh toolbar kontekstual
    container.dataset.visibleItemIds = JSON.stringify(filteredBills.map(b => b.id));

    const rowsHTML = filteredBills.map(bill => {
        const remaining = bill.totalAmount - (bill.paidAmount || 0);
        const { sourceName } = _getBillSourceInfo(bill);
        const isSelected = appState.selectionMode.selectedIds.has(bill.id);
        const isOverdue = bill.status === 'unpaid' && _getJSDate(bill.dueDate) < new Date();
        let statusClass = bill.status === 'paid' ? 'lunas' : (isOverdue ? 'jatuh-tempo' : 'belum-lunas');

        return `
            <tr data-id="${bill.id}" class="${isSelected ? 'selected' : ''}">
                <td class="td-checkbox" data-label="Pilih">
                    <input type="checkbox" class="row-checkbox" ...>
                </td>
                <td class="td-description" data-label="Deskripsi">
                    <div class="item-title">${bill.description}</div>
                    <div class="item-subtitle">${sourceName}</div>
                </td>
                <td data-label="Jatuh Tempo">${_formatDate(bill.dueDate)}</td>
                <td data-label="Status"><span class="status-badge ...">${bill.status}</span></td>
                <td class="amount-cell" data-label="Sisa">${bill.status === 'paid' ? '-' : fmtIDR(remaining)}</td>
            </tr>
        `;
    }).join('');

    container.innerHTML = `
        <table class="data-hub-table">
            <thead>
                <tr>
                    <th class="th-checkbox"></th> 
                    <th data-sort="description" class="th-description">Deskripsi <span class="material-symbols-outlined">${getSortIcon('description')}</span></th>
                    <th data-sort="dueDate">Jatuh Tempo <span class="material-symbols-outlined">${getSortIcon('dueDate')}</span></th>
                    <th data-sort="status">Status</th>
                    <th data-sort="amount" class="amount-cell">Sisa <span class="material-symbols-outlined">${getSortIcon('amount')}</span></th>
                </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
        </table>
    `;
    
    _updateSelectionUI();
    container.dataset.visibleItemIds = JSON.stringify(filteredBills.map(b => b.id));
}

function _renderTagihanDetailsPane(billId) {
    const pane = $('#details-pane');
    const layout = $('#tagihan-hub');
    if (!pane || !layout) return;

    if (!billId) {
        layout.classList.remove('details-pane-visible');
        pane.innerHTML = '';
        appState.splitView = null;
        return;
    }

    layout.classList.add('details-pane-visible');
    pane.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
    
    const bill = appState.bills.find(b => b.id === billId);
    if (!bill) {
        pane.innerHTML = '<p>Tagihan tidak ditemukan.</p>';
        return;
    }
    appState.splitView = billId;

    pane.innerHTML = `
        <div class="details-pane-header">
            <span class="material-symbols-outlined">receipt_long</span>
            <span class="item-title" style="flex-grow:1;">Detail Tagihan</span>
            <button class="btn-icon" data-action="edit-bill" data-id="${billId}" title="Edit Tagihan">
                <span class="material-symbols-outlined">edit</span>
            </button>
            <button class="btn-icon" data-action="close-pane"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div class="details-pane-body">
             <div class="details-pane-tabs">
                <div class="details-pane-tab active" data-tab="details">Detail</div>
                <div class="details-pane-tab" data-tab="attachments">Lampiran</div>
            </div>
            <div class="details-pane-content" id="details-pane-content-area"></div>
        </div>
    `;
    _renderDetailsPaneTab(bill, 'details');
}

async function _renderDetailsPaneTab(bill, tabName) {
    const contentArea = $('#details-pane-content-area');
    if (!contentArea) return;

    if (tabName === 'details') {
        const remaining = bill.totalAmount - (bill.paidAmount || 0);
        const { sourceName } = _getBillSourceInfo(bill);
        contentArea.innerHTML = `
            <h4 style="margin-top:0;">${bill.description}</h4>
            <div class="detail-list">
                <div class="detail-list-item"><dt>Sisa Tagihan</dt><dd><strong>${fmtIDR(remaining)}</strong></dd></div>
                <div class="detail-list-item"><dt>Total</dt><dd>${fmtIDR(bill.totalAmount)}</dd></div>
                <div class="detail-list-item"><dt>Terbayar</dt><dd>${fmtIDR(bill.paidAmount || 0)}</dd></div>
                <div class="detail-list-item"><dt>Jatuh Tempo</dt><dd>${_formatDate(bill.dueDate)}</dd></div>
                <div class="detail-list-item"><dt>Sumber</dt><dd>${sourceName}</dd></div>
            </div>`;
    } else if (tabName === 'attachments') {
        contentArea.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;
        const attachmentsCol = collection(db, 'teams', TEAM_ID, 'bills', bill.id, 'attachments');
        const attachmentsSnapshot = await getDocs(attachmentsCol);
        const attachments = attachmentsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));

        const attachmentsHTML = attachments.map(att => `
            <div class="attachment-item">
                <span class="material-symbols-outlined">description</span>
                <a href="${att.fileURL}" target="_blank" class="attachment-name">${att.fileName}</a>
                <button class="btn-icon btn-icon-sm" data-action="delete-attachment" data-attachment-id="${att.id}" data-storage-path="${att.storagePath}">
                    <span class="material-symbols-outlined">delete</span>
                </button>
            </div>
        `).join('');

        contentArea.innerHTML = `
            <div class="attachment-list">${attachmentsHTML || '<p class="text-secondary">Belum ada lampiran.</p>'}</div>
            <div class="form-group" style="margin-top: 1rem;">
                <label for="attachment-upload-input">Tambah Lampiran Baru</label>
                <input type="file" id="attachment-upload-input" data-bill-id="${bill.id}">
            </div>
        `;
    }
}

function _initTagihanHubListeners() {
    const hub = $('#tagihan-hub');
    const sidebar = $('#tagihan-filter-sidebar');
    if (!hub || !sidebar) return;

    let lastClickedId = null; // Melacak ID yang terakhir diklik untuk Shift+Selection

    // --- LISTENER 1: KEYBOARD SHORTCUTS (Ctrl+A, Ctrl+C, Delete) ---
    document.addEventListener('keydown', e => {
        if (appState.activePage !== 'tagihan') return;
        
        // Hanya aktifkan jika tidak sedang mengetik di input field
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        const selectedIds = Array.from(appState.selectionMode.selectedIds);
        
        // 1. Ctrl+A / Cmd+A: Select All
        if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
            e.preventDefault();
            const visibleIds = _getAllVisibleItemIds();
            appState.selectionMode.selectedIds = new Set(visibleIds);
            _updateSelectionUI();
            _renderTagihanDetailsPane(null);
            toast('info', `Memilih ${visibleIds.length} tagihan.`);
            return;
        }

        // 2. Ctrl+C / Cmd+C: Copy Deskripsi Tagihan (Hanya satu item)
        if ((e.ctrlKey || e.metaKey) && e.key === 'c' && selectedIds.length === 1) {
            e.preventDefault();
            const bill = appState.bills.find(b => b.id === selectedIds[0]);
            if (bill) {
                navigator.clipboard.writeText(bill.description);
                toast('success', 'Deskripsi tagihan disalin ke clipboard.');
                return;
            }
        }
        
        // 3. Delete: Hapus Item Terpilih
        if (e.key === 'Delete' && selectedIds.length > 0) {
            e.preventDefault();
            handleDeleteBill(selectedIds);
            return;
        }
    });

    // --- LISTENER 2: KLIK UTAMA DI HUB (Tabel, Toolbar) ---
    hub.addEventListener('click', e => {
        const target = e.target;
        const tableRow = target.closest('tbody tr[data-id]');
        const actionBtn = target.closest('[data-action]'); // Untuk toolbar/pane
        
        // --- A. HANDLE CHECKBOX KLIK ---
        if (target.matches('.row-checkbox')) {
            const billId = target.dataset.id;
            _updateSelection(billId, true);
            lastClickedId = billId;
            // Update detail pane hanya jika seleksi menjadi tunggal
            _renderTagihanDetailsPane(appState.selectionMode.selectedIds.size === 1 ? billId : null);
            _renderTagihanList();
            return;
        }
        
        // --- B. HANDLE ROW KLIK (Selection & Detail) ---
        if (tableRow && !target.closest('[data-action], .row-checkbox, .row-checkbox *')) { 
            const billId = tableRow.dataset.id;
            
            if (e.shiftKey && lastClickedId) {
                // LOGIKA SHIFT+CLICK (RANGE SELECTION)
                e.preventDefault();
                const visibleIds = _getAllVisibleItemIds();
                const lastIndex = visibleIds.indexOf(lastClickedId);
                const currentIndex = visibleIds.indexOf(billId);

                const start = Math.min(lastIndex, currentIndex);
                const end = Math.max(lastIndex, currentIndex);

                for (let i = start; i <= end; i++) {
                    appState.selectionMode.selectedIds.add(visibleIds[i]);
                }
            } else if (appState.selectionMode.selectedIds.size > 0) {
                // Klik biasa saat selection mode aktif (untuk toggle)
                _updateSelection(billId, true);
            } else {
                // Klik biasa saat selection mode nonaktif (untuk detail)
                _renderTagihanDetailsPane(billId);
            }
            
            lastClickedId = billId;
            _renderTagihanList();
            return;
        }
        
        // --- C. HANDLE ACTION BUTTON KLIK (Sorting, CRUD, Pane) ---
        if (actionBtn) {
            const action = actionBtn.dataset.action;
            const selectedIds = Array.from(appState.selectionMode.selectedIds);
            // Ambil ID dari pane, atau dari tombol di dalam baris, atau seleksi pertama
            const billIdForAction = actionBtn.closest('tr[data-id]')?.dataset.id || appState.splitView || selectedIds[0];

            switch (action) {
                // Seleksi
                case 'select-all': break; // Handled by checkbox change
                case 'uncheck-all':
                    appState.selectionMode.selectedIds.clear();
                    _updateSelectionUI();
                    _renderTagihanList();
                    break;

                // CRUD & Pembayaran
                case 'new-bill': _showBillFormModal(); break;
                case 'edit-bill': _showBillFormModal(billIdForAction); break;
                case 'pay-bill': handlePayBill(billIdForAction || selectedIds[0]); break;
                case 'delete-bill': handleDeleteBill(selectedIds.length > 0 ? selectedIds : [billIdForAction]); break;
                case 'multi-edit': _showMultiEditModal(); break;
                
                // Pane & Lampiran
                case 'close-pane': _renderTagihanDetailsPane(null); break;
                case 'delete-attachment':
                    handleDeleteAttachment(appState.splitView, actionBtn.dataset.attachmentId, actionBtn.dataset.storagePath);
                    break;

                // Rincian Faktur (View Items)
                case 'view-invoice-items':
                    handleViewInvoiceItems(actionBtn.dataset.id);
                    break;
                    case 'toggle-filter-sidebar':
                        $('#tagihan-filter-sidebar').classList.toggle('open');
                        $('.mobile-backdrop', hub).classList.toggle('show');
                        break;
                    case 'close-overlays':
                        $('#tagihan-filter-sidebar').classList.remove('open');
                        $('.mobile-backdrop', hub).classList.remove('show');
                        break;
                    // ▲▲▲ AKHIR DARI PENAMBAHAN ▲▲▲
                }
                return;
            }
            
            const tab = target.closest('.details-pane-tab[data-tab]');
        if (tab) {
            const billId = appState.splitView;
            if (billId) {
                $$('.details-pane-tab', hub).forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                _renderDetailsPaneTab(appState.bills.find(b => b.id === billId), tab.dataset.tab);
            }
        }

        // --- E. HANDLE SORTING KLIK ---
        const sortHeader = target.closest('th[data-sort]');
        if (sortHeader) {
            const newSortKey = sortHeader.dataset.sort;
            const currentSortKey = appState.billsFilter.sortBy;
            const currentDirection = appState.billsFilter.sortDirection;
            
            if (newSortKey === currentSortKey) {
                appState.billsFilter.sortDirection = currentDirection === 'asc' ? 'desc' : 'asc';
            } else {
                appState.billsFilter.sortBy = newSortKey;
                appState.billsFilter.sortDirection = 'asc';
            }
            
            _renderTagihanList();
            return;
        }
    });
    
    // --- LISTENER 3: FILTER SIDEBAR ---
    sidebar.addEventListener('click', e => {
        const filterItem = e.target.closest('.filter-item');
        if (filterItem) {
            e.preventDefault();
            // ... (Logika filter sidebar tetap sama) ...
            
            const filterType = filterItem.dataset.filterType;
            if (filterType === 'status') {
                appState.billsFilter.sourceId = null; 
                appState.billsFilter.categoryId = null;
            } else if (filterType === 'sourceId' || filterType === 'categoryId') {
                $$('.filter-list .filter-item[data-filter-type="status"]', sidebar).forEach(el => el.classList.remove('active'));
            }

            appState.billsFilter[filterType] = filterItem.dataset.filterValue;
            _renderTagihanList();
        }
    });

    // --- LISTENER 4: SEARCH BAR & TOGGLE PANE ---
    $('#bill-search').addEventListener('input', e => {
        appState.billsFilter.searchTerm = e.target.value;
        _renderTagihanList();
    });

    $('#details-pane-toggle').addEventListener('click', () => {
        const firstSelected = appState.selectionMode.selectedIds.values().next().value;
        const currentSplitView = appState.splitView;
        
        if (currentSplitView) {
            _renderTagihanDetailsPane(null);
        } else if (firstSelected) {
            _renderTagihanDetailsPane(firstSelected);
        } else {
            toast('info', 'Pilih satu catatan untuk melihat detail.');
        }
    });
}

function _initAdvancedMoneyInput(container = document) {
    container.querySelectorAll('.idr-input').forEach(el => {
        // Hapus event listener lama jika ada untuk menghindari duplikasi
        const elClone = el.cloneNode(true);
        el.parentNode.replaceChild(elClone, el);

        const format = (value) => {
            if (!value) return '';
            const number = parseFormattedNumber(String(value));
            return new Intl.NumberFormat('id-ID').format(number);
        };

        elClone.addEventListener('input', (e) => {
            const originalValue = e.target.value;
            const formattedValue = format(originalValue);
            if (originalValue !== formattedValue) {
                e.target.value = formattedValue;
            }
        });

        elClone.addEventListener('focus', (e) => {
           if (e.target.value) {
               e.target.value = parseFormattedNumber(e.target.value);
           }
        });

        elClone.addEventListener('blur', (e) => {
            if (e.target.value) {
                e.target.value = format(e.target.value);
            }
        });
    });
}

function _updateSelection(itemId, isMultiSelect = false) {
    const { selectedIds } = appState.selectionMode;
    if (!isMultiSelect) {
        selectedIds.clear();
    }
    
    if (selectedIds.has(itemId)) {
        selectedIds.delete(itemId);
    } else {
        selectedIds.add(itemId);
    }

    _updateSelectionUI();
}

// GANTI FUNGSI INI
function _updateSelectionUI() {
    const { selectedIds } = appState.selectionMode;
    
    $$('.data-hub-table tbody tr').forEach(row => {
        row.classList.toggle('selected', selectedIds.has(row.dataset.id));
    });

    const mainToolbar = $('#main-toolbar');
    const contextualToolbar = $('#contextual-toolbar');

    if (selectedIds.size > 0) {
        mainToolbar.style.display = 'none';
        contextualToolbar.classList.add('visible');
        
        const container = $('#tagihan-list-container');
        const visibleItemIds = JSON.parse(container.dataset.visibleItemIds || '[]');
        const selectedVisibleCount = visibleItemIds.filter(id => selectedIds.has(id)).length;
        
        const isAllSelected = visibleItemIds.length > 0 && selectedVisibleCount === visibleItemIds.length;
        const isPartiallySelected = selectedVisibleCount > 0 && selectedVisibleCount < visibleItemIds.length;

        contextualToolbar.innerHTML = `
            <div class="selection-controls">
                <input type="checkbox" id="toolbar-select-all" data-action="select-all" 
                    ${isAllSelected ? 'checked' : ''} 
                    ${isPartiallySelected ? 'class="indeterminate"' : ''}>
                <span class="selection-info-text">${selectedIds.size} dipilih</span>
            </div>
            <div style="flex-grow: 1;"></div>
            <button class="btn-icon" data-action="uncheck-all" title="Batalkan Pilihan">
                <span class="material-symbols-outlined">deselect</span>
            </button>
            ${selectedIds.size > 1 ? `<button class="btn-icon" data-action="multi-edit" title="Edit Beberapa"><span class="material-symbols-outlined">bulk_edit</span></button>` : ''}
            <button class="btn-icon" data-action="pay-bill" title="Bayar"><span class="material-symbols-outlined">payments</span></button>
            <button class="btn-icon" data-action="delete-bill" title="Hapus"><span class="material-symbols-outlined">delete</span></button>
        `;
        
        // Atur state indeterminate via JS karena tidak bisa via atribut HTML
        const selectAllCheckbox = contextualToolbar.querySelector('#toolbar-select-all');
        if (selectAllCheckbox) {
            selectAllCheckbox.indeterminate = isPartiallySelected;
        }

    } else {
        mainToolbar.style.display = 'flex';
        contextualToolbar.classList.remove('visible');
    }
}

// --- [BARU] FUNGSI HELPER UNTUK MULTI-EDIT ---

function _showMultiEditModal() {
    const selectedCount = appState.selectionMode.selectedIds.size;
    const today = new Date().toISOString().split('T')[0];

    const formContent = `
        <p>Anda akan mengedit <strong>${selectedCount} tagihan</strong> yang dipilih.</p>
        <form id="multi-edit-form">
            ${_createFormGroupHTML('dueDate', 'Ubah Jatuh Tempo ke', `<input type="date" value="${today}">`)}
        </form>
        <small class="text-secondary">Hanya field yang diisi yang akan diubah.</small>
    `;

    createModal('multiEditForm', { title: 'Edit Beberapa Tagihan', content: formContent, actions: [
        { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
        { label: 'Terapkan Perubahan', action: 'submit-multi-edit', class: 'btn btn-primary' }
    ]});
}

async function handleMultiEditSubmit() {
    const form = $('#multi-edit-form');
    const newDueDate = form.elements.dueDate.value;
    const selectedIds = Array.from(appState.selectionMode.selectedIds);
    if (!newDueDate || selectedIds.length === 0) return;

    toast('info', `Memperbarui ${selectedIds.length} tagihan...`);
    const batch = writeBatch(db);
    selectedIds.forEach(id => {
        const docRef = doc(billsCol, id);
        batch.update(docRef, { dueDate: new Date(newDueDate) });
    });

    try {
        await batch.commit();
        toast('success', 'Semua tagihan terpilih berhasil diperbarui.');
        $('#multiEditForm-modal-bg').remove();
        // Refresh data
        const billsSnapshot = await getDocs(query(billsCol, orderBy('dueDate', 'asc')));
        appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        _renderTagihanList();
    } catch (error) {
        toast('error', `Gagal memperbarui: ${error.message}`);
    }
}
// --- [BARU] FUNGSI HELPER UNTUK MODAL FAKTUR ---

function _addLineItemRow(item = {}) {
    const container = $('#line-items-container');
    const row = document.createElement('div');
    row.className = 'line-item-row';
    row.dataset.itemId = item.id || '';

    row.innerHTML = `
        <div class="item-name-wrapper">
            <input type="text" class="item-name-input" placeholder="Cari Material..." value="${item.materialName || ''}" data-material-id="${item.materialId || ''}" required>
            <div class="autocomplete-suggestions"></div>
        </div>
        <input type="text" class="item-qty" placeholder="Qty" value="${item.qty || ''}" required>
        <input type="text" class="idr-input item-price" placeholder="Harga Satuan" value="${item.price ? fmtIDR(item.price) : ''}" required>
        <div class="item-subtotal">Rp 0</div>
        <button type="button" class="btn-icon btn-icon-sm" data-action="remove-line-item"><span class="material-symbols-outlined">delete</span></button>
    `;

    container.appendChild(row);
    _initMaterialAutocomplete(row.querySelector('.item-name-input'));
    _initAdvancedMoneyInput(row);
    row.querySelectorAll('.item-qty, .item-price').forEach(input => {
        input.addEventListener('input', _calculateBillTotal);
    });
}

function _initMaterialAutocomplete(input) {
    const suggestionsContainer = input.nextElementSibling;
    input.addEventListener('input', () => {
        const term = input.value.toLowerCase();
        if (term.length < 2) {
            suggestionsContainer.innerHTML = '';
            suggestionsContainer.style.display = 'none';
            return;
        }
        const suggestions = appState.materials
            .filter(m => m.name.toLowerCase().includes(term))
            .slice(0, 5); // Batasi 5 hasil

        if (suggestions.length === 0) {
            suggestionsContainer.style.display = 'none';
            return;
        }

        suggestionsContainer.innerHTML = suggestions.map(s => `<div data-id="${s.id}">${s.name}</div>`).join('');
        suggestionsContainer.style.display = 'block';
    });
    
    suggestionsContainer.addEventListener('click', (e) => {
        const target = e.target;
        if (target.dataset.id) {
            input.value = target.textContent;
            input.dataset.materialId = target.dataset.id;
            suggestionsContainer.style.display = 'none';
        }
    });

    document.addEventListener('click', (e) => {
        if (!input.parentElement.contains(e.target)) {
            suggestionsContainer.style.display = 'none';
        }
    }, true);
}

function _calculateBillTotal() {
    let grandTotal = 0;
    $$('#line-items-container .line-item-row').forEach(row => {
        const qty = parseLocaleNumber(row.querySelector('.item-qty').value);
        const price = parseFormattedNumber(row.querySelector('.item-price').value);
        const subtotal = qty * price;
        row.querySelector('.item-subtotal').textContent = fmtIDR(subtotal);
        grandTotal += subtotal;
    });
    $('#bill-grand-total').textContent = fmtIDR(grandTotal);
}

function _showContextMenu(x, y) {
    const existingMenu = document.getElementById('context-menu');
    if (existingMenu) existingMenu.remove();

    const menu = document.createElement('div');
    menu.id = 'context-menu';
    menu.className = 'context-menu';
    menu.innerHTML = `
        <div class="context-menu-item" data-action="preview"><span class="material-symbols-outlined">visibility</span>Pratinjau</div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" data-action="pay-bill"><span class="material-symbols-outlined">payments</span>Bayar</div>
        <div class="context-menu-item" data-action="download"><span class="material-symbols-outlined">download</span>Download</div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" data-action="delete"><span class="material-symbols-outlined">delete</span>Hapus</div>
        <div class="context-menu-item" data-action="pay-bill"><span class="material-symbols-outlined">payments</span>Bayar Cicilan</div>
        <div class="context-menu-item" data-action="edit-bill"><span class="material-symbols-outlined">edit</span>Edit Tagihan</div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" data-action="delete-bill"><span class="material-symbols-outlined">delete</span>Hapus</div>
    `;

    document.body.appendChild(menu);
    menu.style.top = `${y}px`;
    menu.style.left = `${x}px`;

    menu.addEventListener('click', e => {
        const actionItem = e.target.closest('[data-action]');
        if (actionItem) {
            // Logika untuk setiap aksi menu
            console.log(`Aksi: ${actionItem.dataset.action} pada item ${itemId}`);
            menu.remove();
        }
    });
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

async function _showBillFormModal(billId = null) {
    const isEdit = !!billId;
    let initialType = null;
    let initialItem = null;

    if (isEdit) {
        initialItem = appState.bills.find(b => b.id === billId);
        if (!initialItem) {
            toast('error', 'Tagihan tidak ditemukan.');
            return;
        }
        // Asumsi: Semua tagihan pengeluaran memiliki expenseId
        const expense = appState.expenses.find(e => e.id === initialItem.expenseId);
        if (expense) {
            initialItem = expense; // Gunakan objek expense sebagai item utama
            initialType = expense.type;
        } else {
            toast('error', 'Item pengeluaran terkait tidak ditemukan.');
            return;
        }
    }

    toast('syncing', 'Memuat data master...');
    await _fetchMasterData([
        'projects', 'suppliers', 'materials', 
        'operationalCategories', 'otherCategories',
        'fundingCreditors', 'staff'
    ]);
    hideToast();

    const formContainerHTML = `<div id="form-content-area" class="form-content-area"></div>`;

    let formHTML;

    const renderFormByType = (type, itemData) => {
        if (type === 'material') {
            return itemData ? _getEditFormFakturMaterialHTML(itemData) : _getFormFakturMaterialHTML();
        } else {
            // Logika untuk Operasional / Lainnya
            let categoryOptions = [], catMasterType = '', catLabel = '', catType = type;
            if (type === 'operasional') {
                categoryOptions = appState.operationalCategories.map(c => ({ value: c.id, text: c.categoryName }));
                catMasterType = 'op-cats'; catLabel = 'Kategori Operasional';
            } else { // 'lainnya'
                categoryOptions = appState.otherCategories.map(c => ({ value: c.id, text: c.categoryName }));
                catMasterType = 'other-cats'; catLabel = 'Kategori Lainnya';
            }
            const supplierOptions = appState.suppliers.filter(s => s.category === catType).map(s => ({ value: s.id, text: s.supplierName }));
            const projectOptions = appState.projects.map(p => ({ value: p.id, text: p.projectName }));
            
            return itemData 
                ? _getEditFormPengeluaranHTML(type, categoryOptions, catMasterType, catLabel, supplierOptions, projectOptions, itemData)
                : _getFormPengeluaranHTML(type, categoryOptions, catMasterType, catLabel, supplierOptions, projectOptions);
        }
    };

    if (isEdit) {
        // Mode Edit: Langsung render form yang benar
        formHTML = renderFormByType(initialType, initialItem);
    } else {
        // Mode Tambah Baru: Tampilkan pemilih kategori
        formHTML = `
            <div id="bill-form-container">
                <div class="bill-type-selector">
                    <p>Pilih jenis tagihan yang ingin ditambahkan:</p>
                    <div class="type-buttons">
                        <button data-form-type="operasional">Operasional</button>
                        <button data-form-type="material">Material</button>
                        <button data-form-type="lainnya">Lainnya</button>
                    </div>
                </div>
                ${formContainerHTML}
            </div>
        `;
    }

    const modal = createModal('billForm', {
        title: isEdit ? `Edit Tagihan: ${initialItem?.description || 'N/A'}` : 'Tambah Tagihan Baru',
        content: formHTML,
        size: 'lg'
    });

    if (isEdit) {
        // Langsung attach listener di mode Edit
        _attachPengeluaranFormListeners(initialType, isEdit); 
    } else {
        // Listener untuk pilihan tipe di mode Tambah Baru
        modal.el.querySelector('.bill-type-selector')?.addEventListener('click', e => {
            const btn = e.target.closest('button[data-form-type]');
            if (!btn) return;

            const type = btn.dataset.formType;
            const formArea = modal.el.querySelector('#form-content-area');
            
            // Sembunyikan pilihan tipe
            modal.el.querySelector('.bill-type-selector').style.display = 'none';
            formArea.style.display = 'block';

            // Render form yang dipilih
            formArea.innerHTML = renderFormByType(type, null);
            
            // Attach listener form
            _attachPengeluaranFormListeners(type);
        });
    }
}

function _getFormPengeluaranHTML(type, categoryOptions, catMasterType, catLabel, supplierOptions, projectOptions) {
    const defaultCategoryId = categoryOptions.length > 0 ? categoryOptions[0].value : '';
    const defaultSupplierId = supplierOptions.length > 0 ? supplierOptions[0].value : '';
    const today = new Date().toISOString().slice(0, 10);
    
    return `
        <div class="card card-pad">
            <form id="pengeluaran-form" data-type="${type}" novalidate>
                 ${createMasterDataSelect('expense-project', 'Untuk Proyek', projectOptions, '', 'projects')}
                 
                 ${createMasterDataSelect('expense-category', catLabel, categoryOptions, defaultCategoryId, catMasterType)}
                 
                 ${createMasterDataSelect('expense-supplier', 'Supplier (Opsional)', supplierOptions, defaultSupplierId, 'suppliers')}

                 <div class="form-group">
                    <label>Jumlah</label>
                    <input type="text" id="pengeluaran-jumlah" name="pengeluaran-jumlah" class="idr-input" placeholder="Rp 0" required>
                 </div>
                 <div class="form-group">
                    <label>Deskripsi</label>
                    <input type="text" id="pengeluaran-deskripsi" name="pengeluaran-deskripsi" placeholder="cth: Biaya Listrik" required>
                 </div>
                 <div class="form-group">
                    <label>Tanggal</label>
                    <input type="date" id="pengeluaran-tanggal" name="pengeluaran-tanggal" value="${today}" required>
                 </div>
                
                <div class="form-group" id="payment-status-wrapper">
                    <label>Status Pembayaran</label>
                    <div class="sort-direction">
                       <button type="button" class="btn-status-payment active" data-status="paid">Lunas</button>
                       <button type="button" class="btn-status-payment" data-status="unpaid">Belum Lunas (Tagihan)</button>
                    </div>
                    <input type="hidden" name="status" value="paid">
                </div>

                <div class="form-footer-actions">
                    <button type="submit" class="btn btn-primary" data-action="submit-pengeluaran">Simpan</button>
                </div>
            </form>
        </div>
    `;
}

function _getFormFakturMaterialHTML() {
    const supplierOptions = appState.suppliers
        .filter(s => s.category === 'Material')
        .map(s => ({
            value: s.id,
            text: s.supplierName
        }));
    const projectOptions = appState.projects.map(p => ({
        value: p.id,
        text: p.projectName
    }));
    
    // Temukan opsi supplier yang pertama atau buat default
    const defaultSupplierId = supplierOptions.length > 0 ? supplierOptions[0].value : '';

    return `
        <div class="card card-pad">
            <form id="material-invoice-form" data-type="material" data-async="true" method="POST" data-endpoint="/api/invoices/material" data-success-msg="Faktur material tersimpan">
                <div class="form-group">
                    <label>Jenis Input</label>
                    <div class="sort-direction" id="form-type-selector">
                        <button type="button" class="form-type-btn active" data-type="faktur">Faktur Lengkap</button>
                        <button type="button" class="form-type-btn" data-type="surat_jalan">Surat Jalan</button>
                    </div>
                    <input type="hidden" name="formType" value="faktur">
                </div>
                ${createMasterDataSelect('project-id', 'Proyek', projectOptions, '', 'projects')}
                
                <div class="form-group">
                    <label>No. Faktur/Surat Jalan</label>
                    <input type="text" id="pengeluaran-deskripsi" name="pengeluaran-deskripsi" readonly class="readonly-input">
                </div>
                
                ${createMasterDataSelect('supplier-id', 'Supplier/Penerima', supplierOptions, defaultSupplierId, 'suppliers')}

                <div class="form-group">
                    <label>Tanggal</label>
                    <input type="date" id="pengeluaran-tanggal" name="pengeluaran-tanggal" value="${new Date().toISOString().slice(0,10)}" required>
                </div>
                
                <div class="section-header-flex" id="rincian-header">
                    <h5 class="invoice-section-title">Rincian Barang</h5>
                    <button type="button" class="btn btn-secondary btn-sm master-data-trigger" 
                            data-action="manage-master" data-type="materials" title="Kelola Master Material">
                        <span class="material-symbols-outlined">database</span>
                        <span>Master Material</span>
                    </button>
                </div>
                <div id="invoice-items-container"></div>
                <div class="add-item-action">
                    <button type="button" id="add-invoice-item-btn" class="btn-icon" title="Tambah Barang">
                        <span class="material-symbols-outlined">add_circle</span>
                    </button>
                </div>
                                <div class="invoice-total" id="total-faktur-wrapper">
                    <span>Total Faktur:</span>
                    <strong id="invoice-total-amount">Rp 0</strong>
                </div>
                
                <div id="payment-status-wrapper" class="form-group">
                    <label>Status Pembayaran</label>
                    <div class="sort-direction">
                        <button type="button" class="btn-status-payment active" data-status="unpaid">Jadikan Tagihan</button>
                        <button type="button" class="btn-status-payment" data-status="paid">Sudah Lunas</button>
                    </div>
                    <input type="hidden" name="status" value="unpaid">
                </div>
                
                <h5 class="invoice-section-title">Lampiran (Opsional)</h5>
                <div class="form-group">
                    <label id="attachment-label">Upload Bukti Faktur</label>
                    <input type="file" name="attachmentFileCamera" accept="image/*" capture="environment" class="hidden-file-input" data-target-display="attachmentFile-display">
                    <input type="file" name="attachmentFileGallery" accept="image/*" class="hidden-file-input" data-target-display="attachmentFile-display">
                    <div class="upload-buttons">
                        <button type="button" class="btn btn-secondary" data-action="trigger-file-input" data-target="attachmentFileCamera"><span class="material-symbols-outlined">photo_camera</span> Kamera</button>
                        <button type="button" class="btn btn-secondary" data-action="trigger-file-input" data-target="attachmentFileGallery"><span class="material-symbols-outlined">image</span> Galeri</button>
                    </div>
                    <div class="file-name-display" id="attachmentFile-display">Belum ada file dipilih</div>
                </div>
                <button type="submit" class="btn btn-primary">Simpan</button>
            </form>
        </div>
    `;
}

function _initCustomSelects(context = document) {
    if (!context || typeof context.querySelector !== 'function') {
        console.warn("_initCustomSelects dipanggil dengan konteks tidak valid:", context);
        context = document;
    }

    const closeAllSelects = (exceptThisOne) => {
        const allWrappers = context.querySelectorAll('.custom-select-wrapper.active') || [];
        allWrappers.forEach(wrapper => {
            if (wrapper !== exceptThisOne) {
                wrapper.classList.remove('active');
            }
        });
    };

    // Pasang listener di level dokumen untuk menutup semua dropdown saat klik di luar
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.custom-select-wrapper')) {
            closeAllSelects(null);
        }
    });

    context.querySelectorAll('.custom-select-wrapper').forEach(wrapper => {
        // [LOGIKA SELECT CUSTOM]
        const trigger = wrapper.querySelector('.custom-select-trigger');
        const optionsList = wrapper.querySelector('.custom-select-options-list');
        const hiddenInput = wrapper.querySelector('input[type="hidden"]');
        const triggerSpan = trigger?.querySelector('span:first-child');
        const searchInput = wrapper.querySelector('.custom-select-search'); 

        // [BARU] Dapatkan tombol kelola master yang terhubung di luar wrapper (sibling)
        const masterTrigger = wrapper.closest('.master-data-select')?.querySelector('[data-action="manage-master"]');


        // ... (Logika trigger, optionsList, dan searchInput tetap sama) ...
        wrapper.addEventListener('click', e => e.stopPropagation());

        trigger?.addEventListener('click', () => {
            const isActive = wrapper.classList.contains('active');
            closeAllSelects(null);
            if (!isActive) {
                wrapper.classList.add('active');
                
                if (searchInput) {
                    searchInput.focus();
                    searchInput.value = '';
                    optionsList?.querySelectorAll('.custom-select-option').forEach(opt => opt.style.display = '');
                }
            }
        });

        if(optionsList) { 
            optionsList.addEventListener('click', e => {
                const option = e.target.closest('.custom-select-option');
                if (option) {
                    if (hiddenInput) hiddenInput.value = option.dataset.value;
                    if (triggerSpan) triggerSpan.textContent = option.textContent;
                    closeAllSelects(null);
                    if (hiddenInput) hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
            });
        }
        
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                const searchTerm = searchInput.value.toLowerCase();
                optionsList?.querySelectorAll('.custom-select-option').forEach(option => {
                    const optionText = option.textContent.toLowerCase();
                    option.style.display = optionText.includes(searchTerm) ? '' : 'none';
                });
            });
        }
    });

    context.querySelectorAll('.master-data-trigger[data-action="manage-master"]').forEach(btn => {
        if (!btn._listenerAttached) {
            btn._listenerAttached = true;
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                handleManageMasterData(btn.dataset.type);
            });
        }
    });
}

function _getListPemasukanHTML(type) {
    const list = type === 'termin' ? appState.incomes : appState.fundingSources;
    if (!list || list.length === 0) {
        return _getEmptyStateHTML({
            icon: 'account_balance_wallet',
            title: 'Belum Ada Pemasukan',
            desc: 'Catat pemasukan atau pinjaman untuk mulai melacak arus kas.',
        });
    }

    return `<div id="pemasukan-list-container" class="dense-list-container" style="margin-top: 1rem;">
        ${list.map(item => {
            const isTermin = type === 'termin';
            const title = isTermin
                ? (appState.projects.find(p => p.id === item.projectId)?.projectName || 'Termin Proyek')
                : (appState.fundingCreditors.find(c => c.id === item.creditorId)?.creditorName || 'Pinjaman');
            
            const amount = item.totalAmount || item.amount || 0;
            const date = item.date ? _getJSDate(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' }) : 'Tanggal tidak valid';
            const isPaid = item.status === 'paid';

            let swipeActions = '';
            if (!isPaid && !isTermin) {
                swipeActions += `<button class="btn-icon btn-icon-success" data-action="pay-loan" data-id="${item.id}" data-type="pinjaman" title="Bayar"><span class="material-symbols-outlined">payment</span></button>`;
            }
            swipeActions += `<button class="btn-icon" data-action="edit-item" data-id="${item.id}" data-type="${type}" title="Edit"><span class="material-symbols-outlined">edit</span></button>`;
            swipeActions += `<button class="btn-icon btn-icon-danger" data-action="delete-item" data-id="${item.id}" data-type="${type}" title="Hapus"><span class="material-symbols-outlined">delete</span></button>`;

            let statusInfo = '';
            if (!isTermin) {
                const paidAmount = item.paidAmount || 0;
                const remainingAmount = (item.totalRepaymentAmount || amount) - paidAmount;
                statusInfo = isPaid
                    ? `<span class="status-badge positive">Lunas</span>`
                    : `<span class="status-badge warn">Sisa: ${fmtIDR(remainingAmount)}</span>`;
            }

            return `
            <div class="dense-list-item card" data-id="${item.id}">
                <div class="selection-checkmark"><span class="material-symbols-outlined">check_circle</span></div>
                <div class="swipe-actions">${swipeActions}</div>
                <div class="item-main-content" data-action="open-detail" data-id="${item.id}" data-type="${type}">                    <strong class="item-title">${title}</strong>
                    <span class="item-subtitle">${date}</span>
                    <div class="item-details">
                        <strong class="item-amount">${fmtIDR(amount)}</strong>
                        ${statusInfo}
                    </div>
                </div>
            </div>`;
        }).join('')}
    </div>`;
}

const createMasterDataSelect = (id, label, options, selectedValue = '', masterType = null) => {
    const selectedOption = options.find(opt => opt.value === selectedValue);
    const selectedText = selectedOption ? selectedOption.text : (options.length > 0 ? options[0].text : 'Pilih...');
    const finalSelectedValue = selectedOption ? selectedValue : (options.length > 0 ? options[0].value : '');

    // HANYA tampilkan tombol Master Data jika bukan Viewer DAN masterType didefinisikan
    const showMasterButton = masterType && !isViewer();

    return `
        <div class="form-group">
            <label>${label}</label>
            <div class="master-data-select">
                <div class="custom-select-wrapper" data-master-type="${masterType || ''}">
                    <input type="hidden" id="${id}" name="${id}" value="${finalSelectedValue}">
                    <button type="button" class="custom-select-trigger" ${isViewer() ? 'disabled' : ''}>
                        <span>${selectedText}</span>
                        <span class="material-symbols-outlined">arrow_drop_down</span>
                    </button>
                    <div class="custom-select-options">
                        <div class="custom-select-search-wrapper">
                            <span class="material-symbols-outlined">search</span>
                            <input type="search" class="custom-select-search" placeholder="Cari..." autocomplete="off">
                        </div>
                        <div class="custom-select-options-list">
                        ${options.map(opt => `
                            <div class="custom-select-option" data-value="${opt.value}">${opt.text}</div>
                        `).join('')}
                        </div>
                    </div>
                </div>
                ${showMasterButton ? `<button type="button" class="btn-icon master-data-trigger" data-action="manage-master" data-type="${masterType}"><span class="material-symbols-outlined">database</span></button>` : ''}
            </div>
        </div>
    `;
};

function _createDetailContentHTML(item, type) {
    const details = [];
    const formatDate = (date) => date?_getJSDate(date).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }) : 'N/A';
  
    if (type === 'termin') {
        const projectName = appState.projects.find(p => p.id === item.projectId)?.projectName || 'Tidak ditemukan';
        details.push({
            label: 'Proyek',
            value: projectName
        });
        details.push({
            label: 'Jumlah',
            value: fmtIDR(item.amount)
        });
        details.push({
            label: 'Tanggal Pemasukan',
            value: formatDate(item.date)
        });
    } else { // type === 'pinjaman'
        const creditorName = appState.fundingCreditors.find(c => c.id === item.creditorId)?.creditorName || 'Tidak ditemukan';
        const totalPayable = item.totalRepaymentAmount || item.totalAmount;
        details.push({
            label: 'Kreditur',
            value: creditorName
        });
        details.push({
            label: 'Jumlah Pinjaman',
            value: fmtIDR(item.totalAmount)
        });
        details.push({
            label: 'Tanggal Pinjaman',
            value: formatDate(item.date)
        });
        details.push({
            label: 'Jenis Pinjaman',
            value: item.interestType === 'interest'?'Berbunga' : 'Tanpa Bunga'
        });
        if (item.interestType === 'interest') {
            details.push({
                label: 'Suku Bunga',
                value: `${item.rate || 0}% per bulan`
            });
            details.push({
                label: 'Tenor',
                value: `${item.tenor || 0} bulan`
            });
            details.push({
                label: 'Total Tagihan',
                value: fmtIDR(item.totalRepaymentAmount)
            });
        }
        details.push({
            label: 'Sudah Dibayar',
            value: fmtIDR(item.paidAmount || 0)
        });
        details.push({
            label: 'Sisa Tagihan',
            value: fmtIDR(totalPayable - (item.paidAmount || 0))
        });
        details.push({
            label: 'Status',
            value: item.status === 'paid'?'Lunas' : 'Belum Lunas'
        });
    }
  
    return `
            <dl class="detail-list">
                ${details.map(d => `
                    <div>
                        <dt>${d.label}</dt>
                        <dd>${d.value}</dd>
                    </div>
                `).join('')}
            </dl>
        `;
  }
// MODIFIKASI FUNGSI _initAutocomplete (Sekitar baris 3012)
function _initAutocomplete(context = document) {
    const wrappers = $$('.autocomplete-wrapper', context);

    wrappers.forEach(wrapper => {
        // --- Deklarasi Variabel Awal yang Hilang ---
        const input = wrapper.querySelector('input.autocomplete-input');
        const idInput = wrapper.querySelector('input.autocomplete-id');
        const suggestionsContainer = wrapper.querySelector('.autocomplete-suggestions');
        const clearBtn = wrapper.querySelector('.autocomplete-clear-btn');

        // Pastikan elemen dasar ada
        if (!input || !idInput || !suggestionsContainer) return;
        // ---------------------------------------------

        // Cek jika wrapper sudah diinisialisasi
        if (wrapper.dataset.initialized) return;
        wrapper.dataset.initialized = 'true';
        
        // Tambahkan Search Bar dan container list
        suggestionsContainer.innerHTML = `
            <div class="custom-select-search-wrapper">
                <span class="material-symbols-outlined">search</span>
                <input type="search" class="custom-select-search" placeholder="Cari..." autocomplete="off">
            </div>
            <div class="custom-select-options-list"></div>
        `;
        const searchInput = wrapper.querySelector('.custom-select-search');
        const optionsList = wrapper.querySelector('.custom-select-options-list');

        input.addEventListener('focus', () => {
             // Tampilkan saran saat input fokus
             if (!input.readOnly) {
                 // Trigger input untuk menampilkan semua saran saat fokus
                 input.dispatchEvent(new Event('input'));
                 wrapper.classList.add('active'); 
                 if (searchInput) searchInput.focus();
             }
        });
        
        input.addEventListener('input', async () => {
            const searchTerm = input.value.toLowerCase();
            idInput.value = '';
            input.readOnly = false;
            
            // Hapus isi suggestions jika input kosong
            if (searchTerm.length === 0) {
                 optionsList.innerHTML = '';
                 wrapper.classList.remove('active');
                 return;
            }

            if (!appState.materials || appState.materials.length === 0) {
                 // Memuat master data jika belum ada di state
                 // Asumsi: collection(db, 'teams', TEAM_ID, 'materials') sudah terdefinisikan
                 await fetchAndCacheData('materials', collection(db, 'teams', TEAM_ID, 'materials'), 'materialName');
            }
            
            const filteredMaterials = appState.materials.filter(m =>
                m.materialName.toLowerCase().includes(searchTerm)
            ).sort((a, b) => {
                // Urutkan berdasarkan usageCount (paling sering dipakai di atas)
                return (b.usageCount || 0) - (a.usageCount || 0);
            });

            if (filteredMaterials.length > 0) {
                optionsList.innerHTML = filteredMaterials.map(m => {
                    const highlightedName = m.materialName.replace(
                        new RegExp(searchTerm, 'gi'),
                        (match) => `<span class="match-highlight">${match}</span>`
                    );
                    return `
                        <div class="suggestion-item" data-id="${m.id}" data-name="${m.materialName}">
                            <strong class="suggestion-name">${highlightedName}</strong>
                            <span class="unit-badge">${m.unit || 'N/A'}</span>
                        </div>
                    `;
                }).join('');
                wrapper.classList.add('active');
            } else {
                optionsList.innerHTML = `<div style="padding: .75rem; color: var(--text-secondary);">Tidak ditemukan.</div>`;
                wrapper.classList.add('active'); // Tetap tampilkan pesan "Tidak ditemukan"
            }
        });

        // Listener untuk klik pada suggestions
        optionsList.addEventListener('click', (e) => {
            const selectedItem = e.target.closest('.suggestion-item');
            if (selectedItem) {
                const materialId = selectedItem.dataset.id;
                const materialName = selectedItem.dataset.name;
                
                input.value = materialName;
                idInput.value = materialId;
                input.readOnly = true; // Kunci input setelah memilih
                wrapper.classList.remove('active');
                
                if (clearBtn) clearBtn.style.display = 'flex';

                // Update unit text pada baris yang sama
                const row = wrapper.closest('.invoice-item-row');
                if (row) {
                    const unitSpan = row.querySelector('.item-unit');
                    if (unitSpan) {
                        const mat = appState.materials.find(m => m.id === materialId);
                        unitSpan.textContent = mat?.unit || '';
                    }
                }
                
                // Trigger event change (penting untuk kalkulasi)
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        
        // Listener untuk Search Input
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                const searchTerm = searchInput.value.toLowerCase();
                // Panggil logika input untuk filtering
                input.value = searchTerm;
                input.dispatchEvent(new Event('input'));
            });
        }
        
        // Listener untuk tombol Hapus Pilihan (Clear Button)
        if (clearBtn) {
             clearBtn.addEventListener('click', (e) => {
                e.preventDefault(); // Mencegah form submission
                input.value = '';
                idInput.value = '';
                input.readOnly = false;
                clearBtn.style.display = 'none';
                wrapper.classList.remove('active');
                input.focus();
                
                // Hapus satuan
                const row = wrapper.closest('.invoice-item-row');
                const unitSpan = row?.querySelector('.item-unit');
                if (unitSpan) unitSpan.textContent = '';
                
                input.dispatchEvent(new Event('change', { bubbles: true }));
            });
        }
    });
    
    // Global close: Tutup semua dropdown ketika klik di luar wrapper
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.autocomplete-wrapper')) {
            $$('.autocomplete-wrapper.active').forEach(s => s.classList.remove('active'));
        }
    });
}

function _addInvoiceItemRow(context = document, itemData = {}) {
    const container = $('#invoice-items-container', context);
    if (!container) return;

    const index = container.children.length;
    // Tentukan mode berdasarkan form atau data yang sudah ada
    const mode = context?.querySelector?.('input[name="formType"]')?.value || 'faktur';

    let itemHTML = '';

    // Tampilan Faktur Lengkap (Nama | Harga | Qty | Total | Hapus)
    if (mode === 'faktur') {
        itemHTML = `
        <div class="invoice-item-row" data-index="${index}">
            <div class="material-col">
                ${_getMaterialAutocompleteHTML(index, itemData)}
            </div>
            
            <input type="text" inputmode="numeric" name="itemPrice" placeholder="Harga Satuan" 
                   class="item-price" value="${itemData.price || ''}" required>
            
            <div class="item-qty-col">
                <input type="text" inputmode="decimal" pattern="[0-9]+([\.,][0-9]+)?" name="itemQty" 
                       placeholder="Qty" class="item-qty" value="${itemData.qty || '1'}" required>
            </div>
            
            <span class="item-total">Rp 0</span>
            
            <button type="button" class="btn-icon btn-icon-danger remove-item-btn">
                <span class="material-symbols-outlined">delete</span>
            </button>
        </div>`;
    } 
    // Tampilan Surat Jalan (Nama | Qty | Hapus)
    else {
        itemHTML = `
        <div class="invoice-item-row" data-index="${index}">
            <div class="material-col" style="grid-column: 1 / span 3;">
                 ${_getMaterialAutocompleteHTML(index, itemData)}
            </div>
            
            <div class="item-qty-col">
                <input type="text" inputmode="decimal" pattern="[0-9]+([\.,][0-9]+)?" name="itemQty" 
                       placeholder="Qty" class="item-qty" value="${itemData.qty || '1'}" required>
            </div>

            <button type="button" class="btn-icon btn-icon-danger remove-item-btn">
                <span class="material-symbols-outlined">delete</span>
            </button>
        </div>`;
    }

    container.insertAdjacentHTML('beforeend', itemHTML);
    const newRow = container.lastElementChild;
    newRow.classList.add('new-item');

    // Attach listeners untuk Hapus Baris
    const removeBtn = newRow.querySelector('.remove-item-btn');
    if (removeBtn) {
        removeBtn.addEventListener('click', () => {
            newRow.style.transition = 'all 0.3s ease';
            newRow.style.opacity = '0';
            newRow.style.maxHeight = '0';
            newRow.style.padding = '0';
            setTimeout(() => {
                newRow.remove();
                _updateInvoiceTotal(context);
            }, 300);
        });
    }

    if (mode === 'faktur') {
        newRow.querySelectorAll('.item-price').forEach(input => {
            input.addEventListener('input', _formatNumberInput);
        });
    }

    _initAutocomplete(newRow); 

    newRow.querySelector('.add-master-btn')?.addEventListener('click', (e) => {
        const wrapper = e.target.closest('.invoice-item-row')?.querySelector('.autocomplete-wrapper');
        if (wrapper) handleAddNewMaterialModal(wrapper);
    });
}
function handleAddNewMaterialModal(targetWrapper) {
    const content = `
        <form id="add-new-material-form">
            <div class="form-group">
                <label>Nama Material Baru</label>
                <input type="text" name="materialName" required placeholder="Contoh: Semen Tiga Roda">
            </div>
            <div class="form-group">
                <label>Satuan</label>
                <input type="text" name="unit" required placeholder="Contoh: Zak, Pcs, m³">
            </div>
            <div class="modal-footer" style="margin-top: 1.5rem;">
                <button type="button" class="btn btn-secondary" data-close-modal>Batal</button>
                <button type="submit" class="btn btn-primary">Simpan & Pilih</button>
            </div>
        </form>
    `;
    // 1. Panggil createModal
    const modalEl = createModal('dataDetail', {
        title: 'Tambah Master Material',
        content
    });

    // 2. Gunakan modalEl.querySelector() alih-alih $ (content is a string)
    modalEl.querySelector('#add-new-material-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const newName = form.elements.materialName.value.trim();
        const newUnit = form.elements.unit.value.trim();
        if (!newName || !newUnit) {
            toast('error', 'Nama dan Satuan harus diisi.');
            return;
        }
        toast('syncing', 'Menyimpan material baru...');
        
        const newMaterial = await _saveNewMasterMaterial({
            name: newName,
            unit: newUnit
        });
        
        if (newMaterial) {
            // Gunakan metode DOM asli karena targetWrapper adalah elemen DOM
            const nameInput = targetWrapper.querySelector('.autocomplete-input');
            const idInput = targetWrapper.querySelector('.autocomplete-id');
            const clearBtn = targetWrapper.querySelector('.autocomplete-clear-btn');

            if(nameInput) nameInput.value = newMaterial.materialName;
            if(idInput) idInput.value = newMaterial.id;
            if(nameInput) nameInput.readOnly = true;
            if (clearBtn) clearBtn.style.display = 'flex';

            const row = targetWrapper.closest('.invoice-item-row');
            const unitSpan = row?.querySelector('.item-unit');
            if (unitSpan) unitSpan.textContent = newMaterial.unit || '';
            
            await loadAllLocalDataToState(); 
            
            toast('success', 'Material baru berhasil dipilih!');
            closeModal(modalEl);
        }
    });
}

function _getMaterialAutocompleteHTML(index, itemRow = {}) {
    const material = itemRow.materialId 
        ? appState.materials.find(m => m.id === itemRow.materialId) 
        : null;

    const initialName = material?.materialName || itemRow.name || '';
    const initialId = itemRow.materialId || '';
    const initialUnit = material?.unit || '';

    const clearBtnStyle = initialId ? 'display: flex;' : 'display: none;';
    const readonlyAttr = initialId ? 'readonly' : '';

    // Menggunakan kelas custom-select-trigger untuk meniru tampilan dropdown
    // dan autocomplete-wrapper untuk menampung pop-up saran.
    return `
        <div class="autocomplete-wrapper item-name-wrapper" data-material-index="${index}">
            
            <input type="text" name="itemName" placeholder="Ketik nama material..." 
                   class="autocomplete-input item-name custom-select-trigger" 
                   value="${initialName}" 
                   required autocomplete="off" ${readonlyAttr}>
            <input type="hidden" name="materialId" class="autocomplete-id" value="${initialId}">
            
            <button type="button" class="autocomplete-clear-btn" style="${clearBtnStyle}" title="Hapus Pilihan">
                <span class="material-symbols-outlined">close</span>
            </button>
            <span class="material-symbols-outlined arrow-icon">arrow_drop_down</span>
            
            <div class="autocomplete-suggestions">
                </div>
        </div>
        <div class="item-unit-container">
            <span class="item-unit">${initialUnit}</span>
        </div>
    `;
}

function _updateInvoiceTotal(context = document) {
    let totalAmount = 0;
    const rows = $$('.invoice-item-row', context);
    // Cek apakah mode faktur (ada input harga)
    const isFakturMode = !!context.querySelector('.invoice-item-row .item-price'); 
    
    if (isFakturMode) {
        rows.forEach(row => {
            const priceEl = row.querySelector('.item-price');
            const qtyEl = row.querySelector('.item-qty');
            if (!priceEl || !qtyEl) return;
            
            // Menggunakan helper parsing yang sudah Anda definisikan
            const price = parseFormattedNumber(priceEl.value); 
            const qty = parseLocaleNumber(qtyEl.value); 
            
            totalAmount += price * qty;
            
            // Pastikan subtotal baris juga diperbarui
            const subtotalEl = row.querySelector('.item-total');
            if(subtotalEl) {
                subtotalEl.textContent = fmtIDR(price * qty);
            }
        });
    }

    const totalEl = $('#invoice-total-amount', context);
    if (totalEl) totalEl.textContent = fmtIDR(totalAmount);
}

function _generateInvoiceNumber() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `INV/${year}${month}${day}/${randomPart}`;
}
function _formatNumberInput(e) {
    const input = e.target;
    let selectionStart = input.selectionStart;
    const originalLength = input.value.length;
    const rawValue = parseFormattedNumber(input.value);
  
    if (isNaN(rawValue)) {
        input.value = '';
        return;
    }
  
    const formattedValue = new Intl.NumberFormat('id-ID').format(rawValue);
  
    if (input.value !== formattedValue) {
        input.value = formattedValue;
        const newLength = formattedValue.length;
        const diff = newLength - originalLength;
        if (selectionStart !== null) {
            input.setSelectionRange(selectionStart + diff, selectionStart + diff);
        }
    }
  }
  function _switchMaterialFormMode(form, mode) {
    const totalWrapper = $('#total-faktur-wrapper', form);
    const paymentWrapper = $('#payment-status-wrapper', form);
    const itemsContainer = $('#invoice-items-container', form);
    const attachmentLabel = $('#attachment-label', form);

    // 1. Tampilkan atau sembunyikan bagian Total dan Status Pembayaran
    const isSuratJalan = mode === 'surat_jalan';
    if (totalWrapper) totalWrapper.classList.toggle('hidden', isSuratJalan);
    if (paymentWrapper) paymentWrapper.classList.toggle('hidden', isSuratJalan);

    // 2. Ubah label untuk upload lampiran
    if (attachmentLabel) {
        attachmentLabel.textContent = isSuratJalan ? 'Upload Bukti Surat Jalan' : 'Upload Bukti Faktur';
    }

    // 3. Simpan data item yang ada, lalu bangun ulang barisnya sesuai mode baru
    const existingItems = [];
    $$('.invoice-item-row', form).forEach(row => {
        existingItems.push({
            name: row.querySelector('input[name="itemName"]')?.value || '',
            id: row.querySelector('input[name="materialId"]')?.value || '',
            qty: row.querySelector('input[name="itemQty"]')?.value || '1',
            price: row.querySelector('input[name="itemPrice"]')?.value || ''
        });
    });

    // Kosongkan container dan buat ulang baris item
    itemsContainer.innerHTML = '';
    existingItems.forEach(itemData => {
        _addInvoiceItemRow(form); // Fungsi ini sudah pintar, ia akan membuat baris sesuai mode yang aktif
        const newRow = itemsContainer.lastElementChild;
        if (newRow) {
            // Isi kembali data yang sudah diinput sebelumnya
            const nameInput = newRow.querySelector('input[name="itemName"]');
            const idInput = newRow.querySelector('input[name="materialId"]');
            const qtyInput = newRow.querySelector('input[name="itemQty"]');
            const priceInput = newRow.querySelector('input[name="itemPrice"]');

            if (nameInput) nameInput.value = itemData.name;
            if (idInput) idInput.value = itemData.id;
            if (qtyInput) qtyInput.value = itemData.qty;
            if (priceInput) priceInput.value = itemData.price;
            
            // Jika material sudah dipilih, buat input nama menjadi readonly
            if(itemData.id) {
                if (nameInput) nameInput.readOnly = true;
                const clearBtn = newRow.querySelector('.autocomplete-clear-btn');
                if(clearBtn) clearBtn.style.display = 'flex';
            }
        }
    });

    // 4. Inisialisasi ulang semua fitur interaktif
    _initAutocomplete(form); // Penting untuk mengaktifkan kembali autocomplete pada baris baru
    _updateInvoiceTotal(form); // Hitung ulang total
}
function _handleInvoiceItemChange(e, form) {
    const target = e.target;
    const row = target.closest('.invoice-item-row');
    if (!row) return;

    // Pastikan input angka diformat (jika itu input harga)
    if (target.matches('.item-price')) {
        _formatNumberInput(e);
    } else if (target.matches('.item-qty')) {
        // Hapus pemformatan lokal jika itu input kuantitas (yang mungkin desimal)
        target.value = String(target.value).replace(/,/g, '.');
    }
    
    // Hitung subtotal baris
    const qty = parseLocaleNumber(row.querySelector('.item-qty').value);
    const price = parseFormattedNumber(row.querySelector('.item-price').value);
    const subtotal = qty * price;
    
    // Perbarui total baris dan total keseluruhan
    row.querySelector('.item-total').textContent = fmtIDR(subtotal);
    _updateInvoiceTotal(form);
}

// GANTI SELURUH FUNGSI _attachPengeluaranFormListeners DENGAN VERSI BERIKUT
function _attachPengeluaranFormListeners(type) {
    _initCustomSelects();
    const form = (type === 'material') ? $('#material-invoice-form') : $('#pengeluaran-form');
    if (!form) return;

    // Aktifkan pemicu upload file (perbaikan dari sesi sebelumnya)
    _attachFileUploadTrigger(form);

    // --- Tombol Status Pembayaran ---
    form.querySelectorAll('.btn-status-payment').forEach(btn => {
        btn.addEventListener('click', () => {
            form.querySelectorAll('.btn-status-payment').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (form.querySelector('input[name="status"]')) {
                form.querySelector('input[name="status"]').value = btn.dataset.status;
            }
        });
    });
    
    // --- Logika Khusus Form Material ---
    if (type === 'material') {
        _initAutocomplete(form);

        // 1. Tombol Tambah Item
        $('#add-invoice-item-btn', form)?.addEventListener('click', () => {
            _addInvoiceItemRow(form);
            _initAutocomplete(form);
        });

        // 2. Listener Input Perubahan Harga/Qty (Dipasang di Container)
        $('#invoice-items-container', form)?.addEventListener('input', (e) => {
            if (e.target.matches('.item-price') || e.target.matches('.item-qty')) {
                 _handleInvoiceItemChange(e, form); 
            }
        });

        // 3. Listener Tombol Master Data Supplier & Material (Perbaikan untuk semua tombol master data di form)
        form.addEventListener('click', (e) => {
            const masterTrigger = e.target.closest('[data-action="manage-master"]');
            const quickAddBtn = e.target.closest('[data-action="add-new-material-quick"]');
            
            if (masterTrigger) {
                // REVISI: Mengaktifkan tombol Kelola Master Supplier
                handleManageMasterData(masterTrigger.dataset.type);
            } else if (quickAddBtn) {
                // REVISI: Mengaktifkan tombol Tambah Master Material Cepat
                const targetWrapper = $('.invoice-item-row .autocomplete-wrapper', form);
                if (targetWrapper) handleAddNewMaterialModal(targetWrapper);
            }
        });
        
        // 4. Inisialisasi awal
        if ($$('#invoice-items-container .invoice-item-row', form).length === 0) {
            _addInvoiceItemRow(form);
            _initAutocomplete(form);
        }

        // Toggle Faktur vs Surat Jalan (Logika tetap sama)
        const typeSelector = $('#form-type-selector', form);
        if (typeSelector) {
            typeSelector.querySelectorAll('.form-type-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    typeSelector.querySelectorAll('.form-type-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    const hidden = form.querySelector('input[name="formType"]');
                    if (hidden) hidden.value = btn.dataset.type;
                    _switchMaterialFormMode(form, btn.dataset.type);
                });
            });
        }
    } else {
        // Logika untuk form operasional/lainnya
        $('#pengeluaran-jumlah', form)?.addEventListener('input', _formatNumberInput);
        _attachClientValidation(form);
    }
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        handleAddPengeluaran(e, type);
    });
}
function _attachStaffFormListeners(modal) {
    const paymentTypeSelect = modal.querySelector('#paymentType'); // ID dari input hidden di custom select
    if (!paymentTypeSelect) return;
    
    // Cari container grup yang akan disembunyikan/ditampilkan
    const salaryGroup = modal.querySelector('#staff-salary-group');
    const feePercentGroup = modal.querySelector('#staff-fee-percent-group');
    const feeAmountGroup = modal.querySelector('#staff-fee-amount-group');

    // Fungsi untuk menampilkan/menyembunyikan field
    const toggleFields = () => {
        const selectedType = paymentTypeSelect.value;
        
        // Sembunyikan semua terlebih dahulu untuk menghindari konflik
        salaryGroup?.classList.add('hidden');
        feePercentGroup?.classList.add('hidden');
        feeAmountGroup?.classList.add('hidden');

        if (selectedType === 'fixed_monthly') {
            salaryGroup?.classList.remove('hidden');
        } else if (selectedType === 'per_termin') {
            feePercentGroup?.classList.remove('hidden');
        } else if (selectedType === 'fixed_per_termin') {
            feeAmountGroup?.classList.remove('hidden');
        }
    };

    paymentTypeSelect.addEventListener('change', toggleFields);

    toggleFields();
}

async function handleManageMasterData(type, options = {}) {
    const config = masterDataConfig[type];
    if (!config) return;

    const onSelect = options.onSelect;
    toast('info', `Memuat data Master ${config.title}...`);
    
    await Promise.all([
        fetchAndCacheData(config.stateKey, config.collection, config.nameField),
        fetchAndCacheData('professions', professionsCol, 'professionName'),
        fetchAndCacheData('projects', projectsCol, 'projectName')
    ]);

    const getListItemContent = (item, type) => {
        let content = `<span class="item-title">${item[config.nameField]}</span>`;
        if (type === 'materials') {
            content += `<span class="category-badge">${item.unit || 'N/A'}</span>`;
        }
        if (type === 'suppliers') {
            content += `<span class="category-badge category-${item.category?.toLowerCase() || 'lainnya'}">${item.category || 'Lainnya'}</span>`;
        }
        if (type === 'projects') {
            if (item.projectType === 'main_income') content += `<span class="category-badge category-main">Utama</span>`;
            else if (item.projectType === 'internal_expense') content += `<span class="category-badge category-internal">Beban</span>`;
        }
        return `<div class="master-data-item-info">${content}</div>`;
    };

    let dataList = appState[config.stateKey];
    let groupedList = {};
    const useGrouping = (type === 'suppliers' || type === 'materials');
    
    if (useGrouping) {
        const groupingField = (type === 'suppliers') ? 'category' : 'unit';
        dataList.forEach(item => {
            const key = item[groupingField] || 'Lainnya';
            if (!groupedList[key]) groupedList[key] = [];
            groupedList[key].push(item);
        });
    } else {
        groupedList = { 'all': dataList };
    }
    
    let listHTML = '';
    const groupKeys = Object.keys(groupedList).sort();

    groupKeys.forEach(groupKey => {
        const groupName = groupKey !== 'all' ? groupKey : '';
        const groupItems = groupedList[groupKey].sort((a, b) => a[config.nameField].localeCompare(b[config.nameField]));

        if (groupItems.length > 0) {
            listHTML += groupKey !== 'all' ? `<h5 class="master-data-group-title">${groupName}</h5>` : '';
            
            listHTML += groupItems.map(item => `
                <div class="master-data-item" data-id="${item.id}" data-type="${type}" ${onSelect ? 'data-action="select-item" style="cursor: pointer;"' : ''}>
                    ${getListItemContent(item, type)}
                    <div class="master-data-item-actions">
                        ${!onSelect ? `
                            <button class="btn-icon" data-action="edit-master-item" data-id="${item.id}" data-type="${type}"><span class="material-symbols-outlined">edit</span></button>
                            <button class="btn-icon btn-icon-danger" data-action="delete-master-item" data-id="${item.id}" data-type="${type}"><span class="material-symbols-outlined">delete</span></button>
                        ` : ''}
                    </div>
                </div>
            `).join('');
        }
    });

    if (dataList.length === 0) {
        listHTML = '<p class="empty-state-small">Belum ada data. Klik "Tambah" untuk menambahkan.</p>';
    }

    // --- Markup Form Penambahan (ADD FORM) ---
    let formFieldsHTML = `<form id="add-master-item-form" data-type="${type}">
                            <div class="form-group">
                                <label>Nama ${config.title}</label>
                                <input type="text" name="itemName" placeholder="Masukkan nama..." required>
                            </div>`;

    if (type === 'materials') {
        formFieldsHTML += `<div class="form-group"><label>Satuan (mis. Pcs, Kg, m³)</label><input type="text" name="itemUnit" placeholder="Masukkan satuan..." required></div>`;
    } else if (type === 'staff') {
        const paymentTypeOptions = [{ value: 'fixed_monthly', text: 'Gaji Bulanan Tetap' }, { value: 'per_termin', text: 'Fee per Termin (%)' }, { value: 'fixed_per_termin', text: 'Fee Tetap per Termin' }];
        formFieldsHTML += `${createMasterDataSelect('paymentType', 'Tipe Pembayaran', paymentTypeOptions, 'fixed_monthly')}<div class="form-group" id="staff-salary-group"><label>Gaji Bulanan</label><input type="text" inputmode="numeric" name="salary" placeholder="mis. 5.000.000"></div><div class="form-group hidden" id="staff-fee-percent-group"><label>Persentase Fee (%)</label><input type="number" name="feePercentage" placeholder="mis. 5 untuk 5%"></div><div class="form-group hidden" id="staff-fee-amount-group"><label>Jumlah Fee Tetap</label><input type="text" inputmode="numeric" name="feeAmount" placeholder="mis. 10.000.000"></div>`;
    } else if (type === 'suppliers') {
        const categoryOptions = [{ value: 'Operasional', text: 'Operasional' }, { value: 'Material', text: 'Material' }, { value: 'Lainnya', text: 'Lainnya' }, ];
        formFieldsHTML += createMasterDataSelect('itemCategory', 'Kategori Supplier', categoryOptions);
    } else if (type === 'projects') {
        const projectTypeOptions = [{ value: 'main_income', text: 'Pemasukan Utama' }, { value: 'internal_expense', text: 'Biaya Internal (Laba Bersih)' }];
        formFieldsHTML += `<div class="form-group"><label>Anggaran Proyek</label><input type="text" inputmode="numeric" name="budget" placeholder="mis. 100.000.000"></div>${createMasterDataSelect('projectType', 'Jenis Proyek', projectTypeOptions, 'main_income')}`;
    } else if (type === 'workers') {
        const professionOptions = appState.professions.map(p => ({ value: p.id, text: p.professionName }));
        const statusOptions = [{ value: 'active', text: 'Aktif' }, { value: 'inactive', text: 'Tidak Aktif' }];
        const projectFieldsHTML = appState.projects.map(p => `
            <fieldset id="project-wage-group-${p.id}" class="project-wage-group">
                <legend>Upah Harian - ${p.projectName}</legend>
                <div class="role-wage-list"></div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="add-role-wage-row" data-project-id="${p.id}">
                    <span class="material-symbols-outlined">add</span> Tambah Peran/Upah
                </button>
            </fieldset>
        `).join('');
        formFieldsHTML = `
            <div class="form-group"><label>Nama ${config.title}</label><input type="text" name="itemName" placeholder="Masukkan nama..." required></div>
            ${createMasterDataSelect('professionId', 'Profesi', professionOptions, '', 'professions')}
            ${createMasterDataSelect('workerStatus', 'Status', statusOptions, 'active')}
            <h5 class="invoice-section-title">Upah Harian per Proyek</h5>
            ${projectFieldsHTML || '<p class="empty-state-small">Belum ada proyek.</p>'}
        `;
    }
    
    formFieldsHTML += `<button type="submit" class="btn btn-primary">Tambah</button></form>`;
    
    const content = `
        <div class="master-data-manager" data-type="${type}">
            ${formFieldsHTML}
            <div class="master-data-list">
                ${listHTML}
            </div>
        </div>
    `;

    // Pastikan createModal dipanggil dan hasil return-nya disimpan.
    const modalEl = createModal('manageMaster', {
        title: onSelect ? `Pilih ${config.title}` : `Kelola ${config.title}`,
        content,
        onClose: () => {
            if (document.querySelectorAll('#modal-container .modal-bg').length > 1) return;
            const page = appState.activePage;
            if (['pemasukan', 'pengeluaran', 'absensi'].includes(page)) {
                const renderFunc = { pemasukan: renderPemasukanPage, pengeluaran: renderPengeluaranPage, absensi: renderAbsensiPage };
                renderFunc[page]();
            }
        }
    });
    
    // --- ATTACH LISTENERS DI MODAL BARU ---
    if (modalEl && modalEl.el) {
        _initCustomSelects(modalEl.el);

        // 1. Numerik Input & Staff Toggle
        modalEl.el.querySelectorAll('input[inputmode="numeric"]').forEach(inp => inp.addEventListener('input', _formatNumberInput));
        if (type === 'staff') { _attachStaffFormListeners(modalEl.el); }
        
        // 2. Worker Listeners (Add Role Row)
        if (type === 'workers') {
            modalEl.el.addEventListener('click', (e) => {
                const button = e.target.closest('[data-action="add-role-wage-row"]');
                if (!button) return;
                
                const projectId = button.dataset.projectId;
                const listContainer = modalEl.el.querySelector(`#project-wage-group-${projectId} .role-wage-list`);
                if (listContainer) { // Pengaman
                    const newRow = document.createElement('div');
                    newRow.className = 'role-wage-row';
                    newRow.innerHTML = `
                        <input type="text" name="role_name" placeholder="Nama Peran (mis. Tukang)">
                        <input type="text" name="role_wage" inputmode="numeric" placeholder="Nominal Upah">
                        <button type="button" class="btn-icon btn-icon-danger remove-role-btn"><span class="material-symbols-outlined">delete</span></button>
                    `;
                    listContainer.appendChild(newRow);
                    newRow.querySelector('input[name="role_wage"]').addEventListener('input', _formatNumberInput);
                    newRow.querySelector('.remove-role-btn').addEventListener('click', () => newRow.remove());
                }
            });
        }
        
        // 3. Pasang listener untuk SUBMIT ADD form
        modalEl.el.querySelector('#add-master-item-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;
            const btn = form.querySelector('button[type="submit"]');
            btn.disabled = true;
            try {
                const payload = _buildApiPayload(form); 
                
                await addDoc(config.collection, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
                
                toast('success', `${config.title} berhasil ditambahkan.`);
                form.reset();
                
                // Refresh modal content secara efisien
                handleManageMasterData(type, options);

            } catch (err) {
                toast('error', `Gagal menyimpan: ${err.message}`);
            } finally {
                if(btn) btn.disabled = false;
            }
        });


        // 4. Pasang listener untuk EDIT dan DELETE
        modalEl.el.querySelector('.master-data-list')?.addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-action="delete-master-item"]');
            const editBtn = e.target.closest('[data-action="edit-master-item"]');
            const itemEl = e.target.closest('.master-data-item');
            
            if (editBtn) {
                _showMasterDataEditModal(editBtn.dataset.type, editBtn.dataset.id);
            } else if (btn) {
                 const itemId = btn.dataset.id;
                 const itemType = btn.dataset.type;
                 confirmAction('Hapus Master Data?', `Anda yakin ingin menghapus "${itemEl.querySelector('.item-title').textContent}"?`, async () => {
                    try {
                        await deleteDoc(doc(db, 'teams', TEAM_ID, itemType, itemId));
                        toast('success', 'Data berhasil dihapus.');
                        // Refresh modal content
                        handleManageMasterData(type, options);
                    } catch(e) {
                        toast('error', `Gagal hapus: ${e.message}`);
                    }
                });
            }
        });
    }
}

async function handleAddPengeluaran(e, type) {
    e.preventDefault();
    const form = e.target;
    toast('syncing', 'Memvalidasi dan menyimpan data di perangkat...');

    try {
        // --- Langkah 1: Kumpulkan data umum dari form ---
        const projectId = form.elements['expense-project']?.value || form.elements['project-id']?.value;
        if (!projectId) {
            toast('error', 'Proyek harus dipilih.');
            return;
        }

        const status = form.querySelector('input[name="status"]')?.value || 'unpaid';
        const date = new Date(form.elements['pengeluaran-tanggal'].value);
        const attachmentFile = form.elements.attachmentFileCamera?.files[0] || form.elements.attachmentFileGallery?.files[0];

        let expenseDetails = {};
        let itemsToUpdateStock = [];

        // --- Langkah 2: Kumpulkan data spesifik berdasarkan tipe pengeluaran ---
        if (type === 'material') {
            const formMode = form.elements['formType']?.value || 'faktur';
            const items = [];
            if (formMode === 'surat_jalan') {
                $$('.invoice-item-row', form).forEach(row => {
                    const materialId = row.querySelector('input[name="materialId"]').value || null;
                    const qty = parseLocaleNumber(row.querySelector('input[name="itemQty"]').value);
                    if (materialId && qty > 0) {
                        const mat = appState.materials.find(m => m.id === materialId);
                        items.push({ name: mat?.materialName || '', price: 0, qty, total: 0, materialId });
                        itemsToUpdateStock.push({ materialId, qty, price: 0 });
                    }
                });
                if (items.length === 0) { toast('error', 'Harap tambahkan minimal satu barang.'); return; }
                expenseDetails = {
                    amount: 0,
                    description: form.elements['pengeluaran-deskripsi'].value.trim() || 'Surat Jalan',
                    supplierId: form.elements['supplier-id'].value,
                    items
                };
            } else { // Mode Faktur
                $$('.invoice-item-row', form).forEach(row => {
                    const name = row.querySelector('input[name="itemName"]').value;
                    const price = parseFormattedNumber(row.querySelector('input[name="itemPrice"]').value);
                    const qty = parseLocaleNumber(row.querySelector('input[name="itemQty"]').value);
                    const materialId = row.querySelector('input[name="materialId"]').value || null;
                    if (name && price > 0 && qty > 0) {
                        items.push({ name, price, qty, total: price * qty, materialId });
                        if (materialId) itemsToUpdateStock.push({ materialId, qty, price });
                    }
                });
                if (items.length === 0) { toast('error', 'Harap tambahkan minimal satu barang.'); return; }
                expenseDetails = {
                    amount: items.reduce((sum, item) => sum + item.total, 0),
                    description: form.elements['pengeluaran-deskripsi'].value.trim() || `Faktur ${items[0].name}`,
                    supplierId: form.elements['supplier-id'].value,
                    items
                };
            }
        } else { // Untuk 'operasional' dan 'lainnya'
            expenseDetails = {
                amount: parseFormattedNumber(form.elements['pengeluaran-jumlah'].value),
                description: form.elements['pengeluaran-deskripsi'].value.trim(),
                supplierId: form.elements['expense-supplier']?.value || null,
                categoryId: form.elements['expense-category']?.value || '',
            };
        }

        const requiresAmount = !(type === 'material' && (form.elements['formType']?.value || 'faktur') === 'surat_jalan');
        if ((requiresAmount && !expenseDetails.amount) || !expenseDetails.description) {
            toast('error', requiresAmount ? 'Harap isi deskripsi dan jumlah.' : 'Harap isi deskripsi.');
            return;
        }

        // --- Langkah 3: Siapkan objek data final untuk disimpan ---
        const expenseToStore = {
            ...expenseDetails,
            type,
            projectId,
            status,
            formType: (type === 'material') ? (form.elements['formType']?.value || 'faktur') : undefined,
            date,
            createdAt: new Date(),
            needsSync: 1,
            isDeleted: 0,
            attachmentUrl: '',
            attachmentNeedsSync: !!attachmentFile,
            localAttachmentId: null
        };

        if (attachmentFile) {
            const fileId = `file_${Date.now()}_${attachmentFile.name}`;
            await localDB.files.put({ id: fileId, file: attachmentFile, addedAt: new Date(), size: attachmentFile.size });
            expenseToStore.localAttachmentId = fileId;
        }

        // --- Langkah 4: Simpan ke database lokal dalam satu transaksi ---
        await localDB.transaction('rw', localDB.expenses, localDB.bills, localDB.stock_transactions, localDB.materials, async () => {
            if (!expenseToStore.id) expenseToStore.id = generateUUID();
            await localDB.expenses.add(expenseToStore);

            const billData = {
                id: generateUUID(),
                expenseId: expenseToStore.id,
                description: expenseDetails.description,
                amount: expenseDetails.amount,
                dueDate: date,
                status: status,
                type: type,
                projectId: projectId,
                createdAt: new Date(),
                paidAmount: status === 'paid' ? expenseDetails.amount : 0,
                ...(status === 'paid' && { paidAt: new Date() }),
                needsSync: 1,
                isDeleted: 0
            };
            if (expenseToStore.formType === 'surat_jalan') {
                // Untuk surat jalan, jangan buat tagihan, tapi update stok
                for (const item of itemsToUpdateStock) {
                    await localDB.materials.where('id').equals(item.materialId).modify(m => {
                        m.currentStock = (m.currentStock || 0) - item.qty;
                    });
                    await localDB.stock_transactions.add({
                        id: generateUUID(),
                        materialId: item.materialId, quantity: item.qty, date: date, type: 'out',
                        projectId: projectId, expenseId: expenseToStore.id, createdAt: new Date(),
                        needsSync: 1, isDeleted: 0
                    });
                }
            } else {
                // Untuk semua jenis pengeluaran lain (termasuk faktur), buat tagihan
                await localDB.bills.add(billData);
                // Jika faktur material langsung lunas, update stok masuk
                if (type === 'material' && status === 'paid' && itemsToUpdateStock.length > 0) {
                     for (const item of itemsToUpdateStock) {
                        await localDB.materials.where('id').equals(item.materialId).modify(m => {
                            m.currentStock = (m.currentStock || 0) + item.qty;
                            m.lastPrice = item.price;
                        });
                        await localDB.stock_transactions.add({
                            id: generateUUID(), materialId: item.materialId, quantity: item.qty,
                            date: date, type: 'in', pricePerUnit: item.price,
                            createdAt: new Date(), needsSync: 1, isDeleted: 0
                        });
                    }
                }
            }
        });
        
        // --- Langkah 5: Beri feedback dan picu sinkronisasi ---
        _logActivity(`Menambah Pengeluaran (Lokal): ${expenseDetails.description}`, { amount: expenseDetails.amount });

        if (!navigator.onLine) {
            toast('info', 'Info: Offline. Data disimpan di perangkat & akan disinkronkan nanti.');
        } else {
            toast('success', 'Pengeluaran berhasil disimpan dan tagihan dibuat!');
        }
        
        // Tutup modal setelah berhasil
        closeModal($('#billForm-modal'));

        // Muat ulang data dan render ulang Halaman Tagihan
        await loadAllLocalDataToState();
        renderTagihanPage(); // Pastikan halaman tagihan di-refresh
        syncToServer(); // Coba sinkronisasi

    } catch (error) {
        toast('error', `Gagal menyimpan data: ${error.message}`);
        console.error("Error saving expense locally:", error);
    }
}
async function handleBillFormSubmit() {
    const form = $('#bill-form');
    if (!form) return;

    const billId = form.dataset.id;
    const isEdit = !!billId;

    const lineItemRows = $$('#line-items-container .line-item-row');
    if (lineItemRows.length === 0) {
        toast('warn', 'Tambahkan setidaknya satu rincian item.');
        return;
    }

    let grandTotal = 0;
    const lineItemsPayload = lineItemRows.map(row => {
        const qty = parseLocaleNumber(row.querySelector('.item-qty').value);
        const price = parseFormattedNumber(row.querySelector('.item-price').value);
        grandTotal += qty * price;
        return {
            materialId: row.querySelector('.item-name-input').dataset.materialId,
            materialName: row.querySelector('.item-name-input').value,
            qty,
            price
        };
    });

    const billPayload = {
        description: `Faktur dari ${form.elements.supplierId.options[form.elements.supplierId.selectedIndex].text}`,
        totalAmount: grandTotal,
        dueDate: new Date(form.elements.dueDate.value),
        supplierId: form.elements.supplierId.value,
        updatedAt: serverTimestamp()
    };

    toast('info', 'Menyimpan data...');
    try {
        let finalBillId = billId;
        if (isEdit) {
            await updateDoc(doc(billsCol, billId), billPayload);
        } else {
            billPayload.paidAmount = 0;
            billPayload.status = 'unpaid';
            billPayload.createdAt = serverTimestamp();
            const newBillRef = await addDoc(billsCol, billPayload);
            finalBillId = newBillRef.id;
        }

        // Simpan line items menggunakan batch write
        const batch = writeBatch(db);
        const itemsCol = collection(db, 'teams', TEAM_ID, 'bills', finalBillId, 'line_items');
        lineItemRows.forEach((row, i) => {
            const itemId = row.dataset.itemId;
            const itemRef = itemId ? doc(itemsCol, itemId) : doc(itemsCol);
            batch.set(itemRef, lineItemsPayload[i]);
        });
        await batch.commit();

        toast('success', `Tagihan berhasil ${isEdit ? 'diperbarui' : 'disimpan'}.`);
        $('#billForm-modal-bg').remove();

        // Refresh data
        const billsSnapshot = await getDocs(query(billsCol, orderBy('dueDate', 'asc')));
        appState.bills = billsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        _renderTagihanList();
    } catch (error) {
        toast('error', `Gagal menyimpan: ${error.message}`);
    }
}

async function handleDeleteBill(billIds) {
    if (!billIds || billIds.length === 0) return;

    const confirmationText = billIds.length > 1 
        ? `Anda yakin ingin menghapus ${billIds.length} tagihan ini?`
        : 'Anda yakin ingin menghapus tagihan ini?';

    confirmAction('Hapus Tagihan?', `${confirmationText} Semua lampiran terkait juga akan dihapus permanen.`, async () => {
        toast('info', `Menghapus ${billIds.length} tagihan...`);
        try {
            const batch = writeBatch(db);

            // Proses setiap tagihan yang akan dihapus
            for (const billId of billIds) {
                const attachmentsCol = collection(db, 'teams', TEAM_ID, 'bills', billId, 'attachments');
                const attachmentsSnapshot = await getDocs(attachmentsCol);

                // Hapus semua file dari Firebase Storage terlebih dahulu
                for (const attDoc of attachmentsSnapshot.docs) {
                    const storagePath = attDoc.data().storagePath;
                    if (storagePath) {
                        await deleteObject(ref(storage, storagePath));
                    }
                }

                // Tambahkan perintah hapus dokumen tagihan ke batch
                batch.delete(doc(billsCol, billId));
            }

            // Jalankan semua perintah hapus dalam satu transaksi
            await batch.commit();
            
            toast('success', `${billIds.length} tagihan berhasil dihapus.`);
            
            // Refresh data lokal dan UI
            appState.bills = appState.bills.filter(b => !billIds.includes(b.id));
            appState.selectionMode.selectedIds.clear();
            _renderTagihanList();
            _updateSelectionUI();
            _renderTagihanDetailsPane(null);

        } catch (error) {
            toast('error', `Gagal menghapus: ${error.message}`);
        }
    });
}

// Menangani upload file lampiran
async function handleFileUpload(billId, file) {
    if (!billId || !file) return;

    const uniqueFileName = `${Date.now()}-${file.name}`;
    const storagePath = `attachments/${billId}/${uniqueFileName}`;
    const storageRef = ref(storage, storagePath);

    const uploadTask = uploadBytesResumable(storageRef, file);
    toast('info', `Mengunggah ${file.name}...`);

    uploadTask.on('state_changed', 
        (snapshot) => { /* bisa tambahkan progress bar di sini */ },
        (error) => { toast('error', `Gagal unggah: ${error.message}`); },
        async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            const attachmentsCol = collection(db, 'teams', TEAM_ID, 'bills', billId, 'attachments');
            await addDoc(attachmentsCol, {
                fileName: file.name,
                fileURL: downloadURL,
                storagePath: storagePath,
                uploadedAt: serverTimestamp()
            });
            toast('success', 'Lampiran berhasil diunggah.');
            // Refresh panel detail untuk menampilkan lampiran baru
            _renderTagihanDetailsPane(billId);
        }
    );
}

async function handleDeleteAttachment(billId, attachmentId, publicId) {
    confirmAction('Hapus Lampiran?', 'Anda yakin ingin menghapus lampiran ini?', async () => {
       try {
           toast('syncing', 'Menghapus lampiran...');

           // 1. Hapus file dari Cloudinary (menggunakan publicId)
           // Catatan: Ini adalah simulasi di frontend. Penghapusan nyata memerlukan server side API key.
           await _deleteFileFromCloudinary(publicId); 

           // 2. Hapus dokumen dari subkoleksi Firestore
           const attachmentRef = doc(db, 'teams', TEAM_ID, 'bills', billId, 'attachments', attachmentId);
           await deleteDoc(attachmentRef);

           toast('success', 'Lampiran berhasil dihapus.');
           _renderTagihanDetailsPane(billId); 
       } catch (error) {
            toast('error', `Gagal menghapus: ${error.message}`);
       }
    });
}

function handlePayBill(id) {
    const bill = appState.bills.find(b => b.id === id);
    if (!bill) return;

    const remaining = bill.totalAmount - (bill.paidAmount || 0);
    const halfPayment = remaining / 2;

    const modalContent = `
        <div class="payment-modal-custom">
            <div class="payment-header">
                <span class="material-symbols-outlined">payments</span>
                <h3>Lakukan Pembayaran</h3>
            </div>
            <p>Untuk tagihan: <strong>${bill.description}</strong></p>
            
            <div class="payment-summary-display">
                <span>Sisa Tagihan</span>
                <strong>${fmtIDR(remaining)}</strong>
            </div>
            
            <form id="payment-form" data-id="${id}" data-bill-id="${id}" data-type="bill" novalidate>
                <div class="form-group">
                    <label for="amount">Jumlah Pembayaran</label>
                    <input type="text" id="amount" name="amount" class="idr-input payment-amount-input" value="${fmtIDR(remaining)}" required>
                </div>
                
                <div class="quick-pay-actions">
                    <button type="button" class="btn btn-secondary btn-sm" data-action="set-payment" data-amount="${remaining}">Bayar Lunas</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="set-payment" data-amount="${halfPayment}">Bayar Setengah</button>
                </div>
            </form>
        </div>
    `;

    const modal = createModal('payment', {
        title: '', // Kosongkan title default
        content: modalContent,
        actions: [
            { label: 'Batal', class: 'btn btn-secondary', action: 'close' },
            { label: 'Konfirmasi Bayar', class: 'btn btn-primary', action: 'submit-payment' }
        ]
    });

    // Sembunyikan header & footer default dari createModal
    modal.el.querySelector('.modal-header').style.display = 'none';
    
    // --- LISTENER TOMBOL CEPAT DI DALAM MODAL ---
    modal.el.addEventListener('click', e => {
        const target = e.target.closest('[data-action="set-payment"]');
        if (target) {
            const amountInput = modal.el.querySelector('#amount');
            const amount = target.dataset.amount;
            
            // Format angka sebelum dimasukkan
            const formattedAmount = fmtIDR(amount);
            
            if (amountInput) amountInput.value = formattedAmount;
            
            // PENTING: Panggil format ulang pada input agar nilai formatnya benar (Rp 1.000)
            _initAdvancedMoneyInput(modal.el);
        }
    });

    // PENTING: Inisialisasi input uang setelah modal selesai dibuat
    _initAdvancedMoneyInput(modal.el);
}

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

// =======================================================
// [ROMBAKAN] - Halaman Laporan (Pusat Laporan)
// =======================================================

async function renderLaporanPage() {
    _cleanupListeners();
    const container = $('#page-container');
    container.innerHTML = `<div class="loader-container"><div class="spinner"></div></div>`;

    // 1. Ambil data ringkasan terbaru
    const incomesSnapshot = await getDocs(query(incomesCol));
    const expensesSnapshot = await getDocs(query(expensesCol));
    const billsSnapshot = await getDocs(query(billsCol));
    
    // Hitung metrik utama
    const totalIncome = incomesSnapshot.docs.reduce((s, doc) => s + doc.data().amount, 0);
    const totalExpense = expensesSnapshot.docs.reduce((s, doc) => s + doc.data().amount, 0);
    const netProfit = totalIncome - totalExpense;
    const unpaidBills = billsSnapshot.docs.filter(d => d.data().status === 'unpaid').reduce((s, doc) => s + (doc.data().totalAmount - (doc.data().paidAmount || 0)), 0);

    // 2. Render layout halaman dengan scorecard ringkasan
    container.innerHTML = `
        <div class="toolbar">
            <h4 style="margin:0; flex-grow:1;">Pusat Laporan</h4>
            <button class="btn btn-primary" data-action="download-report-modal">
                <span class="material-symbols-outlined">download</span> Unduh Laporan
            </button>
        </div>
        <div class="analytics-grid">
            ${_renderScorecard('Total Pemasukan', fmtIDR(totalIncome), 'positive')}
            ${_renderScorecard('Total Pengeluaran', fmtIDR(totalExpense), 'negative')}
            ${_renderScorecard('Estimasi Laba Bersih', fmtIDR(netProfit), netProfit > 0 ? 'positive' : 'negative')}
            ${_renderScorecard('Total Tagihan Terutang', fmtIDR(unpaidBills), 'warn')}
        </div>
        <div class="card card-pad" style="margin-top: 1.5rem;">
            <h4>Riwayat Unduhan</h4>
            <p class="text-secondary">Fitur riwayat unduhan akan tersedia di pembaruan selanjutnya.</p>
        </div>
    `;

    // 3. Pasang listener untuk tombol unduh
    _attachListeners(container, {
        'download-report-modal': () => _showDownloadReportModal()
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

async function _showDownloadReportModal() {
    // Ambil data yang mungkin dibutuhkan untuk filter
    await _fetchMasterData(['projects', 'workers', 'suppliers']);

    const content = `
        <form id="download-report-form">
            <div class="form-group">
                <label for="report-type">Pilih Jenis Laporan</label>
                <select id="report-type">
                    <option value="" disabled selected>-- Pilih Laporan --</option>
                    <option value="laba_rugi">Laporan Laba Rugi</option>
                    <option value="arus_kas">Laporan Arus Kas</option>
                    <option value="rekap_gaji">Rekap Gaji Semua Pekerja</option>
                    <option value="rincian_gaji">Rincian Gaji per Pekerja</option>
                    <option value="material_proyek">Penggunaan Material per Proyek</option>
                </select>
            </div>
            
            <div id="dynamic-filters-container"></div>
        </form>
    `;

    const modal = createModal('downloadReport', {
        title: 'Unduh Laporan PDF',
        content,
        actions: [
            { label: 'Batal', action: 'close', class: 'btn btn-secondary' },
            { label: 'Unduh PDF', action: 'submit-download', class: 'btn btn-primary' }
        ],
        size: 'md'
    });

    const reportTypeSelect = modal.el.querySelector('#report-type');
    reportTypeSelect.addEventListener('change', () => {
        _renderDynamicReportFilters(reportTypeSelect.value);
    });

    modal.el.addEventListener('click', async e => {
        if (e.target.closest('[data-action="submit-download"]')) {
            const btn = e.target.closest('button');
            const form = modal.el.querySelector('form');
            const reportType = form.elements['report-type'].value;

            if (!reportType) {
                toast('warn', 'Silakan pilih jenis laporan terlebih dahulu.');
                return;
            }

            // Kumpulkan semua nilai filter
            const settings = { reportType };
            const filters = form.elements;
            if (filters['start-date']) settings.startDate = new Date(filters['start-date'].value);
            if (filters['end-date']) settings.endDate = new Date(filters['end-date'].value);
            if (filters['project-id']) settings.projectId = filters['project-id'].value;
            if (filters['worker-id']) settings.workerId = filters['worker-id'].value;

            btn.disabled = true;
            btn.innerHTML = `<span class="spinner"></span> Membuat Laporan...`;
            
            try {
                await _generatePdfReport(settings);
                modal.close();
            } catch (error) {
                console.error("Gagal buat PDF:", error);
                toast('error', `Gagal membuat PDF: ${error.message}`);
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Unduh PDF';
            }
        }
    });
}

function _renderDynamicReportFilters(reportType) {
    const container = $('#dynamic-filters-container');
    if (!container) return;

    let filtersHTML = `
        ${_createFormGroupHTML('start-date', 'Tanggal Mulai', '<input type="date" required>')}
        ${_createFormGroupHTML('end-date', 'Tanggal Selesai', '<input type="date" required>')}
    `;

    if (reportType === 'rincian_gaji') {
        const workerOptions = appState.workers.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
        filtersHTML += _createFormGroupHTML('worker-id', 'Pilih Pekerja', `<select required>${workerOptions}</select>`);
    } else if (reportType === 'material_proyek') {
        const projectOptions = appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        filtersHTML += _createFormGroupHTML('project-id', 'Pilih Proyek', `<select required>${projectOptions}</select>`);
    }
    
    container.innerHTML = filtersHTML;
    // Set default tanggal (bulan ini)
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];
    const startDateInput = container.querySelector('#start-date');
    const endDateInput = container.querySelector('#end-date');
    if(startDateInput) startDateInput.value = firstDay;
    if(endDateInput) endDateInput.value = lastDay;
}

async function _generatePdfReport(settings) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const addHeader = (title) => {
        doc.setFontSize(16);
        doc.text(`Laporan ${title}`, 14, 22);
        doc.setFontSize(10);
        doc.setTextColor(100);
        const filterText = `Periode: ${_formatDate(settings.startDate)} - ${_formatDate(settings.endDate)}`;
        doc.text(filterText, 14, 30);
    };

    let head = [], body = [], title = '', fileName = '';

    // Ambil data berdasarkan rentang tanggal
    const qIncome = query(incomesCol, where('date', '>=', settings.startDate), where('date', '<=', settings.endDate));
    const qExpense = query(expensesCol, where('date', '>=', settings.startDate), where('date', '<=', settings.endDate));
    const [incomeSnap, expenseSnap] = await Promise.all([getDocs(qIncome), getDocs(qExpense)]);
    const incomes = incomeSnap.docs.map(d => d.data());
    const expenses = expenseSnap.docs.map(d => d.data());

    switch (settings.reportType) {
        case 'laba_rugi':
            title = 'Laba Rugi';
            fileName = 'laba_rugi';
            
            const totalIncome = incomes.reduce((s, i) => s + i.amount, 0);
            const totalOpEx = expenses.filter(e => e.type === 'operasional').reduce((s, e) => s + e.amount, 0);
            const totalMatEx = expenses.filter(e => e.type === 'material').reduce((s, e) => s + e.amount, 0);
            const totalOtherEx = expenses.filter(e => e.type === 'lainnya').reduce((s, e) => s + e.amount, 0);
            const netProfit = totalIncome - (totalOpEx + totalMatEx + totalOtherEx);
            
            head = [['Keterangan', 'Jumlah']];
            body = [
                ['Total Pemasukan', fmtIDR(totalIncome)],
                ['Total Beban Material', `(${fmtIDR(totalMatEx)})`],
                ['Total Beban Operasional', `(${fmtIDR(totalOpEx)})`],
                ['Total Beban Lainnya', `(${fmtIDR(totalOtherEx)})`],
                [{ content: 'Laba Bersih', styles: { fontStyle: 'bold' } }, { content: fmtIDR(netProfit), styles: { fontStyle: 'bold' } }]
            ];
            break;

        case 'rekap_gaji':
            title = 'Rekap Gaji Pekerja';
            fileName = 'rekap_gaji';
            await _fetchMasterData(['workers']);
            const qAttendance = query(attendanceRecordsCol, where('date', '>=', settings.startDate), where('date', '<=', settings.endDate));
            const attendanceSnap = await getDocs(qAttendance);
            const records = attendanceSnap.docs.map(d => d.data());

            head = [['Nama Pekerja', 'Total Gaji']];
            const salaryMap = records.reduce((acc, rec) => {
                const pay = rec.status === 'half-day' ? (rec.pay / 2) : (rec.pay || 0);
                acc[rec.workerId] = (acc[rec.workerId] || 0) + pay;
                return acc;
            }, {});

            body = Object.entries(salaryMap).map(([workerId, total]) => {
                const worker = appState.workers.find(w => w.id === workerId);
                return [worker ? worker.name : 'N/A', fmtIDR(total)];
            });
            break;
            
        // Tambahkan case lain untuk report type lainnya di sini...

        default:
            throw new Error('Jenis laporan tidak dikenal.');
    }
    
    addHeader(title);
    doc.autoTable({
        head: head,
        body: body,
        startY: 40,
        theme: 'grid',
        headStyles: { fillColor: [26, 115, 232] }, // Warna biru Google
        styles: { font: 'Inter', fontSize: 10 },
    });

    doc.save(`laporan_${fileName}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast('success', 'PDF berhasil dibuat dan unduhan dimulai.');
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
    let content = '', title = `Tambah ${masterDataConfig[type].title}`;
    if(item) title = `Edit: ${item[masterDataConfig[type].nameField]}`;

    let extraFields = '';
    const nameField = masterDataConfig[type].nameField;
    
    if (type === 'materials') {
        extraFields = _createFormGroupHTML('unit', 'Satuan', `<input type="text" value="${item?.unit || ''}" required>`);
    } else if (type === 'suppliers') {
        const categoryOptions = [
            { value: 'Operasional', text: 'Operasional' }, 
            { value: 'Material', text: 'Material' }, 
            { value: 'Lainnya', text: 'Lainnya' }
        ];
        extraFields = createMasterDataSelect('itemCategory', 'Kategori', categoryOptions, item?.category || 'Lainnya');
    } else if (type === 'projects') {
        const projectTypeOptions = [
            { value: 'main_income', text: 'Pemasukan Utama' },
            { value: 'internal_expense', text: 'Biaya Internal (Beban)' }
        ];
        extraFields = `
            ${createMasterDataSelect('projectType', 'Jenis Proyek', projectTypeOptions, item?.projectType || 'main_income')}
            ${_createFormGroupHTML('budget', 'Budget', `<input type="text" class="idr-input" value="${fmtIDR(item?.budget || 0)}">`)}
        `;
    } else if (type === 'workers') {
        const professionOptions = appState.professions.map(p => ({ value: p.id, text: p.professionName }));
        const statusOptions = [{ value: 'active', text: 'Aktif' }, { value: 'inactive', text: 'Nonaktif' }];
        const projectWages = appState.projects.map(p => 
            _createFormGroupHTML(`project_wage_${p.id}`, `Gaji Proyek: ${p.projectName}`, `<input type="text" class="idr-input" value="${fmtIDR(item?.projectWages?.[p.id] || 0)}">`)
        ).join('');
        extraFields = `
            ${createMasterDataSelect('professionId', 'Jabatan', professionOptions, item?.professionId)}
            ${createMasterDataSelect('workerStatus', 'Status', statusOptions, item?.status || 'active')}
            <div class="project-wage-group"><legend>Gaji per Proyek</legend>${projectWages}</div>
        `;
    } else if (type === 'staff') {
        extraFields = `
            <div class="form-group">
                <label>Tipe Pembayaran</label>
                <select id="paymentType" name="paymentType">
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
            ${_createFormGroupHTML('itemName', 'Nama', `<input type="text" name="${nameField}" value="${item?.[nameField] || ''}" required>`)}
            ${extraFields}
        </form>
    `;
    
    // [Modals and Event Listeners remain the same]
    createModal('editMaster', { title, content, actions: [{label: 'Batal', action: 'close', class: 'btn btn-secondary'}, {label: 'Simpan', action: 'submit-master', class: 'btn btn-primary'}] })
    .el.addEventListener('click', async e => {
        if (e.target.closest('[data-action="submit-master"]')) {
            const form = $('#' + (id ? 'edit' : 'add') + '-master-item-form');
            const payload = _buildApiPayload(form);
            try {
                if (id) {
                    // Update: Gunakan updateDoc
                    await updateDoc(doc(db, 'teams', TEAM_ID, type, id), payload);
                } else {
                    // Add: Gunakan addDoc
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
    
    // Inisialisasi custom select dan input uang
    _initCustomSelects(); 
    _initAdvancedMoneyInput();
}

// =======================================================
//          SEKSI 7: NAVIGASI & EVENT LISTENERS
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
//          SEKSI 8: HELPER & INISIALISASI DESKTOP
// =======================================================

function _initTableShortcuts(pageContext) {
    document.addEventListener('keydown', e => {
        if (appState.activePage !== pageContext) return;

        // Hanya aktifkan jika tidak sedang mengetik di input field
        if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
            return;
        }

        const container = $('#sub-page-content');
        const items = Array.from(container.querySelectorAll('.dense-list-item[data-id], tr[data-id]'));
        if (items.length === 0) return;

        const currentFocused = container.querySelector('.is-focused');
        let currentIndex = items.findIndex(item => item === currentFocused);

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const nextIndex = (currentIndex + 1) % items.length;
            if (currentFocused) currentFocused.classList.remove('is-focused');
            items[nextIndex].classList.add('is-focused');
            items[nextIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prevIndex = (currentIndex - 1 + items.length) % items.length;
            if (currentFocused) currentFocused.classList.remove('is-focused');
            items[prevIndex].classList.add('is-focused');
            items[prevIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && currentFocused) {
            e.preventDefault();
            const billId = currentFocused.dataset.id;
            handleOpenBillDetail(billId);
        }
    });
}

function _renderScorecard(title, value, type) {
    return `
        <div class="card scorecard scorecard-${type}">
            <div class="scorecard-title">${title}</div>
            <div class="scorecard-value">${value}</div>
        </div>
    `;
}

/**
 * Merender grafik tren keuangan utama (Pemasukan vs. Pengeluaran) per bulan.
 * Menggunakan data dari appState.incomes dan appState.expenses.
 */
function _renderMainTrendChart() {
    const canvas = $('#main-trend-chart');
    if (!canvas) return;

    // 1. Siapkan label untuk 12 bulan
    const labels = Array.from({ length: 12 }, (_, i) => {
        return new Date(0, i).toLocaleString('id-ID', { month: 'short' });
    });

    // 2. Inisialisasi array data untuk pemasukan dan pengeluaran
    const incomeData = new Array(12).fill(0);
    const expenseData = new Array(12).fill(0);
    
    const currentYear = new Date().getFullYear();

    // 3. Kelompokkan data pemasukan per bulan
    appState.incomes.forEach(income => {
        const date = _getJSDate(income.date);
        if (date.getFullYear() === currentYear) {
            const month = date.getMonth();
            incomeData[month] += income.amount;
        }
    });

    // 4. Kelompokkan data pengeluaran per bulan
    appState.expenses.forEach(expense => {
        const date = _getJSDate(expense.date);
        if (date.getFullYear() === currentYear) {
            const month = date.getMonth();
            expenseData[month] += expense.amount;
        }
    });

    // 5. Konfigurasi dan buat grafik
    new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pemasukan',
                data: incomeData,
                backgroundColor: 'rgba(30, 142, 62, 0.7)', // Warna dari --success
                borderColor: 'rgba(30, 142, 62, 1)',
                borderWidth: 1,
                borderRadius: 4
            }, {
                label: 'Pengeluaran',
                data: expenseData,
                backgroundColor: 'rgba(217, 48, 37, 0.7)', // Warna dari --danger
                borderColor: 'rgba(217, 48, 37, 1)',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            // Format ringkas untuk sumbu Y (misal: 10jt, 500rb)
                            if (value >= 1000000) return (value / 1000000) + 'jt';
                            if (value >= 1000) return (value / 1000) + 'rb';
                            return value;
                        }
                    }
                },
                x: {
                    grid: {
                        display: false // Sembunyikan garis grid vertikal
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'top',
                    align: 'end'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${fmtIDR(context.raw)}`;
                        }
                    }
                }
            }
        }
    });
}
/**
 * Merender grafik donat untuk analisis pengeluaran per kategori.
 * Menggunakan data dari appState.expenses dan master kategori.
 */
function _renderExpenseCategoryChart() {
    const canvas = $('#expense-category-chart');
    if (!canvas) return;

    // 1. Gabungkan semua master data kategori menjadi satu
    const allCategories = [
        ...appState.operationalCategories,
        ...appState.materialCategories,
        ...appState.otherCategories
    ];

    // 2. Kelompokkan total pengeluaran berdasarkan ID kategori
    const expenseByCat = appState.expenses.reduce((acc, expense) => {
        const catId = expense.categoryId;
        if (catId) {
            acc[catId] = (acc[catId] || 0) + expense.amount;
        }
        return acc;
    }, {});

    // 3. Ubah data menjadi format yang lebih mudah diolah dan urutkan
    let categoryTotals = Object.entries(expenseByCat).map(([catId, total]) => {
        const category = allCategories.find(c => c.id === catId);
        return {
            name: category ? category.name : 'Tanpa Kategori',
            total: total
        };
    }).sort((a, b) => b.total - a.total);

    // 4. Batasi jumlah kategori yang ditampilkan (misal: 5 teratas)
    //    dan gabungkan sisanya ke "Lainnya"
    const maxCategories = 5;
    let finalLabels = [];
    let finalData = [];

    if (categoryTotals.length > maxCategories) {
        const topCategories = categoryTotals.slice(0, maxCategories);
        const otherTotal = categoryTotals.slice(maxCategories).reduce((sum, cat) => sum + cat.total, 0);
        
        finalLabels = topCategories.map(c => c.name);
        finalData = topCategories.map(c => c.total);
        
        finalLabels.push('Lainnya');
        finalData.push(otherTotal);
    } else {
        finalLabels = categoryTotals.map(c => c.name);
        finalData = categoryTotals.map(c => c.total);
    }
    
    // 5. Konfigurasi dan buat grafik donat
    new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: finalLabels,
            datasets: [{
                data: finalData,
                backgroundColor: [ // Palet warna Google
                    '#4285F4', '#34A853', '#FBBC05', '#EA4335', '#673AB7', '#9E9D24'
                ],
                borderColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-panel').trim(),
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 20
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = (context.raw / total * 100).toFixed(1);
                            return `${context.label}: ${fmtIDR(context.raw)} (${percentage}%)`;
                        }
                    }
                },
                // Plugin custom yang sudah Anda daftarkan untuk teks di tengah
                centerText: {} 
            }
        }
    });
}

function _initTagihanInteractiveListeners() {
    const container = $('#page-container');
    if (!container) return;

    container.addEventListener('click', e => {
        // Pastikan kita hanya bereaksi pada halaman tagihan
        if (appState.activePage !== 'tagihan') return;

        const billItem = e.target.closest('.dense-list-item[data-id], tr[data-id]');
        if (!billItem) return;

        const billId = billItem.dataset.id;
        const actionTarget = e.target.closest('[data-action]');
        
        if (actionTarget) {
            // Jika target memiliki data-action, prioritaskan itu
            const action = actionTarget.dataset.action;
            if (action === 'pay-bill') {
                handlePayBill(billId);
            } else if (action === 'more-bill-options') {
                // TODO: Tampilkan modal dengan opsi lain (Edit, Hapus, dll.)
                console.log('More options for bill:', billId);
                toast('info', 'Fitur Opsi Lanjutan belum diimplementasikan.');
            } else {
                handleOpenBillDetail(billId);
            }
        } else {
            // Jika tidak ada data-action spesifik yang diklik,
            // asumsikan klik di mana saja pada item adalah untuk membuka detail.
            handleOpenBillDetail(billId);
        }
    });
}

function _initLayoutToggle(pageContext) {
    const toggleBtn = document.getElementById('layout-toggle-btn');
    if (!toggleBtn) return;

    const viewKey = `${pageContext}_view`; // cth: 'tagihan_view'
    let currentView = localStorage.getItem(viewKey) || 'cards'; // Default 'cards'

    const updateView = () => {
        // Panggil kembali fungsi render utama untuk konten halaman
        // Fungsi ini harus sudah bisa menangani kedua jenis tampilan
        if (pageContext === 'tagihan') {
            _renderTagihanContent();
        }
        // Update ikon tombol untuk aksi berikutnya
        const icon = toggleBtn.querySelector('.material-symbols-outlined');
        if (localStorage.getItem(viewKey) === 'table') {
            icon.textContent = 'view_list';
            toggleBtn.title = 'Tampilan Daftar';
        } else {
            icon.textContent = 'table_rows';
            toggleBtn.title = 'Tampilan Tabel';
        }
    };

    toggleBtn.addEventListener('click', () => {
        let newView = (localStorage.getItem(viewKey) || 'cards') === 'cards' ? 'table' : 'cards';
        localStorage.setItem(viewKey, newView);
        updateView();
    });

    // Jalankan sekali saat inisialisasi untuk mengatur ikon yang benar
    updateView();
}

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

// =======================================================
//          SEKSI 9: TITIK MASUK UTAMA APLIKASI
// =======================================================
function main() {
    registerServiceWorker();
    setPersistence(auth, browserLocalPersistence).catch(e => console.warn("Persistence failed", e.code));
    onAuthStateChanged(auth, (user) => {
        if (user) {
            appState.justLoggedIn = !appState.currentUser;
            initializeAppSession(user);
        } else {
            $('#global-loader').style.display = 'none';
            $('#app-shell').style.display = 'flex';
            renderUI();
            initGlobalListeners();
            const signInButton = document.querySelector('[data-action="signin"]');
            if (signInButton) {
                signInButton.addEventListener('click', doSignIn);
            }
        }
    });
}

main();
