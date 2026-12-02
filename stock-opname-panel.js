/**
 * ESB Shortcut Manager - Stock Opname Panel Controller (Dedicated Module)
 * Terpisah 100% dari logika controller Purchase Invoice (sidepanel.js).
 *
 * Fitur Utama:
 * 1. Pemisahan 2 Slot Kolom Independen: SLOT GUDANG (qty_gudang) & SLOT SECTION (qty_section)
 * 2. Penyimpanan permanen anti-refresh (status selesai/gagal & log tersimpan di chrome.storage.local)
 * 3. Filter status (Semua / Selesai / Gagal / Belum) & pilih centang (Stok > 0 / Belum / Semua / Reset)
 * 4. Eksekusi 1-per-1 maupun Batch ke https://erp.esb.co.id/stock-opname/create (tanpa klik Save!)
 * 5. Auto-Export / Download Laporan Hasil Injeksi ke File Excel (.xls SpreadsheetML berwarna)
 */

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements Khusus Tab Stock Opname
  const opnameCountBadge = document.getElementById('opnameCountBadge');
  const btnSlotGudang = document.getElementById('btnSlotGudang');
  const btnSlotSection = document.getElementById('btnSlotSection');
  const slotSubGudang = document.getElementById('slotSubGudang');
  const slotSubSection = document.getElementById('slotSubSection');
  const opnameDocMeta = document.getElementById('opnameDocMeta');
  const opnameMetaTitle = document.getElementById('opnameMetaTitle');
  const opnameMetaSub = document.getElementById('opnameMetaSub');

  const btnStartOpnameMacro = document.getElementById('btnStartOpnameMacro');
  const btnStopOpnameMacro = document.getElementById('btnStopOpnameMacro');
  const selectOpnamePacing = document.getElementById('selectOpnamePacing');
  const opnameProgressBanner = document.getElementById('opnameProgressBanner');
  const opnameProgressText = document.getElementById('opnameProgressText');
  const opnameStatSuccess = document.getElementById('opnameStatSuccess');
  const opnameStatFailed = document.getElementById('opnameStatFailed');

  const searchOpname = document.getElementById('searchOpname');
  const btnToggleImportOpname = document.getElementById('btnToggleImportOpname');
  const btnExportOpnameExcel = document.getElementById('btnExportOpnameExcel');
  const btnFixOpnameOverlay = document.getElementById('btnFixOpnameOverlay');
  const btnToggleOpnameLogs = document.getElementById('btnToggleOpnameLogs');
  const opnameLogsBadge = document.getElementById('opnameLogsBadge');
  const btnClearOpnameData = document.getElementById('btnClearOpnameData');

  const opnameImportCard = document.getElementById('opnameImportCard');
  const btnCloseImportOpname = document.getElementById('btnCloseImportOpname');
  const opnameJsonInput = document.getElementById('opnameJsonInput');
  const opnameFileInput = document.getElementById('opnameFileInput');
  const btnPickOpnameFile = document.getElementById('btnPickOpnameFile');
  const chkOpnameAutoDownloadExcel = document.getElementById('chkOpnameAutoDownloadExcel');
  const btnProcessImportOpname = document.getElementById('btnProcessImportOpname');
  const btnCancelImportOpname = document.getElementById('btnCancelImportOpname');

  const opnameLogsCard = document.getElementById('opnameLogsCard');
  const btnClearOpnameLogs = document.getElementById('btnClearOpnameLogs');
  const btnCloseOpnameLogs = document.getElementById('btnCloseOpnameLogs');
  const opnameLogsList = document.getElementById('opnameLogsList');

  const opnameActiveSlotLabel = document.getElementById('opnameActiveSlotLabel');
  const totalOpnameCount = document.getElementById('totalOpnameCount');
  const btnResetOpnameSlotStatus = document.getElementById('btnResetOpnameSlotStatus');
  const opStatusPills = document.querySelectorAll('#opnameStatusFilterBar .status-filter-pill');
  const opFilterCountAll = document.getElementById('opFilterCountAll');
  const opFilterCountSuccess = document.getElementById('opFilterCountSuccess');
  const opFilterCountFailed = document.getElementById('opFilterCountFailed');
  const opFilterCountPending = document.getElementById('opFilterCountPending');

  const opnameSelectionBar = document.getElementById('opnameSelectionBar');
  const chkSelectAllOpname = document.getElementById('chkSelectAllOpname');
  const selectedOpnameCount = document.getElementById('selectedOpnameCount');
  const btnSelectNonZeroOpname = document.getElementById('btnSelectNonZeroOpname');
  const btnSelectPendingOpname = document.getElementById('btnSelectPendingOpname');
  const btnSelectAllOpname = document.getElementById('btnSelectAllOpname');
  const btnSelectNoneOpname = document.getElementById('btnSelectNoneOpname');

  const opnameList = document.getElementById('opnameList');
  const opnameEmptyState = document.getElementById('opnameEmptyState');

  // Shared Global Navbar Stop & Alert
  const navMacroStopBar = document.getElementById('navMacroStopBar');
  const navMacroStatusText = document.getElementById('navMacroStatusText');
  const btnNavStopMacro = document.getElementById('btnNavStopMacro');
  const panelAlert = document.getElementById('panelAlert');

  let activeSlot = 'gudang'; // 'gudang' | 'section'
  let activeStatusFilter = 'all'; // 'all' | 'success' | 'failed' | 'pending'
  let isOpnameRunning = false;
  let runningOpnameItemId = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function showOpnameAlert(msg, type = 'info', duration = 3500) {
    if (!panelAlert) return;
    panelAlert.className = `panel-alert alert-${type}`;
    panelAlert.textContent = msg;
    panelAlert.style.display = 'block';
    setTimeout(() => {
      if (panelAlert.textContent === msg) {
        panelAlert.style.display = 'none';
      }
    }, duration);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function extractAtTag(name) {
    if (!name) return '';
    const m = String(name).match(/@\s*\d+(?:[.,]\d+)?\s*[A-Za-z]+(?:\s*\/\s*[A-Za-z]+)?/i);
    return m ? m[0].replace(/\s+/g, ' ').trim().toUpperCase() : '';
  }

  async function getActiveBrowserTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        resolve(tabs && tabs[0] ? tabs[0] : null);
      });
    });
  }

  async function verifyStockOpnameTab() {
    const tab = await getActiveBrowserTab();
    if (!tab || !tab.id) {
      showOpnameAlert('Tidak dapat menemukan tab browser ESB aktif.', 'error');
      return null;
    }
    const url = tab.url || '';
    if (!url.includes('erp.esb.co.id/stock-opname/create') && !url.includes('erp.esb.co.id/stock-opname/update')) {
      showOpnameAlert(
        '⚠️ Harap buka halaman https://erp.esb.co.id/stock-opname/create terlebih dahulu sebelum menjalankan injeksi Stock Opname!',
        'error',
        5500
      );
      return null;
    }
    return tab;
  }

  // Listener abort dari tombol floating di halaman ESB
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.action === 'OPNAME_ABORTED_FROM_PAGE' && isOpnameRunning) {
      stopOpnameImmediately('⏹️ Injeksi Stock Opname dihentikan dari halaman ESB.');
    }
  });

  if (btnNavStopMacro) {
    btnNavStopMacro.addEventListener('click', () => {
      if (isOpnameRunning) {
        stopOpnameImmediately('⏹️ Injeksi Stock Opname dihentikan dari Navigation Bar.');
      }
    });
  }

  function syncOpnameRunningUI(running, statusLabel = '') {
    isOpnameRunning = running;
    if (running) {
      if (btnStartOpnameMacro) btnStartOpnameMacro.style.display = 'none';
      if (btnStopOpnameMacro) btnStopOpnameMacro.style.display = 'block';
      if (navMacroStopBar) navMacroStopBar.style.display = 'flex';
      if (navMacroStatusText && statusLabel) navMacroStatusText.textContent = statusLabel;
    } else {
      runningOpnameItemId = null;
      if (btnStartOpnameMacro) btnStartOpnameMacro.style.display = 'block';
      if (btnStopOpnameMacro) btnStopOpnameMacro.style.display = 'none';
      if (navMacroStopBar) navMacroStopBar.style.display = 'none';
    }
  }

  async function stopOpnameImmediately(alertMsg = '⏹️ Injeksi Stock Opname dihentikan.') {
    isOpnameRunning = false;
    runningOpnameItemId = null;
    syncOpnameRunningUI(false);

    const tab = await getActiveBrowserTab();
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'STOP_OPNAME_MACRO' }, () => {
        void chrome.runtime.lastError;
      });
    }
    await renderOpnameAll();
    showOpnameAlert(alertMsg, 'info', 3500);
  }

  // ==========================================
  // RENDER DATA, FILTER, & DUAL SLOT SWITCHER
  // ==========================================
  function getItemSlotStatus(item, slot) {
    return slot === 'section' ? item.statusSection : item.statusGudang;
  }

  function isItemSlotChecked(item, slot) {
    const val = slot === 'section' ? item.selectedSection : item.selectedGudang;
    if (typeof val === 'boolean') return val;
    const st = getItemSlotStatus(item, slot);
    return !(st && st.status === 'success');
  }

  function matchesSearch(item, query) {
    if (!query || !query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (item.nama || '').toLowerCase().includes(q) ||
      (item.satuan_by_kemasan || '').toLowerCase().includes(q) ||
      (item.satuan_by_gram_ml || '').toLowerCase().includes(q) ||
      String(item.no || '').includes(q)
    );
  }

  function matchesStatus(item, slot, filterMode) {
    if (!filterMode || filterMode === 'all') return true;
    const stObj = getItemSlotStatus(item, slot);
    const st = stObj && stObj.status ? stObj.status : 'pending';
    if (filterMode === 'success') return st === 'success';
    if (filterMode === 'failed') return st === 'failed';
    if (filterMode === 'pending') return st !== 'success' && st !== 'failed';
    return true;
  }

  async function getVisibleOpnameItems() {
    const state = await window.ESBStorage.getOpnameState();
    activeSlot = state.activeSlot || 'gudang';
    const query = searchOpname ? searchOpname.value : '';
    const searchFiltered = state.items.filter((it) => matchesSearch(it, query));

    // Update counter filter pill untuk slot aktif
    let sCount = 0;
    let fCount = 0;
    let pCount = 0;
    for (const it of searchFiltered) {
      const stObj = getItemSlotStatus(it, activeSlot);
      const st = stObj && stObj.status ? stObj.status : 'pending';
      if (st === 'success') sCount++;
      else if (st === 'failed') fCount++;
      else pCount++;
    }
    if (opFilterCountAll) opFilterCountAll.textContent = searchFiltered.length;
    if (opFilterCountSuccess) opFilterCountSuccess.textContent = sCount;
    if (opFilterCountFailed) opFilterCountFailed.textContent = fCount;
    if (opFilterCountPending) opFilterCountPending.textContent = pCount;

    const visible = searchFiltered.filter((it) => {
      if (isOpnameRunning && runningOpnameItemId === it.id) return true;
      return matchesStatus(it, activeSlot, activeStatusFilter);
    });

    return { state, visible };
  }

  async function renderOpnameAll() {
    const { state, visible } = await getVisibleOpnameItems();
    const allItems = state.items;
    const isSection = activeSlot === 'section';
    const slotTitleUpper = isSection ? 'SECTION' : 'GUDANG';

    // Badge total di tab navbar
    if (opnameCountBadge) opnameCountBadge.textContent = allItems.length;
    if (totalOpnameCount) totalOpnameCount.textContent = visible.length;
    if (opnameActiveSlotLabel) {
      opnameActiveSlotLabel.textContent = slotTitleUpper;
      opnameActiveSlotLabel.style.color = isSection ? '#fbbf24' : '#38bdf8';
    }

    // Slot Switcher UI & Statistik Selesai masing-masing slot
    const gudangDone = allItems.filter((it) => it.statusGudang && it.statusGudang.status === 'success').length;
    const sectionDone = allItems.filter((it) => it.statusSection && it.statusSection.status === 'success').length;
    const activeFailed = allItems.filter((it) => {
      const st = getItemSlotStatus(it, activeSlot);
      return st && st.status === 'failed';
    }).length;
    const activeSuccess = isSection ? sectionDone : gudangDone;

    if (slotSubGudang) slotSubGudang.textContent = `${gudangDone}/${allItems.length} Selesai`;
    if (slotSubSection) slotSubSection.textContent = `${sectionDone}/${allItems.length} Selesai`;
    if (btnSlotGudang) btnSlotGudang.classList.toggle('active', !isSection);
    if (btnSlotSection) btnSlotSection.classList.toggle('active', isSection);

    if (opnameStatSuccess) opnameStatSuccess.textContent = `✓ ${activeSuccess}`;
    if (opnameStatFailed) opnameStatFailed.textContent = `✕ ${activeFailed}`;
    if (opnameProgressBanner && (activeSuccess > 0 || activeFailed > 0)) {
      opnameProgressBanner.style.display = 'flex';
      if (!isOpnameRunning && opnameProgressText) {
        opnameProgressText.textContent = `Slot ${slotTitleUpper}: ${activeSuccess} Selesai, ${activeFailed} Gagal`;
      }
    } else if (opnameProgressBanner && !isOpnameRunning) {
      opnameProgressBanner.style.display = 'none';
    }

    // Doc Metadata
    if (opnameDocMeta) {
      if (state.meta && (state.meta.judul || state.meta.nama_kategori || state.meta.tanggal_label)) {
        opnameDocMeta.style.display = 'flex';
        opnameMetaTitle.textContent = state.meta.judul || 'KARTU STOK OPNAME';
        const parts = [state.meta.nama_kategori, state.meta.sub_kategori, state.meta.tanggal_label || state.meta.tanggal].filter(Boolean);
        opnameMetaSub.textContent = parts.join(' • ');
      } else {
        opnameDocMeta.style.display = 'none';
      }
    }

    // Selection Summary & Main Button Label
    const checkedCount = visible.filter((it) => isItemSlotChecked(it, activeSlot)).length;
    if (selectedOpnameCount) selectedOpnameCount.textContent = `${checkedCount}/${visible.length}`;
    if (chkSelectAllOpname) {
      chkSelectAllOpname.checked = visible.length > 0 && checkedCount === visible.length;
      chkSelectAllOpname.indeterminate = checkedCount > 0 && checkedCount < visible.length;
    }
    if (opnameSelectionBar) {
      opnameSelectionBar.style.display = visible.length > 0 ? 'flex' : 'none';
    }
    if (btnStartOpnameMacro && !isOpnameRunning) {
      btnStartOpnameMacro.textContent =
        checkedCount > 0
          ? `🚀 Inject Slot ${slotTitleUpper} (${checkedCount} Item)`
          : `🚀 Pilih Item Slot ${slotTitleUpper} untuk Di-Inject`;
    }

    // Render Logs Count
    const logs = await window.ESBStorage.getOpnameLogs();
    if (opnameLogsBadge) opnameLogsBadge.textContent = logs.length;

    // Render Cards
    if (!opnameList) return;
    opnameList.innerHTML = '';

    if (allItems.length === 0) {
      if (opnameEmptyState) {
        opnameEmptyState.style.display = 'block';
        opnameEmptyState.querySelector('p').textContent = 'Belum ada data Kartu Stok Opname.';
      }
      return;
    }

    if (visible.length === 0) {
      if (opnameEmptyState) {
        opnameEmptyState.style.display = 'block';
        opnameEmptyState.querySelector('p').textContent = 'Tidak ada item yang sesuai filter pada slot ini.';
      }
      return;
    }

    if (opnameEmptyState) opnameEmptyState.style.display = 'none';

    visible.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'contekan-card';
      card.setAttribute('data-opid', item.id);

      const slotSt = getItemSlotStatus(item, activeSlot);
      const isRunningNow = isOpnameRunning && runningOpnameItemId === item.id;
      const isChecked = isItemSlotChecked(item, activeSlot);
      const atTag = extractAtTag(item.nama);

      if (!isChecked && !isRunningNow) {
        card.classList.add('is-unselected');
      }

      let bannerHtml = '';
      if (isRunningNow) {
        card.classList.add('status-running');
        bannerHtml = `<div class="macro-card-result-banner running">⏳ Menginput ke ESB (${slotTitleUpper})...</div>`;
      } else if (slotSt && slotSt.status === 'success') {
        card.classList.add('status-success');
        const convText = `${slotSt.inputQty} ${slotSt.esbUnit || ''}`;
        bannerHtml = `<div class="macro-card-result-banner success">
          <span>✓ SELESAI (${slotTitleUpper}): Diinput <strong>${escapeHtml(convText)}</strong></span>
          ${slotSt.formula && !slotSt.formula.startsWith('Sesuai') ? `<span style="font-size:9.5px; opacity:0.9;">[${escapeHtml(slotSt.formula)}]</span>` : ''}
        </div>`;
      } else if (slotSt && slotSt.status === 'failed') {
        card.classList.add('status-failed');
        bannerHtml = `<div class="macro-card-result-banner failed">✕ GAGAL (${slotTitleUpper}): ${escapeHtml(slotSt.reason || 'Cek manual')}</div>`;
      }

      const gDoneMark = item.statusGudang && item.statusGudang.status === 'success' ? '✓' : (item.statusGudang && item.statusGudang.status === 'failed' ? '✕' : '');
      const sDoneMark = item.statusSection && item.statusSection.status === 'success' ? '✓' : (item.statusSection && item.statusSection.status === 'failed' ? '✕' : '');

      const singleBtnLabel =
        slotSt && slotSt.status === 'failed'
          ? `🔄 Ulang ${slotTitleUpper}`
          : slotSt && slotSt.status === 'success'
            ? `⚡ Input Lagi`
            : `⚡ Inject ${slotTitleUpper}`;

      card.innerHTML = `
        ${bannerHtml}
        <div class="contekan-card-top">
          <div class="contekan-meta-left">
            <input type="checkbox" class="contekan-item-checkbox opname-chk" ${isChecked ? 'checked' : ''} ${isOpnameRunning ? 'disabled' : ''}>
            <span class="contekan-no-badge">#${escapeHtml(item.no)}</span>
            ${atTag ? `<span class="opname-at-tag" title="Rumus Konversi Kemasan">${escapeHtml(atTag)}</span>` : ''}
            ${item.is_tambahan_tulisan_tangan ? `<span class="contekan-ongkir-tag">✍️ Tambahan</span>` : ''}
          </div>
          <div class="contekan-actions-right">
            <button type="button" class="btn-copy-supplier btn-copy-opname-prod" title="Salin Nama Produk">📋 Nama</button>
            <button type="button" class="btn-del-contekan btn-del-opname" title="Hapus item">✕</button>
          </div>
        </div>

        <div class="contekan-supplier-block">
          <div class="contekan-supplier-title">${escapeHtml(item.nama)}</div>
          ${item.catatan ? `<div class="contekan-submeta-line">📝 ${escapeHtml(item.catatan)}</div>` : ''}
        </div>

        <!-- 2 Slot Kolom Terpisah: GUDANG & SECTION -->
        <div class="opname-dual-qty-grid">
          <div class="opname-qty-box ${!isSection ? 'is-active-slot-gudang' : ''}">
            <span class="qty-slot-cap">
              <span>🏢 GUDANG</span>
              <strong style="color:${gDoneMark === '✓' ? '#34d399' : '#f87171'};">${gDoneMark}</strong>
            </span>
            <span class="qty-slot-val">${escapeHtml(item.qty_gudang)} <small style="font-weight:600;color:#94a3b8;">${escapeHtml(item.satuan_by_kemasan)}</small></span>
          </div>
          <div class="opname-qty-box ${isSection ? 'is-active-slot-section' : ''}">
            <span class="qty-slot-cap">
              <span>🍳 SECTION</span>
              <strong style="color:${sDoneMark === '✓' ? '#34d399' : '#f87171'};">${sDoneMark}</strong>
            </span>
            <span class="qty-slot-val">${escapeHtml(item.qty_section)} <small style="font-weight:600;color:#94a3b8;">${escapeHtml(item.satuan_by_gram_ml)}</small></span>
          </div>
        </div>

        <div class="contekan-bottom-bar">
          <div class="contekan-price-summary">
            <span class="price-sub">Total Gabungan: <strong>${escapeHtml(item.total_all)} ${escapeHtml(item.satuan_by_sistem)}</strong></span>
          </div>
          <div class="contekan-inject-actions">
            <button type="button" class="btn-inject-single btn-inject-opname-one" ${isOpnameRunning ? 'disabled' : ''}>
              ${singleBtnLabel}
            </button>
            ${slotSt ? `<button type="button" class="btn-clear-card-status btn-reset-opname-one" title="Reset status slot ${slotTitleUpper} pada kartu ini">↺</button>` : ''}
          </div>
        </div>
      `;

      // Events per card
      const chkEl = card.querySelector('.opname-chk');
      if (chkEl) {
        chkEl.addEventListener('change', async () => {
          await window.ESBStorage.updateOpnameSelection(item.id, activeSlot, chkEl.checked);
          await renderOpnameAll();
        });
      }

      const btnCopyProd = card.querySelector('.btn-copy-opname-prod');
      if (btnCopyProd) {
        btnCopyProd.addEventListener('click', () => {
          const cleanName = String(item.nama || '')
            .replace(/\(\s*@[^)]*\)/gi, '')
            .replace(/@\s*\d+(?:[.,]\d+)?\s*[A-Za-z]+(?:\s*\/\s*[A-Za-z]+)?/gi, '')
            .trim();
          navigator.clipboard.writeText(cleanName).then(() => {
            showOpnameAlert(`✓ Disalin produk: "${cleanName}"`, 'success', 1600);
          });
        });
      }

      const btnDel = card.querySelector('.btn-del-opname');
      if (btnDel) {
        btnDel.addEventListener('click', async () => {
          await window.ESBStorage.deleteOpnameItem(item.id);
          await renderOpnameAll();
        });
      }

      const btnResetOne = card.querySelector('.btn-reset-opname-one');
      if (btnResetOne) {
        btnResetOne.addEventListener('click', async () => {
          await window.ESBStorage.updateOpnameItemSlotStatus(item.id, activeSlot, null);
          await window.ESBStorage.updateOpnameSelection(item.id, activeSlot, true);
          await renderOpnameAll();
        });
      }

      const btnInjectOne = card.querySelector('.btn-inject-opname-one');
      if (btnInjectOne) {
        btnInjectOne.addEventListener('click', async () => {
          await executeSingleOpnameItem(item);
        });
      }

      opnameList.appendChild(card);
    });
  }

  // ==========================================
  // RENDER LOGS DRAWER
  // ==========================================
  async function renderOpnameLogsList() {
    if (!opnameLogsList) return;
    const logs = await window.ESBStorage.getOpnameLogs();
    if (opnameLogsBadge) opnameLogsBadge.textContent = logs.length;
    opnameLogsList.innerHTML = '';

    if (logs.length === 0) {
      opnameLogsList.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:14px;font-size:11px;">Belum ada riwayat log injeksi Stock Opname.</div>`;
      return;
    }

    logs.slice(0, 150).forEach((l) => {
      const div = document.createElement('div');
      div.className = 'log-item';
      const isOk = l.status === 'success';
      const slotBadgeColor = l.slot === 'section' ? '#fbbf24' : '#38bdf8';
      div.innerHTML = `
        <div class="log-info" style="width:100%;">
          <div class="log-id-row" style="justify-content:space-between;">
            <span style="font-weight:700;color:${slotBadgeColor};font-size:10.5px;">[${escapeHtml((l.slot || '').toUpperCase())}] #${escapeHtml(l.no)} ${escapeHtml(l.namaJson)}</span>
            <span class="log-status-badge" style="${!isOk ? 'background:rgba(239,68,68,0.2);color:#f87171;border-color:#dc2626;' : ''}">${isOk ? 'Selesai' : 'Gagal'}</span>
          </div>
          <div style="font-size:11px;color:#cbd5e1;">
            ${isOk
              ? `Asal: ${escapeHtml(l.rawQty)} ${escapeHtml(l.rawUnit)} ➔ ESB: <strong>${escapeHtml(l.inputQty)} ${escapeHtml(l.esbUnit)}</strong> (${escapeHtml(l.esbName)})`
              : `<span style="color:#fca5a5;">${escapeHtml(l.reason)}</span>`}
          </div>
          <div class="log-time-row">📅 ${escapeHtml(l.date)} • ⏰ ${escapeHtml(l.time)}</div>
        </div>
      `;
      opnameLogsList.appendChild(div);
    });
  }

  // ==========================================
  // EKSEKUSI INJEKSI (SINGLE & BATCH)
  // ==========================================
  function sendOpnameStepToTab(tabId, item, slot) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(
        tabId,
        { action: 'EXECUTE_OPNAME_STEP', item, slot },
        (resp) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              reason: 'Tab ESB belum merespons. Silakan tekan F5 satu kali di halaman https://erp.esb.co.id/stock-opname/create.'
            });
          } else {
            resolve(resp || { success: false, reason: 'Tidak ada respons dari halaman Stock Opname ESB.' });
          }
        }
      );
    });
  }

  async function processAndSaveStepResult(item, slot, resp) {
    const isSection = slot === 'section';
    const rawQty = isSection ? item.qty_section : item.qty_gudang;
    const rawUnit = isSection ? item.satuan_by_gram_ml : item.satuan_by_kemasan;

    if (resp && resp.success) {
      await window.ESBStorage.updateOpnameItemSlotStatus(item.id, slot, {
        status: 'success',
        esbName: resp.esbName || item.nama,
        inputQty: resp.inputQty,
        esbUnit: resp.esbUnit || rawUnit,
        formula: resp.formula || ''
      });
      await window.ESBStorage.addOpnameLog({
        slot,
        no: item.no,
        namaJson: item.nama,
        esbName: resp.esbName || item.nama,
        rawQty,
        rawUnit,
        inputQty: resp.inputQty,
        esbUnit: resp.esbUnit || rawUnit,
        formula: resp.formula || '',
        status: 'success'
      });
    } else {
      const reason = (resp && resp.reason) ? resp.reason : 'Produk/satuan tidak cocok di ESB';
      await window.ESBStorage.updateOpnameItemSlotStatus(item.id, slot, {
        status: 'failed',
        reason
      });
      await window.ESBStorage.addOpnameLog({
        slot,
        no: item.no,
        namaJson: item.nama,
        rawQty,
        rawUnit,
        status: 'failed',
        reason
      });
    }
  }

  async function executeSingleOpnameItem(item) {
    if (isOpnameRunning) return;
    const tab = await verifyStockOpnameTab();
    if (!tab) return;

    const slot = activeSlot;
    const slotLabel = slot === 'section' ? 'SECTION' : 'GUDANG';
    runningOpnameItemId = item.id;
    syncOpnameRunningUI(true, `[${slotLabel}] #${item.no} ${item.nama}...`);
    if (opnameProgressBanner) opnameProgressBanner.style.display = 'flex';
    if (opnameProgressText) opnameProgressText.textContent = `Menginput #${item.no} (${slotLabel})...`;
    await renderOpnameAll();

    const resp = await sendOpnameStepToTab(tab.id, item, slot);
    if (!isOpnameRunning || (resp && resp.aborted)) {
      syncOpnameRunningUI(false);
      await renderOpnameAll();
      return;
    }

    await processAndSaveStepResult(item, slot, resp);
    syncOpnameRunningUI(false);
    await renderOpnameAll();
    if (opnameLogsCard && opnameLogsCard.style.display === 'block') {
      await renderOpnameLogsList();
    }

    if (resp && resp.success) {
      showOpnameAlert(`✓ #${item.no} (${slotLabel}): Berhasil di-add ${resp.inputQty} ${resp.esbUnit}!`, 'success', 3500);
    } else {
      showOpnameAlert(`✕ #${item.no} (${slotLabel}): ${resp.reason || 'Gagal'}`, 'error', 4500);
    }
  }

  function getOpnameDelayMs() {
    const mode = selectOpnamePacing ? selectOpnamePacing.value : 'normal';
    if (mode === 'safe') {
      return Math.floor(Math.random() * 2000) + 3000; // 3 - 5 dtk
    }
    if (mode === 'fast') {
      return 800;
    }
    return Math.floor(Math.random() * 1400) + 1500; // 1.5 - 2.9 dtk
  }

  if (btnStartOpnameMacro) {
    btnStartOpnameMacro.addEventListener('click', async () => {
      if (isOpnameRunning) return;
      const { visible } = await getVisibleOpnameItems();
      const slot = activeSlot;
      const slotLabel = slot === 'section' ? 'SECTION' : 'GUDANG';
      const queue = visible.filter((it) => isItemSlotChecked(it, slot));

      if (queue.length === 0) {
        showOpnameAlert(`⚠️ Tidak ada produk tercentang pada Slot ${slotLabel}!`, 'error', 3500);
        return;
      }

      const tab = await verifyStockOpnameTab();
      if (!tab) return;

      syncOpnameRunningUI(true, `Memulai Opname [${slotLabel}] (${queue.length} item)...`);
      if (opnameProgressBanner) opnameProgressBanner.style.display = 'flex';

      let okCount = 0;
      let failCount = 0;

      for (let i = 0; i < queue.length; i++) {
        if (!isOpnameRunning) break;
        const item = queue[i];
        runningOpnameItemId = item.id;
        const progressMsg = `[${slotLabel}] (${i + 1}/${queue.length}) #${item.no} ${item.nama}`;
        if (opnameProgressText) opnameProgressText.textContent = progressMsg;
        if (navMacroStatusText) navMacroStatusText.textContent = progressMsg;

        await renderOpnameAll();
        const cardEl = document.querySelector(`.contekan-card[data-opid="${item.id}"]`);
        if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        const resp = await sendOpnameStepToTab(tab.id, item, slot);
        if (!isOpnameRunning || (resp && resp.aborted)) break;

        await processAndSaveStepResult(item, slot, resp);
        if (resp && resp.success) okCount++;
        else failCount++;

        await renderOpnameAll();

        // Jeda antar item agar aman dari rate-limit ESB
        if (isOpnameRunning && i < queue.length - 1) {
          const isSafeMode = selectOpnamePacing && selectOpnamePacing.value === 'safe';
          if (isSafeMode && (i + 1) % 12 === 0) {
            for (let r = 15; r > 0 && isOpnameRunning; r--) {
              const restMsg = `🛡️ Rehat anti-limit: lanjut dalam ${r} dtk...`;
              if (opnameProgressText) opnameProgressText.textContent = restMsg;
              if (navMacroStatusText) navMacroStatusText.textContent = restMsg;
              await sleep(1000);
            }
          } else {
            await sleep(getOpnameDelayMs());
          }
        }
      }

      const finishedCleanly = isOpnameRunning;
      syncOpnameRunningUI(false);
      await renderOpnameAll();
      if (opnameLogsCard && opnameLogsCard.style.display === 'block') {
        await renderOpnameLogsList();
      }

      if (finishedCleanly) {
        const doneMsg = `🎉 Selesai Slot ${slotTitleLabel(slot)}! ${okCount} Berhasil di-Add, ${failCount} Gagal. Silakan periksa tabel di ESB lalu klik Save secara manual!`;
        showOpnameAlert(doneMsg, failCount > 0 ? 'info' : 'success', 7000);

        // Kirim toast notifikasi selesai ke halaman web ESB (TANPA KLIK SAVE!)
        chrome.tabs.sendMessage(tab.id, { action: 'NOTIFY_OPNAME_FINISHED', text: doneMsg }, () => {
          void chrome.runtime.lastError;
        });

        // Auto-download file Excel laporan jika diaktifkan
        if (!chkOpnameAutoDownloadExcel || chkOpnameAutoDownloadExcel.checked) {
          await exportOpnameReportToExcel();
        }
      }
    });
  }

  function slotTitleLabel(s) {
    return s === 'section' ? 'SECTION' : 'GUDANG';
  }

  if (btnStopOpnameMacro) {
    btnStopOpnameMacro.addEventListener('click', () => {
      stopOpnameImmediately('⏹️ Injeksi Stock Opname telah dihentikan.');
    });
  }

  // ==========================================
  // EXPORT HASIL STOCK OPNAME KE EXCEL (.XLS SPREADSHEETML)
  // ==========================================
  function xmlEscape(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function exportOpnameReportToExcel() {
    const state = await window.ESBStorage.getOpnameState();
    if (!state.items || state.items.length === 0) {
      showOpnameAlert('Belum ada data Stock Opname untuk diekspor ke Excel.', 'error');
      return;
    }

    const judul = state.meta.judul || 'LAPORAN HASIL INJECT STOCK OPNAME ESB';
    const subInfo = [state.meta.nama_kategori, state.meta.sub_kategori, state.meta.tanggal_label || state.meta.tanggal]
      .filter(Boolean)
      .join(' - ');

    let rowsXml = '';

    // Judul Dokumen di Excel
    rowsXml += `
      <Row ss:Height="22">
        <Cell ss:MergeAcross="11" ss:StyleID="TitleStyle"><Data ss:Type="String">${xmlEscape(judul)}${subInfo ? ' (' + xmlEscape(subInfo) + ')' : ''}</Data></Cell>
      </Row>
      <Row ss:Height="20">
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Nama Produk (JSON)</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Rumus @</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Qty Gudang (Asal)</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Input ESB Gudang</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Satuan ESB Gudang</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Status Gudang</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Qty Section (Asal)</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Input ESB Section</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Satuan ESB Section</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Status Section</Data></Cell>
        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Keterangan / Nama di ESB</Data></Cell>
      </Row>
    `;

    state.items.forEach((it) => {
      const atTag = extractAtTag(it.nama);
      const gSt = it.statusGudang;
      const sSt = it.statusSection;

      const gStatusTxt = gSt ? (gSt.status === 'success' ? 'SELESAI' : 'GAGAL') : 'BELUM';
      const sStatusTxt = sSt ? (sSt.status === 'success' ? 'SELESAI' : 'GAGAL') : 'BELUM';

      const gStyle = gSt ? (gSt.status === 'success' ? 'SuccessCell' : 'FailedCell') : 'NormalCell';
      const sStyle = sSt ? (sSt.status === 'success' ? 'SuccessCell' : 'FailedCell') : 'NormalCell';

      const notes = [];
      if (gSt && gSt.esbName) notes.push(`ESB: ${gSt.esbName}`);
      else if (sSt && sSt.esbName) notes.push(`ESB: ${sSt.esbName}`);
      if (gSt && gSt.reason) notes.push(`Gudang Error: ${gSt.reason}`);
      if (sSt && sSt.reason) notes.push(`Section Error: ${sSt.reason}`);
      if (it.catatan) notes.push(`Catatan: ${it.catatan}`);

      rowsXml += `
        <Row>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="Number">${Number(it.no) || 0}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape(it.nama)}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape(atTag)}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape(it.qty_gudang + ' ' + it.satuan_by_kemasan)}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="${gSt && gSt.inputQty !== undefined ? 'Number' : 'String'}">${gSt && gSt.inputQty !== undefined ? Number(gSt.inputQty) : '-'}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape((gSt && gSt.esbUnit) || '-')}</Data></Cell>
          <Cell ss:StyleID="${gStyle}"><Data ss:Type="String">${gStatusTxt}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape(it.qty_section + ' ' + it.satuan_by_gram_ml)}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="${sSt && sSt.inputQty !== undefined ? 'Number' : 'String'}">${sSt && sSt.inputQty !== undefined ? Number(sSt.inputQty) : '-'}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape((sSt && sSt.esbUnit) || '-')}</Data></Cell>
          <Cell ss:StyleID="${sStyle}"><Data ss:Type="String">${sStatusTxt}</Data></Cell>
          <Cell ss:StyleID="NormalCell"><Data ss:Type="String">${xmlEscape(notes.join(' | '))}</Data></Cell>
        </Row>
      `;
    });

    const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="TitleStyle">
      <Font ss:Bold="1" ss:Size="12" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="HeaderStyle">
      <Font ss:Bold="1" ss:Size="10" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
      </Borders>
    </Style>
    <Style ss:ID="NormalCell">
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="SuccessCell">
      <Font ss:Bold="1" ss:Color="#065F46"/>
      <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="FailedCell">
      <Font ss:Bold="1" ss:Color="#991B1B"/>
      <Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="Hasil Stock Opname">
    <Table>
      <Column ss:Width="35"/>
      <Column ss:Width="230"/>
      <Column ss:Width="95"/>
      <Column ss:Width="95"/>
      <Column ss:Width="90"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="95"/>
      <Column ss:Width="90"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="260"/>
      ${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;

    const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateSlug = state.meta.tanggal || new Date().toISOString().split('T')[0];
    const filename = `Hasil_Stock_Opname_${activeSlot.toUpperCase()}_${dateSlug}.xls`;

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showOpnameAlert(`📊 Laporan Excel berhasil diunduh: ${filename}`, 'success', 4000);
  }

  // ==========================================
  // EVENT LISTENERS UI PANEL OPNAME
  // ==========================================
  if (btnSlotGudang) {
    btnSlotGudang.addEventListener('click', async () => {
      if (isOpnameRunning) return;
      await window.ESBStorage.setOpnameActiveSlot('gudang');
      await renderOpnameAll();
    });
  }

  if (btnSlotSection) {
    btnSlotSection.addEventListener('click', async () => {
      if (isOpnameRunning) return;
      await window.ESBStorage.setOpnameActiveSlot('section');
      await renderOpnameAll();
    });
  }

  if (searchOpname) {
    searchOpname.addEventListener('input', () => renderOpnameAll());
  }

  opStatusPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      activeStatusFilter = pill.dataset.opstatus || 'all';
      opStatusPills.forEach((p) => p.classList.toggle('active', p.dataset.opstatus === activeStatusFilter));
      renderOpnameAll();
    });
  });

  if (opnameStatSuccess) {
    opnameStatSuccess.style.cursor = 'pointer';
    opnameStatSuccess.addEventListener('click', () => {
      activeStatusFilter = activeStatusFilter === 'success' ? 'all' : 'success';
      opStatusPills.forEach((p) => p.classList.toggle('active', p.dataset.opstatus === activeStatusFilter));
      renderOpnameAll();
    });
  }
  if (opnameStatFailed) {
    opnameStatFailed.style.cursor = 'pointer';
    opnameStatFailed.addEventListener('click', () => {
      activeStatusFilter = activeStatusFilter === 'failed' ? 'all' : 'failed';
      opStatusPills.forEach((p) => p.classList.toggle('active', p.dataset.opstatus === activeStatusFilter));
      renderOpnameAll();
    });
  }

  async function applyOpnameBulkSelect(mode) {
    if (isOpnameRunning) return;
    const { visible } = await getVisibleOpnameItems();
    const ids = visible.map((it) => it.id);
    await window.ESBStorage.bulkUpdateOpnameSelection(activeSlot, mode, ids);
    await renderOpnameAll();
  }

  if (chkSelectAllOpname) {
    chkSelectAllOpname.addEventListener('change', () => {
      applyOpnameBulkSelect(chkSelectAllOpname.checked ? 'all' : 'none');
    });
  }
  if (btnSelectNonZeroOpname) {
    btnSelectNonZeroOpname.addEventListener('click', () => applyOpnameBulkSelect('nonzero'));
  }
  if (btnSelectPendingOpname) {
    btnSelectPendingOpname.addEventListener('click', () => applyOpnameBulkSelect('pending'));
  }
  if (btnSelectAllOpname) {
    btnSelectAllOpname.addEventListener('click', () => applyOpnameBulkSelect('all'));
  }
  if (btnSelectNoneOpname) {
    btnSelectNoneOpname.addEventListener('click', () => applyOpnameBulkSelect('none'));
  }

  if (btnToggleImportOpname) {
    btnToggleImportOpname.addEventListener('click', () => {
      opnameImportCard.style.display = opnameImportCard.style.display === 'none' ? 'block' : 'none';
      if (opnameLogsCard) opnameLogsCard.style.display = 'none';
      if (opnameImportCard.style.display === 'block' && opnameJsonInput) opnameJsonInput.focus();
    });
  }
  if (btnCloseImportOpname) {
    btnCloseImportOpname.addEventListener('click', () => { opnameImportCard.style.display = 'none'; });
  }
  if (btnCancelImportOpname) {
    btnCancelImportOpname.addEventListener('click', () => { opnameImportCard.style.display = 'none'; });
  }

  if (btnPickOpnameFile && opnameFileInput) {
    btnPickOpnameFile.addEventListener('click', () => opnameFileInput.click());
    opnameFileInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (opnameJsonInput) opnameJsonInput.value = ev.target.result || '';
      };
      reader.readAsText(f);
      opnameFileInput.value = '';
    });
  }

  if (btnProcessImportOpname) {
    btnProcessImportOpname.addEventListener('click', async () => {
      const raw = (opnameJsonInput && opnameJsonInput.value || '').trim();
      if (!raw) {
        showOpnameAlert('Silakan tempel data JSON atau pilih file .json terlebih dahulu.', 'error');
        return;
      }
      try {
        const res = await window.ESBStorage.importOpnameJson(raw, 'replace');
        opnameJsonInput.value = '';
        opnameImportCard.style.display = 'none';
        await renderOpnameAll();
        showOpnameAlert(`✓ Berhasil memuat ${res.count} produk Stock Opname!`, 'success', 3500);
      } catch (err) {
        showOpnameAlert(err.message || 'Gagal memproses JSON Stock Opname.', 'error', 4500);
      }
    });
  }

  if (btnExportOpnameExcel) {
    btnExportOpnameExcel.addEventListener('click', () => exportOpnameReportToExcel());
  }

  if (btnFixOpnameOverlay) {
    btnFixOpnameOverlay.addEventListener('click', async () => {
      const tab = await getActiveBrowserTab();
      if (!tab || !tab.id) {
        showOpnameAlert('Tidak dapat menemukan tab browser ESB aktif.', 'error');
        return;
      }
      chrome.tabs.sendMessage(tab.id, { action: 'FORCE_CLEAN_OVERLAY' }, (resp) => {
        if (chrome.runtime.lastError) {
          showOpnameAlert('Tab ESB belum merespons.', 'error');
        } else {
          showOpnameAlert(
            '🧹 Overlay hitam & kunci layar dibersihkan tanpa refresh! Data tabel ESB Anda tetap aman.',
            'success',
            4000
          );
        }
      });
    });
  }

  if (btnToggleOpnameLogs) {
    btnToggleOpnameLogs.addEventListener('click', async () => {
      const next = opnameLogsCard.style.display === 'none' ? 'block' : 'none';
      opnameLogsCard.style.display = next;
      if (opnameImportCard) opnameImportCard.style.display = 'none';
      if (next === 'block') await renderOpnameLogsList();
    });
  }
  if (btnCloseOpnameLogs) {
    btnCloseOpnameLogs.addEventListener('click', () => { opnameLogsCard.style.display = 'none'; });
  }
  if (btnClearOpnameLogs) {
    btnClearOpnameLogs.addEventListener('click', async () => {
      if (confirm('Hapus seluruh riwayat log Stock Opname?')) {
        await window.ESBStorage.clearOpnameLogs();
        await renderOpnameLogsList();
      }
    });
  }

  if (btnResetOpnameSlotStatus) {
    btnResetOpnameSlotStatus.addEventListener('click', async () => {
      const label = activeSlot === 'section' ? 'SECTION' : 'GUDANG';
      if (confirm(`Reset semua status Selesai/Gagal khusus untuk Slot ${label}?`)) {
        await window.ESBStorage.resetOpnameSlotStatuses(activeSlot);
        await renderOpnameAll();
        showOpnameAlert(`Status Slot ${label} berhasil direset.`, 'info', 2500);
      }
    });
  }

  if (btnClearOpnameData) {
    btnClearOpnameData.addEventListener('click', async () => {
      if (confirm('Hapus seluruh daftar produk Kartu Stok Opname saat ini?')) {
        await window.ESBStorage.clearOpnameData();
        await renderOpnameAll();
        showOpnameAlert('Data Kartu Stok Opname dibersihkan.', 'info', 2500);
      }
    });
  }

  // Initial render saat Side Panel dibuka (tahan refresh!)
  await renderOpnameAll();
});

