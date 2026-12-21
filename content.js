/**
 * ESB Shortcut Manager - Content Script
 * Menghubungkan element-picker, shortcut-manager, dan Macro Engine Purchase Invoice ESB ERP
 */

(function () {
  console.log('[ESB Shortcut Manager] Content script loaded on:', window.location.href);

  // Flag global pembatalan injeksi makro instan
  let macroAbortRequested = false;

  // Inisialisasi Shortcut Manager
  if (window.ESBShortcutManager) {
    window.ESBShortcutManager.init();
  }

  // Sinkronisasi otomatis saat storage berubah (misal shortcut diubah di Side Panel)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.esb_shortcuts && window.ESBShortcutManager) {
      window.ESBShortcutManager.setShortcuts(changes.esb_shortcuts.newValue || []);
    }
  });

  // Handler pesan dari Side Panel atau Background
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
      case 'PING':
        sendResponse({
          status: 'ok',
          domain: window.location.hostname,
          url: window.location.href,
          title: document.title,
          rateLimited: isPageRateLimited()
        });
        break;

      case 'START_PICKER':
        if (window.ESBElementPicker) {
          window.ESBElementPicker.start(
            (elementInfo) => {
              chrome.runtime.sendMessage({
                action: 'ELEMENT_PICKED',
                data: elementInfo
              }).catch(() => {});
            },
            () => {
              chrome.runtime.sendMessage({
                action: 'PICKER_CANCELLED'
              }).catch(() => {});
            }
          );
          sendResponse({ status: 'picking_started' });
        } else {
          sendResponse({ status: 'error', message: 'Element picker module not ready' });
        }
        break;

      case 'CANCEL_PICKER':
        if (window.ESBElementPicker) {
          window.ESBElementPicker.cancel();
          sendResponse({ status: 'picker_cancelled' });
        }
        break;

      case 'RELOAD_SHORTCUTS':
        if (window.ESBShortcutManager) {
          window.ESBShortcutManager.loadShortcuts().then(() => {
            sendResponse({ status: 'shortcuts_reloaded' });
          });
          return true;
        }
        break;

      case 'TEST_FOCUS':
        if (window.ESBShortcutManager && message.shortcut) {
          const success = window.ESBShortcutManager.executeShortcut(message.shortcut, {
            showToast: true,
            selectOnFocusDefault: message.selectOnFocusDefault !== false
          });
          sendResponse({ status: success ? 'ok' : 'element_not_found', success });
        } else {
          sendResponse({ status: 'error', message: 'No shortcut provided' });
        }
        break;

      case 'STOP_MACRO':
        macroAbortRequested = true;
        suppressUnloadDialog();
        removeInPageMacroBanner();
        if (window.ESBShortcutManager) {
          window.ESBShortcutManager.showToast('⏹️ Injeksi makro dihentikan paksa!', 'warning');
        }
        sendResponse({ status: 'stopped' });
        break;

      case 'CLEAN_BEFORE_LEAVE':
        suppressUnloadDialog();
        sendResponse({ status: 'cleaned' });
        break;

      case 'PREPARE_CREATE_PAGE':
        macroAbortRequested = false;
        prepareCreatePage()
          .then((res) => sendResponse(res))
          .catch((err) => sendResponse({ success: false, reason: err.message || 'Gagal membuka form Create.' }));
        return true;

      case 'READ_SAVE_NOTIFICATION':
        readSaveNotification()
          .then((res) => sendResponse(res))
          .catch((err) => sendResponse({ found: false, error: err.message }));
        return true;

      case 'FILL_CREATE_FORM':
        macroAbortRequested = false;
        fillPurchaseInvoiceForm(message.item, message.shortcuts || [], message.options || {})
          .then((result) => {
            removeInPageMacroBanner();
            sendResponse(result);
          })
          .catch((err) => {
            removeInPageMacroBanner();
            if (err && err.isAborted) {
              sendResponse({ success: false, aborted: true, reason: 'Dihentikan oleh pengguna.' });
            } else {
              sendResponse({
                success: false,
                reason: (err && err.message) ? err.message : 'Terjadi kesalahan saat eksekusi form ESB.'
              });
            }
          });
        return true;

      case 'EXECUTE_MACRO_STEP':
        macroAbortRequested = false;
        executeMacroStep(message.item, message.shortcuts || [], message.options || {})
          .then((result) => {
            removeInPageMacroBanner();
            sendResponse(result);
          })
          .catch((err) => {
            removeInPageMacroBanner();
            if (err && err.isAborted) {
              sendResponse({ success: false, aborted: true, reason: 'Dihentikan oleh pengguna.' });
            } else {
              sendResponse({
                success: false,
                reason: (err && err.message) ? err.message : 'Terjadi kesalahan saat eksekusi form ESB.'
              });
            }
          });
        return true; // async response

      default:
        break;
    }
  });

  // ==========================================
  // IN-PAGE FLOATING STOP BANNER (TOP BAR)
  // ==========================================
  let inPageBannerEl = null;

  function showInPageMacroBanner(stepLabel) {
    if (!inPageBannerEl) {
      inPageBannerEl = document.createElement('div');
      inPageBannerEl.id = '__esb_macro_live_bar';
      inPageBannerEl.setAttribute('style', `
        position: fixed;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483646;
        background: #0f172a;
        border: 1.5px solid #06b6d4;
        color: #f8fafc;
        padding: 7px 14px;
        border-radius: 999px;
        display: flex;
        align-items: center;
        gap: 12px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
      `);
      inPageBannerEl.innerHTML = `
        <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;"></span>
        <span id="__esb_macro_live_text">Menjalankan Makro ESB...</span>
        <button id="__esb_macro_live_stop" type="button" style="
          background: #ef4444;
          color: #fff;
          border: none;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        ">⏹ Stop Injeksi</button>
      `;
      document.body.appendChild(inPageBannerEl);
      const stopBtn = inPageBannerEl.querySelector('#__esb_macro_live_stop');
      if (stopBtn) {
        stopBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          macroAbortRequested = true;
          chrome.runtime.sendMessage({ action: 'MACRO_ABORTED_FROM_PAGE' }).catch(() => {});
          removeInPageMacroBanner();
        });
      }
    }
    const txtEl = inPageBannerEl.querySelector('#__esb_macro_live_text');
    if (txtEl && stepLabel) {
      txtEl.textContent = stepLabel;
    }
  }

  function removeInPageMacroBanner() {
    if (inPageBannerEl && inPageBannerEl.parentNode) {
      inPageBannerEl.parentNode.removeChild(inPageBannerEl);
    }
    inPageBannerEl = null;
  }

  // ==========================================
  // MACRO HELPERS & UTILITIES
  // ==========================================
  function suppressUnloadDialog() {
    try {
      document.documentElement.setAttribute('data-esb-suppress-unload', '1');
      window.dispatchEvent(new CustomEvent('esb:clean-dirty-form'));
    } catch (e) {}
  }

  // Aktifkan pelindung anti-popup beforeunload otomatis di halaman Purchase Invoice
  if (window.location.pathname.includes('/purchase-invoice')) {
    suppressUnloadDialog();
  }

  function isPageRateLimited() {
    const title = (document.title || '').toLowerCase();
    const bodyTxt = (document.body ? document.body.innerText || '' : '').slice(0, 600).toLowerCase();
    if (
      title.includes('429') ||
      title.includes('too many requests') ||
      title.includes('rate limit') ||
      title.includes('error 1015')
    ) {
      return true;
    }
    if (
      !document.querySelector('#supplierNameHead, #btn-toolbar-create') &&
      (/too\s*many\s*requests|rate\s*limit|429\s*too\s*many|error\s*1015/i.test(bodyTxt))
    ) {
      return true;
    }
    return false;
  }

  function checkAbort() {
    if (macroAbortRequested) {
      const err = new Error('Injeksi dihentikan pengguna.');
      err.isAborted = true;
      throw err;
    }
  }

  async function sleep(ms) {
    const step = 100;
    let elapsed = 0;
    while (elapsed < ms) {
      checkAbort();
      const wait = Math.min(step, ms - elapsed);
      await new Promise((r) => setTimeout(r, wait));
      elapsed += wait;
    }
    checkAbort();
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  async function waitForElement(selectorOrFn, timeoutMs = 8000, intervalMs = 150) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      checkAbort();
      let found = null;
      if (typeof selectorOrFn === 'function') {
        found = selectorOrFn();
      } else {
        const list = document.querySelectorAll(selectorOrFn);
        for (const el of list) {
          if (isVisible(el)) {
            found = el;
            break;
          }
        }
      }
      if (found) return found;
      await sleep(intervalMs);
    }
    return null;
  }

  function triggerClick(el) {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
    } catch (e) {}
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    if (typeof el.click === 'function') {
      el.click();
    } else {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }
  }

  function setNativeInputValue(input, val, triggerEnter = false) {
    if (!input) return;
    input.focus();
    const lastValue = input.value;
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    )?.set;
    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(input, val);
    } else {
      input.value = val;
    }
    const tracker = input._valueTracker;
    if (tracker) {
      tracker.setValue(lastValue);
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));

    if (triggerEnter) {
      const enterOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      input.dispatchEvent(new KeyboardEvent('keydown', enterOpts));
      input.dispatchEvent(new KeyboardEvent('keypress', enterOpts));
      input.dispatchEvent(new KeyboardEvent('keyup', enterOpts));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Trigger juga lewat jQuery di MAIN world agar Yii2 GridView / Pjax ESB pasti menangkap filter!
    try {
      let uniqueSel = '';
      if (input.id) {
        uniqueSel = `#${CSS.escape(input.id)}`;
      } else {
        input.setAttribute('data-esb-active-fill', '1');
        uniqueSel = '[data-esb-active-fill="1"]';
      }
      window.dispatchEvent(
        new CustomEvent('esb:jquery-fill-enter', {
          detail: { selector: uniqueSel, value: val, pressEnter: !!triggerEnter }
        })
      );
      if (!input.id) {
        input.removeAttribute('data-esb-active-fill');
      }
    } catch (e) {}
  }

  function findButtonByText(container, textVariants) {
    if (!container) return null;
    const elements = container.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"], [role="button"]');
    for (const el of elements) {
      if (!isVisible(el)) continue;
      const txt = (el.textContent || el.value || el.getAttribute('title') || el.getAttribute('data-original-title') || '').trim().toLowerCase();
      for (const variant of textVariants) {
        if (txt === variant.toLowerCase() || txt.includes(variant.toLowerCase())) {
          return el;
        }
      }
    }
    return null;
  }

  // Ambil modal paling atas (topmost visible modal) di Yii2 / Bootstrap ESB
  function getTopmostModal(excludeModal = null) {
    const candidates = Array.from(
      document.querySelectorAll('.modal.in, .modal.show, .modal[style*="display: block"], [role="dialog"]')
    ).filter((m) => m !== excludeModal && isVisible(m));

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      const zA = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
      const zB = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
      return zB - zA;
    });
    return candidates[0];
  }

  async function closeModalSafely(modalEl) {
    if (!modalEl || !isVisible(modalEl)) return;
    const closeBtn =
      modalEl.querySelector('button.close, [data-dismiss="modal"], .btn-close') ||
      findButtonByText(modalEl, ['close', 'tutup', 'cancel', 'batal']);
    if (closeBtn) {
      triggerClick(closeBtn);
    } else {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    }

    // WAJIB tunggu sampai animasi tutup modal Bootstrap benar-benar selesai agar modal berikutnya bisa dibuka!
    const start = Date.now();
    while (isVisible(modalEl) && Date.now() - start < 2500) {
      await new Promise((r) => setTimeout(r, 120));
    }
    await sleep(250);
  }

  // ==========================================
  // KONVERSI TANGGAL KE FORMAT ESB (DD-MM-YYYY & YYYY-MM-DD)
  // ==========================================
  const MONTH_MAP = {
    january: '01', jan: '01', januari: '01',
    february: '02', feb: '02', februari: '02',
    march: '03', mar: '03', maret: '03',
    april: '04', apr: '04',
    may: '05', mei: '05',
    june: '06', jun: '06', juni: '06',
    july: '07', jul: '07', juli: '07',
    august: '08', aug: '08', agustus: '08', agu: '08', ags: '08',
    september: '09', sep: '09', sept: '09',
    october: '10', oct: '10', oktober: '10', okt: '10',
    november: '11', nov: '11', nopember: '11',
    december: '12', dec: '12', desember: '12', des: '12'
  };

  function formatToEsbDate(rawDate) {
    if (!rawDate) return null;
    const str = String(rawDate).trim();

    // 1. Sudah DD-MM-YYYY atau DD/MM/YYYY
    let m = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) {
      const dd = m[1].padStart(2, '0');
      const mm = m[2].padStart(2, '0');
      const yyyy = m[3];
      return { disp: `${dd}-${mm}-${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
    }

    // 2. YYYY-MM-DD
    m = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) {
      const yyyy = m[1];
      const mm = m[2].padStart(2, '0');
      const dd = m[3].padStart(2, '0');
      return { disp: `${dd}-${mm}-${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
    }

    // 3. Format teks seperti "Tuesday, 03 November 2026" atau "03 Nov 2026"
    const cleanText = str.replace(/^[a-zA-Z]+,\s*/, '').trim();
    m = cleanText.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
    if (m) {
      const dd = m[1].padStart(2, '0');
      const monthKey = m[2].toLowerCase();
      const mm = MONTH_MAP[monthKey];
      const yyyy = m[3];
      if (mm) {
        return { disp: `${dd}-${mm}-${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
      }
    }

    // 4. Fallback native Date parser
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, '0');
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const yyyy = String(parsed.getFullYear());
      return { disp: `${dd}-${mm}-${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
    }

    return { disp: str, iso: str };
  }

  // ==========================================
  // ALGORITMA PENCARIAN SUPPLIER BERTINGKAT:
  // 1. Cari sesuai Nama Supplier asli terlebih dahulu
  // 2. Jika tidak ketemu / GR tidak keluar -> gunakan Perumusan Supplier Khusus & Kamus Pembenaran
  // ==========================================
  const ENTITY_STOPWORDS = new Set([
    'PT', 'CV', 'UD', 'PD', 'TB', 'FA', 'YAYASAN', 'KOPERASI', 'PERUM', 'PERSERO', 'TBK'
  ]);

  // Kata dagangan generik yang sering ada di depan nama inti (contoh: "RUMAH DAGING HASANAH BWI" -> "HASANAH")
  const GENERIC_TRADE_WORDS = new Set([
    'RUMAH', 'DAGING', 'AYAM', 'IKAN', 'SAPI', 'KAMBING', 'TELUR', 'SAYUR', 'BUAH',
    'SEMBAKO', 'DEPOT', 'WARUNG', 'AGEN', 'GROSIR', 'SUPLIER', 'SUPPLIER', 'DISTRIBUTOR',
    'TOKO', 'KIOS', 'LAPAK', 'SI', 'PAK', 'BU', 'BPK', 'IBU', 'HJ'
  ]);

  // Kode kota / cabang di belakang nama yang dikupas saat perumusan khusus
  const LOCATION_SUFFIX_WORDS = new Set([
    'BWI', 'BANYUWANGI', 'JBR', 'JEMBER', 'MLG', 'MALANG', 'SBY', 'SURABAYA',
    'SDA', 'SIDOARJO', 'JOGJA', 'YOGYA', 'YOGYAKARTA', 'YK', 'BDG', 'BANDUNG',
    'PSR', 'PASURUAN', 'SOLO', 'BALI', 'DPS', 'DENPASAR',
    'PUSAT', 'CABANG', 'CAB', 'OTA', 'CYD', 'CBI', 'CJB', 'CWB', 'CDM', 'CMP', 'CRS'
  ]);

  // Pemetaan Kode Outlet Contekan -> Nama Wilayah/Kota di Form Supplier ESB
  const OUTLET_REGION_MAP = {
    CYD: { primaryCity: 'JOGJA', aliases: ['CYD', 'JOGJA', 'YOGYA', 'YOGYAKARTA', 'YK'] },
    CBI: { primaryCity: 'BANYUWANGI', aliases: ['CBI', 'BANYUWANGI', 'BWI'] },
    CJB: { primaryCity: 'JEMBER', aliases: ['CJB', 'JEMBER', 'JBR'] },
    CWB: { primaryCity: 'BANDUNG', aliases: ['CWB', 'BANDUNG', 'BDG'] },
    CDM: { primaryCity: 'MALANG', aliases: ['CDM', 'MALANG', 'MLG'] },
    CMP: { primaryCity: 'PASURUAN', aliases: ['CMP', 'PASURUAN', 'PSR'] },
    CRS: { primaryCity: 'REST AREA', aliases: ['CRS', 'REST AREA', 'RESTAREA'] },
    OTA: { primaryCity: 'OTA', aliases: ['OTA'] }
  };

  // Daftar seluruh penanda wilayah/outlet yang dikenal untuk membedakan Supplier Cabang vs Supplier General
  const ALL_KNOWN_REGION_ALIASES = Array.from(
    new Set(
      Object.values(OUTLET_REGION_MAP)
        .flatMap((v) => v.aliases)
        .concat(['SURABAYA', 'SBY', 'SIDOARJO', 'SDA', 'SOLO', 'BALI', 'DENPASAR'])
    )
  );

  // Kamus Pembenaran Khusus sesuai data Form Supplier ESB
  const SPECIAL_SUPPLIER_REWRITES = [
    // MULTI RASA -> MULTIRASA - TOKO ROTI
    {
      test: /\bMULTI\s*RASA\b/i,
      keywords: ['MULTIRASA - TOKO ROTI', 'MULTIRASA'],
      exact: true
    },
    // EFRATA MINERAL -> EFRATA JOGJA
    {
      test: /\bEFRATA\s*MINERAL\b/i,
      keywords: ['EFRATA JOGJA', 'EFRATA'],
      exact: true
    },
    // CV TIGA DOMINASI INDONESIA -> CV TIGA DOMINASI
    {
      test: /\b(?:CV\.?\s*)?TIGA\s*DOMINASI\s*INDONESIA\b/i,
      keywords: ['CV TIGA DOMINASI', 'TIGA DOMINASI'],
      exact: true
    },
    // PEMPEK NOPI -> MAMA CARISA (PEMPEK)
    {
      test: /\b(?:PEMPEK\s*NOPI|MAMA\s*CARISA)\b/i,
      keywords: ['MAMA CARISA (PEMPEK)', 'MAMA CARISA', 'PEMPEK']
    },
    // SEJATI MARGOMULYO -> SEJATI - SUPPLIER AIR MINERAL - AQUA DISTRIBUTOR
    {
      test: /\b(?:SEJATI\s*MARGOMULYO|AQUA\s*DISTRIBUTOR)\b/i,
      keywords: ['SEJATI - SUPPLIER AIR MINERAL - AQUA DISTRIBUTOR', 'AQUA DISTRIBUTOR', 'SEJATI']
    },
    // CV ANDHIKA TIRTA BERBEK <-> SUPPLIER VIT BERBEK (cari di keduanya)
    { test: /\b(?:ANDHIKA\s*TIRTA|VIT\s*BERBEK|BERBEK)\b/i, keywords: ['SUPPLIER VIT BERBEK', 'ANDHIKA TIRTA BERBEK', 'VIT BERBEK', 'BERBEK'] },
    // moxpusat / mox pusat -> mox
    { test: /\bMOX\s*PUSAT\b/i, keywords: ['MOX'] },
    // si pumpkin / pumpkin -> di sistem ESB tertulis "pumkin"
    { test: /\bPUMPKIN\b/i, keywords: ['PUMKIN'] },
    // stube / s tube / s-tube (misal STUBE MALANG) -> di sistem ESB tertulis "ice tube"
    { test: /\bS[\s\-]*TUBE\b/i, keywords: ['ICE TUBE', 'TUBE'] },
    // RUMAH DAGING HASANAH BWI -> cari "HASANAH" (ketemu AYAM HASANAH)
    { test: /\bHASANAH\b/i, keywords: ['HASANAH'] }
  ];

  function extractCleanSupplierWords(rawName) {
    if (!rawName) return [];
    const withoutParens = String(rawName)
      .toUpperCase()
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^A-Z0-9\s]/g, ' ');

    const tokens = withoutParens
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2);

    const filtered = tokens.filter((w) => !ENTITY_STOPWORDS.has(w));
    return filtered.length > 0 ? filtered : tokens;
  }

  /**
   * Urutan pencarian di Form Supplier ESB:
   * Tahap 1: Cari dulu sesuai nama supplier asli (bersih dari PT/CV/UD)
   * Tahap 2: Jika tidak ketemu, langsung jalankan Perumusan Supplier Khusus:
   *          - Kamus pembenaran (moxpusat->mox, pumpkin->pumkin, stube->ice tube, hasanah->hasanah)
   *          - Kupas akhiran menempel (...PUSAT / ...BWI / ...MLG / ...JBR -> misal MOXPUSAT jadi MOX)
   *          - Kupas kata generik dagangan depan + kode kota belakang (RUMAH DAGING [INTI] BWI -> [INTI])
   *          - Kata awal (brand depan, misal EFRATA MINERAL -> EFRATA)
   */
  function buildSupplierSearchKeywords(supplierRaw, outletRaw = '') {
    const words = extractCleanSupplierWords(supplierRaw);
    const fullNormalized = words.join(' ');
    const outletUpper = String(outletRaw || '').trim().toUpperCase();
    const outletRegion = OUTLET_REGION_MAP[outletUpper] || null;
    const keywords = [];

    const addKw = (kw) => {
      const clean = String(kw || '').replace(/\s+/g, ' ').trim().toUpperCase();
      if (clean.length >= 2 && !keywords.includes(clean)) {
        keywords.push(clean);
      }
    };

    if (words.length === 0) return keywords;

    // 0. PRIORITAS UTAMA: Kamus mapping eksak (misal MULTI RASA -> MULTIRASA - TOKO ROTI, EFRATA MINERAL -> EFRATA JOGJA, CV TIGA DOMINASI INDONESIA -> CV TIGA DOMINASI)
    for (const rule of SPECIAL_SUPPLIER_REWRITES) {
      if (rule.exact && (rule.test.test(fullNormalized) || rule.test.test(String(supplierRaw || '')))) {
        for (const replacementKw of rule.keywords) {
          addKw(replacementKw);
        }
      }
    }

    // 1. CARI DULU SESUAI NAMA SUPPLIER ASLI (bersih dari gelar PT/CV/UD)
    addKw(fullNormalized);

    // 2. KAMUS PEMBENARAN KHUSUS SUPPLIER ESB (moxpusat->mox, pumpkin->pumkin, stube->ice tube, hasanah)
    const matchedSpecialKeywords = [];
    for (const rule of SPECIAL_SUPPLIER_REWRITES) {
      if (!rule.exact && (rule.test.test(fullNormalized) || rule.test.test(String(supplierRaw || '')))) {
        for (const replacementKw of rule.keywords) {
          matchedSpecialKeywords.push(replacementKw);
          // Jika ada kode outlet wilayah (misal CDM -> MALANG, CYD -> JOGJA), coba dulu dengan nama wilayahnya lalu versi umumnya
          if (outletRegion && outletRegion.primaryCity && !replacementKw.includes(outletRegion.primaryCity)) {
            addKw(`${replacementKw} ${outletRegion.primaryCity}`);
          }
          addKw(replacementKw);
        }
      }
    }

    // 3. RUMUS LEPAS AKHIRAN MENEMPEL & PEMISAH KATA MAJEMUK (contoh: "MOXPUSAT" -> "MOX", "PADMATIRTA" -> "PADMA TIRTA" / "PADMA")
    const COMPOUND_SUFFIX_REGEX = /(?:PUSAT|JEMBER|MALANG|SURABAYA|BANYUWANGI|BANDUNG|PASURUAN|JOGJA|BWI|MLG|JBR|SBY|BDG|PSR|TIRTA|JAYA|ABADI|MANDIRI|MAKMUR|SENTOSA|UTAMA|PRATAMA|PUTRA|PUTERA|MULIA|SEJAHTERA|MINERAL|PANGAN|NIAGA)$/i;
    for (const w of words) {
      if (w.length >= 6) {
        const matchSuffix = w.match(COMPOUND_SUFFIX_REGEX);
        if (matchSuffix) {
          const suffixPart = matchSuffix[0];
          const prefixPart = w.slice(0, w.length - suffixPart.length).trim();
          if (prefixPart.length >= 3) {
            // Coba versi dipisah spasi dulu (misal "PADMATIRTA" -> "PADMA TIRTA"), lalu kata depannya ("PADMA")
            if (!LOCATION_SUFFIX_WORDS.has(suffixPart.toUpperCase()) && suffixPart.toUpperCase() !== 'PUSAT') {
              addKw(`${prefixPart} ${suffixPart}`);
            }
            if (outletRegion && outletRegion.primaryCity) {
              addKw(`${prefixPart} ${outletRegion.primaryCity}`);
            }
            addKw(prefixPart);
          }
        }
      }
    }

    // 4. RUMUS KUPAS KATA DAGANGAN DEPAN + KOTA BELAKANG & PADUKAN DENGAN NAMA KOTA OUTLET
    //    Contoh A: "RUMAH DAGING HASANAH BWI" -> inti "HASANAH"
    //    Contoh B: "EFRATA MINERAL" dengan outlet CYD (Jogja) -> coba "EFRATA JOGJA" lalu "EFRATA"
    const coreBrandWords = words
      .filter((w) => !GENERIC_TRADE_WORDS.has(w) && !LOCATION_SUFFIX_WORDS.has(w))
      .filter((w) => !/^(?:REST|AREA)$/i.test(w));

    if (coreBrandWords.length > 0) {
      const coreJoined = coreBrandWords.join(' ');
      const primaryBrand = coreBrandWords[0];

      if (outletRegion && outletRegion.primaryCity) {
        if (coreBrandWords.length > 1) {
          addKw(`${coreJoined} ${outletRegion.primaryCity}`);
        }
        if (primaryBrand.length >= 3) {
          addKw(`${primaryBrand} ${outletRegion.primaryCity}`);
        }
      }

      if (coreJoined !== fullNormalized) {
        addKw(coreJoined);
      }

      // Munculkan semua kata inti satu per satu
      for (const cw of coreBrandWords) {
        if (cw.includes('PUMPKIN')) {
          const fixedCw = cw.replace('PUMPKIN', 'PUMKIN');
          if (outletRegion && outletRegion.primaryCity) {
            addKw(`${fixedCw} ${outletRegion.primaryCity}`);
          }
          addKw(fixedCw);
        }
        if (cw.length >= 3) {
          addKw(cw);
        }
      }
    }

    // 5. SEMUA OPSI KATA LAINNYA (jika ada kata non-generik yang belum masuk)
    for (const w of words) {
      if (w.length >= 3 && !GENERIC_TRADE_WORDS.has(w) && !LOCATION_SUFFIX_WORDS.has(w)) {
        addKw(w);
      }
    }

    // 6. PEMOTONGAN SUKU KATA BERTAHAP (Progressive Prefix Slicing) SAAT MASIH TIDAK KETEMU!
    //    Contoh: "PADMATIRTA" -> coba "PADMATI" (7 huruf) -> "PADMA" (5 huruf) -> "PADM" (4 huruf).
    //    Kalau sampai di sini tetap tidak ketemu apa pun di ESB, berarti memang mentok -> selesai & tandai merah.
    const sliceTargets = coreBrandWords.length > 0 ? coreBrandWords : words.filter((w) => !GENERIC_TRADE_WORDS.has(w));
    for (const st of sliceTargets) {
      if (st.length >= 8) {
        addKw(st.slice(0, 7)); // misal PADMATIRTA -> PADMATI
      }
      if (st.length >= 6) {
        addKw(st.slice(0, 5)); // misal PADMATIRTA -> PADMA
      }
      if (st.length >= 5) {
        addKw(st.slice(0, 4)); // misal PADMATIRTA -> PADM
      }
    }

    // Batasi maksimal 10 variasi keyword terbaik agar semua opsi penting tercakup tanpa memicu rate-limit
    return keywords.slice(0, 10);
  }

  /**
   * Cek apakah teks baris supplier mengandung kata/kode wilayah tertentu secara utuh
   */
  function textContainsRegionToken(textUpper, token) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`(?:^|[\\s(\\[\\-/_])${escaped}(?:$|[\\s)\\]\\-/_])`, 'i');
    return rx.test(textUpper);
  }

  /**
   * Deteksi penanda kode outlet maupun nama kota outlet pada baris tabel Supplier ESB:
   *CYD = Jogja | CBI = Banyuwangi | CJB = Jember | CWB = Bandung | CDM = Malang | CMP = Pasuruan | CRS = Rest Area
   */
  function analyzeRowOutletInfo(rowTextUpper, targetOutletUpper) {
    const detectedTags = [];

    // 1. Cek kode outlet dalam kurung: misal (CJB), (CYD), [CDM], (OTA)
    //    Jangan salah tangkap keterangan produk dalam kurung seperti "(PEMPEK)"!
    const reBracket = /[\(\[]([A-Z0-9\-\s]{2,12})[\)\]]/g;
    let m;
    while ((m = reBracket.exec(rowTextUpper)) !== null) {
      const code = m[1].trim();
      const isKnownOutletOrRegion =
        /^(?:C[A-Z]{2}|OTA)$/.test(code) ||
        ALL_KNOWN_REGION_ALIASES.includes(code) ||
        (targetOutletUpper && code === targetOutletUpper);
      if (isKnownOutletOrRegion && !detectedTags.includes(code)) {
        detectedTags.push(code);
      }
    }

    // 2. Cek akhiran kode outlet di ujung teks seperti "- CJB" / "/ CYD" (jangan salah tangkap "- AQUA DISTRIBUTOR"!)
    const suffixMatch = rowTextUpper.match(/(?:[-/])\s*(C[A-Z]{2}|OTA)\s*$/);
    if (suffixMatch && !detectedTags.includes(suffixMatch[1])) {
      detectedTags.push(suffixMatch[1]);
    }

    // 3. Cek nama kota/wilayah outlet langsung pada nama supplier (misal "DAUN SEGAR JOGJA", "STUBE MALANG", "... REST AREA")
    for (const regionAlias of ALL_KNOWN_REGION_ALIASES) {
      if (textContainsRegionToken(rowTextUpper, regionAlias) && !detectedTags.includes(regionAlias)) {
        detectedTags.push(regionAlias);
      }
    }

    const hasAnyOutletTag = detectedTags.length > 0;
    let matchesTargetOutlet = false;

    if (targetOutletUpper) {
      const targetAliases = OUTLET_REGION_MAP[targetOutletUpper]
        ? OUTLET_REGION_MAP[targetOutletUpper].aliases
        : [targetOutletUpper];

      for (const alias of targetAliases) {
        if (
          detectedTags.some((t) => t === alias || t.split(/[\s-]+/).includes(alias)) ||
          textContainsRegionToken(rowTextUpper, alias)
        ) {
          matchesTargetOutlet = true;
          break;
        }
      }
    }

    return {
      hasAnyOutletTag,
      matchesTargetOutlet,
      outletTags: detectedTags
    };
  }

  /**
   * Mengurutkan SEMUA baris supplier yang muncul dari pencarian Kata Awal (tidak membuang "EFRATA JOGJA"
   * meskipun di DB tertulis "EFRATA MINERAL"!).
   * Urutan prioritas percobaan:
   * 1. Cocok kata awal + cocok kode Outlet (misal CJB)
   * 2. Cocok kata awal + General (tanpa kode outlet cabang lain)
   * 3. Semua baris lain yang muncul dari kata awal (tetap dicoba sebagai cadangan karena kebenaran mutlak ditentukan oleh keluarnya No GR!)
   */
  function rankSupplierRows(rows, supplierRaw, outletRaw, activeKeyword) {
    const dbWords = extractCleanSupplierWords(supplierRaw);
    const firstWord = dbWords[0] || '';
    const kwUpper = (activeKeyword || '').trim().toUpperCase();
    const targetOutlet = (outletRaw || '').trim().toUpperCase();

    const candidates = [];

    for (const row of rows) {
      if (!isVisible(row)) continue;
      const rawText = (row.textContent || '').replace(/\s+/g, ' ').trim();
      if (!rawText || /tidak\s*ada\s*data|no\s*results|empty|not\s*found|loading/i.test(rawText)) {
        continue;
      }
      if (row.querySelector('th') || row.closest('thead')) continue;

      const rowUpper = rawText.toUpperCase();
      const rowWords = extractCleanSupplierWords(rawText);
      if (rowWords.length === 0) continue;

      // Pastikan baris mengandung keyword aktif (termasuk semua kata pada keyword multi-kata seperti "ICE TUBE") atau kata awal
      const kwTokens = kwUpper.split(/\s+/).filter(Boolean);
      const hasKeyword =
        kwUpper &&
        (rowUpper.includes(kwUpper) || (kwTokens.length > 1 && kwTokens.every((kt) => rowUpper.includes(kt))));
      const hasFirstWord =
        firstWord &&
        firstWord.length >= 3 &&
        !GENERIC_TRADE_WORDS.has(firstWord) &&
        (rowUpper.includes(firstWord) || rowWords.some((rw) => rw.startsWith(firstWord.slice(0, 4))));

      if (!hasKeyword && !hasFirstWord) continue;

      // Hitung bonus kata lain yang kebetulan sama (jika ada), TAPI tidak wajib sama!
      let matchedWordsCount = 0;
      for (const w of dbWords) {
        if (rowWords.some((rw) => rw === w || (w.length >= 4 && (rw.startsWith(w) || w.startsWith(rw))))) {
          matchedWordsCount++;
        }
      }

      // Bonus jika kata pertama di nama supplier ESB juga diawali kata pertama DB (misal sama-sama diawali "EFRATA ...")
      const startsSameBrand = firstWord && rowWords[0] && (rowWords[0] === firstWord || rowWords[0].startsWith(firstWord));

      const outletInfo = analyzeRowOutletInfo(rowUpper, targetOutlet);

      let outletTier = 2;
      if (targetOutlet) {
        if (outletInfo.matchesTargetOutlet) {
          outletTier = 3; // Prioritas 1: Sesuai kode outlet
        } else if (!outletInfo.hasAnyOutletTag) {
          outletTier = 2; // Prioritas 2: General (tidak punya kode outlet)
        } else {
          outletTier = 1; // Prioritas 3: Punya kode outlet lain (tetap disimpan di urutan bawah jika GR ada di sana)
        }
      } else {
        outletTier = outletInfo.hasAnyOutletTag ? 1 : 3;
      }

      const totalScore =
        outletTier * 1000 +
        (startsSameBrand ? 300 : 0) +
        (hasFirstWord ? 200 : 0) +
        matchedWordsCount * 50;

      candidates.push({
        row,
        signature: rawText,
        rawText,
        outletTier,
        totalScore
      });
    }

    candidates.sort((a, b) => b.totalScore - a.totalScore);
    return candidates;
  }

  function selectRowAction(modal, row) {
    // Di Yii2 / ESB lookup modal, baris biasanya punya tombol pilih/icon check, radio/checkbox, atau klik langsung pada tr/td/a
    const actionBtn = row.querySelector(
      'a.select-row, button.select-row, a[data-dismiss="modal"], button[data-dismiss="modal"], input[type="radio"], input[type="checkbox"], a.btn-primary, a.btn-success, button.btn-primary, button.btn-success, .glyphicon-check, .glyphicon-ok, .fa-check'
    );
    if (actionBtn) {
      triggerClick(actionBtn);
      return true;
    }
    const firstCell = row.querySelector('td a') || row.querySelector('td') || row;
    triggerClick(firstCell);
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window }));
    return false;
  }

  // ==========================================
  // PARSE ANGKA RUPIAH / DESIMAL ESB & DB
  // ==========================================
  function parsePriceNumber(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Math.round(val);
    let str = String(val).trim();
    if (!str) return 0;
    // Hilangkan Rp dan spasi
    str = str.replace(/Rp\.?\s*/gi, '').trim();

    // Deteksi pemisah ribuan Indonesia (1.250.000,00) vs Internasional (1,250,000.00)
    const lastComma = str.lastIndexOf(',');
    const lastDot = str.lastIndexOf('.');

    if (lastComma > lastDot) {
      // Format ID: titik = ribuan, koma = desimal
      str = str.replace(/\./g, '').replace(',', '.');
    } else if (lastDot > lastComma && lastComma !== -1) {
      // Format US: koma = ribuan, titik = desimal
      str = str.replace(/,/g, '');
    } else if (lastDot !== -1) {
      // Hanya ada titik: cek apakah ribuan (misal 300.000) atau desimal (300.50)
      const parts = str.split('.');
      if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
        str = str.replace(/\./g, '');
      }
    } else if (lastComma !== -1) {
      const parts = str.split(',');
      if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
        str = str.replace(/,/g, '');
      } else {
        str = str.replace(',', '.');
      }
    }

    str = str.replace(/[^0-9.-]/g, '');
    const num = parseFloat(str);
    return isNaN(num) ? 0 : Math.round(num);
  }

  /**
   * Membaca angka Total Invoice / Grand Total / Subtotal di form Purchase Invoice ESB secara presisi.
   * PENTING:
   * - TIDAK memakai .closest('.row') karena di Bootstrap .row membungkus seluruh form sehingga
   *   tidak sengaja mengambil angka "1" (Kurs/Exchange Rate = 1, nomor urut = 1, atau hidden flag = 1)!
   * - Mengabaikan field kurs/rate, qty, ppn%, discount%, dan angka kecil non-rupiah (<= 20) saat target DB ribuan.
   */
  function readEsbFormTotals(minPlausibleAmount = 25) {
    const EXCLUDE_ATTR_PATTERN = /exchange|kurs|rate|qty|quantity|disc|ppn|percent|taxrate|status|type|page|limit|id$/i;

    const specificSelectors = [
      '#trpurchaseinvoiceheadform-grandtotal-disp',
      '#trpurchaseinvoiceheadform-grandtotal',
      '#trpurchaseinvoiceheadform-total-disp',
      '#trpurchaseinvoiceheadform-total',
      '#trpurchaseinvoiceheadform-invoicetotal-disp',
      '#trpurchaseinvoiceheadform-invoicetotal',
      '#trpurchaseinvoiceheadform-nettotal-disp',
      '#trpurchaseinvoiceheadform-nettotal',
      '#trpurchaseinvoiceheadform-subtotal-disp',
      '#trpurchaseinvoiceheadform-subtotal',
      '#trpurchaseinvoiceheadform-dpp-disp',
      '#trpurchaseinvoiceheadform-dpp',
      '#grandTotalHead',
      '#totalHead',
      '#subTotalHead',
      '#invoiceTotal'
    ];

    const values = [];
    const addVal = (raw) => {
      const parsed = parsePriceNumber(raw);
      if (parsed >= minPlausibleAmount && !values.includes(parsed)) {
        values.push(parsed);
      }
    };

    // 1. Cek selector ID spesifik Purchase Invoice Head
    for (const sel of specificSelectors) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        const raw = el.value !== undefined && el.value !== '' ? el.value : el.textContent;
        addVal(raw);
      }
    }

    // 2. Cek input form terlihat yang namanya memang mengandung total/subtotal/grandtotal/amount
    const candidateInputs = document.querySelectorAll(
      'input[name*="grandTotal" i], input[name*="invoiceTotal" i], input[name*="subTotal" i], input[name*="[total]" i], input[id*="grandtotal" i], input[id*="subtotal" i], input[id*="invoicetotal" i]'
    );
    for (const inp of candidateInputs) {
      const ident = `${inp.id || ''} ${inp.name || ''}`;
      if (EXCLUDE_ATTR_PATTERN.test(ident)) continue;
      // Hanya ambil input yang terlihat atau pasangan hidden dari Krajee (-disp)
      if (inp.type === 'hidden' && !document.getElementById(`${inp.id}-disp`)) continue;
      addVal(inp.value);
    }

    // 3. Cek berdasarkan <label> yang teksnya persis "Grand Total" / "Total" / "Sub Total" / "Total Invoice"
    //    HANYA lewat atribut [for] atau .closest('.form-group') (DILARANG .closest('.row')!)
    const formLabels = document.querySelectorAll('label');
    for (const lbl of formLabels) {
      if (!isVisible(lbl)) continue;
      const txt = (lbl.textContent || '').replace(/[:*]/g, '').trim();
      if (/^(?:grand\s*total|invoice\s*total|total\s*invoice|sub\s*total|subtotal|total\s*amount|total)$/i.test(txt)) {
        const forId = lbl.getAttribute('for');
        if (forId) {
          const targetInput = document.getElementById(`${forId}-disp`) || document.getElementById(forId);
          if (targetInput) {
            addVal(targetInput.value !== undefined && targetInput.value !== '' ? targetInput.value : targetInput.textContent);
            continue;
          }
        }
        const fg = lbl.closest('.form-group');
        if (fg) {
          const fgInputs = fg.querySelectorAll('input:not([type="hidden"]), .form-control-static');
          for (const inp of fgInputs) {
            const ident = `${inp.id || ''} ${inp.name || ''}`;
            if (EXCLUDE_ATTR_PATTERN.test(ident)) continue;
            addVal(inp.value !== undefined && inp.value !== '' ? inp.value : inp.textContent);
          }
        }
      }
    }

    // 4. Cek baris summary tabel (<td> / <th> di luar thead) -> ambil HANYA sel saudara di sebelahnya (nextElementSibling)
    const summaryCells = document.querySelectorAll('tbody td, tbody th, tfoot td, tfoot th');
    for (const cell of summaryCells) {
      if (!isVisible(cell)) continue;
      const txt = (cell.textContent || '').replace(/[:*]/g, '').trim();
      if (/^(?:grand\s*total|invoice\s*total|total\s*invoice|sub\s*total|subtotal|total)$/i.test(txt)) {
        const nextCell = cell.nextElementSibling;
        if (nextCell) {
          const innerInput = nextCell.querySelector('input:not([type="hidden"])');
          const raw = innerInput ? innerInput.value : nextCell.textContent;
          addVal(raw);
        }
      }
    }

    // 5. Fallback: cek input readonly berformat uang di area tabel detail / tfoot (bukan di modal yang tertutup)
    if (values.length === 0) {
      const detailInputs = document.querySelectorAll('table tfoot input, table tbody input[readonly]');
      for (const inp of detailInputs) {
        if (!isVisible(inp)) continue;
        const ident = `${inp.id || ''} ${inp.name || ''}`;
        if (EXCLUDE_ATTR_PATTERN.test(ident)) continue;
        addVal(inp.value);
      }
    }

    return values;
  }

  /**
   * KHUSUS MODE INJEKSI ONGKIR (100% Terisolasi dari Mode Normal):
   * 1. Membaca Invoice Total saat ini di ESB setelah GR masuk
   * 2. Menghitung selisih: ongkirDiff = Nilai DB Ext - Invoice Total ESB
   * 3. Pilih Select2 Account Biaya (joinPurchaseInvoiceCosts[Input][coaNo]), cari "ongkir" lalu Enter
   * 4. Pindah ke input Amount (TrPurchaseInvoiceHeadForm[joinPurchaseInvoiceCosts][Input][amount]) & isi ongkirDiff
   */
  async function readStableCurrentInvoiceTotal(timeoutMs = 4500) {
    const start = Date.now();
    let prevTop = 0;
    let stableHits = 0;

    while (Date.now() - start < timeoutMs) {
      checkAbort();
      const totals = readEsbFormTotals(25);
      if (totals.length > 0) {
        const currentTop = [...totals].sort((a, b) => b - a)[0];
        if (currentTop > 0 && currentTop === prevTop) {
          stableHits++;
          if (stableHits >= 2) return currentTop;
        } else {
          prevTop = currentTop;
          stableHits = 1;
        }
      }
      await sleep(300);
    }
    return prevTop;
  }

  async function executeAdditionalOngkirFlow(dbTargetNominal) {
    checkAbort();
    showInPageMacroBanner(`Mode Ongkir: Membaca Invoice Total awal ESB...`);

    const esbInitialTotal = await readStableCurrentInvoiceTotal(5000);
    if (!esbInitialTotal || esbInitialTotal <= 0) {
      return {
        success: false,
        reason: 'Mode Ongkir batal: Invoice Total awal di ESB belum muncul / masih Rp 0 setelah tarik GR.'
      };
    }

    const ongkirDiff = dbTargetNominal - esbInitialTotal;
    console.log(`[ESB Macro Ongkir] DB: ${dbTargetNominal}, ESB Awal: ${esbInitialTotal}, Selisih Ongkir: ${ongkirDiff}`);

    // Jika selisih sudah < Rp 100 tanpa ongkir, tidak perlu tambah ongkir
    if (Math.abs(ongkirDiff) < 100) {
      return {
        success: true,
        ongkirAdded: 0,
        message: 'Total sudah cocok tanpa selisih ongkir.'
      };
    }

    // Pengaman ketat: jika Invoice Total ESB justru sudah lebih besar dari DB, jangan isi ongkir minus!
    if (ongkirDiff <= 0) {
      return {
        success: false,
        reason: `Mode Ongkir ditolak: Invoice Total ESB (Rp ${esbInitialTotal.toLocaleString('id-ID')}) sudah lebih besar dari DB (Rp ${dbTargetNominal.toLocaleString('id-ID')}).`
      };
    }

    // STEP ONGKIR 1: Pilih / buka Select2 Account (- Select Account -)
    showInPageMacroBanner(`Mode Ongkir: Memilih akun "ongkir" (Rp ${ongkirDiff.toLocaleString('id-ID')})...`);
    const renderedCoa = document.querySelector(
      'span.select2-selection__rendered[id^="select2-TrPurchaseInvoiceHeadFormjoinPurchaseInvoiceCostsInputcoaNo"], span.select2-selection__rendered[id*="joinPurchaseInvoiceCostsInputcoaNo" i]'
    );
    const select2Box =
      (renderedCoa && renderedCoa.closest('span.select2-selection')) ||
      document.querySelector('span.select2-selection[aria-labelledby*="joinPurchaseInvoiceCostsInputcoaNo" i]');

    if (!select2Box && !renderedCoa) {
      return {
        success: false,
        reason: 'Dropdown Account Biaya (Select2 joinPurchaseInvoiceCosts coaNo) tidak ditemukan di form ESB.'
      };
    }

    if (select2Box) {
      try {
        select2Box.scrollIntoView({ behavior: 'instant', block: 'center' });
      } catch (e) {}
      select2Box.focus();
      select2Box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    }
    window.dispatchEvent(new CustomEvent('esb:open-cost-coa-select2'));
    await sleep(350);

    // STEP ONGKIR 2: Keluar dropdown search Select2 -> cari "ongkir" -> Enter
    let s2SearchInput = await waitForElement(
      '.select2-container--open input.select2-search__field, span.select2-search--dropdown input.select2-search__field',
      4500,
      120
    );

    if (!s2SearchInput && select2Box) {
      window.dispatchEvent(new CustomEvent('esb:open-cost-coa-select2'));
      await sleep(300);
      s2SearchInput = await waitForElement(
        '.select2-container--open input.select2-search__field, span.select2-search--dropdown input.select2-search__field',
        3500,
        120
      );
    }

    if (!s2SearchInput) {
      return {
        success: false,
        reason: 'Kolom pencarian dropdown Select2 Account Ongkir tidak terbuka.'
      };
    }

    setNativeInputValue(s2SearchInput, 'ongkir', false);
    await sleep(650);

    await waitForElement(() => {
      const opts = document.querySelectorAll('.select2-container--open .select2-results__option');
      for (const opt of opts) {
        const t = (opt.textContent || '').trim().toLowerCase();
        if (t && !t.includes('searching') && !t.includes('loading') && t.includes('ongkir')) {
          return opt;
        }
      }
      return null;
    }, 4000, 150);

    const enterKeyOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    s2SearchInput.dispatchEvent(new KeyboardEvent('keydown', enterKeyOpts));
    s2SearchInput.dispatchEvent(new KeyboardEvent('keyup', enterKeyOpts));
    await sleep(300);

    // Jika dropdown masih terbuka, klik langsung opsi yang mengandung kata "ongkir"
    const openOngkirOpt = Array.from(
      document.querySelectorAll('.select2-container--open .select2-results__option')
    ).find((li) => (li.textContent || '').toLowerCase().includes('ongkir'));
    if (openOngkirOpt && isVisible(openOngkirOpt)) {
      triggerClick(openOngkirOpt);
      await sleep(300);
    }

    const afterCoaText = (
      document.querySelector('span.select2-selection__rendered[id*="joinPurchaseInvoiceCostsInputcoaNo" i]')?.textContent || ''
    ).trim();
    if (!afterCoaText || /select\s*account/i.test(afterCoaText)) {
      return {
        success: false,
        reason: 'Akun "ongkir" tidak ditemukan / gagal terpilih pada dropdown Account Biaya ESB.'
      };
    }

    // STEP ONGKIR 3: Pindah ke field Amount (TrPurchaseInvoiceHeadForm[joinPurchaseInvoiceCosts][Input][amount]) & isi selisih!
    checkAbort();
    const costAmountInput =
      document.querySelector('input[name="TrPurchaseInvoiceHeadForm[joinPurchaseInvoiceCosts][Input][amount]"]') ||
      document.querySelector('input.purchaseInvoiceCostAmountInput');

    if (!costAmountInput) {
      return {
        success: false,
        reason: 'Field Amount Ongkir (purchaseInvoiceCostAmountInput) tidak ditemukan di form ESB.'
      };
    }

    showInPageMacroBanner(`Mode Ongkir: Mengisi nominal ongkir Rp ${ongkirDiff.toLocaleString('id-ID')}...`);
    setNativeInputValue(costAmountInput, String(ongkirDiff), true);
    window.dispatchEvent(
      new CustomEvent('esb:set-cost-decimal-amount', {
        detail: { amount: ongkirDiff, pressEnter: true }
      })
    );
    await sleep(650);

    // Jika baris Input Cost butuh klik tombol "+" / Add agar masuk ke daftar biaya & meng-update Invoice Total
    const totalsAfterInput = readEsbFormTotals(25);
    const matchedImmediately = totalsAfterInput.some((v) => Math.abs(v - dbTargetNominal) < 100);

    if (!matchedImmediately) {
      const costRow = costAmountInput.closest('tr, .row');
      if (costRow) {
        const addCostBtn =
          costRow.querySelector('button.add-cost, a.add-cost, #btnAddCost, button.btn-success, a.btn-success, button.btn-primary, a.btn-primary') ||
          Array.from(costRow.querySelectorAll('button, a')).find((el) =>
            !!el.querySelector('.glyphicon-plus, .fa-plus')
          );
        if (addCostBtn && isVisible(addCostBtn) && addCostBtn.id !== 'btnSave') {
          triggerClick(addCostBtn);
          await sleep(700);
        }
      }
    }

    return {
      success: true,
      ongkirAdded: ongkirDiff
    };
  }

  /**
   * Menunggu kalkulasi AJAX Total Invoice ESB selesai setelah GR ditarik ke form!
   * Tidak langsung berhenti di angka sementara: terus memantau hingga cocok dengan target DB
   * atau hingga nilai benar-benar stabil selesai dihitung (maksimal timeoutMs).
   */
  async function waitForMatchingOrStableFormTotals(targetTargets, isToleranceFn, timeoutMs = 6500) {
    const minPlausible = targetTargets.some((t) => t >= 500) ? 50 : 1;
    const start = Date.now();
    let lastTotals = [];

    while (Date.now() - start < timeoutMs) {
      checkAbort();
      const currentTotals = readEsbFormTotals(minPlausible);
      if (currentTotals.length > 0) {
        lastTotals = currentTotals;
        // Begitu salah satu nilai total di form sudah cocok dengan nilai DB, langsung kembalikan!
        const matched = currentTotals.find((esbNum) =>
          targetTargets.some((dbNum) => isToleranceFn(esbNum, dbNum))
        );
        if (matched !== undefined) {
          return { matchedValue: matched, totals: currentTotals };
        }
      }
      await sleep(280);
    }

    return { matchedValue: null, totals: lastTotals };
  }

  /**
   * Membaca notifikasi sukses di halaman awal (/purchase-invoice/index) setelah klik #btnSave:
   * Contoh HTML:
   * <div id="w2-success" class="alert-success alert fade in">
   *   <button type="button" class="close" data-dismiss="alert" aria-hidden="true">×</button>
   *   <i class="icon fa fa-check"></i>Successfully save Purchase Invoice #VI202611130096
   * </div>
   */
  /**
   * Menangani popup Bootbox konfirmasi difference ESB (baik di Inject Biasa maupun Mode Ongkir):
   * <button data-bb-handler="confirm" type="button" class="btn btn-danger">Yes</button>
   *
   * Pengaman ketat:
   * - Sebelum menekan "Yes", pastikan ulang selisih Total Invoice ESB vs DB <= Rp 100!
   * - Jika selisih > Rp 100 (di atas 100 rupiah), JANGAN tekan Yes -> tekan Cancel/No & gagalkan!
   */
  let lastVerifiedDiffOk = false;

  function clickBootboxConfirmIfPresent() {
    const confirmBtns = document.querySelectorAll('button[data-bb-handler="confirm"]');
    for (const btn of confirmBtns) {
      if (!isVisible(btn) || btn.dataset.esbBbHandled === '1') continue;
      btn.dataset.esbBbHandled = '1';

      if (!lastVerifiedDiffOk) {
        // Pengaman: jika selisih > Rp 100, batalkan popup (klik Cancel/No) agar tidak ke-Save!
        const modal = btn.closest('.modal, .bootbox');
        const cancelBtn = modal && modal.querySelector('button[data-bb-handler="cancel"], button.bootbox-close-button');
        if (cancelBtn) triggerClick(cancelBtn);
        console.log('[ESB Macro] Popup difference DIBATALKAN karena selisih > Rp 100!');
        return false;
      }

      console.log('[ESB Macro] Popup difference terdeteksi (selisih <= Rp 100) -> menekan tombol Yes');
      triggerClick(btn);
      return true;
    }
    return false;
  }

  async function readSaveNotification() {
    // Tunggu sebentar jika alert flash Yii2 sedang dirender
    const start = Date.now();
    while (Date.now() - start < 3500) {
      // Jika masih di halaman Create karena tertahan popup konfirmasi difference "Yes", klik otomatis!
      if (clickBootboxConfirmIfPresent()) {
        return {
          found: false,
          confirmedDifferencePopup: true
        };
      }

      const successAlerts = document.querySelectorAll(
        '#w2-success, div[id$="-success"].alert-success, .alert-success.alert, .alert-success'
      );
      for (const alertEl of successAlerts) {
        const text = (alertEl.textContent || '').replace(/\s+/g, ' ').trim();
        // Ekstrak kode #VI... atau nomor invoice setelah tanda #
        const viMatch =
          text.match(/#(VI[A-Z0-9\-_]+)/i) ||
          text.match(/Purchase\s+Invoice\s+#?([A-Z0-9\-_]{5,})/i) ||
          text.match(/#([A-Z]{2,4}\d{6,}[A-Z0-9\-_]*)/i);

        if (viMatch) {
          return {
            found: true,
            invoiceId: viMatch[1].toUpperCase(),
            rawMessage: text
          };
        }
        if (/successfully\s+save/i.test(text)) {
          return {
            found: true,
            invoiceId: '',
            rawMessage: text
          };
        }
      }

      // Cek apakah justru muncul pesan error validasi di halaman form
      const errorAlert = document.querySelector('.alert-danger, .error-summary ul li');
      if (errorAlert && isVisible(errorAlert)) {
        const errTxt = (errorAlert.textContent || '').replace(/×/g, '').trim();
        if (errTxt) {
          return {
            found: false,
            hasError: true,
            errorMessage: errTxt.slice(0, 180)
          };
        }
      }

      await new Promise((r) => setTimeout(r, 250));
    }

    return {
      found: false,
      currentUrl: window.location.href
    };
  }

  // ==========================================
  // CORE PURCHASE INVOICE MACRO ENGINE (MULTI-PAGE SAFE)
  // ==========================================

  /**
   * TAHAP 1: Dipanggil dari Side Panel saat berada di /purchase-invoice/index (atau sudah di /create).
   * PENTING: Segera membalas sendResponse SEBELUM halaman berpindah URL agar koneksi message channel Chrome
   * tidak putus ("The message port closed before a response was received") ketika klik <a href="/purchase-invoice/create">!
   */
  async function prepareCreatePage() {
    const currentUrl = window.location.href.split('?')[0].replace(/\/+$/, '');
    const supplierHeadInput = document.querySelector('#supplierNameHead');

    // Jika sudah berada di dalam form Create dan #supplierNameHead sudah siap di layar
    if (supplierHeadInput && isVisible(supplierHeadInput)) {
      return { success: true, status: 'ALREADY_ON_FORM' };
    }

    const isOnIndexPage =
      window.location.href.includes('erp.esb.co.id/purchase-invoice/index') ||
      window.location.pathname.endsWith('/purchase-invoice/index');
    const isOnCreateUrl = window.location.pathname.includes('/purchase-invoice/create');

    if (isOnCreateUrl) {
      // Sedang di URL /create tapi elemen belum selesai render
      return { success: true, status: 'WAIT_FOR_FORM' };
    }

    if (!isOnIndexPage) {
      return {
        success: false,
        reason: `Harus berada di halaman https://erp.esb.co.id/purchase-invoice/index (Saat ini: ${currentUrl}).`
      };
    }

    const btnCreate = document.querySelector(
      '#btn-toolbar-create, a[href*="/purchase-invoice/create"], a.open-modal-btn[href*="create"]'
    );
    if (!btnCreate) {
      return {
        success: false,
        reason: 'Tombol Create (#btn-toolbar-create) tidak ditemukan di halaman Purchase Invoice Index.'
      };
    }

    // Jadwalkan klik tombol Create 60ms setelah sendResponse terkirim ke Side Panel,
    // sehingga jika klik memicu full-page navigation ke /purchase-invoice/create, channel pesan sudah selesai dengan bersih!
    setTimeout(() => {
      triggerClick(btnCreate);
    }, 60);

    return { success: true, status: 'CLICKED_CREATE' };
  }

  /**
   * Backward-compatible wrapper jika dipanggil dalam 1 halaman (modal mode)
   */
  async function executeMacroStep(item, shortcutsList = [], options = {}) {
    let supplierHeadInput = document.querySelector('#supplierNameHead');
    if (!supplierHeadInput || !isVisible(supplierHeadInput)) {
      const prep = await prepareCreatePage();
      if (!prep.success) return prep;
      supplierHeadInput = await waitForElement('#supplierNameHead', 10000);
      if (!supplierHeadInput) {
        return { success: false, reason: 'Form Create (#supplierNameHead) tidak muncul.' };
      }
    }
    return fillPurchaseInvoiceForm(item, shortcutsList, options);
  }

  /**
   * TAHAP 2: Mengisi form Purchase Invoice setelah #supplierNameHead tersedia di halaman
   */
  async function fillPurchaseInvoiceForm(item, shortcutsList = [], options = {}) {
    const autoSave = options.autoSave !== false;
    lastVerifiedDiffOk = false;

    showInPageMacroBanner(`Memproses #${item.no || ''} - ${item.supplier}...`);
    checkAbort();

    // Tunggu #supplierNameHead benar-benar siap di DOM halaman /create atau modal
    const supplierHeadInput = await waitForElement('#supplierNameHead', 12000);
    if (!supplierHeadInput) {
      return {
        success: false,
        reason: 'Input Supplier (#supplierNameHead) belum siap di halaman form Create.'
      };
    }
    await sleep(300);

    const mainFormModal = supplierHeadInput.closest('.modal');

    const grTarget = (item.goodReceive || '').trim();
    if (!grTarget) {
      return {
        success: false,
        permanentFailure: true,
        reason: 'Data contekan tidak memiliki Nomor Good Receive (GR).'
      };
    }

    // Helper pengisian Tanggal Invoice (#trpurchaseinvoiceheadform-purchaseinvoicedate-disp)
    const applyInvoiceDate = async () => {
      checkAbort();
      const dateDispInput = document.querySelector('#trpurchaseinvoiceheadform-purchaseinvoicedate-disp');
      if (dateDispInput && item.date) {
        const formattedDate = formatToEsbDate(item.date);
        if (formattedDate) {
          setNativeInputValue(dateDispInput, formattedDate.disp, false);
          dateDispInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', keyCode: 9, bubbles: true }));
          dateDispInput.dispatchEvent(new Event('blur', { bubbles: true }));

          const hiddenSourceId = dateDispInput.getAttribute('data-datepicker-source');
          const hiddenDateInput =
            document.querySelector('#trpurchaseinvoiceheadform-purchaseinvoicedate') ||
            (hiddenSourceId ? document.getElementById(hiddenSourceId.replace(/-kvdate$/, '')) : null);
          if (hiddenDateInput && hiddenDateInput !== dateDispInput) {
            hiddenDateInput.value = formattedDate.iso;
            hiddenDateInput.dispatchEvent(new Event('change', { bubbles: true }));
          }

          const openDatepicker = document.querySelector('.datepicker-dropdown');
          if (openDatepicker && isVisible(openDatepicker)) {
            document.body.click();
          }
        }
      }
      await sleep(300);
    };

    // Helper mengetik keyword pencarian di dalam modal Supplier yang SUDAH terbuka (tanpa tutup-buka modal ulang!)
    const filterInsideSupplierModal = async (suppModal, keyword) => {
      if (!suppModal || !isVisible(suppModal)) return false;
      const searchInput = Array.from(
        suppModal.querySelectorAll(
          'input[name*="supplierName" i]:not(#supplierNameHead), input[name*="supplier" i]:not(#supplierNameHead), input[placeholder*="Search" i], input[placeholder*="Cari" i], input[placeholder*="Supplier" i], .filters input[type="text"], input[type="search"], input[type="text"]:not([readonly])'
        )
      ).find((el) => isVisible(el));

      if (searchInput && keyword !== undefined) {
        setNativeInputValue(searchInput, keyword, true);
        await sleep(550);
        const pjaxStart = Date.now();
        while (suppModal.querySelector('.grid-view-loading, .kv-grid-loading') && Date.now() - pjaxStart < 4000) {
          checkAbort();
          await sleep(180);
        }
        await sleep(250);
      }
      return true;
    };

    // Helper membuka popup Supplier (jika belum terbuka) lalu memfilter keyword
    const openAndSearchSupplierModal = async (keyword, existingModal = null) => {
      if (existingModal && isVisible(existingModal) && !existingModal.querySelector('#trpurchaseinvoiceheadform-goodsreceiptnum')) {
        await filterInsideSupplierModal(existingModal, keyword);
        return existingModal;
      }

      const suppInputEl = document.querySelector('#supplierNameHead');
      triggerClick(suppInputEl);
      await sleep(450);

      const suppModal = await waitForElement(() => {
        const candidates = Array.from(
          document.querySelectorAll('.modal.in, .modal.show, .modal[style*="display: block"], [role="dialog"]')
        ).filter(
          (m) =>
            m !== mainFormModal &&
            isVisible(m) &&
            !m.querySelector('#trpurchaseinvoiceheadform-goodsreceiptnum')
        );
        if (candidates.length > 0) return candidates[candidates.length - 1];
        return null;
      }, 8000);

      if (!suppModal) return null;

      await waitForElement(() => suppModal.querySelector('table'), 4000, 150);
      if (keyword) {
        await filterInsideSupplierModal(suppModal, keyword);
      }
      return suppModal;
    };

    // Helper mencoba cari Nomor GR di #refNumsHead -> #trpurchaseinvoiceheadform-goodsreceiptnum
    const tryFindGrInReferenceModal = async () => {
      checkAbort();
      const refNumsInput = document.querySelector('#refNumsHead');
      if (!refNumsInput) {
        return { error: 'Field Transaction Reference (#refNumsHead) tidak ditemukan.' };
      }

      triggerClick(refNumsInput);
      await sleep(500);

      const grInput = await waitForElement(
        '#trpurchaseinvoiceheadform-goodsreceiptnum, input[name="TrPurchaseInvoiceHeadForm[goodsReceiptNum]"]',
        8000
      );

      if (!grInput) {
        return { error: 'Popup Transaction Reference (#trpurchaseinvoiceheadform-goodsreceiptnum) tidak muncul.' };
      }

      const refModal = grInput.closest('.modal') || getTopmostModal(mainFormModal);

      // Helper scan baris GR di dalam refModal
      const scanMatchingGrRow = () => {
        if (!refModal) return null;
        const grRows = Array.from(refModal.querySelectorAll('table tbody tr, .kv-grid-table tbody tr'));
        for (const row of grRows) {
          if (!isVisible(row)) continue;
          const txt = (row.textContent || '').trim();
          if (txt.toUpperCase().includes(grTarget.toUpperCase())) {
            const nums = [];
            row.querySelectorAll('td').forEach((td) => {
              const cellText = (td.textContent || '').trim();
              if (!cellText.toUpperCase().includes(grTarget.toUpperCase())) {
                const num = parsePriceNumber(cellText);
                if (num >= 100 && !nums.includes(num)) nums.push(num);
              }
            });
            return { row, nums };
          }
        }
        return null;
      };

      // 1. Cek cepat: apakah No GR sudah langsung tampil di tabel modal tanpa perlu search?
      let hit = scanMatchingGrRow();
      if (hit) {
        return { foundRow: hit.row, refModal, rowNominalValues: hit.nums };
      }

      // 2. Ketik nomor GR ke #trpurchaseinvoiceheadform-goodsreceiptnum + trigger Enter via jQuery Yii2
      setNativeInputValue(grInput, grTarget, true);

      // PENTING: JANGAN klik button[type="submit"] sembarangan di refModal karena bisa mengenai tombol Save/Select modal!
      // Hanya klik jika benar-benar tombol ikon/teks Search khusus.
      if (refModal) {
        const explicitSearchBtn =
          refModal.querySelector('#btn-search-gr, button.btn-search, a.btn-search') ||
          Array.from(refModal.querySelectorAll('button, a.btn')).find((b) => {
            if (!isVisible(b)) return false;
            const t = (b.textContent || '').trim().toLowerCase();
            const hasSearchIcon = !!b.querySelector('.glyphicon-search, .fa-search');
            return t === 'search' || t === 'cari' || (hasSearchIcon && t.length <= 10);
          });
        if (explicitSearchBtn) {
          triggerClick(explicitSearchBtn);
        }
      }

      await sleep(600);
      // Tunggu indikator loading tabel GR selesai
      if (refModal) {
        const loadStart = Date.now();
        while (refModal.querySelector('.grid-view-loading, .kv-grid-loading') && Date.now() - loadStart < 4500) {
          checkAbort();
          await sleep(200);
        }
      }

      // Polling hingga 3.5 detik sampai baris GR muncul di DOM
      const pollStart = Date.now();
      while (Date.now() - pollStart < 3500) {
        checkAbort();
        hit = scanMatchingGrRow();
        if (hit) {
          return { foundRow: hit.row, refModal, rowNominalValues: hit.nums };
        }
        // Jika tabel sudah eksplisit menampilkan "No results found / Tidak ada data", tidak perlu tunggu lama
        const emptyRow = refModal && refModal.querySelector('table tbody .empty, table tbody td[colspan]');
        if (emptyRow && Date.now() - pollStart > 900) {
          const emptyTxt = (emptyRow.textContent || '').toLowerCase();
          if (/no\s*results|tidak\s*ada|not\s*found|kosong/.test(emptyTxt)) {
            break;
          }
        }
        await sleep(220);
      }

      return {
        foundRow: null,
        refModal,
        rowNominalValues: []
      };
    };

    // ----------------------------------------------------
    // STEP 2, 3 & 4 TERPADU:
    // Cari Supplier pakai NAMA AWAL (misal "EFRATA" dari "EFRATA MINERAL" agar ketemu "EFRATA JOGJA").
    // Karena di ESB "kalau salah supplier maka No GR tidak keluar", jika ada beberapa supplier
    // dengan nama awal yang sama, coba satu per satu (maks 5 kandidat teratas) sampai No GR keluar!
    // ----------------------------------------------------
    const searchKeywords = buildSupplierSearchKeywords(item.supplier, item.outlet);
    console.log('[ESB Macro] Urutan pencarian supplier (Nama Asli -> Rumus Khusus + Wilayah Outlet):', searchKeywords);

    const triedSignatures = new Set();
    const triedSupplierNames = [];
    // Maksimal 4 percobaan pilih supplier -> cek GR (pencarian yang 0 hasil di modal tidak memakan kuota percobaan GR!)
    const MAX_SUPPLIER_ATTEMPTS = 4;
    let totalAttempts = 0;

    let matchedGrRow = null;
    let refModal = null;
    let rowNominalValues = [];
    let openSupplierModalRef = null;

    for (const keyword of searchKeywords) {
      if (matchedGrRow || totalAttempts >= MAX_SUPPLIER_ATTEMPTS) break;
      checkAbort();

      showInPageMacroBanner(`Cari Supplier: "${keyword}"...`);
      let supplierModal = await openAndSearchSupplierModal(keyword, openSupplierModalRef);
      if (!supplierModal) {
        return {
          success: false,
          reason: 'Popup pencarian Supplier tidak muncul saat #supplierNameHead diklik.'
        };
      }
      openSupplierModalRef = supplierModal;

      const initialRows = Array.from(supplierModal.querySelectorAll('table tbody tr, .kv-grid-table tbody tr'));
      const ranked = rankSupplierRows(initialRows, item.supplier, item.outlet, keyword);

      // Ambil kandidat yang belum pernah dicoba
      const untriedQueue = [];
      for (const cand of ranked) {
        if (!triedSignatures.has(cand.signature)) {
          untriedQueue.push(cand.signature);
        }
      }

      if (untriedQueue.length === 0) {
        // JANGAN tutup modal supplier! Langsung ganti keyword di kotak search modal yang sedang terbuka ke Rumus Pembenaran berikutnya!
        continue;
      }

      for (let cIdx = 0; cIdx < untriedQueue.length; cIdx++) {
        if (totalAttempts >= MAX_SUPPLIER_ATTEMPTS) break;
        checkAbort();

        const targetSignature = untriedQueue[cIdx];
        triedSignatures.add(targetSignature);
        totalAttempts++;

        // Jika percobaan ke-2 dst pada keyword yang sama, buka kembali modal supplier & filter ulang
        if (cIdx > 0 || !isVisible(supplierModal)) {
          supplierModal = await openAndSearchSupplierModal(keyword, null);
          if (!supplierModal) break;
        }
        openSupplierModalRef = null; // Setelah baris diklik, modal supplier akan tertutup otomatis

        const currentRows = Array.from(supplierModal.querySelectorAll('table tbody tr, .kv-grid-table tbody tr'));
        const targetRowObj = currentRows.find(
          (r) => isVisible(r) && (r.textContent || '').replace(/\s+/g, ' ').trim() === targetSignature
        );

        if (!targetRowObj) {
          await closeModalSafely(supplierModal !== mainFormModal ? supplierModal : null);
          continue;
        }

        // Pilih baris supplier kandidat ini
        selectRowAction(supplierModal, targetRowObj);
        await sleep(450);

        if (isVisible(supplierModal) && supplierModal !== mainFormModal) {
          const confirmBtn =
            supplierModal.querySelector('button.btn-select, button.btn-choose, .modal-footer button.btn-primary, .modal-footer button.btn-success') ||
            findButtonByText(supplierModal, ['select', 'pilih', 'choose', 'ok']);
          if (confirmBtn && isVisible(confirmBtn)) {
            triggerClick(confirmBtn);
            await sleep(450);
          }
        }

        const selectedSuppName = (document.querySelector('#supplierNameHead')?.value || targetSignature).trim();
        triedSupplierNames.push(selectedSuppName);
        console.log(`[ESB Macro] Percobaan Supplier #${totalAttempts}: "${selectedSuppName}" -> Cek GR ${grTarget}`);

        // Isi Tanggal Invoice (#trpurchaseinvoiceheadform-purchaseinvoicedate-disp)
        showInPageMacroBanner(`Set Tanggal & Cek GR ${grTarget} pada "${selectedSuppName}"...`);
        await applyInvoiceDate();

        // Buka #refNumsHead dan cek apakah No GR keluar untuk supplier ini!
        const grCheck = await tryFindGrInReferenceModal();
        if (grCheck.error) {
          return { success: false, reason: grCheck.error };
        }

        if (grCheck.foundRow) {
          // JACKPOT! No GR keluar -> berarti 100% Supplier ini BENAR!
          matchedGrRow = grCheck.foundRow;
          refModal = grCheck.refModal;
          rowNominalValues = grCheck.rowNominalValues;
          console.log(`[ESB Macro] ✓ No GR ${grTarget} DITEMUKAN pada Supplier "${selectedSuppName}"!`);
          break;
        }

        // Jika No GR TIDAK keluar di supplier ini, tutup modal Reference lalu coba kandidat supplier berikutnya!
        // Gunakan console.log (BUKAN console.warn) agar Chrome Extensions tidak menandainya sebagai Extension Error!
        console.log(`[ESB Macro] Info: No GR ${grTarget} belum ada di "${selectedSuppName}", lanjut cek kandidat supplier berikutnya...`);
        await closeModalSafely(grCheck.refModal !== mainFormModal ? grCheck.refModal : null);
      }
    }

    // Jika loop selesai tapi modal supplier terakhir masih terbuka (karena semua keyword 0 hasil), tutup rapi
    if (!matchedGrRow && openSupplierModalRef && isVisible(openSupplierModalRef) && openSupplierModalRef !== mainFormModal) {
      await closeModalSafely(openSupplierModalRef);
    }

    if (!matchedGrRow) {
      if (triedSupplierNames.length === 0) {
        return {
          success: false,
          permanentFailure: true,
          reason: `Tidak ada supplier berawalan "${searchKeywords[0] || item.supplier}" di database ESB (GR: ${grTarget}).`
        };
      }
      return {
        success: false,
        permanentFailure: true,
        reason: `No GR "${grTarget}" tidak ditemukan setelah mengecek ${triedSupplierNames.length} kandidat supplier (${triedSupplierNames.join(' / ')}).`
      };
    }

    // ----------------------------------------------------
    // STEP 5: Pilih GR -> Cek Total Invoice (Selisih <= Rp 100 ACC, di atas Rp 100 GAGAL!)
    // ----------------------------------------------------
    const dbAfterTax = parsePriceNumber(item.amountAfterTax);
    const dbBeforeTax = parsePriceNumber(item.amountBeforeTax);
    // Gunakan nominal utama akhir dari DB (After Tax jika ada, jika tidak Before Tax)
    const primaryDbNominal = dbAfterTax > 0 ? dbAfterTax : dbBeforeTax;
    const targetTargets = primaryDbNominal > 0 ? [primaryDbNominal] : [];

    // Rumus tegas: selisih maksimal Rp 100 (<= 100) ACC; di atas Rp 100 (> 100) GAGAL!
    const isNominalWithinTolerance = (esbVal, dbVal) => {
      if (!esbVal || !dbVal) return false;
      return Math.abs(esbVal - dbVal) <= 100;
    };

    // Pilih baris GR di modal lalu klik tombol Select / Add di modal Reference
    const checkboxOrAction = matchedGrRow.querySelector('input[type="checkbox"], input[type="radio"], a.select-row, button.select-row');
    if (checkboxOrAction) {
      if ((checkboxOrAction.type === 'checkbox' || checkboxOrAction.type === 'radio') && !checkboxOrAction.checked) {
        triggerClick(checkboxOrAction);
      } else if (checkboxOrAction.type !== 'checkbox' && checkboxOrAction.type !== 'radio') {
        triggerClick(checkboxOrAction);
      }
    } else {
      triggerClick(matchedGrRow);
    }
    await sleep(350);

    if (refModal && isVisible(refModal) && refModal !== mainFormModal) {
      const btnConfirmRef =
        refModal.querySelector(
          '#btn-select-ref, #btn-add-ref, .modal-footer button.btn-primary, .modal-footer button.btn-success, button.btn-select, button.btn-choose'
        ) || findButtonByText(refModal, ['select', 'pilih', 'apply', 'save', 'ok', 'tambah', 'add']);
      if (btnConfirmRef && isVisible(btnConfirmRef)) {
        triggerClick(btnConfirmRef);
      }
    }

    // Tunggu modal Reference tertutup & item GR masuk ke form utama
    const waitCloseStart = Date.now();
    while (refModal && refModal !== mainFormModal && isVisible(refModal) && Date.now() - waitCloseStart < 3500) {
      checkAbort();
      await sleep(200);
    }
    await sleep(500);

    // ----------------------------------------------------
    // OPSIONAL KHUSUS MODE ONGKIR (HANYA JALAN JIKA options.ongkirMode === true!)
    // Jika Mode Ongkir tidak dicentang, blok ini DILEWATI 100% tanpa menyentuh alur normal!
    // ----------------------------------------------------
    if (options.ongkirMode === true) {
      const dbPrimaryNominal = dbAfterTax || dbBeforeTax;
      if (!dbPrimaryNominal || dbPrimaryNominal <= 0) {
        suppressUnloadDialog();
        return {
          success: false,
          permanentFailure: true,
          reason: 'Mode Ongkir batal: Nominal DB pada contekan kosong / 0.'
        };
      }

      const ongkirStep = await executeAdditionalOngkirFlow(dbPrimaryNominal);
      if (!ongkirStep.success) {
        suppressUnloadDialog();
        return {
          success: false,
          permanentFailure: true,
          reason: ongkirStep.reason
        };
      }
    }

    // Verifikasi Total Invoice di form (selisih <= Rp 100 ACC; jika di atas Rp 100 (> 100) WAJIB GAGAL & JANGAN DI-SAVE!)
    if (targetTargets.length > 0) {
      showInPageMacroBanner(`Cek Total Invoice (maks selisih Rp 100)...`);
      const { matchedValue, totals: formTotals } = await waitForMatchingOrStableFormTotals(
        targetTargets,
        isNominalWithinTolerance,
        6000
      );
      const dbShown = primaryDbNominal;

      // Pastikan Grand Total utama di form (angka terbesar) selisihnya <= Rp 100 terhadap DB
      const esbGrandTotal = formTotals.length > 0 ? [...formTotals].sort((a, b) => b - a)[0] : 0;
      const grandTotalOk = esbGrandTotal > 0 && isNominalWithinTolerance(esbGrandTotal, dbShown);

      if (!grandTotalOk && matchedValue === null) {
        const rowMatched =
          formTotals.length === 0 &&
          rowNominalValues.some((esbNum) => isNominalWithinTolerance(esbNum, dbShown));

        if (!rowMatched) {
          lastVerifiedDiffOk = false;
          suppressUnloadDialog();
          const diffAmount = esbGrandTotal > 0 ? Math.abs(esbGrandTotal - dbShown) : 0;
          return {
            success: false,
            permanentFailure: true,
            reason: esbGrandTotal > 0
              ? `Selisih Rp ${diffAmount.toLocaleString('id-ID')} (> Rp 100)! ESB: Rp ${esbGrandTotal.toLocaleString('id-ID')} vs DB: Rp ${dbShown.toLocaleString('id-ID')}. Tidak di-Save!`
              : `Total Invoice belum muncul di ESB (Target DB: Rp ${dbShown.toLocaleString('id-ID')}). Tidak di-Save!`
          };
        }
      } else if (esbGrandTotal > 0 && !grandTotalOk) {
        // Jika di form ada angka subtotal yang kebetulan mirip tapi Grand Total akhirnya selisih > Rp 100 -> tetap GAGALKAN!
        lastVerifiedDiffOk = false;
        suppressUnloadDialog();
        const diffAmount = Math.abs(esbGrandTotal - dbShown);
        return {
          success: false,
          permanentFailure: true,
          reason: `Selisih Rp ${diffAmount.toLocaleString('id-ID')} (> Rp 100)! ESB: Rp ${esbGrandTotal.toLocaleString('id-ID')} vs DB: Rp ${dbShown.toLocaleString('id-ID')}. Tidak di-Save!`
        };
      }
    }

    // Lolos verifikasi ketat (selisih <= Rp 100): izinkan klik "Yes" jika muncul popup konfirmasi difference Bootbox!
    lastVerifiedDiffOk = true;

    // ----------------------------------------------------
    // STEP 6: Tekan tombol Save (#btnSave) MURNI 1x KLIK SAJA (Anti Double-Submit!)
    // ----------------------------------------------------
    checkAbort();
    suppressUnloadDialog();
    const displayNominal = dbAfterTax || dbBeforeTax;

    if (autoSave) {
      showInPageMacroBanner(`Nominal cocok! Menekan tombol #btnSave (${grTarget})...`);
      const saveContainer = mainFormModal || document;
      const btnSave =
        document.getElementById('btnSave') ||
        saveContainer.querySelector('button#btnSave, #btn-save, button[type="submit"].btn-primary, button[type="submit"].btn-success') ||
        findButtonByText(saveContainer, ['save', 'simpan']);

      if (!btnSave || btnSave.disabled) {
        return {
          success: false,
          reason: 'Tombol Save (#btnSave) tidak ditemukan atau masih disabled di form ESB.'
        };
      }

      // Guard keras anti double-click pada tombol #btnSave yang sama
      if (btnSave.dataset.esbSaveClicked !== '1') {
        btnSave.dataset.esbSaveClicked = '1';
        setTimeout(() => {
          triggerClick(btnSave);

          // Pantau kemunculan popup difference Bootbox (<button data-bb-handler="confirm" class="btn btn-danger">Yes</button>)
          // HANYA mengklik tombol Yes popup 1x jika muncul (TIDAK menyentuh #btnSave lagi!)
          let checks = 0;
          const bbTimer = setInterval(() => {
            checks++;
            if (clickBootboxConfirmIfPresent() || checks >= 22) {
              clearInterval(bbTimer);
            }
          }, 180);
        }, 80);
      }
    }

    return {
      success: true,
      willNavigateOnSave: autoSave,
      goodReceive: grTarget,
      nominal: displayNominal,
      message: autoSave
        ? `Berhasil disimpan (${grTarget} • Rp ${displayNominal.toLocaleString('id-ID')})`
        : `Form siap & nominal cocok (${grTarget} • Rp ${displayNominal.toLocaleString('id-ID')})`
    };
  }
})();
