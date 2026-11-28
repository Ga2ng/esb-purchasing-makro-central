/**
 * ESB Shortcut Manager - Side Panel Controller
 * Mengatur interaksi pengguna di Side Panel, sinkronisasi storage, dan message passing
 */

document.addEventListener('DOMContentLoaded', async () => {
  // ==========================================
  // DOM Elements
  // ==========================================
  const tabStatusBadge = document.getElementById('tabStatusBadge');
  const statusDomain = document.getElementById('statusDomain');
  const panelAlert = document.getElementById('panelAlert');

  // Navigation
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const shortcutsCountBadge = document.getElementById('shortcutsCountBadge');
  const logsCountBadge = document.getElementById('logsCountBadge');

  // Shortcuts Tab Elements
  const btnSelectElement = document.getElementById('btnSelectElement');
  const btnSelectElementText = document.getElementById('btnSelectElementText');
  const btnCancelPicker = document.getElementById('btnCancelPicker');
  const formCard = document.getElementById('formCard');
  const formTitle = document.getElementById('formTitle');
  const btnCloseForm = document.getElementById('btnCloseForm');
  const metaChips = document.getElementById('metaChips');
  const shortcutForm = document.getElementById('shortcutForm');
  const shortcutIdInput = document.getElementById('shortcutId');
  const actionRadios = document.querySelectorAll('input[name="shortcutAction"]');
  const actionHelperHint = document.getElementById('actionHelperHint');
  const shortcutNameInput = document.getElementById('shortcutName');
  const keyComboInput = document.getElementById('keyComboInput');
  const btnRecordKey = document.getElementById('btnRecordKey');
  const keyComboHint = document.getElementById('keyComboHint');
  const primarySelectorInput = document.getElementById('primarySelector');
  const fallbackSelectorInput = document.getElementById('fallbackSelector');
  const groupSelectOnFocus = document.getElementById('groupSelectOnFocus');
  const chkSelectOnFocus = document.getElementById('chkSelectOnFocus');
  const btnCancelForm = document.getElementById('btnCancelForm');
  const totalShortcutsCount = document.getElementById('totalShortcutsCount');
  const searchShortcuts = document.getElementById('searchShortcuts');
  const shortcutsList = document.getElementById('shortcutsList');
  const shortcutsEmptyState = document.getElementById('shortcutsEmptyState');

  // Logs Tab Elements
  const logForm = document.getElementById('logForm');
  const txIdInput = document.getElementById('txIdInput');
  const totalLogsCount = document.getElementById('totalLogsCount');
  const searchLogsId = document.getElementById('searchLogsId');
  const filterLogsDate = document.getElementById('filterLogsDate');
  const btnResetLogsFilter = document.getElementById('btnResetLogsFilter');
  const logsList = document.getElementById('logsList');
  const logsEmptyState = document.getElementById('logsEmptyState');
  const logsFooter = document.getElementById('logsFooter');
  const btnClearAllLogs = document.getElementById('btnClearAllLogs');

  // Settings Tab Elements
  const storageBarFill = document.getElementById('storageBarFill');
  const storageUsedText = document.getElementById('storageUsedText');
  const btnExportJson = document.getElementById('btnExportJson');
  const btnTriggerImport = document.getElementById('btnTriggerImport');
  const importFileInput = document.getElementById('importFileInput');
  const prefSelectOnFocus = document.getElementById('prefSelectOnFocus');
  const prefHighlightFocus = document.getElementById('prefHighlightFocus');
  const prefToastNotification = document.getElementById('prefToastNotification');
  const btnSavePreferences = document.getElementById('btnSavePreferences');
  const btnResetAllData = document.getElementById('btnResetAllData');

  // Contekan Tab Elements (Menu 4)
  const contekanCountBadge = document.getElementById('contekanCountBadge');
  const searchContekan = document.getElementById('searchContekan');
  const btnToggleImportContekan = document.getElementById('btnToggleImportContekan');
  const btnToggleAddContekan = document.getElementById('btnToggleAddContekan');
  const btnClearContekan = document.getElementById('btnClearContekan');
  const contekanImportCard = document.getElementById('contekanImportCard');
  const contekanJsonInput = document.getElementById('contekanJsonInput');
  const btnCloseImportContekan = document.getElementById('btnCloseImportContekan');
  const btnProcessImportContekan = document.getElementById('btnProcessImportContekan');
  const btnCancelImportContekan = document.getElementById('btnCancelImportContekan');
  const contekanAddCard = document.getElementById('contekanAddCard');
  const btnCloseAddContekan = document.getElementById('btnCloseAddContekan');
  const formAddContekan = document.getElementById('formAddContekan');
  const inputContekanSupplier = document.getElementById('inputContekanSupplier');
  const inputContekanOutlet = document.getElementById('inputContekanOutlet');
  const inputContekanGR = document.getElementById('inputContekanGR');
  const inputContekanDate = document.getElementById('inputContekanDate');
  const inputContekanItem = document.getElementById('inputContekanItem');
  const inputContekanBeforeTax = document.getElementById('inputContekanBeforeTax');
  const inputContekanAfterTax = document.getElementById('inputContekanAfterTax');
  const btnCancelAddContekan = document.getElementById('btnCancelAddContekan');
  const totalContekanCount = document.getElementById('totalContekanCount');
  const contekanList = document.getElementById('contekanList');
  const contekanEmptyState = document.getElementById('contekanEmptyState');
  const btnRestoreDefaultContekan = document.getElementById('btnRestoreDefaultContekan');
  const contekanSelectionBar = document.getElementById('contekanSelectionBar');
  const chkSelectAllContekan = document.getElementById('chkSelectAllContekan');
  const selectedContekanCount = document.getElementById('selectedContekanCount');
  const btnSelectPendingContekan = document.getElementById('btnSelectPendingContekan');
  const btnSelectOngkirContekan = document.getElementById('btnSelectOngkirContekan');
  const btnSelectAllContekan = document.getElementById('btnSelectAllContekan');
  const btnSelectNoneContekan = document.getElementById('btnSelectNoneContekan');
  const statusFilterPills = document.querySelectorAll('.status-filter-pill');
  const filterCountAll = document.getElementById('filterCountAll');
  const filterCountSuccess = document.getElementById('filterCountSuccess');
  const filterCountFailed = document.getElementById('filterCountFailed');
  const filterCountPending = document.getElementById('filterCountPending');
  let activeContekanStatusFilter = 'all'; // 'all' | 'success' | 'failed' | 'pending'

  // Macro Automation Controls
  const btnStartAutoMacro = document.getElementById('btnStartAutoMacro');
  const btnStopAutoMacro = document.getElementById('btnStopAutoMacro');
  const navMacroStopBar = document.getElementById('navMacroStopBar');
  const navMacroStatusText = document.getElementById('navMacroStatusText');
  const btnNavStopMacro = document.getElementById('btnNavStopMacro');
  const chkAutoSaveOnSingle = document.getElementById('chkAutoSaveOnSingle');
  const chkOngkirMode = document.getElementById('chkOngkirMode');
  const macroOngkirModeBox = document.getElementById('macroOngkirModeBox');
  const selectMacroPacing = document.getElementById('selectMacroPacing');
  const btnResetMacroStatuses = document.getElementById('btnResetMacroStatuses');
  const macroProgressBanner = document.getElementById('macroProgressBanner');
  const macroProgressText = document.getElementById('macroProgressText');
  const macroStatSuccess = document.getElementById('macroStatSuccess');
  const macroStatFailed = document.getElementById('macroStatFailed');
  let isMacroRunning = false;
  let runningItemId = null; // ID kartu yang sedang dieksekusi saat ini

  // State
  let isPickingState = false;
  let isRecordingKey = false;
  let activeTabId = null;
  let currentElementMeta = null;

  // ==========================================
  // Helper: Alerts & Notifications
  // ==========================================
  let alertTimeout = null;
  function showAlert(message, type = 'info', duration = 3000) {
    clearTimeout(alertTimeout);
    panelAlert.className = `panel-alert alert-${type}`;
    panelAlert.textContent = message;
    panelAlert.style.display = 'block';

    alertTimeout = setTimeout(() => {
      panelAlert.style.display = 'none';
    }, duration);
  }

  // ==========================================
  // Tab Navigation
  // ==========================================
  navTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetPaneId = tab.dataset.tab;

      navTabs.forEach((t) => t.classList.remove('active'));
      tabPanes.forEach((p) => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPane = document.getElementById(targetPaneId);
      if (targetPane) {
        targetPane.classList.add('active');
      }

      if (targetPaneId === 'tab-settings') {
        updateStorageUsage();
      }
    });
  });

  // ==========================================
  // Active Browser Tab Detection & Communication
  // ==========================================
  async function getActiveTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs.length > 0) {
          resolve(tabs[0]);
        } else {
          resolve(null);
        }
      });
    });
  }

  async function checkActiveTabStatus() {
    const tab = await getActiveTab();
    if (!tab) {
      statusDomain.textContent = 'Tidak Ada Tab';
      tabStatusBadge.querySelector('.status-dot').className = 'status-dot disconnected';
      return;
    }

    activeTabId = tab.id;

    try {
      const url = new URL(tab.url || '');
      const hostname = url.hostname || 'Halaman Lokal';
      statusDomain.textContent = hostname;
      statusDomain.title = tab.title || hostname;

      // Ping content script
      chrome.tabs.sendMessage(tab.id, { action: 'PING' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          tabStatusBadge.querySelector('.status-dot').className = 'status-dot disconnected';
          statusDomain.textContent = hostname + ' (Belum Siap)';
        } else {
          tabStatusBadge.querySelector('.status-dot').className = 'status-dot';
          statusDomain.textContent = hostname;
        }
      });
    } catch (e) {
      statusDomain.textContent = 'Chrome Tab';
      tabStatusBadge.querySelector('.status-dot').className = 'status-dot disconnected';
    }
  }

  // Cek tab saat dibuka dan saat pengguna berpindah tab
  checkActiveTabStatus();
  chrome.tabs.onActivated.addListener(() => checkActiveTabStatus());
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'complete') {
      checkActiveTabStatus();
    }
  });

  // ==========================================
  // ELEMENT PICKER CONTROLS
  // ==========================================
  btnSelectElement.addEventListener('click', async () => {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      showAlert('Tidak dapat menemukan tab aktif.', 'error');
      return;
    }

    isPickingState = true;
    updatePickerUI();

    chrome.tabs.sendMessage(tab.id, { action: 'START_PICKER' }, (response) => {
      if (chrome.runtime.lastError) {
        isPickingState = false;
        updatePickerUI();
        showAlert('Gagal mengaktifkan picker. Pastikan halaman web ESB sudah selesai dimuat atau refresh halaman.', 'error', 4000);
      }
    });
  });

  btnCancelPicker.addEventListener('click', async () => {
    const tab = await getActiveTab();
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'CANCEL_PICKER' }, () => {
        isPickingState = false;
        updatePickerUI();
      });
    } else {
      isPickingState = false;
      updatePickerUI();
    }
  });

  function updatePickerUI() {
    if (isPickingState) {
      btnSelectElement.style.display = 'none';
      btnCancelPicker.style.display = 'block';
      showAlert('Arahkan kursor dan klik elemen form pada halaman ESB...', 'info', 6000);
    } else {
      btnSelectElement.style.display = 'block';
      btnCancelPicker.style.display = 'none';
    }
  }

  // Listener pesan runtime untuk respon dari Content Script
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'ELEMENT_PICKED') {
      isPickingState = false;
      updatePickerUI();
      openFormWithPickedElement(message.data);
    } else if (message.action === 'PICKER_CANCELLED') {
      isPickingState = false;
      updatePickerUI();
      showAlert('Pemilihan elemen dibatalkan.', 'info');
    } else if (message.action === 'MACRO_ABORTED_FROM_PAGE') {
      handleImmediateMacroStop('⏹️ Injeksi makro dihentikan dari halaman ESB.');
    }
  });

  // ==========================================
  // ACTION SELECTOR (FOCUS & CLICK)
  // ==========================================
  function getSelectedAction() {
    const checked = document.querySelector('input[name="shortcutAction"]:checked');
    return checked ? checked.value : 'FOCUS';
  }

  function setSelectedAction(action) {
    const targetVal = (action || 'FOCUS').toUpperCase();
    actionRadios.forEach((r) => {
      r.checked = r.value === targetVal;
    });
    updateActionUI(targetVal);
  }

  function updateActionUI(action) {
    if (action === 'CLICK') {
      groupSelectOnFocus.style.display = 'none';
      actionHelperHint.innerHTML = '💡 <strong>Aksi Klik:</strong> Mengklik elemen secara otomatis (cocok untuk Checkbox, Radio, atau Tombol).';
    } else {
      // FOCUS
      groupSelectOnFocus.style.display = 'flex';
      actionHelperHint.innerHTML = '💡 <strong>Aksi Fokus:</strong> Memindahkan fokus kursor keyboard ke input form.';
    }
  }

  actionRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      updateActionUI(radio.value);
    });
  });

  // Tampilkan form dengan data elemen yang dipilih
  function openFormWithPickedElement(data) {
    currentElementMeta = data;
    formTitle.textContent = 'Tambah Shortcut Baru';
    shortcutIdInput.value = '';
    shortcutNameInput.value = data.suggestedName || '';
    keyComboInput.value = '';
    primarySelectorInput.value = data.primarySelector || '';
    fallbackSelectorInput.value = data.fallbackSelector || '';
    chkSelectOnFocus.checked = true;

    // Tentukan aksi awal: jika checkbox atau button, sarankan CLICK
    const initialAction = (data.isCheckbox || data.isButton) ? 'CLICK' : 'FOCUS';
    setSelectedAction(initialAction);

    // Render chips metadata
    renderMetaChips(data);

    formCard.style.display = 'block';
    formCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Mulai rekam tombol secara otomatis
    startKeyRecording();
    const actionDesc = initialAction === 'CLICK' ? 'Aksi: Klik' : 'Aksi: Fokus';
    showAlert(`Elemen dipilih (${actionDesc})! Tekan kombinasi tombol (misal: Alt + Z).`, 'success');
  }

  function renderMetaChips(data) {
    metaChips.innerHTML = '';
    if (!data) return;

    if (data.tagName) {
      const chip = document.createElement('span');
      chip.className = 'chip chip-tag';
      chip.textContent = `<${data.tagName}>`;
      metaChips.appendChild(chip);
    }

    if (data.id) {
      const chip = document.createElement('span');
      chip.className = 'chip chip-id';
      chip.textContent = `#${data.id}`;
      metaChips.appendChild(chip);
    }

    if (data.name) {
      const chip = document.createElement('span');
      chip.className = 'chip chip-name';
      chip.textContent = `name="${data.name}"`;
      metaChips.appendChild(chip);
    }

    if (data.placeholder) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = `ph="${data.placeholder}"`;
      metaChips.appendChild(chip);
    }

    if (data.ariaLabel) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = `aria="${data.ariaLabel}"`;
      metaChips.appendChild(chip);
    }
  }

  // ==========================================
  // KEY RECORDER
  // ==========================================
  function startKeyRecording() {
    isRecordingKey = true;
    keyComboInput.classList.add('recording');
    keyComboInput.placeholder = 'Tekan kombinasi tombol di keyboard...';
    keyComboHint.textContent = 'Menunggu input keyboard (misal: Alt + Z, Alt + X)...';
    keyComboInput.focus();
  }

  function stopKeyRecording() {
    isRecordingKey = false;
    keyComboInput.classList.remove('recording');
    keyComboInput.placeholder = 'Tekan kombinasi tombol (misal: Alt+Z)';
    keyComboHint.textContent = 'Klik tombol atau kolom untuk merekam ulang.';
  }

  btnRecordKey.addEventListener('click', () => {
    startKeyRecording();
  });

  keyComboInput.addEventListener('click', () => {
    startKeyRecording();
  });

  keyComboInput.addEventListener('keydown', (e) => {
    if (!isRecordingKey) return;

    // Jika menekan Escape saat merekam, batalkan perekaman
    if (e.key === 'Escape') {
      stopKeyRecording();
      return;
    }

    // Hindari tombol modifier tunggal
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const formatted = window.ESBShortcutManager
      ? window.ESBShortcutManager.formatKeyEvent(e)
      : formatKeySimple(e);

    if (formatted) {
      keyComboInput.value = formatted;
      stopKeyRecording();
      validateKeyComboDuplicate(formatted);
    }
  });

  function formatKeySimple(e) {
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    if (e.metaKey) parts.push('Meta');
    let k = e.key;
    if (k.length === 1) k = k.toUpperCase();
    parts.push(k);
    return parts.join(' + ');
  }

  async function validateKeyComboDuplicate(combo) {
    const shortcuts = await window.ESBStorage.getShortcuts();
    const currentId = shortcutIdInput.value;
    const norm = combo.trim().toUpperCase();

    const dup = shortcuts.find((s) => s.keyCombo.trim().toUpperCase() === norm && s.id !== currentId);
    if (dup) {
      keyComboHint.innerHTML = `<span style="color:#ef4444;">⚠️ Kombinasi ini sudah dipakai oleh "<strong>${dup.name}</strong>".</span>`;
    } else {
      keyComboHint.innerHTML = `<span style="color:#10b981;">✓ Kombinasi "${combo}" tersedia.</span>`;
    }
  }

  // ==========================================
  // SHORTCUT FORM ACTIONS
  // ==========================================
  btnCloseForm.addEventListener('click', closeForm);
  btnCancelForm.addEventListener('click', closeForm);

  function closeForm() {
    formCard.style.display = 'none';
    currentElementMeta = null;
    shortcutForm.reset();
    stopKeyRecording();
  }

  shortcutForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = shortcutNameInput.value.trim();
    const keyCombo = keyComboInput.value.trim();
    const primarySelector = primarySelectorInput.value.trim();
    const fallbackSelector = fallbackSelectorInput.value.trim();
    const selectOnFocus = chkSelectOnFocus.checked;
    const id = shortcutIdInput.value;
    const action = getSelectedAction();

    if (!name || !keyCombo || !primarySelector) {
      showAlert('Nama, kombinasi tombol, dan selector utama wajib diisi.', 'error');
      return;
    }

    const shortcutData = {
      id: id || undefined,
      name,
      keyCombo,
      action,
      selectOnFocus: action === 'FOCUS' ? selectOnFocus : false,
      primarySelector,
      fallbackSelector,
      metadata: currentElementMeta || {}
    };

    try {
      await window.ESBStorage.saveShortcut(shortcutData);
      showAlert(`Shortcut "${name}" (${action}) berhasil disimpan!`, 'success');
      closeForm();
      await loadShortcutsList();

      // Beritahu tab aktif untuk memuat ulang daftar shortcut
      const tab = await getActiveTab();
      if (tab && tab.id) {
        chrome.tabs.sendMessage(tab.id, { action: 'RELOAD_SHORTCUTS' }, () => {});
      }
    } catch (err) {
      showAlert(err.message || 'Gagal menyimpan shortcut.', 'error', 4000);
    }
  });

  // ==========================================
  // RENDER SHORTCUTS LIST
  // ==========================================
  async function loadShortcutsList() {
    const shortcuts = await window.ESBStorage.getShortcuts();
    const filterQuery = (searchShortcuts.value || '').trim().toLowerCase();

    const filtered = shortcuts.filter((s) => {
      if (!filterQuery) return true;
      return (
        s.name.toLowerCase().includes(filterQuery) ||
        s.keyCombo.toLowerCase().includes(filterQuery) ||
        (s.action || '').toLowerCase().includes(filterQuery) ||
        (s.primarySelector || '').toLowerCase().includes(filterQuery)
      );
    });

    totalShortcutsCount.textContent = shortcuts.length;
    shortcutsCountBadge.textContent = shortcuts.length;

    shortcutsList.innerHTML = '';

    if (shortcuts.length === 0) {
      shortcutsEmptyState.style.display = 'block';
      shortcutsEmptyState.querySelector('p').textContent = 'Belum ada shortcut tersimpan.';
      return;
    }

    if (filtered.length === 0) {
      shortcutsEmptyState.style.display = 'block';
      shortcutsEmptyState.querySelector('p').textContent = 'Tidak ada shortcut yang cocok dengan pencarian.';
      return;
    }

    shortcutsEmptyState.style.display = 'none';

    filtered.forEach((shortcut) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'shortcut-item';

      const action = (shortcut.action || 'FOCUS').toUpperCase();
      let actionBadgeHtml = '';
      let testBtnLabel = '🎯 Test Focus';
      let testBtnTitle = 'Tes fokus ke elemen di halaman aktif';

      if (action === 'CLICK') {
        actionBadgeHtml = `<span class="badge-action badge-action-click">🖱️ Klik</span>`;
        testBtnLabel = '🖱️ Test Klik';
        testBtnTitle = 'Tes klik elemen (checkbox / button)';
      } else {
        actionBadgeHtml = `<span class="badge-action badge-action-focus">🎯 Fokus</span>`;
      }

      // Parse keys for kbd badge
      const keyTokens = shortcut.keyCombo.split('+').map((k) => k.trim());
      const kbdHtml = keyTokens.map((k) => `<kbd>${k}</kbd>`).join(' + ');

      itemEl.innerHTML = `
        <div class="shortcut-main-row">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="shortcut-name">${escapeHtml(shortcut.name)}</span>
            ${actionBadgeHtml}
          </div>
          <div class="shortcut-combo">${kbdHtml}</div>
        </div>
        <div class="shortcut-selector-row" title="Selector: ${escapeHtml(shortcut.primarySelector)}">
          ${escapeHtml(shortcut.primarySelector)}
        </div>
        <div class="shortcut-actions-row">
          <button class="btn btn-secondary btn-sm btn-test-focus" title="${testBtnTitle}">
            ${testBtnLabel}
          </button>
          <button class="btn btn-secondary btn-sm btn-edit-sc" title="Edit konfigurasi shortcut">
            ✏️ Edit
          </button>
          <button class="btn btn-danger-outline btn-sm btn-delete-sc" title="Hapus shortcut ini">
            🗑️ Hapus
          </button>
        </div>
      `;

      // Event Test Action
      itemEl.querySelector('.btn-test-focus').addEventListener('click', async () => {
        const tab = await getActiveTab();
        if (!tab || !tab.id) {
          showAlert('Tidak ada tab aktif untuk diuji.', 'error');
          return;
        }
        chrome.tabs.sendMessage(
          tab.id,
          { action: 'TEST_FOCUS', shortcut, selectOnFocusDefault: shortcut.selectOnFocus },
          (resp) => {
            if (chrome.runtime.lastError || !resp) {
              showAlert('Gagal mengirim perintah. Pastikan halaman ESB aktif dan direfresh.', 'error');
            } else if (resp.success) {
              const verb = action === 'CLICK' ? 'klik pada' : 'fokus ke';
              showAlert(`Berhasil ${verb} "${shortcut.name}"!`, 'success');
            } else {
              showAlert(`Elemen untuk "${shortcut.name}" tidak ditemukan di halaman atau modal belum dibuka.`, 'error', 4000);
            }
          }
        );
      });

      // Event Edit
      itemEl.querySelector('.btn-edit-sc').addEventListener('click', () => {
        openFormForEdit(shortcut);
      });

      // Event Delete (Memastikan hanya shortcut ini yang dihapus)
      itemEl.querySelector('.btn-delete-sc').addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (confirm(`Hapus shortcut "${shortcut.name}" (${shortcut.keyCombo})?`)) {
          const targetId = shortcut.id || shortcut.keyCombo;
          await window.ESBStorage.deleteShortcut(targetId);
          showAlert(`Shortcut "${shortcut.name}" berhasil dihapus.`, 'info');
          await loadShortcutsList();

          const tab = await getActiveTab();
          if (tab && tab.id) {
            chrome.tabs.sendMessage(tab.id, { action: 'RELOAD_SHORTCUTS' }, () => {});
          }
        }
      });

      shortcutsList.appendChild(itemEl);
    });
  }

  function openFormForEdit(shortcut) {
    currentElementMeta = shortcut.metadata || {};
    formTitle.textContent = `Edit Shortcut: ${shortcut.name}`;
    shortcutIdInput.value = shortcut.id;
    shortcutNameInput.value = shortcut.name;
    keyComboInput.value = shortcut.keyCombo;
    primarySelectorInput.value = shortcut.primarySelector;
    fallbackSelectorInput.value = shortcut.fallbackSelector || '';
    chkSelectOnFocus.checked = shortcut.selectOnFocus !== false;

    const action = shortcut.action || 'FOCUS';
    setSelectedAction(action);

    renderMetaChips(shortcut.metadata || { tagName: 'input' });

    formCard.style.display = 'block';
    formCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  searchShortcuts.addEventListener('input', () => {
    loadShortcutsList();
  });

  // ==========================================
  // TAB 2: ACTIVITY LOGS
  // ==========================================
  logForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = txIdInput.value.trim();
    if (!id) return;

    try {
      const newLog = await window.ESBStorage.addLog(id);
      txIdInput.value = '';
      showAlert(`Transaksi "${newLog.id}" berhasil dicatat!`, 'success');
      await loadLogsList();
    } catch (err) {
      showAlert(err.message || 'Gagal mencatat log.', 'error');
    }
  });

  async function loadLogsList() {
    const searchId = searchLogsId.value.trim();
    const date = filterLogsDate.value.trim();

    const logs = await window.ESBStorage.getLogs({ searchId, date });
    const allLogs = await window.ESBStorage.getLogs();

    totalLogsCount.textContent = allLogs.length;
    logsCountBadge.textContent = allLogs.length;

    logsList.innerHTML = '';

    if (allLogs.length === 0) {
      logsEmptyState.style.display = 'block';
      logsEmptyState.querySelector('p').textContent = 'Belum ada catatan transaksi.';
      logsFooter.style.display = 'none';
      return;
    }

    if (logs.length === 0) {
      logsEmptyState.style.display = 'block';
      logsEmptyState.querySelector('p').textContent = 'Tidak ada log yang sesuai kriteria pencarian.';
      logsFooter.style.display = 'block';
      return;
    }

    logsEmptyState.style.display = 'none';
    logsFooter.style.display = 'block';

    logs.forEach((log) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'log-item';

      itemEl.innerHTML = `
        <div class="log-info">
          <div class="log-id-row" style="flex-wrap: wrap;">
            <span class="log-id" title="Klik untuk salin ID Invoice" style="cursor:pointer;">#${escapeHtml(log.id.replace(/^#/, ''))}</span>
            ${log.goodReceive ? `<span class="badge" style="background:rgba(6,182,212,0.18); color:#38bdf8; border:1px solid rgba(6,182,212,0.4); font-family:var(--font-mono);">${escapeHtml(log.goodReceive)}</span>` : ''}
            <span class="log-status-badge">Berhasil</span>
          </div>
          ${log.supplier ? `<div style="font-size:11px; color:#e2e8f0; font-weight:600;">${escapeHtml(log.supplier)}${log.outlet ? ' (' + escapeHtml(log.outlet) + ')' : ''}</div>` : ''}
          <div class="log-time-row">
            📅 ${log.date} &nbsp;•&nbsp; ⏰ ${log.time}
          </div>
        </div>
        <div class="log-actions">
          <button class="btn-icon-del btn-copy-log-id" title="Salin ID Invoice" style="font-size:11px;">📋</button>
          <button class="btn-icon-del btn-del-log" title="Hapus log ini">✕</button>
        </div>
      `;

      const copyLogBtn = itemEl.querySelector('.btn-copy-log-id');
      const logIdSpan = itemEl.querySelector('.log-id');
      const copyInvoiceFn = () => {
        const cleanVi = log.id.replace(/^#/, '');
        navigator.clipboard.writeText(cleanVi).then(() => {
          showAlert(`✓ Disalin Nomor Invoice: "${cleanVi}"`, 'success', 1800);
        });
      };
      if (copyLogBtn) copyLogBtn.addEventListener('click', copyInvoiceFn);
      if (logIdSpan) logIdSpan.addEventListener('click', copyInvoiceFn);

      itemEl.querySelector('.btn-del-log').addEventListener('click', async () => {
        await window.ESBStorage.deleteLog(log.logId || log.id);
        showAlert(`Log "${log.id}" dihapus.`, 'info');
        await loadLogsList();
      });

      logsList.appendChild(itemEl);
    });
  }

  searchLogsId.addEventListener('input', () => loadLogsList());
  filterLogsDate.addEventListener('change', () => loadLogsList());
  btnResetLogsFilter.addEventListener('click', () => {
    searchLogsId.value = '';
    filterLogsDate.value = '';
    loadLogsList();
  });

  btnClearAllLogs.addEventListener('click', async () => {
    if (confirm('Apakah Anda yakin ingin menghapus SELURUH riwayat transaksi log? Tindakan ini tidak dapat dibatalkan.')) {
      await window.ESBStorage.clearAllLogs();
      showAlert('Seluruh riwayat log berhasil dibersihkan.', 'info');
      await loadLogsList();
    }
  });

  // ==========================================
  // TAB 3: SETTINGS & BACKUP / RESTORE
  // ==========================================
  async function updateStorageUsage() {
    const bytes = await window.ESBStorage.getBytesInUse();
    const kb = (bytes / 1024).toFixed(2);
    storageUsedText.textContent = `${kb} KB`;

    // Chrome Local Storage max is around 5MB (5242880 bytes) per extension
    const maxBytes = 5 * 1024 * 1024;
    const percentage = Math.min(100, Math.max(1, (bytes / maxBytes) * 100));
    storageBarFill.style.width = `${percentage}%`;
  }

  // Export JSON
  btnExportJson.addEventListener('click', async () => {
    try {
      const data = await window.ESBStorage.exportData();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const filename = `esb-shortcuts-backup-${dateStr}.json`;

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showAlert(`Konfigurasi berhasil diekspor (${filename}).`, 'success');
    } catch (err) {
      showAlert('Gagal mengekspor data: ' + err.message, 'error');
    }
  });

  // Import JSON
  btnTriggerImport.addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target.result;
        const json = JSON.parse(text);

        const validation = window.ESBStorage.validateImportData(json);
        if (!validation.valid) {
          showAlert(validation.error, 'error', 4000);
          return;
        }

        const selectedMode = document.querySelector('input[name="importMode"]:checked').value;
        const scCount = Array.isArray(json.shortcuts) ? json.shortcuts.length : 0;
        const logCount = Array.isArray(json.logs) ? json.logs.length : 0;

        const confirmMsg =
          `File valid (Versi Schema: ${json.schemaVersion || '1.0.0'}).\n` +
          `Ditemukan: ${scCount} shortcut dan ${logCount} log.\n\n` +
          `Mode yang dipilih: ${selectedMode.toUpperCase()}.\n` +
          (selectedMode === 'replace'
            ? 'PERINGATAN: Seluruh shortcut dan log yang ada saat ini akan ditimpa!'
            : 'Shortcut dan log akan digabungkan tanpa membuat duplikat.') +
          '\n\nLanjutkan proses impor?';

        if (!confirm(confirmMsg)) {
          importFileInput.value = '';
          return;
        }

        const result = await window.ESBStorage.importData(json, selectedMode);
        showAlert(
          `Impor berhasil (${result.mode})! ${result.shortcutsAdded} shortcut dan ${result.logsAdded} log diproses.`,
          'success',
          4000
        );

        importFileInput.value = '';
        await loadShortcutsList();
        await loadLogsList();
        await updateStorageUsage();
        await loadPreferences();

        // Beritahu tab aktif
        const tab = await getActiveTab();
        if (tab && tab.id) {
          chrome.tabs.sendMessage(tab.id, { action: 'RELOAD_SHORTCUTS' }, () => {});
        }
      } catch (parseErr) {
        showAlert('File JSON rusak atau tidak valid: ' + parseErr.message, 'error', 4000);
        importFileInput.value = '';
      }
    };
    reader.readAsText(file);
  });

  // Preferences
  async function loadPreferences() {
    const prefs = await window.ESBStorage.getPreferences();
    prefSelectOnFocus.checked = prefs.selectOnFocusDefault !== false;
    prefHighlightFocus.checked = prefs.highlightFocusedElement !== false;
    prefToastNotification.checked = prefs.toastNotifications !== false;
  }

  btnSavePreferences.addEventListener('click', async () => {
    const prefs = {
      selectOnFocusDefault: prefSelectOnFocus.checked,
      highlightFocusedElement: prefHighlightFocus.checked,
      toastNotifications: prefToastNotification.checked
    };
    await window.ESBStorage.savePreferences(prefs);
    showAlert('Pengaturan preferensi berhasil disimpan.', 'success');
  });

  // Reset All Data
  btnResetAllData.addEventListener('click', async () => {
    const prompt = confirm(
      '⚠️ PERINGATAN: Apakah Anda benar-benar yakin ingin mereset SEMUA data extension?\n\n' +
      'Tindakan ini akan menghapus semua shortcut, preferences, dan activity logs secara permanen.'
    );

    if (prompt) {
      await window.ESBStorage.clearAllData();
      showAlert('Semua data berhasil direset ke pengaturan awal.', 'info');
      closeForm();
      await loadShortcutsList();
      await loadLogsList();
      await loadContekanList();
      await loadPreferences();
      await updateStorageUsage();

      const tab = await getActiveTab();
      if (tab && tab.id) {
        chrome.tabs.sendMessage(tab.id, { action: 'RELOAD_SHORTCUTS' }, () => {});
      }
    }
  });

  // Helper format rupiah
  function formatRupiah(val) {
    if (val === null || val === undefined || val === '' || String(val).trim().toLowerCase() === 'null') return '-';
    if (typeof val === 'number') {
      return 'Rp ' + Math.round(val).toLocaleString('id-ID');
    }
    const str = String(val).trim();
    const cleaned = str.replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num > 0) {
      return 'Rp ' + Math.round(num).toLocaleString('id-ID');
    }
    return str || '-';
  }

  // ==========================================
  // TAB 4: CONTEKAN SUPPLIER CONTROLLERS
  // ==========================================
  function itemHasOngkir(item) {
    if (!item) return false;
    const rx = /\+\s*ongkir|\bongkir\b/i;
    if (rx.test(item.items || '') || rx.test(item.supplier || '') || rx.test(item.qty || '')) {
      return true;
    }
    if (item.raw && typeof item.raw === 'object') {
      for (const k of Object.keys(item.raw)) {
        const v = item.raw[k];
        if (v !== null && v !== undefined && rx.test(String(v))) {
          return true;
        }
      }
    }
    return false;
  }

  function isItemChecked(item) {
    if (typeof item.selected === 'boolean') return item.selected;
    // Default: item yang belum sukses otomatis tercentang; yang sudah sukses tidak tercentang
    return !(item.macroStatus && item.macroStatus.status === 'success');
  }

  function isOngkirModeActive() {
    return !!(chkOngkirMode && chkOngkirMode.checked);
  }

  function syncOngkirModeVisual(visibleList = null) {
    const active = isOngkirModeActive();
    if (macroOngkirModeBox) {
      macroOngkirModeBox.classList.toggle('active', active);
    }
    if (btnStartAutoMacro) {
      btnStartAutoMacro.classList.toggle('ongkir-mode-active', active);
    }
    if (visibleList) {
      updateSelectionSummaryUI(visibleList);
    }
  }

  function updateSelectionSummaryUI(visibleList) {
    const checkedCount = visibleList.filter((it) => isItemChecked(it)).length;
    const ongkirActive = isOngkirModeActive();
    if (selectedContekanCount) {
      selectedContekanCount.textContent = `${checkedCount}/${visibleList.length}`;
    }
    if (chkSelectAllContekan) {
      chkSelectAllContekan.checked = visibleList.length > 0 && checkedCount === visibleList.length;
      chkSelectAllContekan.indeterminate = checkedCount > 0 && checkedCount < visibleList.length;
    }
    if (btnStartAutoMacro && !isMacroRunning) {
      if (checkedCount > 0) {
        btnStartAutoMacro.textContent = ongkirActive
          ? `🚚 Inject Mode + Ongkir (${checkedCount} Data) - Eksekusi`
          : `🚀 Inject Tercentang (${checkedCount} Data) - Eksekusi Sekarang`;
      } else {
        btnStartAutoMacro.textContent = ongkirActive
          ? `🚚 Pilih Data untuk Inject Mode + Ongkir`
          : `🚀 Pilih / Centang Data untuk Di-Inject`;
      }
    }
    if (contekanSelectionBar) {
      contekanSelectionBar.style.display = visibleList.length > 0 ? 'flex' : 'none';
    }
  }

  function matchesStatusFilter(item, filterMode) {
    if (!filterMode || filterMode === 'all') return true;
    const st = item.macroStatus && item.macroStatus.status ? item.macroStatus.status : 'pending';
    if (filterMode === 'success') return st === 'success';
    if (filterMode === 'failed') return st === 'failed';
    if (filterMode === 'pending') return st !== 'success' && st !== 'failed';
    return true;
  }

  function updateStatusFilterCountsUI(searchFilteredList) {
    const total = searchFilteredList.length;
    let sCount = 0;
    let fCount = 0;
    let pCount = 0;
    for (const it of searchFilteredList) {
      const st = it.macroStatus && it.macroStatus.status ? it.macroStatus.status : 'pending';
      if (st === 'success') sCount++;
      else if (st === 'failed') fCount++;
      else pCount++;
    }
    if (filterCountAll) filterCountAll.textContent = total;
    if (filterCountSuccess) filterCountSuccess.textContent = sCount;
    if (filterCountFailed) filterCountFailed.textContent = fCount;
    if (filterCountPending) filterCountPending.textContent = pCount;
  }

  async function getFilteredContekanItems(query = '') {
    const searchFiltered = await window.ESBStorage.getContekanList(query);
    updateStatusFilterCountsUI(searchFiltered);
    return searchFiltered.filter((it) => {
      // Tetap tampilkan kartu yang sedang aktif dieksekusi meskipun statusnya berubah di tengah jalan
      if (isMacroRunning && runningItemId === it.id) return true;
      return matchesStatusFilter(it, activeContekanStatusFilter);
    });
  }

  async function loadContekanList(query = '') {
    const list = await getFilteredContekanItems(query);
    const allList = await window.ESBStorage.getContekanList('');

    totalContekanCount.textContent = list.length;
    contekanCountBadge.textContent = allList.length;
    updateSelectionSummaryUI(list);

    contekanList.innerHTML = '';

    if (allList.length === 0) {
      contekanEmptyState.style.display = 'block';
      contekanEmptyState.querySelector('p').textContent = 'Belum ada data contekan supplier.';
      return;
    }

    if (list.length === 0) {
      contekanEmptyState.style.display = 'block';
      const labelMap = {
        success: 'Belum ada data berstatus Berhasil.',
        failed: 'Tidak ada data berstatus Gagal.',
        pending: 'Tidak ada data berstatus Belum Diinput.',
        all: 'Tidak ada data yang cocok dengan pencarian.'
      };
      contekanEmptyState.querySelector('p').textContent = labelMap[activeContekanStatusFilter] || labelMap.all;
      return;
    }

    contekanEmptyState.style.display = 'none';

    list.forEach((item, index) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'contekan-card';
      itemEl.setAttribute('data-id', item.id);

      const displayNo = item.no !== undefined ? item.no : (index + 1);
      const grCode = (item.goodReceive || '').trim();
      const rawDateText = item.date ? item.date.trim() : '';
      // Ringkas nama hari Inggris panjang ("Tuesday, 03 November 2026" -> "03 Nov 2026") agar bersih di mobile
      const shortDateText = rawDateText
        .replace(/^[A-Za-z]+,\s*/, '')
        .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi, (m) => m.slice(0, 3));
      const outletText = (item.outlet || '').trim();
      const itemsText = item.items ? item.items.trim() : '';
      const qtyText = item.qty ? item.qty.trim() : '';
      const beforeTaxFormatted = formatRupiah(item.amountBeforeTax);
      const afterTaxFormatted = formatRupiah(item.amountAfterTax);
      const hasBeforeTax = beforeTaxFormatted !== '-';
      const hasAfterTax = afterTaxFormatted !== '-';

      // Status Eksekusi Macro Permanen (tersimpan di chrome.storage.local + live running state)
      let statusBannerHtml = '';
      const persistedStatus = item.macroStatus || null;
      const savedInvoiceId = (persistedStatus && persistedStatus.invoiceId) || item.invoiceId || '';
      const isCurrentlyRunning = isMacroRunning && runningItemId === item.id;

      if (isCurrentlyRunning) {
        itemEl.classList.add('status-running');
        statusBannerHtml = `<div class="macro-card-result-banner running">⏳ Menginjeksi ke form ESB...</div>`;
      } else if (persistedStatus && persistedStatus.status === 'success') {
        itemEl.classList.add('status-success');
        statusBannerHtml = `<div class="macro-card-result-banner success">
          <span class="banner-msg">✓ Tersimpan ke ESB</span>
          ${savedInvoiceId ? `<button type="button" class="btn-copy-vi" data-vi="${escapeHtml(savedInvoiceId)}" title="Klik untuk salin Nomor Invoice Purchase">#${escapeHtml(savedInvoiceId)} 📋</button>` : ''}
        </div>`;
      } else if (persistedStatus && persistedStatus.status === 'failed') {
        itemEl.classList.add('status-failed');
        statusBannerHtml = `<div class="macro-card-result-banner failed">⚠️ ${escapeHtml(persistedStatus.reason || 'Perlu input ulang')}</div>`;
      }

      const mainNominal = hasAfterTax ? afterTaxFormatted : (hasBeforeTax ? beforeTaxFormatted : '-');

      const itemChecked = isItemChecked(item);
      const hasOngkir = itemHasOngkir(item);
      if (!itemChecked && !isCurrentlyRunning) {
        itemEl.classList.add('is-unselected');
      }

      const ongkirActive = isOngkirModeActive();
      const injectSingleLabel = ongkirActive
        ? (persistedStatus && persistedStatus.status === 'failed' ? '🚚 Ulang +Ongkir' : '🚚 Inject +Ongkir')
        : persistedStatus && persistedStatus.status === 'failed'
          ? '🔄 Inject Ulang'
          : persistedStatus && persistedStatus.status === 'success'
            ? '⚡ Inject Lagi'
            : '⚡ Inject Item';

      itemEl.innerHTML = `
        ${statusBannerHtml}

        <!-- Baris 1: Meta Kiri (Checkbox + #No + Outlet/Ongkir seperlunya) & Aksi Kanan -->
        <div class="contekan-card-top">
          <div class="contekan-meta-left">
            <input type="checkbox" class="contekan-item-checkbox" ${itemChecked ? 'checked' : ''} ${isMacroRunning ? 'disabled' : ''} title="Pilih untuk Inject">
            <span class="contekan-no-badge">#${displayNo}</span>
            ${outletText ? `<span class="contekan-outlet-tag" title="Outlet: ${escapeHtml(outletText)}">${escapeHtml(outletText)}</span>` : ''}
            ${hasOngkir ? `<span class="contekan-ongkir-tag" title="Mengandung + Ongkir">+Ongkir</span>` : ''}
          </div>
          <div class="contekan-actions-right">
            <button type="button" class="btn-copy-supplier" title="Salin Nama Supplier">📋 Supplier</button>
            <button type="button" class="btn-del-contekan" title="Hapus kartu ini">✕</button>
          </div>
        </div>

        <!-- Baris 2: Judul Nama Supplier Lebar Penuh (Tidak Kegencet!) + Sub-info Tanggal & Barang -->
        <div class="contekan-supplier-block">
          <div class="contekan-supplier-title" title="Bisa diblok langsung">${escapeHtml(item.supplier)}</div>
          <div class="contekan-submeta-line">
            <span>📅 ${escapeHtml(shortDateText || '-')}</span>
            ${itemsText ? `<span class="submeta-dot">•</span><span class="submeta-item">📦 ${escapeHtml(itemsText)}${qtyText ? ' (' + escapeHtml(qtyText) + ')' : ''}</span>` : ''}
          </div>
        </div>

        <!-- Baris 3: Kotak No GR Sekali Klik -->
        <div class="contekan-gr-banner" title="${grCode ? 'Klik untuk salin No GR: ' + escapeHtml(grCode) : 'Tidak ada No GR'}">
          <div class="gr-meta">
            <span class="gr-caption">NO. GOOD RECEIVE</span>
            <span class="gr-code">${escapeHtml(grCode || 'Tanpa No GR')}</span>
          </div>
          <button type="button" class="btn-copy-gr" ${!grCode ? 'disabled' : ''}>Salin GR</button>
        </div>

        <!-- Baris 4: Baris Nominal & Tombol Inject Sejajar Rapi -->
        <div class="contekan-bottom-bar">
          <div class="contekan-price-summary">
            <span class="price-main">${mainNominal}</span>
            ${hasBeforeTax && hasAfterTax ? `<span class="price-sub">DPP: ${beforeTaxFormatted}</span>` : ''}
          </div>
          <div class="contekan-inject-actions">
            <button type="button" class="btn-inject-single" ${isMacroRunning ? 'disabled' : ''} title="Inject baris #${displayNo} sekarang">
              ${injectSingleLabel}
            </button>
            ${persistedStatus ? `<button type="button" class="btn-clear-card-status" title="Reset status kartu ini">↺</button>` : ''}
          </div>
        </div>
      `;

      const copyBtn = itemEl.querySelector('.btn-copy-gr');
      const grBanner = itemEl.querySelector('.contekan-gr-banner');
      const delBtn = itemEl.querySelector('.btn-del-contekan');
      const copySupplierBtn = itemEl.querySelector('.btn-copy-supplier');
      const btnInjectSingle = itemEl.querySelector('.btn-inject-single');
      const btnClearCardStatus = itemEl.querySelector('.btn-clear-card-status');
      const btnCopyVi = itemEl.querySelector('.btn-copy-vi');
      const itemChk = itemEl.querySelector('.contekan-item-checkbox');

      if (itemChk) {
        itemChk.addEventListener('change', async (e) => {
          e.stopPropagation();
          const checked = itemChk.checked;
          item.selected = checked;
          itemEl.classList.toggle('is-unselected', !checked);
          await window.ESBStorage.updateContekanSelection(item.id, checked);
          updateSelectionSummaryUI(list);
        });
      }

      if (btnCopyVi) {
        btnCopyVi.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const viVal = btnCopyVi.getAttribute('data-vi') || '';
          if (!viVal) return;
          navigator.clipboard.writeText(viVal).then(() => {
            showAlert(`✓ Disalin Nomor Invoice: "${viVal}" (GR: ${grCode})`, 'success', 2000);
          });
        });
      }

      if (btnInjectSingle) {
        btnInjectSingle.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          await runSingleItemMacro(item, displayNo);
        });
      }

      if (btnClearCardStatus) {
        btnClearCardStatus.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          await window.ESBStorage.updateContekanMacroStatus(item.id, null);
          await loadContekanList(searchContekan.value);
        });
      }

      // Tombol Cepat Salin Nama Supplier
      if (copySupplierBtn) {
        copySupplierBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const suppName = (item.supplier || '').trim();
          if (!suppName) return;
          navigator.clipboard.writeText(suppName).then(() => {
            copySupplierBtn.classList.add('copied');
            copySupplierBtn.textContent = '✓';
            showAlert(`✓ Disalin Supplier: "${suppName}"`, 'success', 1500);
            setTimeout(() => {
              copySupplierBtn.classList.remove('copied');
              copySupplierBtn.textContent = '📋 Supplier';
            }, 1200);
          }).catch((err) => {
            showAlert('Gagal menyalin supplier: ' + err.message, 'error');
          });
        });
      }

      // Fungsi Salin KHUSUS No Good Receive (No GR)
      const performCopyGR = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (!grCode) {
          showAlert('Tidak ada No Good Receive pada item ini untuk disalin.', 'warning');
          return;
        }

        navigator.clipboard.writeText(grCode).then(() => {
          copyBtn.classList.add('copied');
          copyBtn.textContent = '✓ GR Disalin!';
          grBanner.classList.add('copied');

          showAlert(`✓ Disalin No GR: "${grCode}"`, 'success', 2000);

          setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyBtn.textContent = 'Salin GR';
            grBanner.classList.remove('copied');
          }, 1500);
        }).catch((err) => {
          showAlert('Gagal menyalin: ' + err.message, 'error');
        });
      };

      if (grCode) {
        copyBtn.addEventListener('click', performCopyGR);
        grBanner.addEventListener('click', performCopyGR);
      }

      delBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await window.ESBStorage.deleteContekanItem(item.id);
        showAlert(`Item #${displayNo} (${item.supplier}) dihapus dari contekan.`, 'info', 2000);
        await loadContekanList(searchContekan.value);
      });

      contekanList.appendChild(itemEl);
    });
  }

  // Filter pencarian contekan & Filter Status (Semua / Berhasil / Gagal / Belum)
  searchContekan.addEventListener('input', () => {
    loadContekanList(searchContekan.value);
  });

  function setContekanStatusFilter(statusMode) {
    activeContekanStatusFilter = statusMode || 'all';
    statusFilterPills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.status === activeContekanStatusFilter);
    });
    loadContekanList(searchContekan.value);
  }

  statusFilterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      setContekanStatusFilter(pill.dataset.status);
    });
  });

  if (macroStatSuccess) {
    macroStatSuccess.style.cursor = 'pointer';
    macroStatSuccess.title = 'Klik untuk memfilter data yang Berhasil';
    macroStatSuccess.addEventListener('click', () => {
      setContekanStatusFilter(activeContekanStatusFilter === 'success' ? 'all' : 'success');
    });
  }
  if (macroStatFailed) {
    macroStatFailed.style.cursor = 'pointer';
    macroStatFailed.title = 'Klik untuk memfilter data yang Gagal';
    macroStatFailed.addEventListener('click', () => {
      setContekanStatusFilter(activeContekanStatusFilter === 'failed' ? 'all' : 'failed');
    });
  }

  // Kontrol Centang Massal (Semua / Kosongkan / Belum & Gagal) sesuai filter yang sedang tampil
  async function applyBulkSelection(mode) {
    if (isMacroRunning) return;
    const visibleList = await getFilteredContekanItems(searchContekan.value);
    const visibleIds = visibleList.map((it) => it.id);
    await window.ESBStorage.bulkUpdateContekanSelection(mode, visibleIds);
    await loadContekanList(searchContekan.value);
  }

  if (chkSelectAllContekan) {
    chkSelectAllContekan.addEventListener('change', () => {
      applyBulkSelection(chkSelectAllContekan.checked ? 'all' : 'none');
    });
  }
  if (chkOngkirMode) {
    chkOngkirMode.addEventListener('change', () => {
      syncOngkirModeVisual();
      loadContekanList(searchContekan.value);
      if (chkOngkirMode.checked) {
        showAlert('🚚 Mode Injeksi + Ongkir AKTIF! Selisih (DB − Total ESB) akan otomatis dimasukkan ke akun Ongkir.', 'info', 3500);
      } else {
        showAlert('⚡ Kembali ke Mode Injeksi Normal.', 'info', 2000);
      }
    });
  }

  if (btnSelectAllContekan) {
    btnSelectAllContekan.addEventListener('click', () => {
      if (chkOngkirMode && chkOngkirMode.checked) {
        chkOngkirMode.checked = false;
        syncOngkirModeVisual();
      }
      applyBulkSelection('all');
    });
  }
  if (btnSelectNoneContekan) {
    btnSelectNoneContekan.addEventListener('click', () => applyBulkSelection('none'));
  }
  if (btnSelectPendingContekan) {
    btnSelectPendingContekan.addEventListener('click', () => {
      if (chkOngkirMode && chkOngkirMode.checked) {
        chkOngkirMode.checked = false;
        syncOngkirModeVisual();
      }
      applyBulkSelection('pending');
    });
  }
  if (btnSelectOngkirContekan) {
    btnSelectOngkirContekan.addEventListener('click', async () => {
      if (isMacroRunning) return;
      const visibleList = await getFilteredContekanItems(searchContekan.value);
      const ongkirMatches = visibleList.filter((it) => itemHasOngkir(it));
      // Otomatis aktifkan Mode Injeksi + Ongkir ketika memilih filter centang +Ongkir!
      if (chkOngkirMode && ongkirMatches.length > 0) {
        chkOngkirMode.checked = true;
        syncOngkirModeVisual();
      }
      await applyBulkSelection('ongkir');
      if (ongkirMatches.length === 0) {
        showAlert('Tidak ditemukan kartu dengan tulisan "+ Ongkir" pada daftar saat ini.', 'info', 2500);
      } else {
        showAlert(`🚚 Mode Injeksi + Ongkir AKTIF & ${ongkirMatches.length} kartu "+ Ongkir" tercentang!`, 'success', 3000);
      }
    });
  }

  // Toggle Import Card
  btnToggleImportContekan.addEventListener('click', () => {
    contekanImportCard.style.display = contekanImportCard.style.display === 'none' ? 'block' : 'none';
    contekanAddCard.style.display = 'none';
    if (contekanImportCard.style.display === 'block') {
      contekanJsonInput.focus();
    }
  });

  btnCloseImportContekan.addEventListener('click', () => {
    contekanImportCard.style.display = 'none';
  });

  btnCancelImportContekan.addEventListener('click', () => {
    contekanImportCard.style.display = 'none';
  });

  // Proses Impor JSON
  btnProcessImportContekan.addEventListener('click', async () => {
    const jsonStr = contekanJsonInput.value.trim();
    if (!jsonStr) {
      showAlert('Silakan tempel data JSON terlebih dahulu.', 'error');
      return;
    }

    const mode = document.querySelector('input[name="contekanImportMode"]:checked').value;

    try {
      const res = await window.ESBStorage.importContekanData(jsonStr, mode);
      showAlert(`Berhasil mengimpor ${res.count} data supplier (Mode: ${mode.toUpperCase()})!`, 'success', 3500);
      contekanJsonInput.value = '';
      contekanImportCard.style.display = 'none';
      await loadContekanList(searchContekan.value);
    } catch (err) {
      showAlert(err.message || 'Gagal memproses data JSON.', 'error', 4500);
    }
  });

  // Toggle Manual Add Card
  btnToggleAddContekan.addEventListener('click', () => {
    contekanAddCard.style.display = contekanAddCard.style.display === 'none' ? 'block' : 'none';
    contekanImportCard.style.display = 'none';
    if (contekanAddCard.style.display === 'block') {
      inputContekanSupplier.focus();
    }
  });

  btnCloseAddContekan.addEventListener('click', () => {
    contekanAddCard.style.display = 'none';
  });

  btnCancelAddContekan.addEventListener('click', () => {
    contekanAddCard.style.display = 'none';
  });

  // Form Tambah Manual
  formAddContekan.addEventListener('submit', async (e) => {
    e.preventDefault();
    const supplier = inputContekanSupplier.value.trim();
    const outlet = inputContekanOutlet ? inputContekanOutlet.value.trim() : '';
    const goodReceive = inputContekanGR.value.trim();
    const date = inputContekanDate ? inputContekanDate.value.trim() : '';
    const items = inputContekanItem ? inputContekanItem.value.trim() : '';
    const amountBeforeTax = inputContekanBeforeTax ? inputContekanBeforeTax.value.trim() : '';
    const amountAfterTax = inputContekanAfterTax ? inputContekanAfterTax.value.trim() : '';

    if (!supplier) {
      showAlert('Nama supplier wajib diisi.', 'error');
      return;
    }
    if (!goodReceive) {
      showAlert('No Good Receive (GR) wajib diisi.', 'error');
      return;
    }

    try {
      await window.ESBStorage.addContekanItem({
        supplier,
        outlet,
        goodReceive,
        date,
        items,
        amountBeforeTax,
        amountAfterTax
      });
      showAlert(`Supplier "${supplier}" berhasil ditambahkan!`, 'success');
      formAddContekan.reset();
      contekanAddCard.style.display = 'none';
      await loadContekanList(searchContekan.value);
    } catch (err) {
      showAlert(err.message || 'Gagal menambahkan data.', 'error');
    }
  });

  // Hapus Semua Contekan
  btnClearContekan.addEventListener('click', async () => {
    if (confirm('Hapus seluruh daftar contekan supplier saat ini?')) {
      await window.ESBStorage.clearContekanList();
      showAlert('Seluruh daftar contekan telah dibersihkan.', 'info');
      await loadContekanList();
    }
  });

  // Muat Data Contoh
  if (btnRestoreDefaultContekan) {
    btnRestoreDefaultContekan.addEventListener('click', async () => {
      await window.ESBStorage.resetContekanToDefault();
      showAlert('Data contoh supplier berhasil dimuat!', 'success');
      await loadContekanList();
    });
  }

  // ==========================================
  // AUTO INPUT MACRO EXECUTION CONTROLLER (1-PER-1 & 1-CLICK ALL + NAVBAR STOP)
  // ==========================================
  function syncMacroRunningUI(running, statusLabel = '') {
    isMacroRunning = running;
    if (running) {
      if (btnStartAutoMacro) btnStartAutoMacro.style.display = 'none';
      if (btnStopAutoMacro) {
        btnStopAutoMacro.style.display = 'block';
        btnStopAutoMacro.textContent = '⏹️ Hentikan Injeksi Sekarang';
      }
      if (navMacroStopBar) navMacroStopBar.style.display = 'flex';
      if (navMacroStatusText && statusLabel) navMacroStatusText.textContent = statusLabel;
    } else {
      runningItemId = null;
      if (btnStartAutoMacro) btnStartAutoMacro.style.display = 'block';
      if (btnStopAutoMacro) {
        btnStopAutoMacro.style.display = 'none';
        btnStopAutoMacro.textContent = '⏹️ Hentikan Injeksi Sekarang';
      }
      if (navMacroStopBar) navMacroStopBar.style.display = 'none';
    }
  }

  async function handleImmediateMacroStop(alertMsg = '⏹️ Injeksi makro telah dihentikan.') {
    isMacroRunning = false;
    runningItemId = null;
    syncMacroRunningUI(false);

    const tab = await getActiveTab();
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'STOP_MACRO' }, () => {
        void chrome.runtime.lastError;
      });
    }
    await loadContekanList(searchContekan.value);
    showAlert(alertMsg, 'info', 3500);
  }

  async function verifyPurchaseInvoiceTab() {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      showAlert('Tidak dapat menemukan tab browser ESB aktif.', 'error');
      return null;
    }
    const tabUrl = tab.url || '';
    const isPurchaseInvoiceUrl =
      tabUrl.includes('https://erp.esb.co.id/purchase-invoice/index') ||
      tabUrl.includes('erp.esb.co.id/purchase-invoice/create') ||
      tabUrl.includes('erp.esb.co.id/purchase-invoice/');

    if (!isPurchaseInvoiceUrl) {
      showAlert(
        '⚠️ Harap buka halaman https://erp.esb.co.id/purchase-invoice/index terlebih dahulu sebelum menjalankan injeksi!',
        'error',
        5000
      );
      return null;
    }
    return tab;
  }

  const sleepPanel = (ms) => new Promise((r) => setTimeout(r, ms));

  function getTabById(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) resolve(null);
        else resolve(tab);
      });
    });
  }

  function pingContentScript(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { action: 'PING' }, (resp) => {
        if (chrome.runtime.lastError || !resp) resolve(null);
        else resolve(resp);
      });
    });
  }

  /**
   * Tunggu hingga tab selesai loading (jika sedang full-page reload / pindah dari /index ke /create)
   * dan content.js di halaman baru siap menerima pesan PING.
   */
  async function waitForTabContentReady(tabId, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (!isMacroRunning) return null;
      const tab = await getTabById(tabId);
      if (tab && tab.status === 'complete') {
        const ping = await pingContentScript(tabId);
        if (ping && ping.status === 'ok') {
          return ping;
        }
      }
      await sleepPanel(250);
    }
    return null;
  }

  /**
   * Navigasi paksa ke https://erp.esb.co.id/purchase-invoice/index (misal setelah Save redirect ke /view
   * atau setelah item sebelumnya gagal di halaman /create saat mode Batch).
   * Terlebih dahulu membersihkan status dirty form (beforeunload) agar popup browser tidak muncul!
   */
  async function navigateTabToIndex(tabId) {
    await sendMessageSafe(tabId, { action: 'CLEAN_BEFORE_LEAVE' });
    await sleepPanel(120);
    await new Promise((resolve) => {
      chrome.tabs.update(tabId, { url: 'https://erp.esb.co.id/purchase-invoice/index' }, () => {
        void chrome.runtime.lastError;
        resolve();
      });
    });
    await sleepPanel(500);
    return waitForTabContentReady(tabId, 15000);
  }

  function sendMessageSafe(tabId, payload) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, payload, (response) => {
        if (chrome.runtime.lastError) {
          resolve({
            __channelError: true,
            errorMessage: chrome.runtime.lastError.message || ''
          });
        } else {
          resolve(response || null);
        }
      });
    });
  }

  /**
   * Orkestrator Multi-Page:
   * Menangani perpindahan halaman dari /purchase-invoice/index -> /purchase-invoice/create tanpa putus koneksi!
   * 1. Pastikan content script siap (tunggu jika sedang loading).
   * 2. Jika berada di luar /index atau /create (misal halaman /view habis Save), kembali dulu ke /purchase-invoice/index.
   * 3. Panggil PREPARE_CREATE_PAGE -> klik #btn-toolbar-create.
   * 4. Tunggu halaman /purchase-invoice/create (atau modal Create) selesai dimuat & content.js baru aktif.
   * 5. Panggil FILL_CREATE_FORM untuk mengisi Supplier, Tanggal, GR, Cek Nominal DB, dan Save!
   */
  async function sendMacroStepToTab(tabId, item, shortcuts, options = {}) {
    // 1. Pastikan halaman saat ini siap merespons PING
    let readyPing = await waitForTabContentReady(tabId, 12000);
    if (!isMacroRunning) return { success: false, aborted: true };

    if (!readyPing) {
      return {
        success: false,
        reason: 'Tab ESB belum selesai dimuat atau ekstensi baru di-reload. Silakan tekan F5 satu kali di tab ESB.'
      };
    }

    if (readyPing.rateLimited) {
      return {
        success: false,
        rateLimited: true,
        reason: 'Website ESB sedang menerapkan Rate Limit (429 Too Many Requests). Antrean di-pause otomatis agar aman.'
      };
    }

    // 2. Jika berada di halaman hasil simpan sebelumnya (misal /purchase-invoice/view?id=...) atau halaman lain,
    // arahkan kembali ke /purchase-invoice/index terlebih dahulu
    const currentUrl = readyPing.url || '';
    const onIndex = currentUrl.includes('/purchase-invoice/index');
    const onCreate = currentUrl.includes('/purchase-invoice/create');

    if (!onIndex && !onCreate) {
      if (options.allowAutoReturnToIndex) {
        readyPing = await navigateTabToIndex(tabId);
        if (!readyPing) {
          return { success: false, reason: 'Gagal kembali ke halaman /purchase-invoice/index.' };
        }
      } else {
        return {
          success: false,
          reason: 'Harus berada di https://erp.esb.co.id/purchase-invoice/index terlebih dahulu.'
        };
      }
    }

    // Jika mode batch dan halaman saat ini masih nyangkut di /purchase-invoice/create sisa item gagal sebelumnya,
    // muat ulang ke /purchase-invoice/index agar form benar-benar bersih!
    if (onCreate && options.forceFreshForm) {
      readyPing = await navigateTabToIndex(tabId);
      if (!readyPing) {
        return { success: false, reason: 'Gagal mereset halaman ke /purchase-invoice/index.' };
      }
    }

    // 3. Tahap 1: Klik tombol Create (#btn-toolbar-create) jika belum di form Create
    const prepResp = await sendMessageSafe(tabId, { action: 'PREPARE_CREATE_PAGE' });
    if (!isMacroRunning) return { success: false, aborted: true };

    // Jika tepat saat PREPARE_CREATE_PAGE dikirim halaman langsung berpindah URL (channel closed),
    // itu justru bertanda navigasi ke /create sedang berjalan -> lanjut tunggu halaman baru!
    if (prepResp && !prepResp.__channelError && prepResp.success === false) {
      return { success: false, reason: prepResp.reason || 'Gagal menekan tombol Create.' };
    }

    if (!prepResp || prepResp.__channelError || prepResp.status === 'CLICKED_CREATE' || prepResp.status === 'WAIT_FOR_FORM') {
      // Beri jeda 650ms agar browser sempat memulai navigasi ke /purchase-invoice/create (jika full-page link)
      await sleepPanel(650);
      const afterCreatePing = await waitForTabContentReady(tabId, 15000);
      if (!isMacroRunning) return { success: false, aborted: true };
      if (!afterCreatePing) {
        return {
          success: false,
          reason: 'Halaman Create Purchase Invoice terlalu lama dimuat (timeout 15 detik).'
        };
      }
      if (afterCreatePing.rateLimited) {
        return {
          success: false,
          rateLimited: true,
          reason: 'Website ESB menerapkan Rate Limit (429) saat membuka form Create. Antrean di-pause otomatis.'
        };
      }
    }

    // 4. Tahap 2: Kirim perintah pengisian form ke halaman Create yang sudah stabil!
    let fillResp = await sendMessageSafe(tabId, {
      action: 'FILL_CREATE_FORM',
      item,
      shortcuts,
      options
    });

    // Jika kebetulan saat pertama kali dikirim halaman masih mengalami redirect susulan, retry 1x setelah tab ready
    if (fillResp && fillResp.__channelError && isMacroRunning) {
      await sleepPanel(700);
      const retryPing = await waitForTabContentReady(tabId, 12000);
      if (retryPing && isMacroRunning) {
        fillResp = await sendMessageSafe(tabId, {
          action: 'FILL_CREATE_FORM',
          item,
          shortcuts,
          options
        });
      }
    }

    if (!fillResp || fillResp.__channelError) {
      return {
        success: false,
        reason: 'Koneksi ke halaman Form Create terputus karena halaman ESB me-reload sendiri.'
      };
    }

    // 5. Jika #btnSave diklik otomatis, tunggu halaman selesai redirect kembali ke /purchase-invoice/index
    //    lalu baca 1x notifikasi #w2-success ("Successfully save Purchase Invoice #VI202611130096")!
    if (fillResp.success && fillResp.willNavigateOnSave && isMacroRunning) {
      await sleepPanel(1200);
      // Tunggu sampai URL berpindah keluar dari /create (misal ke /purchase-invoice/index) atau maks 8 detik
      const redirectStart = Date.now();
      let postSavePing = await waitForTabContentReady(tabId, 15000);
      while (
        postSavePing &&
        (postSavePing.url || '').includes('/purchase-invoice/create') &&
        Date.now() - redirectStart < 6000 &&
        isMacroRunning
      ) {
        await sleepPanel(400);
        postSavePing = await waitForTabContentReady(tabId, 5000);
      }

      if (postSavePing && isMacroRunning) {
        let notifResp = await sendMessageSafe(tabId, { action: 'READ_SAVE_NOTIFICATION' });

        // Jika barusan tombol "Yes" pada popup difference diklik, tunggu redirect selesai lalu baca ulang #w2-success!
        if (notifResp && !notifResp.__channelError && notifResp.confirmedDifferencePopup && isMacroRunning) {
          await sleepPanel(1400);
          postSavePing = await waitForTabContentReady(tabId, 12000);
          if (postSavePing && isMacroRunning) {
            notifResp = await sendMessageSafe(tabId, { action: 'READ_SAVE_NOTIFICATION' });
          }
        }

        if (notifResp && !notifResp.__channelError) {
          if (notifResp.hasError) {
            return {
              success: false,
              reason: `Gagal Save di ESB: ${notifResp.errorMessage || 'Validasi form ditolak.'}`
            };
          }
          if (notifResp.found && notifResp.invoiceId) {
            fillResp.invoiceId = notifResp.invoiceId;
            fillResp.message = `Tersimpan #${notifResp.invoiceId} (GR: ${item.goodReceive || '-'})${
              fillResp.nominal ? ' • Rp ' + Number(fillResp.nominal).toLocaleString('id-ID') : ''
            }`;
          } else if (!notifResp.found && (postSavePing.url || '').includes('/purchase-invoice/create')) {
            return {
              success: false,
              reason: 'Form tertahan di halaman Create setelah klik Save (cek kelengkapan field wajib di ESB).'
            };
          }
        }
      }
    }

    return fillResp;
  }

  async function recordSuccessInvoiceAndStatus(item, resp) {
    const invoiceId = (resp && resp.invoiceId) ? String(resp.invoiceId).trim() : '';
    await window.ESBStorage.updateContekanMacroStatus(item.id, {
      status: 'success',
      invoiceId,
      goodReceive: item.goodReceive || '',
      message: resp.message || 'Berhasil disimpan ke ESB'
    });

    // Otomatis simpan ID Invoice (#VI...) berdasarkan No GR ke Activity Logs!
    if (invoiceId) {
      try {
        await window.ESBStorage.addLog(invoiceId, {
          goodReceive: item.goodReceive || '',
          supplier: item.supplier || '',
          outlet: item.outlet || '',
          nominal: resp.nominal || item.amountAfterTax || item.amountBeforeTax || ''
        });
        await loadLogsList();
      } catch (e) {
        console.log('[ESB Macro] Info log:', e);
      }
    }
  }

  // Eksekusi 1 Item (Inject 1-per-1)
  async function runSingleItemMacro(item, displayNo) {
    if (isMacroRunning) return;
    const tab = await verifyPurchaseInvoiceTab();
    if (!tab) return;

    const shortcuts = await window.ESBStorage.getShortcuts();
    const autoSave = chkAutoSaveOnSingle ? chkAutoSaveOnSingle.checked : true;
    const ongkirMode = isOngkirModeActive();

    runningItemId = item.id;
    const statusText = `${ongkirMode ? '🚚 Inject +Ongkir' : 'Inject'} #${displayNo}: ${item.supplier}...`;
    syncMacroRunningUI(true, statusText);
    if (macroProgressBanner) macroProgressBanner.style.display = 'flex';
    if (macroProgressText) macroProgressText.textContent = statusText;
    await loadContekanList(searchContekan.value);

    const resp = await sendMacroStepToTab(tab.id, item, shortcuts, { autoSave, ongkirMode });

    // Jika di-abort pengguna di tengah jalan, jangan timpa jadi gagal permanen
    if (!isMacroRunning || (resp && resp.aborted)) {
      syncMacroRunningUI(false);
      await loadContekanList(searchContekan.value);
      return;
    }

    if (resp && resp.success) {
      await recordSuccessInvoiceAndStatus(item, resp);
      showAlert(`✓ #${displayNo} (${item.supplier}): ${resp.message || 'Berhasil!'}`, 'success', 4500);
    } else {
      const reason = (resp && resp.reason) ? resp.reason : 'Tidak cocok dengan DB ESB / gagal input';
      await window.ESBStorage.updateContekanMacroStatus(item.id, {
        status: 'failed',
        reason
      });
      showAlert(`✕ #${displayNo} ditandai untuk input ulang: ${reason}`, 'error', 5000);
    }

    syncMacroRunningUI(false);
    await refreshMacroCounters();
    await loadContekanList(searchContekan.value);
  }

  async function refreshMacroCounters() {
    const allItems = await window.ESBStorage.getContekanList('');
    const sCount = allItems.filter((it) => it.macroStatus && it.macroStatus.status === 'success').length;
    const fCount = allItems.filter((it) => it.macroStatus && it.macroStatus.status === 'failed').length;
    if (macroStatSuccess) macroStatSuccess.textContent = `✓ ${sCount} Sukses`;
    if (macroStatFailed) macroStatFailed.textContent = `✕ ${fCount} Gagal`;
    if (macroProgressBanner && (sCount > 0 || fCount > 0)) {
      macroProgressBanner.style.display = 'flex';
      if (!isMacroRunning && macroProgressText) {
        macroProgressText.textContent = `Status Tersimpan (${allItems.length} kartu)`;
      }
    }
  }

  function getPacingConfig() {
    const mode = selectMacroPacing ? selectMacroPacing.value : 'safe';
    if (mode === 'relaxed') {
      return { minSec: 10, maxSec: 15, batchEvery: 6, batchRestSec: 30 };
    }
    if (mode === 'fast') {
      return { minSec: 2, maxSec: 4, batchEvery: 12, batchRestSec: 15 };
    }
    // Default 'safe'
    return { minSec: 5, maxSec: 8, batchEvery: 8, batchRestSec: 22 };
  }

  async function runCooldownCountdown(seconds, reasonPrefix = '☕ Jeda anti-limit') {
    for (let rem = seconds; rem > 0; rem--) {
      if (!isMacroRunning) return;
      const msg = `${reasonPrefix}: lanjut dalam ${rem} dtk...`;
      if (macroProgressText) macroProgressText.textContent = msg;
      if (navMacroStatusText) navMacroStatusText.textContent = msg;
      await sleepPanel(1000);
    }
  }

  // Eksekusi Semua yang Tercentang (1-Click Eksekusi Sekarang)
  if (btnStartAutoMacro) {
    btnStartAutoMacro.addEventListener('click', async () => {
      if (isMacroRunning) return;

      const list = await getFilteredContekanItems(searchContekan.value);
      if (list.length === 0) {
        showAlert('Tidak ada data contekan pada filter ini untuk diinjeksi.', 'error');
        return;
      }

      // Hanya eksekusi data yang DICENTANG oleh pengguna!
      const queue = list.filter((it) => isItemChecked(it));
      if (queue.length === 0) {
        showAlert('⚠️ Tidak ada kartu yang dicentang! Silakan centang data yang ingin di-inject terlebih dahulu.', 'error', 4000);
        return;
      }

      const tab = await verifyPurchaseInvoiceTab();
      if (!tab) return;

      const shortcuts = await window.ESBStorage.getShortcuts();
      const autoSave = chkAutoSaveOnSingle ? chkAutoSaveOnSingle.checked : true;
      const ongkirMode = isOngkirModeActive();

      syncMacroRunningUI(true, `Memulai injeksi ${ongkirMode ? 'Mode +Ongkir ' : ''}${queue.length} transaksi...`);
      macroProgressBanner.style.display = 'flex';

      let sessionSuccess = 0;
      let sessionFailed = 0;

      showAlert(`🚀 Menjalankan injeksi otomatis untuk ${queue.length} data contekan...`, 'info', 2500);

      for (let i = 0; i < queue.length; i++) {
        if (!isMacroRunning) break;

        const item = queue[i];
        const displayNo = item.no !== undefined ? item.no : (i + 1);
        const stepLabel = `(${i + 1}/${queue.length}) #${displayNo} ${item.supplier}`;

        runningItemId = item.id;
        macroProgressText.textContent = `Memproses ${stepLabel}...`;
        if (navMacroStatusText) navMacroStatusText.textContent = stepLabel;

        await loadContekanList(searchContekan.value);
        const activeCard = document.querySelector(`.contekan-card[data-id="${item.id}"]`);
        if (activeCard) {
          activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        const resp = await sendMacroStepToTab(tab.id, item, shortcuts, {
          autoSave,
          ongkirMode,
          allowAutoReturnToIndex: true,
          forceFreshForm: i > 0
        });

        if (!isMacroRunning || (resp && resp.aborted)) {
          break;
        }

        // Jika kena Rate Limit (429), LANGSUNG PAUSE antrean tanpa merusak kartu ini & kartu berikutnya menjadi merah!
        if (resp && resp.rateLimited) {
          isMacroRunning = false;
          syncMacroRunningUI(false);
          await refreshMacroCounters();
          await loadContekanList(searchContekan.value);
          showAlert(
            '🛑 Terdeteksi Rate Limit ESB (429)! Injeksi otomatis di-PAUSE agar akun/IP aman. Tunggu 1–2 menit lalu klik Inject Tercentang lagi untuk lanjut sisa data.',
            'error',
            9000
          );
          return;
        }

        if (resp && resp.success) {
          sessionSuccess++;
          await recordSuccessInvoiceAndStatus(item, resp);
        } else {
          sessionFailed++;
          const reason = (resp && resp.reason) ? resp.reason : 'Tidak cocok dengan DB ESB / gagal input';
          await window.ESBStorage.updateContekanMacroStatus(item.id, {
            status: 'failed',
            reason
          });
        }

        await refreshMacroCounters();
        await loadContekanList(searchContekan.value);

        // Jeda ritme manusia (random jitter + istirahat berkala) sebelum lanjut ke kartu berikutnya agar tidak kena Rate Limit ESB
        if (isMacroRunning && i < queue.length - 1) {
          const pacing = getPacingConfig();
          const processedCount = i + 1;
          if (processedCount % pacing.batchEvery === 0) {
            await runCooldownCountdown(pacing.batchRestSec, `🛡️ Istirahat berkala (${processedCount} data)`);
          } else {
            const randSec = Math.floor(Math.random() * (pacing.maxSec - pacing.minSec + 1)) + pacing.minSec;
            await runCooldownCountdown(randSec, '☕ Jeda aman anti-limit');
          }
        }
      }

      const wasRunning = isMacroRunning;
      syncMacroRunningUI(false);
      await refreshMacroCounters();
      await loadContekanList(searchContekan.value);

      if (wasRunning) {
        if (sessionFailed > 0) {
          showAlert(
            `⚠️ Selesai! ${sessionSuccess} Berhasil, ${sessionFailed} ditandai MERAH permanen untuk dicek / diinput ulang.`,
            'error',
            6000
          );
        } else {
          showAlert(`🎉 Selesai! Seluruh ${sessionSuccess} data berhasil diinjeksi ke ESB!`, 'success', 5000);
        }
      }
    });
  }

  if (btnStopAutoMacro) {
    btnStopAutoMacro.addEventListener('click', () => {
      handleImmediateMacroStop('⏹️ Injeksi makro dihentikan sekarang.');
    });
  }

  if (btnNavStopMacro) {
    btnNavStopMacro.addEventListener('click', () => {
      handleImmediateMacroStop('⏹️ Injeksi makro dihentikan dari Navigation Bar.');
    });
  }

  if (btnResetMacroStatuses) {
    btnResetMacroStatuses.addEventListener('click', async () => {
      if (confirm('Reset semua penanda status Berhasil/Gagal pada kartu contekan?')) {
        await window.ESBStorage.clearAllMacroStatuses();
        if (macroProgressBanner) macroProgressBanner.style.display = 'none';
        await loadContekanList(searchContekan.value);
        showAlert('Seluruh status kartu contekan berhasil direset.', 'info', 2500);
      }
    });
  }

  // Utility: HTML Escaping
  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Initial Data Load
  await loadShortcutsList();
  await loadLogsList();
  await loadContekanList();
  await refreshMacroCounters();
  await loadPreferences();
  await updateStorageUsage();
});

