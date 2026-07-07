// --- System State ---
const state = {
    // Current stock levels (simulating IoT weight sensor DB integration)
    inventory: {
        bubuk_cokelat: 250.0, // gr
        susu: 1820.0,        // ml
        gula_cair: 1250.0,    // ml
        kopi: 800.0          // gr
    },
    limits: {
        bubuk_cokelat: 1000.0,
        susu: 2000.0,
        gula_cair: 1500.0,
        kopi: 1000.0
    },
    thresholds: {
        bubuk_cokelat: 300.0,
        susu: 1000.0,
        gula_cair: 500.0,
        kopi: 200.0
    },
    recipes: {
        "Es Cokelat Premium": { bubuk_cokelat: 30, susu: 150, gula_cair: 20 },
        "Es Kopi Susu": { kopi: 15, susu: 120, gula_cair: 25 }
    },
    cooler: {
        temp: 4.2,      // Celsius
        humidity: 62.5 // %
    },
    cart: [],
    financials: {
        income: 845000,
        ordersCount: 38
    }
};

// --- Page Navigation (SPA) ---
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function(e) {
        e.preventDefault();
        
        // Remove active class from nav
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        // Add active class to clicked
        this.classList.add('active');
        
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(sec => sec.classList.remove('active'));
        
        // Show target section
        const target = this.getAttribute('data-target');
        document.getElementById(`sec-${target}`).classList.add('active');
        
        // Update header titles
        updateHeaderTitle(target);
    });
});

function updateHeaderTitle(target) {
    const titleEl = document.getElementById('page-title');
    const subtitleEl = document.getElementById('page-subtitle');
    
    switch(target) {
        case 'dashboard':
            titleEl.textContent = "Dasbor Utama";
            subtitleEl.textContent = "Ringkasan performa bisnis dan status sistem terintegrasi Anda.";
            break;
        case 'pos':
            titleEl.textContent = "Point of Sale (POS) Kasir";
            subtitleEl.textContent = "Layanan pesanan penjualan minuman dan kalkulasi pembayaran kasir.";
            break;
        case 'iot':
            titleEl.textContent = "Monitoring Sensor IoT";
            subtitleEl.textContent = "Data pemantauan berat timbangan load-cell dan suhu penyimpanan real-time.";
            break;
        case 'ai':
            titleEl.textContent = "Prediksi Kebutuhan AI";
            subtitleEl.textContent = "Estimasi penjualan proaktif 7 hari ke depan oleh Random Forest Regressor.";
            break;
        case 'supplier':
            titleEl.textContent = "Supplier Hub";
            subtitleEl.textContent = "Kontak terintegrasi pemesanan bahan baku otomatis via WhatsApp.";
            break;
    }
}

// --- Cart Logic (POS Section) ---
function addToCart(name, price) {
    const existing = state.cart.find(item => item.name === name);
    if (existing) {
        existing.qty++;
    } else {
        state.cart.push({ name, price, qty: 1 });
    }
    renderCart();
}

function updateQty(name, amount) {
    const item = state.cart.find(item => item.name === name);
    if (!item) return;
    
    item.qty += amount;
    if (item.qty <= 0) {
        state.cart = state.cart.filter(i => i.name !== name);
    }
    renderCart();
}

function clearCart() {
    state.cart = [];
    renderCart();
}

function renderCart() {
    const cartList = document.getElementById('cart-list');
    cartList.innerHTML = '';
    
    if (state.cart.length === 0) {
        cartList.innerHTML = `
            <div class="empty-cart-msg">
                <i data-lucide="shopping-cart" class="huge-icon"></i>
                <p>Keranjang masih kosong</p>
            </div>
        `;
        lucide.createIcons();
        updateCartTotals(0);
        return;
    }
    
    let subtotal = 0;
    state.cart.forEach(item => {
        const itemTotal = item.price * item.qty;
        subtotal += itemTotal;
        
        const itemEl = document.createElement('div');
        itemEl.className = 'cart-item';
        itemEl.innerHTML = `
            <div class="cart-item-info">
                <h4>${item.name}</h4>
                <p>Rp ${(item.price).toLocaleString('id-ID')}</p>
            </div>
            <div class="cart-qty-ctrl">
                <button class="qty-btn" onclick="updateQty('${item.name}', -1)">-</button>
                <span class="qty-val">${item.qty}</span>
                <button class="qty-btn" onclick="updateQty('${item.name}', 1)">+</button>
            </div>
        `;
        cartList.appendChild(itemEl);
    });
    
    updateCartTotals(subtotal);
}

