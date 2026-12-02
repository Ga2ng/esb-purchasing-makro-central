/**
 * ESB Shortcut Manager - Storage Module
 * Mengelola interaksi dengan chrome.storage.local
 */

(function (root) {
  const STORAGE_KEYS = {
    SHORTCUTS: 'esb_shortcuts',
    PREFERENCES: 'esb_preferences',
    LOGS: 'esb_activity_logs',
    CONTEKAN: 'esb_contekan_suppliers',
    OPNAME_DATA: 'esb_stock_opname_data',
    OPNAME_LOGS: 'esb_stock_opname_logs'
  };

  const MAX_LOGS = 2000;
  const SCHEMA_VERSION = '1.0.0';

  const defaultPreferences = {
    theme: 'dark',
    selectOnFocusDefault: true,
    highlightFocusedElement: true,
    toastNotifications: true
  };

  const defaultContekanList = [
    {
      id: 'ctk_1',
      no: 1,
      supplier: 'PT INDOLAKTO JEMBER',
      items: 'ICE CREAM',
      qty: '2PAIL',
      outlet: 'CJB',
      goodReceive: 'GR202611030154',
      date: 'Tuesday, 03 November 2026',
      amountBeforeTax: 270270,
      amountAfterTax: 300000,
      raw: {
        "No.": 1,
        "Tanggal Terima": "Tuesday, 03 November 2026",
        "No Good Receive": "GR202611030154",
        "Nomor Invoice": null,
        "Items": "ICE CREAM",
        "Outlet": "CJB",
        "Qty": "2PAIL",
        "Amount (Before Tax)": 270270,
        "PPN": 0.11,
        "Amount (After Tax)": 300000,
        "SubTotal": 300000,
        "Suplier / Vendor": "PT INDOLAKTO JEMBER",
        "No rek. BCA": 249755666,
        "An. Account": "PT INDOLAKTO JEMBER"
      }
    },
    {
      id: 'ctk_2',
      no: 2,
      supplier: 'PT ENSEVAL PUTERA JEMBER',
      items: 'HYDRO MILK',
      qty: '1CART',
      outlet: 'CJB',
      goodReceive: 'GR202611090025',
      date: 'Monday, 09 November 2026',
      amountBeforeTax: 324324,
      amountAfterTax: 359999,
      raw: {
        "No.": 2,
        "Tanggal Terima": "Monday, 09 November 2026",
        "No Good Receive": "GR202611090025",
        "Nomor Invoice": null,
        "Items": "HYDRO MILK",
        "Outlet": "CJB",
        "Qty": "1CART",
        "Amount (Before Tax)": 324324,
        "PPN": 0.11,
        "Amount (After Tax)": 359999,
        "SubTotal": 719998,
        "Suplier / Vendor": "PT ENSEVAL PUTERA JEMBER",
        "No rek. BCA": 245255000,
        "An. Account": "PT ENSEVAL PUTERA MEGATRADING"
      }
    },
    {
      id: 'ctk_3',
      no: 3,
      supplier: 'PT ENSEVAL PUTERA JEMBER',
      items: 'HYDRO MILK',
      qty: '1CART',
      outlet: 'CJB',
      goodReceive: 'GR202611130046',
      date: 'Friday, 13 November 2026',
      amountBeforeTax: 324324,
      amountAfterTax: 359999,
      raw: {
        "No.": 3,
        "Tanggal Terima": "Friday, 13 November 2026",
        "No Good Receive": "GR202611130046",
        "Nomor Invoice": null,
        "Items": "HYDRO MILK",
        "Outlet": "CJB",
        "Qty": "1CART",
        "Amount (Before Tax)": 324324,
        "PPN": 0.11,
        "Amount (After Tax)": 359999,
        "SubTotal": null,
        "Suplier / Vendor": "PT ENSEVAL PUTERA JEMBER",
        "No rek. BCA": 245255000,
        "An. Account": "PT ENSEVAL PUTERA MEGATRADING"
      }
    }
  ];

  function getFromStorage(key, defaultValue) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        if (chrome.runtime.lastError) {
          console.error(`[ESBStorage] Error getting ${key}:`, chrome.runtime.lastError);
          resolve(defaultValue);
        } else {
          resolve(result[key] !== undefined ? result[key] : defaultValue);
        }
      });
    });
  }

  function setToStorage(key, value) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [key]: value }, () => {
        if (chrome.runtime.lastError) {
          console.error(`[ESBStorage] Error setting ${key}:`, chrome.runtime.lastError);
          reject(chrome.runtime.lastError);
        } else {
          resolve(value);
        }
      });
    });
  }

  // Helper ekstraksi field contekan yang fleksibel dan toleran terhadap nama kolom tidak konsisten
  function extractContekanFields(row, idx = 0) {
    if (!row || typeof row !== 'object') {
      return {
        no: idx + 1,
        supplier: 'Supplier #' + (idx + 1),
        goodReceive: '',
        date: '',
        items: '',
        qty: '',
        amountBeforeTax: '',
        amountAfterTax: ''
      };
    }

    const keys = Object.keys(row);

    // 1. CARI NO GOOD RECEIVE (GR):
    // Prioritas A: Cek semua value dalam row, jika ada string/number yang mengandung kode GR seperti "GR202611100016"
    let goodReceive = '';
    for (const k of keys) {
      const val = row[k];
      if (val !== null && val !== undefined) {
        const strVal = String(val).trim();
        // Cek pola: diawali "GR" diikuti 4+ karakter/angka atau kata diawali GR
        const grMatch = strVal.match(/\b(GR[\w\-_]{4,})\b/i) || strVal.match(/^(GR\d{4,})/i);
        if (grMatch) {
          goodReceive = grMatch[1].trim();
          break;
        }
      }
    }

    // Prioritas B: Jika value regex belum ketemu, cari nama key/kolom yang mengindikasikan GR/Penerimaan
    if (!goodReceive) {
      for (const k of keys) {
        if (/(?:good\s*recei|no\.?\s*gr|nomor\s*gr|\bgr\b|no\s*penerimaan|penerimaan)/i.test(k)) {
          const val = row[k];
          if (val !== null && val !== undefined && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
            goodReceive = String(val).trim();
            break;
          }
        }
      }
    }

    // 2. CARI TANGGAL (DATE):
    let date = '';
    // Prioritas A: Cari nama key yang berkaitan dengan tanggal terima/masuk
    for (const k of keys) {
      if (/(?:tang+al|tgl|date|waktu|hari|terima)/i.test(k) && !/(?:tempo|invoice|pajak|bayar)/i.test(k)) {
        const val = row[k];
        if (val !== null && val !== undefined && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
          date = String(val).trim();
          break;
        }
      }
    }

    // Prioritas B: Scan value yang menyerupai format tanggal / nama hari / nama bulan
    if (!date) {
      const dateRegex = /(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|senin|selasa|rabu|kamis|jumat|sabtu|minggu|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})/i;
      for (const k of keys) {
        const val = row[k];
        if (typeof val === 'string') {
          const strVal = val.trim();
          if (dateRegex.test(strVal) && strVal !== goodReceive && !strVal.toUpperCase().startsWith('GR')) {
            date = strVal;
            break;
          }
        }
      }
    }

    // 3. CARI NAMA SUPPLIER / VENDOR:
    let supplier = '';
    for (const k of keys) {
      if (/(?:supp?l?ier|vendor|rekanan|pihak|nama\s*toko|distributor)/i.test(k)) {
        const val = row[k];
        if (val !== null && val !== undefined && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
          supplier = String(val).trim();
          break;
        }
      }
    }
    // Fallback: value dengan indikator PT, CV, UD, TOKO
    if (!supplier) {
      for (const k of keys) {
        const val = row[k];
        if (typeof val === 'string') {
          const strVal = val.trim();
          if (/\b(?:PT|CV|UD|TOKO|TB|PD|YAYASAN)\b/i.test(strVal) && strVal !== goodReceive && strVal !== date) {
            supplier = strVal;
            break;
          }
        }
      }
    }
    // Fallback: kolom nama/name/perusahaan
    if (!supplier) {
      for (const k of keys) {
        if (/^(?:nama|name|perusahaan|company)$/i.test(k.trim())) {
          const val = row[k];
          if (val) {
            supplier = String(val).trim();
            break;
          }
        }
      }
    }

    // 4. ITEMS & QTY:
    let items = '';
    for (const k of keys) {
      if (/(?:items?|nama\s*barang|barang|produk|product|deskripsi)/i.test(k)) {
        const val = row[k];
        if (val && String(val).trim().toLowerCase() !== 'null') {
          items = String(val).trim();
          break;
        }
      }
    }

    let qty = '';
    for (const k of keys) {
      if (/^(?:qty|jumlah|kuantitas|volume|banyak)$/i.test(k.trim())) {
        const val = row[k];
        if (val && String(val).trim().toLowerCase() !== 'null') {
          qty = String(val).trim();
          break;
        }
      }
    }

    // 5. HARGA / NOMINAL / AMOUNT (KOLOM SUBTOTAL DIABAIKAN TOTAL / DICUEKIN)
    // Acuan utama HANYA kata 'NOMINAL', 'AMOUNT', 'HARGA', 'NILAI', 'BEFORE TAX', 'AFTER TAX'.
    // Kolom SubTotal sama sekali TIDAK DIBACA / DICUEKIN karena merged-cell yang sering null atau menjumlahkan beberapa baris.

    let amountBeforeTax = '';
    // A. Cari Before Tax / DPP / Sebelum Pajak
    for (const k of keys) {
      if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
      if (/(?:before|sebelum|dpp|netto)/i.test(k) && /(?:tax|pajak|nominal|amount|harga|nilai)/i.test(k)) {
        const val = row[k];
        if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
          amountBeforeTax = val;
          break;
        }
      }
    }
    if (!amountBeforeTax) {
      for (const k of keys) {
        if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
        if (/^(?:before\s*tax|dpp|netto)$/i.test(k.trim())) {
          const val = row[k];
          if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
            amountBeforeTax = val;
            break;
          }
        }
      }
    }

    let amountAfterTax = '';
    // B. Cari After Tax / Setelah Pajak (dengan kata amount / nominal / harga)
    for (const k of keys) {
      if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
      if (/(?:after|setelah)/i.test(k) && /(?:tax|pajak|nominal|amount|harga|nilai)/i.test(k)) {
        const val = row[k];
        if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
          amountAfterTax = val;
          break;
        }
      }
    }
    if (!amountAfterTax) {
      for (const k of keys) {
        if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
        if (/^(?:after\s*tax)$/i.test(k.trim())) {
          const val = row[k];
          if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
            amountAfterTax = val;
            break;
          }
        }
      }
    }

    // C. Jika belum ada After Tax, cari kolom umum yang memuat kata NOMINAL, AMOUNT, HARGA, NILAI
    // Abaikan kolom subtotal, invoice, rekening, bank, ppn, dll.
    if (!amountAfterTax) {
      for (const k of keys) {
        if (/(?:sub\s*total|subtotal|rek|bank|invoice|ppn|tax\b|account|rekening)/i.test(k)) continue;
        if (/(?:before|sebelum|dpp|netto)/i.test(k)) continue;

        if (/(?:nominal|amount|harga|nilai|tagihan|total\s*harga|total\s*amount)/i.test(k)) {
          const val = row[k];
          if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
            amountAfterTax = val;
            break;
          }
        }
      }
    }

    // D. Jika masih belum ada, periksa kolom 'Total' atau 'Grand Total' (cuekin subtotal)
    if (!amountAfterTax) {
      for (const k of keys) {
        if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
        if (/^(?:total|grand\s*total)$/i.test(k.trim())) {
          const val = row[k];
          if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
            amountAfterTax = val;
            break;
          }
        }
      }
    }

    // 6. CARI OUTLET / CABANG:
    let outlet = '';
    for (const k of keys) {
      if (/(?:outlet|cabang|branch|lokasi)/i.test(k)) {
        const val = row[k];
        if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
          outlet = String(val).trim();
          break;
        }
      }
    }

    let no = row['No.'] || row['No'] || row['no'] || row['NO'] || (idx + 1);

    return {
      no,
      supplier: supplier || (goodReceive ? `Vendor (${goodReceive})` : `Supplier #${idx + 1}`),
      goodReceive,
      date,
      outlet,
      items,
      qty,
      amountBeforeTax,
      amountAfterTax
    };
  }

  const ESBStorage = {
    SCHEMA_VERSION,

    // ==========================================
    // 1. SHORTCUTS
    // ==========================================
    async getShortcuts() {
      const shortcuts = await getFromStorage(STORAGE_KEYS.SHORTCUTS, []);
      if (!Array.isArray(shortcuts)) return [];
      let needsSave = false;
      const verified = shortcuts.map((s, idx) => {
        if (!s.id) {
          needsSave = true;
          return {
            ...s,
            id: 'sc_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 5)
          };
        }
        return s;
      });
      if (needsSave) {
        await setToStorage(STORAGE_KEYS.SHORTCUTS, verified);
      }
      return verified;
    },

    async saveShortcut(shortcut) {
      if (!shortcut.name || !shortcut.keyCombo || !shortcut.primarySelector) {
        throw new Error('Data shortcut tidak lengkap (nama, kombinasi tombol, dan selector wajib diisi).');
      }

      const shortcuts = await this.getShortcuts();
      const normalizedCombo = shortcut.keyCombo.trim().toUpperCase();

      // Cek duplikasi kombinasi tombol (kecuali sedang update shortcut yang sama)
      const duplicate = shortcuts.find(
        (s) => s.keyCombo.trim().toUpperCase() === normalizedCombo && s.id !== shortcut.id
      );
      if (duplicate) {
        throw new Error(`Kombinasi tombol "${shortcut.keyCombo}" sudah digunakan oleh "${duplicate.name}".`);
      }

      const now = new Date().toISOString();
      let savedItem;

      if (shortcut.id) {
        // Update
        const index = shortcuts.findIndex((s) => s.id === shortcut.id);
        if (index >= 0) {
          savedItem = {
            ...shortcuts[index],
            ...shortcut,
            updatedAt: now
          };
          shortcuts[index] = savedItem;
        } else {
          savedItem = {
            ...shortcut,
            createdAt: now,
            updatedAt: now
          };
          shortcuts.push(savedItem);
        }
      } else {
        // Insert
        savedItem = {
          id: 'sc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
          ...shortcut,
          createdAt: now,
          updatedAt: now
        };
        shortcuts.push(savedItem);
      }

      await setToStorage(STORAGE_KEYS.SHORTCUTS, shortcuts);
      return savedItem;
    },

    async deleteShortcut(id) {
      if (!id) return false;
      const shortcuts = await this.getShortcuts();
      const target = String(id).trim();
      const filtered = shortcuts.filter((s) => {
        if (s.id && String(s.id).trim() === target) return false;
        if (!s.id && s.keyCombo && String(s.keyCombo).trim() === target) return false;
        return true;
      });
      await setToStorage(STORAGE_KEYS.SHORTCUTS, filtered);
      return true;
    },

    // ==========================================
    // 2. PREFERENCES
    // ==========================================
    async getPreferences() {
      const prefs = await getFromStorage(STORAGE_KEYS.PREFERENCES, defaultPreferences);
      return { ...defaultPreferences, ...prefs };
    },

    async savePreferences(preferences) {
      const current = await this.getPreferences();
      const updated = { ...current, ...preferences };
      await setToStorage(STORAGE_KEYS.PREFERENCES, updated);
      return updated;
    },

    // ==========================================
    // 3. ACTIVITY LOGS
    // ==========================================
    async getLogs(filter = {}) {
      const logs = await getFromStorage(STORAGE_KEYS.LOGS, []);
      if (!Array.isArray(logs)) return [];

      let result = logs;

      if (filter.searchId && filter.searchId.trim()) {
        const query = filter.searchId.trim().toLowerCase();
        result = result.filter(
          (item) =>
            (item.id || '').toLowerCase().includes(query) ||
            (item.goodReceive || '').toLowerCase().includes(query) ||
            (item.supplier || '').toLowerCase().includes(query)
        );
      }

      if (filter.date && filter.date.trim()) {
        const targetDate = filter.date.trim(); // YYYY-MM-DD
        result = result.filter((item) => item.date === targetDate);
      }

      return result;
    },

    async addLog(transactionId, meta = {}) {
      if (!transactionId || !transactionId.trim()) {
        throw new Error('ID Transaksi tidak boleh kosong.');
      }

      const cleanId = transactionId.trim();
      const now = new Date();

      // Format tanggal dan waktu lokal (YYYY-MM-DD dan HH:mm:ss)
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const localDate = `${year}-${month}-${day}`;

      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const localTime = `${hours}:${minutes}:${seconds}`;

      const newLog = {
        logId: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        id: cleanId,
        goodReceive: meta.goodReceive ? String(meta.goodReceive).trim() : '',
        supplier: meta.supplier ? String(meta.supplier).trim() : '',
        outlet: meta.outlet ? String(meta.outlet).trim() : '',
        nominal: meta.nominal || '',
        date: localDate,
        time: localTime,
        status: 'success',
        timestamp: now.getTime()
      };

      const logs = await getFromStorage(STORAGE_KEYS.LOGS, []);
      // Masukkan di urutan teratas (terbaru)
      logs.unshift(newLog);

      // Batasi maksimal 2.000 log terbaru (hapus log tertua)
      if (logs.length > MAX_LOGS) {
        logs.splice(MAX_LOGS);
      }

      await setToStorage(STORAGE_KEYS.LOGS, logs);
      return newLog;
    },

    async deleteLog(logId) {
      const logs = await getFromStorage(STORAGE_KEYS.LOGS, []);
      const filtered = logs.filter((item) => item.logId !== logId && item.id !== logId);
      await setToStorage(STORAGE_KEYS.LOGS, filtered);
      return true;
    },

    async clearAllLogs() {
      await setToStorage(STORAGE_KEYS.LOGS, []);
      return true;
    },

    // ==========================================
    // 4. CONTEKAN SUPPLIER (CHEAT SHEET)
    // ==========================================
    async getContekanList(searchQuery = '') {
      let list = await getFromStorage(STORAGE_KEYS.CONTEKAN, null);
      if (list === null) {
        // Inisialisasi awal dengan data bawaan
        list = [...defaultContekanList];
        await setToStorage(STORAGE_KEYS.CONTEKAN, list);
      }
      if (!Array.isArray(list)) return [];

      // Auto-heal data yang tersimpan sebelumnya dengan ekstraksi terbaru (abaikan total kolom subtotal)
      let needsReSave = false;
      const healedList = list.map((item, idx) => {
        if (item && item.raw) {
          const extracted = extractContekanFields(item.raw, idx);
          const needsFix =
            !item.goodReceive ||
            !item.date ||
            (!item.outlet && extracted.outlet) ||
            item.amountAfterTax !== extracted.amountAfterTax ||
            item.amountBeforeTax !== extracted.amountBeforeTax;

          if (needsFix) {
            needsReSave = true;
            return {
              ...item,
              goodReceive: item.goodReceive || extracted.goodReceive,
              date: item.date || extracted.date,
              outlet: item.outlet || extracted.outlet,
              supplier: extracted.supplier || item.supplier,
              items: item.items || extracted.items,
              qty: item.qty || extracted.qty,
              amountBeforeTax: extracted.amountBeforeTax,
              amountAfterTax: extracted.amountAfterTax
            };
          }
        }
        return item;
      });

      if (needsReSave) {
        await setToStorage(STORAGE_KEYS.CONTEKAN, healedList);
        list = healedList;
      }

      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return list.filter(
          (item) =>
            (item.supplier || '').toLowerCase().includes(q) ||
            (item.items || '').toLowerCase().includes(q) ||
            (item.goodReceive || '').toLowerCase().includes(q) ||
            (item.date || '').toLowerCase().includes(q) ||
            (item.outlet || '').toLowerCase().includes(q) ||
            String(item.no || '').includes(q)
        );
      }
      return list;
    },

    async addContekanItem(item) {
      if (!item.supplier || !item.supplier.trim()) {
        throw new Error('Nama supplier tidak boleh kosong.');
      }
      const list = await this.getContekanList();
      const newItem = {
        id: 'ctk_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        no: item.no || (list.length + 1),
        supplier: item.supplier.trim(),
        goodReceive: (item.goodReceive || '').trim(),
        date: (item.date || '').trim(),
        outlet: (item.outlet || '').trim(),
        items: (item.items || '').trim(),
        qty: (item.qty || '').trim(),
        amountBeforeTax: item.amountBeforeTax || '',
        amountAfterTax: item.amountAfterTax || '',
        raw: item.raw || null,
        createdAt: new Date().toISOString()
      };
      list.push(newItem);
      await setToStorage(STORAGE_KEYS.CONTEKAN, list);
      return newItem;
    },

    async updateContekanMacroStatus(id, macroStatus) {
      if (!id) return false;
      const list = await getFromStorage(STORAGE_KEYS.CONTEKAN, []);
      if (!Array.isArray(list)) return false;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return false;

      const updatedItem = {
        ...list[idx],
        macroStatus: macroStatus || null,
        macroUpdatedAt: new Date().toISOString()
      };

      // Simpan juga Nomor Invoice (#VI...) ke field item & raw berdasarkan No GR tersebut!
      if (macroStatus && macroStatus.invoiceId) {
        updatedItem.invoiceId = macroStatus.invoiceId;
        if (updatedItem.raw && typeof updatedItem.raw === 'object') {
          updatedItem.raw = {
            ...updatedItem.raw,
            'Nomor Invoice': macroStatus.invoiceId
          };
        }
      } else if (!macroStatus) {
        delete updatedItem.invoiceId;
      }

      // Jika sudah berhasil disimpan, otomatis lepas centang agar aman tidak ter-inject ganda saat Inject berikutnya
      if (macroStatus && macroStatus.status === 'success') {
        updatedItem.selected = false;
      }

      list[idx] = updatedItem;
      await setToStorage(STORAGE_KEYS.CONTEKAN, list);
      return list[idx];
    },

    async updateContekanSelection(id, selected) {
      if (!id) return false;
      const list = await getFromStorage(STORAGE_KEYS.CONTEKAN, []);
      if (!Array.isArray(list)) return false;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      list[idx] = { ...list[idx], selected: !!selected };
      await setToStorage(STORAGE_KEYS.CONTEKAN, list);
      return true;
    },

    async bulkUpdateContekanSelection(mode = 'all', visibleIds = null) {
      const list = await getFromStorage(STORAGE_KEYS.CONTEKAN, []);
      if (!Array.isArray(list)) return false;
      const idSet = Array.isArray(visibleIds) ? new Set(visibleIds) : null;
      const hasOngkirFlag = (item) => {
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
      };

      const updated = list.map((item) => {
        if (idSet && !idSet.has(item.id)) return item;
        if (mode === 'all') {
          return { ...item, selected: true };
        }
        if (mode === 'none') {
          return { ...item, selected: false };
        }
        if (mode === 'pending') {
          const isDone = item.macroStatus && item.macroStatus.status === 'success';
          return { ...item, selected: !isDone };
        }
        if (mode === 'ongkir') {
          return { ...item, selected: hasOngkirFlag(item) };
        }
        return item;
      });
      await setToStorage(STORAGE_KEYS.CONTEKAN, updated);
      return true;
    },

    async clearAllMacroStatuses() {
      const list = await getFromStorage(STORAGE_KEYS.CONTEKAN, []);
      if (!Array.isArray(list)) return false;
      const cleaned = list.map((item) => {
        const copy = { ...item };
        delete copy.macroStatus;
        delete copy.macroUpdatedAt;
        return copy;
      });
      await setToStorage(STORAGE_KEYS.CONTEKAN, cleaned);
      return true;
    },

    async deleteContekanItem(id) {
      const list = await this.getContekanList();
      const filtered = list.filter((item) => item.id !== id);
      await setToStorage(STORAGE_KEYS.CONTEKAN, filtered);
      return true;
    },

    async clearContekanList() {
      await setToStorage(STORAGE_KEYS.CONTEKAN, []);
      return true;
    },

    async resetContekanToDefault() {
      await setToStorage(STORAGE_KEYS.CONTEKAN, [...defaultContekanList]);
      return [...defaultContekanList];
    },

    async importContekanData(jsonInput, mode = 'replace') {
      let parsed = jsonInput;
      if (typeof jsonInput === 'string') {
        try {
          parsed = JSON.parse(jsonInput);
        } catch (e) {
          throw new Error('Format JSON tidak valid: ' + e.message);
        }
      }

      // Ambil array data (bisa berupa { data: [...] } atau langsung [...])
      let rawArray = [];
      if (Array.isArray(parsed)) {
        rawArray = parsed;
      } else if (parsed && Array.isArray(parsed.data)) {
        rawArray = parsed.data;
      } else if (parsed && typeof parsed === 'object') {
        // Cek jika ada field array lain
        const firstArrayKey = Object.keys(parsed).find((k) => Array.isArray(parsed[k]));
        if (firstArrayKey) {
          rawArray = parsed[firstArrayKey];
        } else {
          rawArray = [parsed];
        }
      } else {
        throw new Error('Tidak ditemukan array data di dalam JSON.');
      }

      const formattedItems = rawArray
        .map((row, idx) => {
          const fields = extractContekanFields(row, idx);
          return {
            id: 'ctk_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 4),
            no: fields.no,
            supplier: fields.supplier,
            goodReceive: fields.goodReceive,
            date: fields.date,
            outlet: fields.outlet,
            items: fields.items,
            qty: fields.qty,
            amountBeforeTax: fields.amountBeforeTax,
            amountAfterTax: fields.amountAfterTax,
            raw: row
          };
        })
        .filter((item) => (item.supplier && item.supplier.length > 0) || (item.goodReceive && item.goodReceive.length > 0));

      if (formattedItems.length === 0) {
        throw new Error('Tidak ditemukan data baris transaksi yang valid dalam JSON.');
      }

      let finalList = [];
      if (mode === 'merge') {
        const currentList = await this.getContekanList();
        finalList = [...currentList, ...formattedItems];
      } else {
        // replace
        finalList = formattedItems;
      }

      await setToStorage(STORAGE_KEYS.CONTEKAN, finalList);
      return {
        count: formattedItems.length,
        total: finalList.length,
        mode
      };
    },

    // ==========================================
    // 5. STORAGE USAGE
    // ==========================================
    getBytesInUse() {
      return new Promise((resolve) => {
        if (chrome.storage && chrome.storage.local && chrome.storage.local.getBytesInUse) {
          chrome.storage.local.getBytesInUse(null, (bytes) => {
            if (chrome.runtime.lastError) {
              resolve(0);
            } else {
              resolve(bytes || 0);
            }
          });
        } else {
          resolve(0);
        }
      });
    },

    // ==========================================
    // 6. JSON IMPORT & EXPORT
    // ==========================================
    async exportData() {
      const shortcuts = await this.getShortcuts();
      const preferences = await this.getPreferences();
      const logs = await this.getLogs();
      const contekan = await this.getContekanList();

      return {
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        shortcuts,
        preferences,
        logs,
        contekan
      };
    },

    validateImportData(data) {
      if (!data || typeof data !== 'object') {
        return { valid: false, error: 'Format data JSON tidak valid (harus berupa objek).' };
      }
      if (!data.schemaVersion) {
        return { valid: false, error: 'Data JSON tidak memiliki schemaVersion yang valid.' };
      }
      if (data.shortcuts && !Array.isArray(data.shortcuts)) {
        return { valid: false, error: 'Field "shortcuts" harus berupa array.' };
      }
      if (data.logs && !Array.isArray(data.logs)) {
        return { valid: false, error: 'Field "logs" harus berupa array.' };
      }
      return { valid: true };
    },

    async importData(data, mode = 'merge') {
      const validation = this.validateImportData(data);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      const importedShortcuts = Array.isArray(data.shortcuts) ? data.shortcuts : [];
      const importedPrefs = data.preferences && typeof data.preferences === 'object' ? data.preferences : {};
      const importedLogs = Array.isArray(data.logs) ? data.logs : [];

      if (mode === 'replace') {
        // Batasi log jika lebih dari MAX_LOGS
        const boundedLogs = importedLogs.slice(0, MAX_LOGS);
        await setToStorage(STORAGE_KEYS.SHORTCUTS, importedShortcuts);
        await setToStorage(STORAGE_KEYS.PREFERENCES, { ...defaultPreferences, ...importedPrefs });
        await setToStorage(STORAGE_KEYS.LOGS, boundedLogs);
        return {
          shortcutsAdded: importedShortcuts.length,
          logsAdded: boundedLogs.length,
          mode: 'replace'
        };
      }

      // Mode: MERGE
      const existingShortcuts = await this.getShortcuts();
      const existingLogs = await getFromStorage(STORAGE_KEYS.LOGS, []);
      const existingPrefs = await this.getPreferences();

      // Gabungkan shortcuts tanpa duplikat keyCombo
      let addedShortcutsCount = 0;
      const mergedShortcuts = [...existingShortcuts];

      for (const item of importedShortcuts) {
        if (!item.keyCombo || !item.name) continue;
        const normKey = item.keyCombo.trim().toUpperCase();
        const existingIndex = mergedShortcuts.findIndex(
          (s) => s.keyCombo.trim().toUpperCase() === normKey
        );
        if (existingIndex >= 0) {
          // Update jika sudah ada
          mergedShortcuts[existingIndex] = {
            ...mergedShortcuts[existingIndex],
            ...item,
            updatedAt: new Date().toISOString()
          };
        } else {
          // Tambah baru
          mergedShortcuts.push({
            ...item,
            id: item.id || ('sc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6))
          });
          addedShortcutsCount++;
        }
      }

      // Gabungkan logs tanpa duplikat ID transaksi di tanggal & waktu yang persis sama
      let addedLogsCount = 0;
      const mergedLogs = [...existingLogs];
      const logSignatures = new Set(mergedLogs.map((l) => `${l.id}_${l.date}_${l.time}`));

      for (const log of importedLogs) {
        if (!log.id) continue;
        const sig = `${log.id}_${log.date}_${log.time}`;
        if (!logSignatures.has(sig)) {
          logSignatures.add(sig);
          mergedLogs.unshift({
            logId: log.logId || ('log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)),
            id: log.id,
            date: log.date || new Date().toISOString().split('T')[0],
            time: log.time || '00:00:00',
            status: log.status || 'success',
            timestamp: log.timestamp || Date.now()
          });
          addedLogsCount++;
        }
      }

      // Urutkan logs berdasarkan waktu terbaru dan batasi MAX_LOGS
      mergedLogs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      if (mergedLogs.length > MAX_LOGS) {
        mergedLogs.splice(MAX_LOGS);
      }

      const mergedPrefs = { ...existingPrefs, ...importedPrefs };

      await setToStorage(STORAGE_KEYS.SHORTCUTS, mergedShortcuts);
      await setToStorage(STORAGE_KEYS.LOGS, mergedLogs);
      await setToStorage(STORAGE_KEYS.PREFERENCES, mergedPrefs);

      return {
        shortcutsAdded: addedShortcutsCount,
        logsAdded: addedLogsCount,
        mode: 'merge'
      };
    },

    async clearAllData() {
      await setToStorage(STORAGE_KEYS.SHORTCUTS, []);
      await setToStorage(STORAGE_KEYS.LOGS, []);
      await setToStorage(STORAGE_KEYS.PREFERENCES, defaultPreferences);
      await setToStorage(STORAGE_KEYS.CONTEKAN, []);
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, null);
      await setToStorage(STORAGE_KEYS.OPNAME_LOGS, []);
      return true;
    },

    // ==========================================
    // 7. STOCK OPNAME (DUAL SLOT: GUDANG & SECTION + LOGS)
    // ==========================================
    async getOpnameState() {
      const defaultState = {
        activeSlot: 'gudang', // 'gudang' | 'section'
        meta: {
          judul: '',
          nama_kategori: '',
          sub_kategori: '',
          tanggal: '',
          tanggal_label: ''
        },
        items: []
      };
      const saved = await getFromStorage(STORAGE_KEYS.OPNAME_DATA, null);
      if (!saved || typeof saved !== 'object' || !Array.isArray(saved.items)) {
        return defaultState;
      }
      return {
        ...defaultState,
        ...saved,
        meta: { ...defaultState.meta, ...(saved.meta || {}) }
      };
    },

    async setOpnameActiveSlot(slot) {
      const state = await this.getOpnameState();
      state.activeSlot = slot === 'section' ? 'section' : 'gudang';
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return state.activeSlot;
    },

    async importOpnameJson(rawInput, mode = 'replace') {
      let parsed = rawInput;
      if (typeof rawInput === 'string') {
        let trimmed = rawInput.trim();
        // Toleransi tinggi: jika user menempel potongan JSON tanpa kurung kurawal pembungkus { ... }
        // seperti `"judul": "...", "items": [ ... ],` otomatis rapikan & bungkus dengan { ... }!
        if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
          trimmed = '{' + trimmed.replace(/,\s*$/, '') + '}';
        }
        // Bersihkan trailing comma sebelum ] atau }
        trimmed = trimmed.replace(/,\s*([\]}])/g, '$1');
        try {
          parsed = JSON.parse(trimmed);
        } catch (err) {
          throw new Error('Format JSON Stock Opname tidak valid: ' + err.message);
        }
      }

      let rawItems = [];
      let meta = {
        judul: '',
        nama_kategori: '',
        sub_kategori: '',
        tanggal: '',
        tanggal_label: ''
      };

      if (Array.isArray(parsed)) {
        rawItems = parsed;
      } else if (parsed && typeof parsed === 'object') {
        meta = {
          judul: parsed.judul || parsed.title || '',
          nama_kategori: parsed.nama_kategori || parsed.kategori || '',
          sub_kategori: parsed.sub_kategori || '',
          tanggal: parsed.tanggal || parsed.date || '',
          tanggal_label: parsed.tanggal_label || ''
        };
        if (Array.isArray(parsed.items)) {
          rawItems = parsed.items;
        } else if (Array.isArray(parsed.data)) {
          rawItems = parsed.data;
        }
      }

      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        throw new Error('Tidak ditemukan array "items" produk pada JSON Stock Opname.');
      }

      const nowTs = Date.now();
      const normalizedItems = rawItems
        .map((row, idx) => {
          const nama = String(row.nama || row.productName || row.name || '').trim();
          if (!nama) return null;
          const qtyGudang = row.qty_gudang !== undefined && row.qty_gudang !== null ? Number(row.qty_gudang) : 0;
          const qtySection = row.qty_section !== undefined && row.qty_section !== null ? Number(row.qty_section) : 0;
          const totalAll = row.total_all !== undefined && row.total_all !== null ? Number(row.total_all) : qtyGudang + qtySection;

          return {
            id: `opn_${nowTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            no: row.no !== undefined ? row.no : idx + 1,
            nama,
            qty_gudang: isNaN(qtyGudang) ? 0 : qtyGudang,
            satuan_by_kemasan: String(row.satuan_by_kemasan || row.satuan_by_sistem || '').trim().toUpperCase(),
            qty_section: isNaN(qtySection) ? 0 : qtySection,
            satuan_by_gram_ml: String(row.satuan_by_gram_ml || row.satuan_by_sistem || '').trim().toUpperCase(),
            total_all: isNaN(totalAll) ? 0 : totalAll,
            satuan_by_sistem: String(row.satuan_by_sistem || row.satuan_by_kemasan || '').trim().toUpperCase(),
            is_tambahan_tulisan_tangan: !!row.is_tambahan_tulisan_tangan,
            catatan: row.catatan || null,
            // Dual-slot selection & status (tersimpan permanen walau direfresh!)
            selectedGudang: true,
            selectedSection: true,
            statusGudang: null,  // { status: 'success'|'failed', esbName, inputQty, esbUnit, formula, reason, updatedAt }
            statusSection: null
          };
        })
        .filter(Boolean);

      if (normalizedItems.length === 0) {
        throw new Error('Tidak ada item produk valid yang memiliki nama.');
      }

      const currentState = await this.getOpnameState();
      const finalItems = mode === 'merge' ? [...currentState.items, ...normalizedItems] : normalizedItems;
      const newState = {
        activeSlot: currentState.activeSlot || 'gudang',
        meta: meta.judul || mode === 'replace' ? meta : currentState.meta,
        items: finalItems
      };

      await setToStorage(STORAGE_KEYS.OPNAME_DATA, newState);
      return { count: normalizedItems.length, total: finalItems.length };
    },

    async updateOpnameItemSlotStatus(itemId, slot, statusObj) {
      const state = await this.getOpnameState();
      const idx = state.items.findIndex((it) => it.id === itemId);
      if (idx === -1) return null;

      const isSection = slot === 'section';
      const statusField = isSection ? 'statusSection' : 'statusGudang';
      const selectField = isSection ? 'selectedSection' : 'selectedGudang';

      const updatedItem = {
        ...state.items[idx],
        [statusField]: statusObj
          ? { ...statusObj, updatedAt: new Date().toISOString() }
          : null
      };

      // Jika sudah selesai diinput pada slot ini, otomatis lepas centang slot tersebut agar tidak dobel input!
      if (statusObj && statusObj.status === 'success') {
        updatedItem[selectField] = false;
      }

      state.items[idx] = updatedItem;
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return updatedItem;
    },

    async updateOpnameSelection(itemId, slot, checked) {
      const state = await this.getOpnameState();
      const idx = state.items.findIndex((it) => it.id === itemId);
      if (idx === -1) return false;
      const selectField = slot === 'section' ? 'selectedSection' : 'selectedGudang';
      state.items[idx] = { ...state.items[idx], [selectField]: !!checked };
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return true;
    },

    async bulkUpdateOpnameSelection(slot, mode = 'all', visibleIds = null) {
      const state = await this.getOpnameState();
      const isSection = slot === 'section';
      const selectField = isSection ? 'selectedSection' : 'selectedGudang';
      const statusField = isSection ? 'statusSection' : 'statusGudang';
      const qtyField = isSection ? 'qty_section' : 'qty_gudang';
      const idSet = Array.isArray(visibleIds) ? new Set(visibleIds) : null;

      state.items = state.items.map((item) => {
        if (idSet && !idSet.has(item.id)) return item;
        const st = item[statusField];
        const isDone = st && st.status === 'success';
        const qtyVal = Number(item[qtyField] || 0);

        if (mode === 'all') return { ...item, [selectField]: true };
        if (mode === 'none') return { ...item, [selectField]: false };
        if (mode === 'pending') return { ...item, [selectField]: !isDone };
        if (mode === 'nonzero') return { ...item, [selectField]: !isDone && qtyVal > 0 };
        return item;
      });

      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return true;
    },

    async resetOpnameSlotStatuses(slot = 'current') {
      const state = await this.getOpnameState();
      state.items = state.items.map((item) => {
        const copy = { ...item };
        if (slot === 'gudang' || slot === 'both') {
          copy.statusGudang = null;
          copy.selectedGudang = true;
        }
        if (slot === 'section' || slot === 'both') {
          copy.statusSection = null;
          copy.selectedSection = true;
        }
        return copy;
      });
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return true;
    },

    async deleteOpnameItem(itemId) {
      const state = await this.getOpnameState();
      state.items = state.items.filter((it) => it.id !== itemId);
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, state);
      return true;
    },

    async clearOpnameData() {
      await setToStorage(STORAGE_KEYS.OPNAME_DATA, null);
      return true;
    },

    async getOpnameLogs() {
      const logs = await getFromStorage(STORAGE_KEYS.OPNAME_LOGS, []);
      return Array.isArray(logs) ? logs : [];
    },

    async addOpnameLog(entry) {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const localDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const localTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      const logItem = {
        logId: `oplog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: localDate,
        time: localTime,
        timestamp: now.getTime(),
        slot: entry.slot || 'gudang',
        no: entry.no || '',
        namaJson: entry.namaJson || '',
        esbName: entry.esbName || '',
        rawQty: entry.rawQty ?? 0,
        rawUnit: entry.rawUnit || '',
        inputQty: entry.inputQty ?? 0,
        esbUnit: entry.esbUnit || '',
        formula: entry.formula || '',
        status: entry.status || 'success',
        reason: entry.reason || ''
      };

      const logs = await this.getOpnameLogs();
      logs.unshift(logItem);
      if (logs.length > MAX_LOGS) logs.splice(MAX_LOGS);
      await setToStorage(STORAGE_KEYS.OPNAME_LOGS, logs);
      return logItem;
    },

    async clearOpnameLogs() {
      await setToStorage(STORAGE_KEYS.OPNAME_LOGS, []);
      return true;
    }
  };

  root.ESBStorage = ESBStorage;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
