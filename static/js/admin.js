document.addEventListener('DOMContentLoaded', async () => {
    const currentPath = window.location.pathname;

    // LOGIKA HALAMAN LOGIN ADMIN
    if (currentPath === '/login' || currentPath.endsWith('admin_login.html')) {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const username = document.getElementById('username').value;
                const password = document.getElementById('password').value;
                const errorDiv = document.getElementById('error-message');

                try {
                    const response = await fetch('/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, password })
                    });

                    const data = await response.json();
                    if (response.ok && data.query_status === 'success') {
                        if (data.payload.role !== 'manager') {
                            errorDiv.textContent = 'Akses ditolak. Hanya role manager yang dapat masuk.';
                            errorDiv.classList.remove('hidden');
                            return;
                        }

                        localStorage.setItem('session_token', data.payload.session_token);
                        localStorage.setItem('username', data.payload.username);
                        localStorage.setItem('role', data.payload.role);

                        window.location.href = '/admin';
                    } else {
                        errorDiv.textContent = data.message || 'Login gagal';
                        errorDiv.classList.remove('hidden');
                    }
                } catch (error) {
                    errorDiv.textContent = 'Koneksi ke server gagal';
                    errorDiv.classList.remove('hidden');
                    console.error('Error:', error);
                }
            });
        }
        return;
    }

    // LOGIKA HALAMAN DASHBOARD ADMIN

    // Cek Session Login
    const token = localStorage.getItem('session_token');
    const role = localStorage.getItem('role');
    const username = localStorage.getItem('username');
    if (!token || role !== 'manager' || !username) {
        window.location.href = '/login';
        return;
    }

    try {
        const validateRes = await fetch('/auth/session/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, session_token: token })
        });
        if (!validateRes.ok) throw new Error('Invalid session');
    } catch (e) {
        localStorage.clear();
        window.location.href = '/login';
        return;
    }

    try {
        const profileRes = await fetch('/auth/me', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, session_token: token })
        });
        if (profileRes.ok) {
            const profileData = await profileRes.json();
            const fullName = profileData.payload?.full_name || profileData.data?.full_name || username;
            document.getElementById('adminUsernameDisplay').innerText = `Selamat datang, ${fullName}`;
        } else {
            document.getElementById('adminUsernameDisplay').innerText = `Selamat datang, ${username}`;
        }
    } catch (e) {
        document.getElementById('adminUsernameDisplay').innerText = `Selamat datang, ${username}`;
    }

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.clear();
        window.location.href = '/login';
    });

    // Tab Navigation
    const navLinks = document.querySelectorAll('.nav-link');
    const contentSections = document.querySelectorAll('.content-section');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href').substring(1);

            // Update Active Link
            navLinks.forEach(nl => {
                nl.classList.remove('active', 'bg-white', 'text-black');
                nl.classList.add('text-white', 'hover:bg-white', 'hover:text-black');
            });
            link.classList.add('active', 'bg-white', 'text-black');
            link.classList.remove('text-white', 'hover:bg-white', 'hover:text-black');

            // Update Active Section
            contentSections.forEach(sec => {
                sec.classList.add('hidden');
                sec.classList.remove('active');
            });
            const targetSection = document.getElementById(targetId);
            if (targetSection) {
                targetSection.classList.remove('hidden');
                targetSection.classList.add('active');
            }

            // Hide/Show Location Selector
            const locContainer = document.getElementById('location-selector-container');
            if (locContainer) {
                if (targetId === 'settings') {
                    locContainer.classList.add('hidden');
                } else {
                    locContainer.classList.remove('hidden');
                }
            }

            // Fetch specific data if needed
            if (targetId === 'transactions') {
                fetchTransactions();
            } else if (targetId === 'stations') {
                fetchStationsForLocation();
            } else if (targetId === 'dashboard') {
                fetchDashboardOverview();
            } else if (targetId === 'settings') {
                fetchSettings();
            }
        });
    });

    // Global Location Handling
    async function fetchLocations() {
        const select = document.getElementById('globalLocationSelect');
        try {
            const locRes = await fetch('/locations', {
                headers: {
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                }
            });
            const locData = await locRes.json();

            if (locData.query_status === 'success' && locData.payload.locations.length > 0) {
                select.innerHTML = '';
                locData.payload.locations.forEach(loc => {
                    const option = document.createElement('option');
                    option.value = loc.id;
                    option.textContent = loc.location_name;
                    select.appendChild(option);
                });

                // Trigger data fetch for initial load depending on active tab
                triggerDataFetch();
            } else {
                select.innerHTML = '<option value="">No locations found</option>';
            }
        } catch (error) {
            console.error('Error fetching locations:', error);
            select.innerHTML = '<option value="">Error loading locations</option>';
        }
    }

    document.getElementById('globalLocationSelect').addEventListener('change', () => {
        triggerDataFetch();
    });

    function triggerDataFetch() {
        const activeSection = document.querySelector('.content-section.active');
        if (activeSection && activeSection.id === 'transactions') {
            fetchTransactions();
        } else if (activeSection && activeSection.id === 'stations') {
            fetchStationsForLocation();
        } else if (activeSection && activeSection.id === 'dashboard') {
            fetchDashboardOverview();
        } else if (activeSection && activeSection.id === 'settings') {
            fetchSettings();
        }
    }

    // Edit Locations
    let currentLocationData = null;

    const editLocModal = document.getElementById('edit-location-modal');
    const editLocForm = document.getElementById('edit-location-form');
    const cancelEditLoc = document.getElementById('cancel-edit-location');
    const editLocBtn = document.getElementById('edit-location-btn');

    editLocBtn.addEventListener('click', () => {
        if (!currentLocationData) return;
        document.getElementById('edit_loc_id').value = currentLocationData.id;
        document.getElementById('edit_loc_name').value = currentLocationData.location_name || '';
        document.getElementById('edit_loc_address').value = currentLocationData.address || '';
        document.getElementById('edit_loc_open_time').value = currentLocationData.open_time || '';
        document.getElementById('edit_loc_close_time').value = currentLocationData.close_time || '';
        document.getElementById('edit_loc_phone').value = currentLocationData.phone || '';
        document.getElementById('edit_loc_active').value = String(currentLocationData.active ?? true);
        editLocModal.classList.remove('hidden');
    });

    cancelEditLoc.addEventListener('click', () => {
        editLocModal.classList.add('hidden');
    });

    editLocForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const locId = document.getElementById('edit_loc_id').value;
        const payload = {
            id: locId,
            location_name: document.getElementById('edit_loc_name').value,
            address: document.getElementById('edit_loc_address').value,
            open_time: document.getElementById('edit_loc_open_time').value,
            close_time: document.getElementById('edit_loc_close_time').value,
            phone: document.getElementById('edit_loc_phone').value,
            active: document.getElementById('edit_loc_active').value === 'true'
        };
        try {
            const res = await fetch(`/locations/${locId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && (data.query_status === 'success' || data.status === 'success')) {
                alert('Lokasi berhasil diperbarui!');
                editLocModal.classList.add('hidden');
                fetchLocations();
                fetchStationsForLocation();
            } else {
                alert('Gagal memperbarui lokasi: ' + (data.message || 'Error tidak diketahui'));
            }
        } catch (err) {
            alert('Koneksi ke server gagal.');
        }
    });

    // Fetch and Render Stations
    async function fetchStationsForLocation() {
        const locationId = document.getElementById('globalLocationSelect').value;
        const grid = document.getElementById('stations-grid');
        const infoCard = document.getElementById('location-info-card');

        if (!locationId) {
            grid.innerHTML = '<p class="text-gray-400">Pilih lokasi terlebih dahulu.</p>';
            infoCard.classList.add('hidden');
            return;
        }

        // Fetch location detail
        try {
            const locRes = await fetch('/locations', {
                headers: {
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                }
            });
            const locData = await locRes.json();
            if (locData.query_status === 'success') {
                const loc = locData.payload.locations.find(l => l.id === locationId);
                if (loc) {
                    currentLocationData = loc;
                    document.getElementById('loc-info-name').textContent = loc.location_name;
                    document.getElementById('loc-info-address').textContent = loc.address || '-';
                    document.getElementById('loc-info-hours').textContent = `${loc.open_time || '-'} – ${loc.close_time || '-'}`;
                    document.getElementById('loc-info-phone').textContent = loc.phone || '-';
                    const statusEl = document.getElementById('loc-info-status');
                    statusEl.textContent = loc.active ? 'Active' : 'Inactive';
                    statusEl.className = `text-sm px-2 py-0.5 rounded-full font-semibold ${loc.active ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`;
                    infoCard.classList.remove('hidden');
                }
            }
        } catch (e) { /* silently ignore */ }

        // Fetch stations
        grid.innerHTML = '<p class="text-gray-400 col-span-3">Memuat station..</p>';
        try {
            const res = await fetch(`/locations/${locationId}/stations`, {
                headers: {
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                }
            });
            const data = await res.json();
            if (data.query_status === 'success') {
                renderStations(data.payload.stations, locationId);
            } else {
                grid.innerHTML = '<p class="text-red-400">Gagal memuat station.</p>';
            }
        } catch (err) {
            grid.innerHTML = '<p class="text-red-400">Koneksi ke server gagal.</p>';
        }
    }

    function renderStations(stations, locationId) {
        const grid = document.getElementById('stations-grid');
        grid.innerHTML = '';
        if (!stations || stations.length === 0) {
            grid.innerHTML = '<p class="text-gray-400 col-span-3">Belum ada station.</p>';
            return;
        }
        stations.forEach(st => {
            const statusColors = {
                available: 'bg-green-900 text-green-300',
                occupied: 'bg-red-900 text-red-300'
            };
            const statusColor = statusColors[st.status] || 'bg-gray-700 text-gray-300';
            const activeLabel = st.active
                ? '<span class="text-xs px-2 py-0.5 rounded-full font-semibold bg-green-900 text-green-300">Active</span>'
                : '<span class="text-xs px-2 py-0.5 rounded-full font-semibold bg-red-900 text-red-300">Inactive</span>';

            const card = document.createElement('div');
            card.className = 'bg-[#1C1C1E] rounded-lg p-5 border border-[#2C2C2E] flex flex-col gap-3';
            card.innerHTML = `
                <div class="flex items-start justify-between">
                    <div>
                        <p class="text-white font-bold">${st.station_name || st.id}</p>
                        <p class="text-gray-400 text-sm">${st.console_type || '-'}</p>
                    </div>
                    ${activeLabel}
                </div>
                <div class="flex items-center justify-between">
                    <div>
                        <p class="text-gray-400 text-xs">Harga/jam</p>
                        <p class="text-white text-sm font-semibold">Rp ${(st.price_per_hour || 0).toLocaleString('id-ID')}</p>
                    </div>
                    <span class="text-xs font-semibold ${st.status === 'available' ? 'text-green-400' : 'text-red-400'}">
                        ● ${st.status ? st.status.charAt(0).toUpperCase() + st.status.slice(1) : '-'}
                    </span>
                </div>
                <button class="edit-station-btn mt-1 px-3 py-1.5 bg-white text-black text-xs font-bold uppercase rounded-lg hover:bg-gray-200 transition-colors"
                    data-station='${JSON.stringify(st)}' data-location="${locationId}">
                    ✏️ Edit Station
                </button>
            `;
            grid.appendChild(card);
        });

        // Attach edit listeners
        document.querySelectorAll('.edit-station-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const st = JSON.parse(btn.getAttribute('data-station'));
                openEditStationModal(st);
            });
        });
    }

    // Add Stations
    const addStBtn = document.getElementById('add-station-btn');
    const addStModal = document.getElementById('add-station-modal');
    const cancelAddSt = document.getElementById('cancel-add-station');
    const addStForm = document.getElementById('add-station-form');

    addStBtn.addEventListener('click', () => addStModal.classList.remove('hidden'));
    cancelAddSt.addEventListener('click', () => { addStModal.classList.add('hidden'); addStForm.reset(); });

    addStForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const locationId = document.getElementById('globalLocationSelect').value;
        const payload = {
            id: document.getElementById('st_id').value,
            station_name: document.getElementById('st_name').value,
            console_type: document.getElementById('st_console_type').value,
            price_per_hour: parseInt(document.getElementById('st_price').value, 10),
            active: document.getElementById('st_active').value === 'true',
            status: 'available'
        };
        try {
            const res = await fetch(`/locations/${locationId}/stations`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && (data.query_status === 'success' || data.status === 'success')) {
                alert('Station berhasil ditambahkan!');
                addStModal.classList.add('hidden');
                addStForm.reset();
                fetchStationsForLocation();
            } else {
                alert('Gagal menambahkan station: ' + (data.message || 'Error tidak diketahui'));
            }
        } catch (err) {
            alert('Koneksi ke server gagal.');
        }
    });

    // Edit Stations
    const editStModal = document.getElementById('edit-station-modal');
    const cancelEditSt = document.getElementById('cancel-edit-station');
    const editStForm = document.getElementById('edit-station-form');

    function openEditStationModal(st) {
        document.getElementById('edit_st_id').value = st.id;
        document.getElementById('edit_st_id_display').value = st.id;
        document.getElementById('edit_st_name').value = st.station_name || '';
        document.getElementById('edit_st_console_type').value = st.console_type || 'PlayStation 5';
        document.getElementById('edit_st_price').value = st.price_per_hour || 0;
        document.getElementById('edit_st_active').value = String(st.active ?? true);
        editStModal.classList.remove('hidden');
    }

    cancelEditSt.addEventListener('click', () => editStModal.classList.add('hidden'));

    editStForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const locationId = document.getElementById('globalLocationSelect').value;
        const stId = document.getElementById('edit_st_id').value;
        const payload = {
            id: stId,
            station_name: document.getElementById('edit_st_name').value,
            console_type: document.getElementById('edit_st_console_type').value,
            price_per_hour: parseInt(document.getElementById('edit_st_price').value, 10),
            active: document.getElementById('edit_st_active').value === 'true',
            status: 'available'
        };
        try {
            const res = await fetch(`/locations/${locationId}/stations`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && (data.query_status === 'success' || data.status === 'success')) {
                alert('Station berhasil diperbarui!');
                editStModal.classList.add('hidden');
                fetchStationsForLocation();
            } else {
                alert('Gagal memperbarui station: ' + (data.message || 'Error tidak diketahui'));
            }
        } catch (err) {
            alert('Koneksi ke server gagal.');
        }
    });

    // Add Locations
    const addLocBtn = document.getElementById('add-location-btn');
    const addLocModal = document.getElementById('add-location-modal');
    const cancelAddLocBtn = document.getElementById('cancel-add-location');
    const addLocForm = document.getElementById('add-location-form');

    if (addLocBtn && addLocModal) {
        addLocBtn.addEventListener('click', () => {
            addLocModal.classList.remove('hidden');
        });

        cancelAddLocBtn.addEventListener('click', () => {
            addLocModal.classList.add('hidden');
            addLocForm.reset();
        });

        addLocForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const payload = {
                id: document.getElementById('loc_id').value,
                location_name: document.getElementById('loc_name').value,
                address: document.getElementById('loc_address').value,
                open_time: document.getElementById('loc_open_time').value,
                close_time: document.getElementById('loc_close_time').value,
                phone: document.getElementById('loc_phone').value,
                active: document.getElementById('loc_active').value === 'true'
            };

            try {
                const response = await fetch('/locations', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Username': localStorage.getItem('username') || '',
                        'X-Session-Token': localStorage.getItem('session_token') || ''
                    },
                    body: JSON.stringify(payload)
                });

                const data = await response.json();
                if (response.ok && (data.query_status === 'success' || data.status === 'success')) {
                    alert('Lokasi berhasil ditambahkan!');
                    addLocModal.classList.add('hidden');
                    addLocForm.reset();
                    fetchLocations(); // reload locations
                } else {
                    alert('Gagal menambahkan lokasi: ' + (data.message || 'Error tidak diketahui'));
                }
            } catch (error) {
                console.error('Error adding location:', error);
                alert('Koneksi ke server gagal.');
            }
        });
    }

    // Dashboard Overview and Charts
    let revenueChartInstance = null;
    let stationChartInstance = null;

    async function fetchDashboardOverview() {
        const locationId = document.getElementById('globalLocationSelect').value;
        if (!locationId) return;

        try {
            // Fetch Stations & Transactions in parallel
            const [stationsRes, trxRes] = await Promise.all([
                fetch(`/locations/${locationId}/stations`, {
                    headers: {
                        'X-Username': localStorage.getItem('username') || '',
                        'X-Session-Token': localStorage.getItem('session_token') || ''
                    }
                }),
                fetch(`/locations/${locationId}/transactions`, {
                    headers: {
                        'X-Username': localStorage.getItem('username') || '',
                        'X-Session-Token': localStorage.getItem('session_token') || ''
                    }
                })
            ]);

            const stationsData = await stationsRes.json();
            const trxData = await trxRes.json();

            if (stationsData.query_status === 'success' && trxData.query_status === 'success') {
                const stations = stationsData.payload.stations || [];
                const transactions = (trxData.payload.transactions || []).filter(t => (t.type || t.booking_type || '').toLowerCase() !== 'extend');

                // 1. Available Stations (Active & Available)
                const available = stations.filter(s => s.status === 'available' && s.active).length;
                document.getElementById('available-stations').textContent = available;

                // 2. Active Sessions (Occupied)
                const active = stations.filter(s => s.status === 'occupied').length;
                document.getElementById('active-sessions').textContent = active;

                // 3. Stats Hari Ini
                const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
                const todayTrx = transactions.filter(t => {
                    const isToday = (t.booking_date || '').startsWith(todayStr);
                    const isInvalid = ['expire', 'expired', 'pending'].includes((t.payment_status || '').toLowerCase());
                    return isToday && !isInvalid;
                });

                document.getElementById('today-transactions').textContent = todayTrx.length;

                const revenue = todayTrx
                    .filter(t => ['settlement', 'paid'].includes((t.payment_status || '').toLowerCase()))
                    .reduce((sum, t) => sum + (t.payment_amount || 0), 0);

                document.getElementById('total-revenue').textContent = `Rp ${revenue.toLocaleString('id-ID')}`;

                // Update Charts
                updateDashboardCharts(transactions);
            }
        } catch (error) {
            console.error('Error fetching dashboard overview:', error);
        }
    }

    function updateDashboardCharts(transactions) {
        // Prepare last 7 days labels
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            last7Days.push(d.toLocaleDateString('en-CA')); // YYYY-MM-DD
        }

        // 1. Revenue Bar Chart
        const revenueData = last7Days.map(date => {
            return transactions
                .filter(t => (t.booking_date || '').startsWith(date) && ['settlement', 'paid'].includes((t.payment_status || '').toLowerCase()))
                .reduce((sum, t) => sum + (t.payment_amount || 0), 0);
        });

        const revCanvas = document.getElementById('revenueChart');
        if (revCanvas) {
            const ctx = revCanvas.getContext('2d');
            if (revenueChartInstance) revenueChartInstance.destroy();
            revenueChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: last7Days.map(d => d.split('-').slice(1).reverse().join('/')),
                    datasets: [{
                        label: 'Pendapatan',
                        data: revenueData,
                        backgroundColor: '#3B82F6',
                        borderRadius: 6,
                        hoverBackgroundColor: '#60A5FA'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255,255,255,0.05)' },
                            ticks: { color: '#9CA3AF', callback: (val) => 'Rp ' + val.toLocaleString('id-ID') }
                        },
                        x: { grid: { display: false }, ticks: { color: '#9CA3AF' } }
                    }
                }
            });
        }

        // 2. Station Usage Pie Chart
        const recentTrx = transactions.filter(t => {
            const d = (t.booking_date || '').slice(0, 10);
            const isExpired = ['expire', 'expired', 'pending'].includes((t.payment_status || '').toLowerCase());
            return d >= last7Days[0] && d <= last7Days[6] && !isExpired;
        });

        const usageMap = {};
        recentTrx.forEach(t => {
            const sId = t.station_id || 'Unknown';
            usageMap[sId] = (usageMap[sId] || 0) + 1;
        });

        const sortedStations = Object.entries(usageMap).sort((a, b) => b[1] - a[1]).slice(0, 7);
        const stLabels = sortedStations.map(s => s[0]);
        const stData = sortedStations.map(s => s[1]);

        const stCanvas = document.getElementById('stationChart');
        if (stCanvas) {
            const ctx = stCanvas.getContext('2d');
            if (stationChartInstance) stationChartInstance.destroy();
            stationChartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: stLabels,
                    datasets: [{
                        data: stData,
                        backgroundColor: [
                            '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'
                        ],
                        borderWidth: 0,
                        hoverOffset: 10
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            position: 'right',
                            labels: { color: '#9CA3AF', padding: 20, usePointStyle: true, font: { size: 11 } }
                        }
                    }
                }
            });
        }
    }

    // 3. Fetch Transactions
    let allTransactions = []; // cache for client-side filtering

    async function fetchTransactions() {
        const tbody = document.getElementById('transactions-table');
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-gray-400">Memuat transaksi..</td></tr>';

        try {
            const locationId = document.getElementById('globalLocationSelect').value;
            if (!locationId) {
                throw new Error('No location selected');
            }

            const trxRes = await fetch(`/locations/${locationId}/transactions`, {
                headers: {
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                }
            });
            const trxData = await trxRes.json();

            if (trxData.query_status === 'success') {
                allTransactions = (trxData.payload.transactions || [])
                    .filter(t => !['expire', 'expired'].includes((t.payment_status || '').toLowerCase()))
                    .filter(t => (t.type || t.booking_type || '').toLowerCase() !== 'extend');

                // Populate station filter dropdown
                const stationSelect = document.getElementById('station-filter');
                const currentStation = stationSelect.value;
                stationSelect.innerHTML = '<option value="">Semua Station</option>';
                const stationIds = [...new Set(allTransactions.map(t => t.station_id).filter(Boolean))];
                stationIds.sort().forEach(id => {
                    const opt = document.createElement('option');
                    opt.value = id;
                    opt.textContent = id;
                    stationSelect.appendChild(opt);
                });
                stationSelect.value = currentStation;

                applyFilters();
            } else {
                throw new Error('Failed to load transactions');
            }
        } catch (error) {
            console.error('Error fetching transactions:', error);
            document.getElementById('transactions-table').innerHTML =
                '<tr><td colspan="8" class="text-center py-4 text-red-400">Gagal memuat transaksi</td></tr>';
        }
    }

    function applyFilters() {
        const startDate = document.getElementById('start-date').value;   // "YYYY-MM-DD"
        const endDate = document.getElementById('end-date').value;
        const stationId = document.getElementById('station-filter').value.toLowerCase();
        const typeVal = document.getElementById('type-filter').value.toLowerCase();

        let filtered = allTransactions;

        if (startDate) {
            filtered = filtered.filter(t => {
                const d = (t.booking_date || '').slice(0, 10);
                return d >= startDate;
            });
        }
        if (endDate) {
            filtered = filtered.filter(t => {
                const d = (t.booking_date || '').slice(0, 10);
                return d <= endDate;
            });
        }
        if (stationId) {
            filtered = filtered.filter(t => (t.station_id || '').toLowerCase() === stationId);
        }
        if (typeVal) {
            filtered = filtered.filter(t => {
                const tp = (t.type || t.booking_type || '').toLowerCase();
                return tp === typeVal || tp.includes(typeVal);
            });
        }

        renderTransactions(filtered);
    }

    // Wire up filter button
    document.getElementById('filter-btn').addEventListener('click', applyFilters);

    function renderTransactions(transactions) {
        const tbody = document.getElementById('transactions-table');
        tbody.innerHTML = '';

        let totalSales = 0;
        if (transactions && transactions.length > 0) {
            totalSales = transactions.reduce((sum, trx) => {
                const status = (trx.payment_status || '').toLowerCase();
                if (['settlement', 'paid'].includes(status)) {
                    return sum + (trx.payment_amount || 0);
                }
                return sum;
            }, 0);
        }
        const totalSalesEl = document.getElementById('transaction-total-sales');
        if (totalSalesEl) {
            totalSalesEl.textContent = `Rp ${totalSales.toLocaleString('id-ID')}`;
        }

        if (!transactions || transactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-gray-400">Tidak ada transaksi ditemukan</td></tr>';
            return;
        }

        transactions.sort((a, b) => {
            const dateA = new Date((a.booking_date || '') + ' ' + (a.booking_time || ''));
            const dateB = new Date((b.booking_date || '') + ' ' + (b.booking_time || ''));
            return dateB - dateA;
        });

        transactions.forEach(trx => {
            const row = document.createElement('tr');

            // Status badge
            let statusColor = 'bg-gray-100 text-gray-800';
            if (trx.payment_status === 'settlement' || trx.payment_status === 'paid') statusColor = 'bg-green-900 text-green-300';
            else if (trx.payment_status === 'pending') statusColor = 'bg-yellow-900 text-yellow-300';
            else if (trx.payment_status === 'cancel' || trx.payment_status === 'failed' || trx.payment_status === 'expire' || trx.payment_status === 'expired') statusColor = 'bg-red-900 text-red-300';

            // Type badge
            const rawType = (trx.type || trx.booking_type || '').toLowerCase();
            let typeBadge, typeText;
            if (rawType.includes('walk')) {
                typeBadge = 'bg-purple-900 text-purple-300';
                typeText = 'Walk-In';
            } else if (rawType.includes('book')) {
                typeBadge = 'bg-blue-900 text-blue-300';
                typeText = 'Booking';
            } else {
                typeBadge = 'bg-gray-700 text-gray-300';
                typeText = rawType || '-';
            }

            row.innerHTML = `
                <td class="px-4 py-3 whitespace-nowrap text-sm text-white">${trx.order_id || trx.id || '-'}</td>
                <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-300">${trx.console_type || '-'}</td>
                <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-300">${trx.station_id || '-'}</td>
                <td class="px-4 py-3 whitespace-nowrap text-sm">
                    <span class="px-2 py-0.5 inline-flex text-xs font-semibold rounded-full ${typeBadge}">${typeText}</span>
                </td>
                <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-400">${trx.booking_date || '-'} ${trx.booking_time || ''}</td>
                <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-300">${trx.booking_duration || 0} min</td>
                <td class="px-4 py-3 whitespace-nowrap text-sm">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusColor}">
                        ${trx.payment_status || 'unknown'}
                    </span>
                </td>
                <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-300">Rp ${trx.payment_amount ? trx.payment_amount.toLocaleString('id-ID') : 0}</td>
            `;
            tbody.appendChild(row);
        });
    }

    // Server Settings: Fetch, Save, Reload
    async function fetchSettings() {
        const container = document.getElementById('settings-container');

        try {
            const res = await fetch('/admin/settings', {
                headers: {
                    'X-Username': localStorage.getItem('username') || '',
                    'X-Session-Token': localStorage.getItem('session_token') || ''
                }
            });
            const data = await res.json();

            if (data.status === 'success' || data.query_status === 'success') {
                renderSettingsForm(data.payload || data.data || {});
            } else {
                container.innerHTML = `<p class="text-red-400 col-span-full">Gagal memuat settings: ${data.message || 'Error tidak diketahui'}</p>`;
            }
        } catch (error) {
            console.error('Error fetching settings:', error);
            container.innerHTML = '<p class="text-red-400 col-span-full">Koneksi ke server gagal saat memuat settings.</p>';
        }
    }

    function renderSettingsForm(settings) {
        const container = document.getElementById('settings-container');
        container.innerHTML = '';

        if (Object.keys(settings).length === 0) {
            container.innerHTML = '<p class="text-gray-400 col-span-full text-center py-4">Tidak ada konfigurasi yang ditemukan.</p>';
            return;
        }

        const keys = Object.keys(settings).sort();

        // Categorize keys
        const categories = {
            'Midtrans': keys.filter(k => k.toUpperCase().includes('MIDTRANS')),
            'MQTT': keys.filter(k => k.toUpperCase().includes('MQTT')),
            'Lainnya': keys.filter(k => !k.toUpperCase().includes('MIDTRANS') && !k.toUpperCase().includes('MQTT'))
        };

        Object.entries(categories).forEach(([categoryName, categoryKeys]) => {
            if (categoryKeys.length === 0) return;

            categoryKeys.sort((a, b) => {
                const aLower = a.toLowerCase();
                const bLower = b.toLowerCase();
                if (aLower.includes('username') && bLower.includes('password')) return -1;
                if (aLower.includes('password') && bLower.includes('username')) return 1;
                if (aLower.includes('url') && bLower.includes('port')) return -1;
                if (aLower.includes('port') && bLower.includes('url')) return 1;
                return aLower.localeCompare(bLower);
            });

            const header = document.createElement('div');
            header.className = 'col-span-full';
            header.innerHTML = `<h2 class="text-xl font-semibold text-white">${categoryName}</h2>`;
            container.appendChild(header);

            categoryKeys.forEach(key => {
                const val = settings[key];
                const isSensitive = /key|secret|password|token/i.test(key);
                const isBoolean = typeof val === 'boolean' || /_is_|is_/i.test(key);
                const isTransport = key.toLowerCase().includes('transport');

                const fieldWrapper = document.createElement('div');
                fieldWrapper.className = 'space-y-1';

                const label = document.createElement('label');
                label.className = 'block text-sm font-medium text-gray-300';

                let labelText = key.replace(/MIDTRANS_|MQTT_/gi, '').replace(/_/g, ' ').toLowerCase();
                labelText = labelText.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

                labelText = labelText.replace(/Url/g, 'URL');

                label.textContent = labelText;

                const inputGroup = document.createElement('div');
                inputGroup.className = 'relative';

                if (isBoolean) {
                    const select = document.createElement('select');
                    select.name = key;
                    select.className = 'w-full px-3 py-2 bg-[#293542] border border-[#374151] rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors cursor-pointer text-sm';

                    const optTrue = document.createElement('option');
                    optTrue.value = 'true';
                    optTrue.textContent = 'True (Production)';
                    optTrue.selected = String(val) === 'true';

                    const optFalse = document.createElement('option');
                    optFalse.value = 'false';
                    optFalse.textContent = 'False (Sandbox/Development)';
                    optFalse.selected = String(val) === 'false';

                    select.appendChild(optFalse);
                    select.appendChild(optTrue);
                    inputGroup.appendChild(select);
                } else if (isTransport) {
                    const select = document.createElement('select');
                    select.name = key;
                    select.className = 'w-full px-3 py-2 bg-[#293542] border border-[#374151] rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors cursor-pointer text-sm';

                    ['tcp', 'websockets'].forEach(optVal => {
                        const opt = document.createElement('option');
                        opt.value = optVal;
                        opt.textContent = optVal.toUpperCase();
                        opt.selected = String(val).toLowerCase() === optVal;
                        select.appendChild(opt);
                    });
                    inputGroup.appendChild(select);
                } else {
                    const input = document.createElement('input');
                    input.type = isSensitive ? 'password' : 'text';
                    input.name = key;
                    input.value = val;
                    input.className = 'w-full px-3 py-2 bg-[#293542] border border-[#374151] rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors text-sm';

                    if (isSensitive) {
                        const toggleBtn = document.createElement('button');
                        toggleBtn.type = 'button';
                        toggleBtn.className = 'absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300';
                        toggleBtn.innerHTML = '<i class="fa fa-eye"></i>';
                        toggleBtn.onclick = () => {
                            input.type = input.type === 'password' ? 'text' : 'password';
                            toggleBtn.innerHTML = input.type === 'password' ? '<i class="fa fa-eye"></i>' : '<i class="fa fa-eye-slash"></i>';
                        };
                        inputGroup.appendChild(input);
                        inputGroup.appendChild(toggleBtn);
                    } else {
                        inputGroup.appendChild(input);
                    }
                }

                fieldWrapper.appendChild(label);
                fieldWrapper.appendChild(inputGroup);
                container.appendChild(fieldWrapper);
            });
        });
    }

    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
        settingsForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(settingsForm);
            const payload = {};
            formData.forEach((value, key) => {
                // Try to parse numbers or booleans if they look like it
                if (value === 'true') payload[key] = true;
                else if (value === 'false') payload[key] = false;
                else if (!isNaN(value) && value.trim() !== '') payload[key] = Number(value);
                else payload[key] = value;
            });

            const submitBtn = settingsForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerText;
            submitBtn.disabled = true;
            submitBtn.innerText = 'Menyimpan...';

            try {
                const res = await fetch('/admin/settings', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Username': localStorage.getItem('username') || '',
                        'X-Session-Token': localStorage.getItem('session_token') || ''
                    },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (res.ok && (data.status === 'success' || data.query_status === 'success')) {
                    alert('Settings berhasil disimpan! Klik "Reload Konfigurasi" untuk menerapkan ke runtime.');
                } else {
                    alert('Gagal menyimpan settings: ' + (data.message || 'Error tidak diketahui'));
                }
            } catch (err) {
                alert('Koneksi ke server gagal.');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerText = originalText;
            }
        });
    }

    const reloadBtn = document.getElementById('reload-config-btn');
    if (reloadBtn) {
        reloadBtn.addEventListener('click', async () => {
            if (!confirm('Apakah Anda yakin ingin reload konfigurasi? Ini akan menginisialisasi ulang Midtrans dan koneksi MQTT.')) return;

            const originalContent = reloadBtn.innerHTML;
            reloadBtn.disabled = true;
            reloadBtn.innerHTML = '<i class="fa fa-spinner fa-spin mr-2"></i> Reloading...';

            try {
                const res = await fetch('/admin/settings/reload', {
                    method: 'POST',
                    headers: {
                        'X-Username': localStorage.getItem('username') || '',
                        'X-Session-Token': localStorage.getItem('session_token') || ''
                    }
                });
                const data = await res.json();
                if (res.ok && (data.status === 'success' || data.query_status === 'success')) {
                    const status = data.payload || data.data || {};
                    alert(`Reload Berhasil!\nMidtrans: ${status.midtrans_status}\nMQTT: ${status.mqtt_status}`);
                } else {
                    alert('Gagal reload konfigurasi: ' + (data.message || 'Error tidak diketahui'));
                }
            } catch (err) {
                alert('Koneksi ke server gagal.');
            } finally {
                reloadBtn.disabled = false;
                reloadBtn.innerHTML = originalContent;
            }
        });
    }

    fetchLocations();
});