function updateCartTotals(subtotal) {
    const tax = Math.round(subtotal * 0.11);
    const total = subtotal + tax;
    
    document.getElementById('cart-subtotal').textContent = `Rp ${subtotal.toLocaleString('id-ID')}`;
    document.getElementById('cart-tax').textContent = `Rp ${tax.toLocaleString('id-ID')}`;
    document.getElementById('cart-total').textContent = `Rp ${total.toLocaleString('id-ID')}`;
}

// --- Checkout & QRIS / Receipt Modals ---
function checkout() {
    if (state.cart.length === 0) {
        alert("Pilih menu minuman terlebih dahulu.");
        return;
    }
    
    // Calculate total
    let subtotal = 0;
    state.cart.forEach(i => subtotal += i.price * i.qty);
    const tax = Math.round(subtotal * 0.11);
    const total = subtotal + tax;
    
    // Set up QRIS Modal
    document.getElementById('modal-total-text').textContent = `Total: Rp ${total.toLocaleString('id-ID')}`;
    
    // Generate QR using public API
    const qrData = `DrinkPOS_ID_1029_Amt_${total}`;
    document.getElementById('qris-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrData)}`;
    
    // Open Modal
    document.getElementById('checkout-modal').classList.add('active');
}

function confirmPayment() {
    // Hide Checkout Modal
    document.getElementById('checkout-modal').classList.remove('active');
    
    // Process stock reduction based on recipes
    let orderDescriptionHTML = '';
    let subtotal = 0;
    
    state.cart.forEach(item => {
        const itemTotal = item.price * item.qty;
        subtotal += itemTotal;
        
        orderDescriptionHTML += `
            <div class="receipt-row mt-1">
                <span>${item.name} (x${item.qty})</span>
                <span>Rp ${itemTotal.toLocaleString('id-ID')}</span>
            </div>
        `;
        
        // Subtract from inventory
        const recipe = state.recipes[item.name];
        if (recipe) {
            for (let ing in recipe) {
                state.inventory[ing] -= recipe[ing] * item.qty;
                if (state.inventory[ing] < 0) state.inventory[ing] = 0; // prevent negative
            }
        }
    });
    
    const tax = Math.round(subtotal * 0.11);
    const total = subtotal + tax;
    
    // Add to dashboard metrics
    state.financials.income += total;
    state.financials.ordersCount += state.cart.reduce((acc, item) => acc + item.qty, 0);
    
    // Build receipt modal
    const receiptId = Math.floor(Math.random() * 9000) + 10000;
    document.getElementById('receipt-id').textContent = receiptId;
    document.getElementById('receipt-items-list').innerHTML = orderDescriptionHTML;
    document.getElementById('receipt-tax').textContent = `Rp ${tax.toLocaleString('id-ID')}`;
    document.getElementById('receipt-total').textContent = `Rp ${total.toLocaleString('id-ID')}`;
    
    // Display Receipt
    document.getElementById('receipt-modal').classList.add('active');
    
    // Update visuals
    updateAllUI();
    
    // Clear cart
    clearCart();
}

function closeReceipt() {
    document.getElementById('receipt-modal').classList.remove('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

// --- UI Sync (Cylinders, Dashboard, Sliders, and Warnings) ---
function updateAllUI() {
    // 1. Dashboard Metrics
    document.getElementById('dash-income').textContent = `Rp ${state.financials.income.toLocaleString('id-ID')}`;
    document.getElementById('dash-orders').textContent = `${state.financials.ordersCount} cup`;
    document.getElementById('dash-temp').textContent = `${state.cooler.temp.toFixed(1)} °C`;
    
    // 2. Timbangan IoT Cylinder Heights (percentage)
    for (let ing in state.inventory) {
        if (ing === 'kopi') continue; // kopi not visualized in gauge, only in AI table
        
        const wt = state.inventory[ing];
        const limit = state.limits[ing];
        const pct = Math.round((wt / limit) * 100);
        
        // Update cylinder
        const gaugeEl = document.getElementById(`gauge-${ing}`);
        const textEl = document.getElementById(`txt-gauge-${ing}`);
        const labelEl = document.getElementById(`lbl-weight-${ing}`);
        const miniWeightEl = document.getElementById(`mini-weight-${ing}`);
        
        if (gaugeEl) {
            gaugeEl.style.setProperty('--percent', `${pct}%`);
            textEl.textContent = `${pct}%`;
            
            const unit = ing === 'bubuk_cokelat' ? 'gr' : 'ml';
            labelEl.textContent = `${wt.toFixed(1)} ${unit} / ${limit} ${unit}`;
            
            if (miniWeightEl) {
                miniWeightEl.textContent = `${wt.toFixed(1)} ${unit}`;
            }
            
            // Warnings toggle
            const isCritical = wt < state.thresholds[ing];
            if (isCritical) {
                gaugeEl.classList.add('warning-pulse');
                if (miniWeightEl) miniWeightEl.className = 'inv-weight text-red';
            } else {
                gaugeEl.classList.remove('warning-pulse');
                if (miniWeightEl) miniWeightEl.className = 'inv-weight';
            }
        }
    }
    
    // 3. AI Prediction Table Sync
    document.getElementById('ai-stock-cokelat').textContent = `${state.inventory.bubuk_cokelat.toFixed(1)} gr`;
    document.getElementById('ai-stock-susu').textContent = `${state.inventory.susu.toLocaleString('id-ID', {minimumFractionDigits:1})} ml`;
    document.getElementById('ai-stock-gula').textContent = `${state.inventory.gula_cair.toLocaleString('id-ID', {minimumFractionDigits:1})} ml`;
    
    // Deficit calculations
    const reqCokelat = 540;
    const reqSusu = 2700;
    const defCokelat = Math.max(0, reqCokelat - state.inventory.bubuk_cokelat);
    const defSusu = Math.max(0, reqSusu - state.inventory.susu);
    
    document.getElementById('ai-buy-cokelat').textContent = `${defCokelat.toFixed(1)} gr`;
    document.getElementById('ai-buy-susu').textContent = `${defSusu.toFixed(1)} ml`;
    
    // Toggle red warnings in AI table
    document.getElementById('ai-stock-cokelat').className = state.inventory.bubuk_cokelat < state.thresholds.bubuk_cokelat ? 'text-red' : '';
    document.getElementById('ai-stock-susu').className = state.inventory.susu < state.thresholds.susu ? 'text-red' : '';
    
    // 4. Alert Banner & Badge Notification Count
    let alarmsCount = 0;
    let notificationsText = "Semua sistem berjalan normal.";
    let detailText = "IoT & AI berjalan optimal.";
    
    if (state.inventory.bubuk_cokelat < state.thresholds.bubuk_cokelat) {
        alarmsCount++;
        notificationsText = "1 Stok Menipis";
        detailText = "Bubuk Cokelat di bawah 300gr!";
    }
    if (state.cooler.temp > 8.0) {
        alarmsCount++;
        notificationsText = `${alarmsCount} Alarm Sistem`;
        detailText = `Suhu kulkas ${state.cooler.temp.toFixed(1)}°C (Melebihi 8°C!)`;
    }
    
    const bellBadge = document.getElementById('bell-badge');
    const iotBadge = document.getElementById('iot-badge');
    const alertCard = document.getElementById('alert-card');
    const dashAlert = document.getElementById('dash-alert');
    const dashAlertDetail = document.getElementById('dash-alert-detail');
    
    if (alarmsCount > 0) {
        bellBadge.style.display = 'block';
        iotBadge.style.display = 'block';
        iotBadge.textContent = alarmsCount;
        
        dashAlert.textContent = notificationsText;
        dashAlertDetail.textContent = detailText;
        alertCard.querySelector('.stat-icon').className = 'stat-icon stock-alert danger';
    } else {
        bellBadge.style.display = 'none';
        iotBadge.style.display = 'none';
        
        dashAlert.textContent = "Sistem Normal";
        dashAlertDetail.textContent = "Kapasitas & Suhu optimal.";
        alertCard.querySelector('.stat-icon').className = 'stat-icon stock-alert warn'; // fallback yellow
    }
    
    // Sync ranges sliders bubbles
    document.getElementById('bubble-cokelat').textContent = `${state.inventory.bubuk_cokelat.toFixed(0)} gr`;
    document.getElementById('bubble-temp').textContent = `${state.cooler.temp.toFixed(1)} °C`;
}

// --- Sensor hardware manual sliders simulation ---
function simulateCokelat(value) {
    state.inventory.bubuk_cokelat = parseFloat(value);
    updateAllUI();
}

function simulateTemp(value) {
    state.cooler.temp = parseFloat(value);
    
    // Temperature display circle color sync
    const tempCircle = document.getElementById('temp-display-circle').querySelector('.temp-circle');
    const tempDisplay = document.getElementById('iot-cooler-temp');
    
    tempDisplay.textContent = state.cooler.temp.toFixed(1);
    
    if (state.cooler.temp > 8.0) {
        tempCircle.classList.add('alert');
    } else {
        tempCircle.classList.remove('alert');
    }
    
    updateAllUI();
}

// --- Supplier Hub WhatsApp click links handler ---
function orderSupplier(ingredient, deficit) {
    const contacts = {
        bubuk_cokelat: { name: "Penyuplai Cokelat Parepare", phone: "6281234567890", unit: "gram" },
        susu: { name: "Distributor Susu Segar Sulsel", phone: "6283456789012", unit: "ml" }
    };
    
    const supplier = contacts[ingredient];
    if (!supplier) return;
    
    const message = `Halo ${supplier.name}, kami dari kedai DrinkPOS. Ingin memesan bahan baku ${ingredient.replace('_', ' ')} sebanyak ${deficit.toFixed(0)} ${supplier.unit} untuk restok proaktif.`;
    const encoded = encodeURIComponent(message);
    const url = `https://wa.me/${supplier.phone}?text=${encoded}`;
    
    window.open(url, '_blank');
}

// --- Chart.js Weekly sales analytics initialization ---
function initSalesChart() {
    const ctx = document.getElementById('salesChart').getContext('2d');
    
    // Create modern gradient glows for chart lines
    const primaryGradient = ctx.createLinearGradient(0, 0, 0, 300);
    primaryGradient.addColorStop(0, 'rgba(99, 102, 241, 0.4)');
    primaryGradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');
    
    const accentGradient = ctx.createLinearGradient(0, 0, 0, 300);
    accentGradient.addColorStop(0, 'rgba(16, 185, 129, 0.4)');
    accentGradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'],
            datasets: [
                {
                    label: 'Es Cokelat Premium (Cup)',
                    data: [22, 24, 25, 28, 38, 55, 60],
                    borderColor: '#6366F1',
                    backgroundColor: primaryGradient,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointBackgroundColor: '#6366F1'
                },
                {
                    label: 'Es Kopi Susu (Cup)',
                    data: [18, 20, 21, 22, 31, 48, 52],
                    borderColor: '#10B981',
                    backgroundColor: accentGradient,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointBackgroundColor: '#10B981'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#9CA3AF',
                        font: {
                            family: 'Plus Jakarta Sans',
                            size: 11
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.03)'
                    },
                    ticks: {
                        color: '#9CA3AF'
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.03)'
                    },
                    ticks: {
                        color: '#9CA3AF'
                    }
                }
            }
        }
    });
}

// --- Initializing Application ---
window.onload = function() {
    lucide.createIcons();
    initSalesChart();
    updateAllUI();
};