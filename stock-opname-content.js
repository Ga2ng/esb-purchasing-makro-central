/**
 * ESB Shortcut Manager - Stock Opname Injector Engine (Dedicated Module)
 * Terpisah 100% dari logika Purchase Invoice (content.js).
 *
 * Target URL : https://erp.esb.co.id/stock-opname/create
 * Alur Kerja :
 * 1. Klik #productNameInput -> Buka modal Browse Product
 * 2. Klik tombol Show All Unit (.btnShowAllProduct) agar seluruh satuan produk tampil
 * 3. Cari nama produk di input[name="MsProductDetailForm[productName]"]
 * 4. Cocokkan nama produk + cari satuan yang sama atau konversi otomatis via rumus @ / metrik (GR<->KG, ML<->L, PCS/PORSI<->PACK)
 * 5. Ceklist / pilih produk di modal
 * 6. Isi field Current Stock (Gudang atau Section sesuai slot aktif)
 * 7. Klik <a id="btnAdd">Add Product</a> -> ulangi tanpa klik Save!
 */

(function () {
  let opnameAbortRequested = false;
  let opnameBannerEl = null;

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.action) return;

    if (message.action === 'STOP_OPNAME_MACRO') {
      opnameAbortRequested = true;
      forceCleanModalsAndBackdrops();
      removeOpnameBanner();
      if (window.ESBShortcutManager) {
        window.ESBShortcutManager.showToast('⏹️ Injeksi Stock Opname dihentikan & layar dibersihkan!', 'warning');
      }
      sendResponse({ status: 'stopped' });
      return;
    }

    if (message.action === 'FORCE_CLEAN_OVERLAY') {
      forceCleanModalsAndBackdrops();
      if (window.ESBShortcutManager) {
        window.ESBShortcutManager.showToast('🧹 Overlay hitam & kunci layar berhasil dibersihkan!', 'info');
      }
      sendResponse({ status: 'cleaned' });
      return;
    }

    if (message.action === 'NOTIFY_OPNAME_FINISHED') {
      forceCleanOnlyOrphanBackdrops();
      removeOpnameBanner();
      if (window.ESBShortcutManager) {
        window.ESBShortcutManager.showToast(
          message.text || '🎉 Injeksi Stock Opname selesai! Silakan cek form & klik Save manual.',
          'info'
        );
      }
      sendResponse({ status: 'ok' });
      return;
    }

    if (message.action === 'EXECUTE_OPNAME_STEP') {
      opnameAbortRequested = false;
      executeOpnameStepWithRetry(message.item, message.slot || 'gudang')
        .then((res) => {
          forceCleanOnlyOrphanBackdrops();
          sendResponse(res);
        })
        .catch((err) => {
          forceCleanModalsAndBackdrops();
          removeOpnameBanner();
          if (err && err.isAborted) {
            sendResponse({ success: false, aborted: true, reason: 'Dihentikan oleh pengguna.' });
          } else {
            sendResponse({
              success: false,
              reason: (err && err.message) ? err.message : 'Terjadi kesalahan pada form Stock Opname ESB.'
            });
          }
        });
      return true; // async
    }
  });

  // ==========================================
  // FLOATING IN-PAGE STATUS & STOP BANNER
  // ==========================================
  function showOpnameBanner(text) {
    if (!opnameBannerEl) {
      opnameBannerEl = document.createElement('div');
      opnameBannerEl.id = '__esb_opname_live_bar';
      opnameBannerEl.setAttribute('style', `
        position: fixed;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483646;
        background: #0f172a;
        border: 1.5px solid #10b981;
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
      opnameBannerEl.innerHTML = `
        <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;"></span>
        <span id="__esb_opname_live_text">Stock Opname Macro...</span>
        <button id="__esb_opname_live_stop" type="button" style="
          background: #ef4444;
          color: #fff;
          border: none;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        ">⏹ Stop</button>
      `;
      document.body.appendChild(opnameBannerEl);
      const stopBtn = opnameBannerEl.querySelector('#__esb_opname_live_stop');
      if (stopBtn) {
        stopBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          opnameAbortRequested = true;
          forceCleanModalsAndBackdrops();
          chrome.runtime.sendMessage({ action: 'OPNAME_ABORTED_FROM_PAGE' }).catch(() => {});
          removeOpnameBanner();
        });
      }
    }
    const txtEl = opnameBannerEl.querySelector('#__esb_opname_live_text');
    if (txtEl && text) txtEl.textContent = text;
  }

  function removeOpnameBanner() {
    if (opnameBannerEl && opnameBannerEl.parentNode) {
      opnameBannerEl.parentNode.removeChild(opnameBannerEl);
    }
    opnameBannerEl = null;
  }

  // ==========================================
  // DOM & ASYNC HELPERS
  // ==========================================
  function checkAbort() {
    if (opnameAbortRequested) {
      const err = new Error('Injeksi Stock Opname dihentikan pengguna.');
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
        const els = document.querySelectorAll(selectorOrFn);
        for (const el of els) {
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
      const rect = el.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > (window.innerHeight || document.documentElement.clientHeight)) {
        el.scrollIntoView({ behavior: 'instant', block: 'nearest' });
      }
    } catch (e) {}
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    if (typeof el.click === 'function') {
      el.click();
    } else {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }
  }

  // ==========================================
  // ANTI-OVERLAY HITAM (.modal-backdrop) & ANTI-LAG GRID HELPERS
  // ==========================================
  function hasAnyVisibleModal() {
    const modals = document.querySelectorAll('.modal');
    for (const m of modals) {
      if (isVisible(m)) return true;
    }
    return false;
  }

  function forceCleanModalsAndBackdrops() {
    try {
      window.dispatchEvent(new CustomEvent('esb:force-clean-modals'));
    } catch (e) {}

    try {
      document.querySelectorAll('.modal.in, .modal.show, .modal[style*="display: block"]').forEach((m) => {
        m.classList.remove('in', 'show');
        m.style.display = 'none';
        m.setAttribute('aria-hidden', 'true');
      });
      document.querySelectorAll('.modal-backdrop, .kv-loader-overlay, .blockUI').forEach((bd) => {
        if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
      });
      if (document.body) {
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
      }
      if (document.documentElement) {
        document.documentElement.style.overflow = '';
      }
    } catch (e) {}
  }

  function forceCleanOnlyOrphanBackdrops() {
    try {
      if (hasAnyVisibleModal()) return;
      const backdrops = document.querySelectorAll('.modal-backdrop');
      if (backdrops.length > 0) {
        backdrops.forEach((bd) => {
          if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
        });
      }
      if (document.body && document.body.classList.contains('modal-open')) {
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
      }
    } catch (e) {}
  }

  // Watchdog otomatis di halaman ESB: jika ada .modal-backdrop hitam nyangkut tanpa modal aktif
  // selama >2 detik (akibat Bootstrap transition miss saat tabel ngelag), otomatis sapu bersih tanpa refresh!
  let orphanBackdropTicks = 0;
  if (window.location.hostname.includes('esb.co.id')) {
    setInterval(() => {
      try {
        const hasBackdropOrLock =
          document.querySelectorAll('.modal-backdrop').length > 0 ||
          (document.body && document.body.classList.contains('modal-open'));
        if (hasBackdropOrLock && !hasAnyVisibleModal()) {
          orphanBackdropTicks++;
          if (orphanBackdropTicks >= 2) {
            forceCleanOnlyOrphanBackdrops();
            orphanBackdropTicks = 0;
          }
        } else {
          orphanBackdropTicks = 0;
        }
      } catch (e) {}
    }, 1200);
  }

  function isModalGridBusy(scopeEl) {
    const root = scopeEl || document;
    const loaders = root.querySelectorAll(
      '.grid-view-loading, .kv-grid-loading, .kv-loader-overlay, .loading, .fa-spin, .fa-spinner, [aria-busy="true"]'
    );
    for (const ld of loaders) {
      if (ld.classList.contains('grid-view-loading') || ld.classList.contains('kv-grid-loading')) {
        return true;
      }
      if (isVisible(ld)) return true;
    }
    return false;
  }

  async function waitForModalGridSettled(modalEl, minWaitMs = 500, maxWaitMs = 12000) {
    if (minWaitMs > 0) {
      await sleep(minWaitMs);
    }
    const start = Date.now();
    let idleStreak = 0;
    while (Date.now() - start < maxWaitMs) {
      checkAbort();
      if (!isModalGridBusy(modalEl)) {
        idleStreak++;
        if (idleStreak >= 2) return true;
      } else {
        idleStreak = 0;
      }
      await sleep(180);
    }
    return false;
  }

  async function waitForTableDomReplacedOrSettled(modalEl, prevTbody, prevHtml, minWaitMs = 500, maxWaitMs = 12000) {
    if (minWaitMs > 0) {
      await sleep(minWaitMs);
    }
    const start = Date.now();
    // Tunggu DOM tbody terganti oleh Pjax/GridView atau isi tabel berubah (antisipasi lag sebelum spinner muncul)
    const domChangeWaitCap = Math.min(maxWaitMs, 4500);
    while (Date.now() - start < maxWaitMs) {
      checkAbort();
      const curTbody = modalEl ? modalEl.querySelector('table tbody, .kv-grid-table tbody') : null;
      const busy = isModalGridBusy(modalEl);
      const domChanged =
        (prevTbody && !prevTbody.isConnected) ||
        (curTbody && prevTbody && curTbody !== prevTbody) ||
        (curTbody && typeof prevHtml === 'string' && curTbody.innerHTML !== prevHtml);

      if (domChanged && !busy) {
        await sleep(160);
        if (!isModalGridBusy(modalEl)) return true;
      }
      if (!busy && Date.now() - start >= domChangeWaitCap) {
        return true;
      }
      await sleep(180);
    }
    return false;
  }

  function setInputAndEnter(input, val, pressEnter = false) {
    if (!input) return;
    input.focus();
    const lastVal = input.value;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, val);
    else input.value = val;

    if (input._valueTracker) {
      input._valueTracker.setValue(lastVal);
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));

    if (pressEnter) {
      const opts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      input.dispatchEvent(new KeyboardEvent('keydown', opts));
      input.dispatchEvent(new KeyboardEvent('keypress', opts));
      input.dispatchEvent(new KeyboardEvent('keyup', opts));
    }

    try {
      let uniqueSel = '';
      if (input.id) {
        uniqueSel = `#${CSS.escape(input.id)}`;
      } else {
        input.setAttribute('data-esb-opn-fill', '1');
        uniqueSel = '[data-esb-opn-fill="1"]';
      }
      window.dispatchEvent(
        new CustomEvent('esb:jquery-fill-enter', {
          detail: { selector: uniqueSel, value: val, pressEnter: !!pressEnter }
        })
      );
      if (!input.id) input.removeAttribute('data-esb-opn-fill');
    } catch (e) {}
  }

  async function closeModalSafely(modalEl) {
    if (modalEl && isVisible(modalEl)) {
      const closeBtn = modalEl.querySelector('button.close, [data-dismiss="modal"], .btn-close');
      if (closeBtn) {
        triggerClick(closeBtn);
      } else {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
      }
      const start = Date.now();
      while (isVisible(modalEl) && Date.now() - start < 1800) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }
    forceCleanModalsAndBackdrops();
    await sleep(150);
  }

  // ==========================================
  // PARSER RUMUS @ KEMASAN & KONVERSI SATUAN OTOMATIS
  // ==========================================
  const UOM_SYNONYMS = {
    G: 'GRAM',
    GR: 'GRAM',
    GRM: 'GRAM',
    GRAM: 'GRAM',
    GRAMS: 'GRAM',

    KG: 'KG',
    KGS: 'KG',
    KILO: 'KG',
    KILOGRAM: 'KG',

    ONS: 'ONS',

    ML: 'ML',
    MILI: 'ML',
    MILILITER: 'ML',
    CC: 'ML',

    L: 'LITER',
    LT: 'LITER',
    LTR: 'LITER',
    LITER: 'LITER',
    LITRE: 'LITER',

    PCS: 'PCS',
    PC: 'PCS',
    PCE: 'PCS',
    PIECE: 'PCS',
    PIECES: 'PCS',
    BIJI: 'PCS',
    BUAH: 'PCS',
    BH: 'PCS',
    BUTIR: 'PCS',
    BTR: 'PCS',
    LEMBAR: 'PCS',
    LBR: 'PCS',
    SLICE: 'PCS',

    PORSI: 'PORSI',
    PRS: 'PORSI',
    PORTION: 'PORSI',

    PACK: 'PACK',
    PAK: 'PACK',
    PCK: 'PACK',
    PKG: 'PACK',
    PACKAGE: 'PACK',
    BUNGKUS: 'PACK',
    BKS: 'PACK',
    POUCH: 'PACK',
    BAG: 'PACK',
    SACHET: 'PACK',
    SCT: 'PACK',
    BAL: 'PACK',
    BALL: 'PACK',

    BOX: 'BOX',
    DUS: 'BOX',
    DOS: 'BOX',
    KARTON: 'BOX',
    CTN: 'BOX',
    CARTON: 'BOX',
    KOTAK: 'BOX',

    BTL: 'BOTOL',
    BOTOL: 'BOTOL',
    BOTTLE: 'BOTOL',
    GLN: 'GALON',
    GALON: 'GALON',
    KLG: 'KALENG',
    KALENG: 'KALENG',
    CAN: 'KALENG',
    PAIL: 'PAIL',
    EMBER: 'PAIL',
    JRG: 'JERIGEN',
    JERIGEN: 'JERIGEN',
    IKAT: 'IKAT',
    IKT: 'IKAT'
  };

  function normalizeUom(rawUom) {
    if (!rawUom) return '';
    const cleaned = String(rawUom).toUpperCase().replace(/[^A-Z]/g, '').trim();
    return UOM_SYNONYMS[cleaned] || cleaned;
  }

  /**
   * Ekstrak info kemasan @ dari nama produk JSON:
   * Contoh:
   * - "BAKSO IKAN SHIFUDO (@35 PCS/PACK)" -> { factor: 35, innerUnit: "PCS", outerUnit: "PACK", rawTag: "@35 PCS/PACK" }
   * - "BASED AYAM UNGKEP (PROMO) (@25PORSI/PACK)" -> { factor: 25, innerUnit: "PORSI", outerUnit: "PACK" }
   * - "BASED CHILI OIL (@100 PORSI / PACK)" -> { factor: 100, innerUnit: "PORSI", outerUnit: "PACK" }
   * - "BASED RBC @55 PORSI/PACK" -> { factor: 55, innerUnit: "PORSI", outerUnit: "PACK" }
   * - "BAWANG MERAH GORENG (@1000 GR/PACK)" -> { factor: 1000, innerUnit: "GRAM", outerUnit: "PACK" }
   */
  function parseAtPackaging(productName) {
    if (!productName) return null;
    const rx = /@\s*(\d+(?:[.,]\d+)?)\s*([A-Za-z]+)(?:\s*\/\s*([A-Za-z]+))?/i;
    const m = String(productName).match(rx);
    if (!m) return null;

    const factor = parseFloat(m[1].replace(',', '.'));
    if (!factor || isNaN(factor) || factor <= 0) return null;

    const innerUnit = normalizeUom(m[2]);
    const outerUnit = m[3] ? normalizeUom(m[3]) : 'PACK';

    return {
      factor,
      innerUnit,
      outerUnit,
      rawTag: m[0].trim()
    };
  }

  function formatCleanQty(num) {
    if (!num || isNaN(num)) return 0;
    // Bulatkan maks 4 desimal tanpa trailing zero (contoh: 2.0000 -> 2, 0.4200 -> 0.42, 17.8 -> 17.8)
    return Number(parseFloat(num.toFixed(4)));
  }

  /**
   * Menghitung konversi antara (rawQty, sourceUnit) dengan satuan kandidat di ESB (esbUnitRaw)
   * berdasarkan metrik standar (GRAM<->KG, ML<->LITER) maupun rumus @ kemasan!
   * Mengembalikan { canConvert, convertedQty, priority, formula }
   *   priority 3 = Satuan Sama Persis (terbaik!)
   *   priority 2 = Konversi Metrik Pasti (GRAM<->KG, ML<->LITER, ONS<->KG)
   *   priority 1 = Konversi Kemasan @ (PCS/PORSI/GRAM <-> PACK/BOX/BOTOL)
   */
  function computeUnitConversion(rawQty, sourceUnitRaw, esbUnitRaw, packInfo) {
    const srcUom = normalizeUom(sourceUnitRaw);
    const dstUom = normalizeUom(esbUnitRaw);

    // Jika qty 0, satuan apa pun yang valid di produk yang benar hasilnya pasti 0!
    if (rawQty === 0) {
      const isExact = srcUom && dstUom && srcUom === dstUom;
      return {
        canConvert: true,
        convertedQty: 0,
        priority: isExact ? 3 : 2,
        formula: isExact ? `0 ${dstUom}` : `0 ${srcUom || ''} -> 0 ${dstUom || esbUnitRaw}`
      };
    }

    if (!srcUom || !dstUom) {
      return { canConvert: false };
    }

    // 1. SATUAN SAMA PERSIS
    if (srcUom === dstUom) {
      return {
        canConvert: true,
        convertedQty: formatCleanQty(rawQty),
        priority: 3,
        formula: `Sesuai (${dstUom})`
      };
    }

    // 2. KONVERSI METRIK BERAT & VOLUME (GR <-> KG, ONS <-> GR/KG, ML <-> LITER)
    const metricRates = {
      'GRAM->KG': 1 / 1000,
      'KG->GRAM': 1000,
      'ONS->GRAM': 100,
      'GRAM->ONS': 1 / 100,
      'ONS->KG': 1 / 10,
      'KG->ONS': 10,
      'ML->LITER': 1 / 1000,
      'LITER->ML': 1000
    };

    const directKey = `${srcUom}->${dstUom}`;
    if (metricRates[directKey] !== undefined) {
      const res = formatCleanQty(rawQty * metricRates[directKey]);
      return {
        canConvert: true,
        convertedQty: res,
        priority: 2,
        formula: `${rawQty} ${srcUom} = ${res} ${dstUom}`
      };
    }

    // 3. KONVERSI BERBASIS TANDA @ DI NAMA PRODUK (contoh: @35 PCS/PACK, @40 PORSI/PACK, @1000 GR/PACK)
    if (packInfo && packInfo.factor > 0) {
      const { factor, innerUnit, outerUnit } = packInfo;

      // Kasus 3A: JSON dalam satuan isi (PCS/PORSI/GRAM) -> ESB dalam satuan kemasan luar (PACK/BOX/BOTOL)
      // Juga izinkan sinonim kemasan umum jika outerUnit di @ adalah PACK dan di ESB adalah PACK/PKG/BKS/POUCH
      const dstMatchesOuter =
        dstUom === outerUnit ||
        (outerUnit === 'PACK' && ['PACK', 'BOX', 'BOTOL', 'PAIL'].includes(dstUom));

      if (dstMatchesOuter) {
        if (srcUom === innerUnit) {
          const res = formatCleanQty(rawQty / factor);
          return {
            canConvert: true,
            convertedQty: res,
            priority: 1,
            formula: `${rawQty} ${srcUom} ÷ ${factor} (${packInfo.rawTag}) = ${res} ${dstUom}`
          };
        }
        // Jika JSON dalam KG tapi @ dalam GRAM/PACK (misal 2 KG -> 2000 GR -> dibagi @500 GR/PACK = 4 PACK)
        const toInnerKey = `${srcUom}->${innerUnit}`;
        if (metricRates[toInnerKey] !== undefined) {
          const inInner = rawQty * metricRates[toInnerKey];
          const res = formatCleanQty(inInner / factor);
          return {
            canConvert: true,
            convertedQty: res,
            priority: 1,
            formula: `${rawQty} ${srcUom} (${inInner} ${innerUnit}) ÷ ${factor} = ${res} ${dstUom}`
          };
        }
      }

      // Kasus 3B: JSON dalam satuan kemasan luar (PACK) -> ESB dalam satuan isi (PCS/PORSI/GRAM/KG)
      const srcMatchesOuter = srcUom === outerUnit;
      if (srcMatchesOuter) {
        if (dstUom === innerUnit) {
          const res = formatCleanQty(rawQty * factor);
          return {
            canConvert: true,
            convertedQty: res,
            priority: 1,
            formula: `${rawQty} ${srcUom} × ${factor} (${packInfo.rawTag}) = ${res} ${dstUom}`
          };
        }
        const innerToDstKey = `${innerUnit}->${dstUom}`;
        if (metricRates[innerToDstKey] !== undefined) {
          const res = formatCleanQty(rawQty * factor * metricRates[innerToDstKey]);
          return {
            canConvert: true,
            convertedQty: res,
            priority: 1,
            formula: `${rawQty} ${srcUom} × ${factor} ${innerUnit} = ${res} ${dstUom}`
          };
        }
      }
    }

    return { canConvert: false };
  }

  // ==========================================
  // PENCARIAN & PENCOCOKAN PRODUK DI MODAL ESB
  // ==========================================
  // Kata varian krusial yang membedakan 2 produk mirip (tidak boleh tertukar!)
  const VARIANT_MARKERS = ['PROMO', 'WIP', 'KUPAS', 'GORENG', 'MENTAH', 'MATANG', ' GILING', 'UTUH', 'SLICE', 'FILLET'];

  function cleanProductNameWithoutAt(rawName) {
    if (!rawName) return '';
    // Buang kurung yang berisi @... misal "(@35 PCS/PACK)" maupun "@55 PORSI/PACK" tanpa kurung
    return String(rawName)
      .replace(/\(\s*@[^)]*\)/gi, ' ')
      .replace(/@\s*\d+(?:[.,]\d+)?\s*[A-Za-z]+(?:\s*\/\s*[A-Za-z]+)?/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildProductSearchKeywords(rawName) {
    const cleanWithVariant = cleanProductNameWithoutAt(rawName);
    // Nama tanpa tanda kurung varian juga sebagai fallback pencarian di modal
    const cleanNoParens = cleanWithVariant.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

    const keywords = [];
    const add = (s) => {
      const v = String(s || '').trim();
      if (v.length >= 2 && !keywords.includes(v)) keywords.push(v);
    };

    // 1. Nama bersih tanpa @ namun tetap mempertahankan varian seperti "BASED AYAM CHARSIU (PROMO)"
    add(cleanWithVariant);
    // 2. Nama lengkap asli (jika di ESB memang ditulis lengkap dengan @)
    add(rawName);
    // 3. Nama tanpa kurung (misal "BASED AYAM CHARSIU") agar semua varian keluar lalu dipilih yang tepat oleh scorer
    if (cleanNoParens !== cleanWithVariant) {
      add(cleanNoParens);
    }
    // 4. Dua kata pertama jika terdiri dari >= 3 kata (antisipasi perbedaan kata belakang di ESB)
    const words = cleanNoParens.split(/\s+/).filter((w) => w.length >= 2);
    if (words.length >= 3) {
      add(`${words[0]} ${words[1]}`);
    }

    return keywords;
  }

  function extractTokens(str) {
    return String(str || '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2);
  }

  /**
   * Mendeteksi kolom ke-berapa yang merupakan Product Name dan Unit/UOM di tabel modal ESB,
   * lalu mengekstrak { productText, uomText } untuk sebuah baris tr.
   */
  function extractRowProductAndUom(modalEl, row) {
    const headers = Array.from(modalEl.querySelectorAll('table thead th')).map((th) =>
      (th.textContent || '').trim().toLowerCase()
    );
    const cells = Array.from(row.querySelectorAll('td'));
    if (cells.length === 0) return null;

    let nameColIdx = headers.findIndex((h) => h.includes('product name') || h.includes('nama produk') || h === 'product');
    let uomColIdx = headers.findIndex((h) => h.includes('unit') || h.includes('uom') || h.includes('satuan'));

    let productText = '';
    let uomText = '';

    if (nameColIdx >= 0 && cells[nameColIdx]) {
      productText = (cells[nameColIdx].textContent || '').trim();
    }
    if (uomColIdx >= 0 && cells[uomColIdx]) {
      uomText = (cells[uomColIdx].textContent || '').trim();
    }

    // Fallback cerdas jika thead berbeda urutan (karena ada kolom checkbox/action)
    if (!uomText || !productText) {
      for (const td of cells) {
        const txt = (td.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt) continue;
        const upper = txt.toUpperCase();
        // Sel pendek 1-8 huruf yang cocok dengan kamus satuan dikenal -> kemungkinan besar kolom UOM!
        if (!uomText && txt.length <= 10 && /^[A-Z.\s]+$/.test(upper)) {
          const norm = normalizeUom(upper);
          if (Object.values(UOM_SYNONYMS).includes(norm)) {
            uomText = txt;
            continue;
          }
        }
      }
      if (!productText) {
        // Ambil teks terpanjang yang mengandung huruf (bukan kode produk murni angka)
        const textCells = cells
          .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
          .filter((t) => t.length >= 3 && /[A-Za-z]{3,}/.test(t) && t !== uomText);
        textCells.sort((a, b) => b.length - a.length);
        productText = textCells[0] || (row.textContent || '').replace(/\s+/g, ' ').trim();
      }
    }

    return { productText, uomText, allRowText: (row.textContent || '').replace(/\s+/g, ' ').trim() };
  }

  /**
   * Memilih baris terbaik di modal Browse Product ESB yang cocok nama produknya DAN bisa dikonversi satuannya!
   */
  function pickBestOpnameProductRow(modalEl, rows, item, rawQty, sourceUnit, packInfo) {
    const targetClean = cleanProductNameWithoutAt(item.nama).toUpperCase();
    const targetTokens = extractTokens(targetClean);
    if (targetTokens.length === 0) return null;

    const candidates = [];

    for (const row of rows) {
      if (!isVisible(row)) continue;
      if (row.querySelector('th') || row.closest('thead')) continue;
      const rawRowTxt = (row.textContent || '').trim();
      if (!rawRowTxt || /no\s*results|tidak\s*ada|empty|not\s*found|loading/i.test(rawRowTxt)) continue;

      const info = extractRowProductAndUom(modalEl, row);
      if (!info || !info.productText) continue;

      const esbProdClean = cleanProductNameWithoutAt(info.productText).toUpperCase();
      const esbTokens = extractTokens(esbProdClean);
      if (esbTokens.length === 0) continue;

      // 1. Cek kecocokan token nama produk
      let matchedTokens = 0;
      for (const tt of targetTokens) {
        if (esbTokens.some((et) => et === tt || (tt.length >= 4 && (et.startsWith(tt) || tt.startsWith(et))))) {
          matchedTokens++;
        }
      }

      const tokenRatio = matchedTokens / targetTokens.length;
      // Wajib cocok minimal >= 65% kata nama produk (agar tidak salah ambil produk lain!)
      if (tokenRatio < 0.65) continue;

      // 2. Penjaga Ketat Varian (PROMO, WIP, KUPAS, GORENG, dll.):
      //    Jangan sampai "BASED AYAM CHARSIU" memilih "BASED AYAM CHARSIU (PROMO)" atau sebaliknya!
      let variantMismatch = false;
      for (const marker of VARIANT_MARKERS) {
        const mTrim = marker.trim();
        const targetHas = new RegExp(`\\b${mTrim}\\b`, 'i').test(targetClean);
        const esbHas = new RegExp(`\\b${mTrim}\\b`, 'i').test(esbProdClean);
        if (targetHas !== esbHas) {
          variantMismatch = true;
          break;
        }
      }
      if (variantMismatch) continue;

      // 3. Cek satuan & hitung konversi
      const conv = computeUnitConversion(rawQty, sourceUnit, info.uomText, packInfo);
      const exactNameBonus = esbProdClean === targetClean ? 500 : 0;
      const lengthPenalty = Math.abs(esbTokens.length - targetTokens.length) * 25;

      const score =
        (conv.canConvert ? conv.priority * 2000 : 0) +
        exactNameBonus +
        tokenRatio * 400 -
        lengthPenalty;

      candidates.push({
        row,
        productText: info.productText,
        uomText: info.uomText,
        conv,
        score
      });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0];
  }

  // ==========================================
  // CORE EXECUTION PER ITEM STOCK OPNAME (ANTI-LAG & AUTO-RETRY)
  // ==========================================
  async function executeOpnameStepWithRetry(item, slot = 'gudang') {
    const MAX_ITEM_RETRIES = 2; // Coba hingga 2x jika gagal karena lag / modal lambat terbuka
    let lastRes = null;

    for (let attempt = 1; attempt <= MAX_ITEM_RETRIES; attempt++) {
      checkAbort();
      // Bersihkan sisa modal / backdrop hitam yatim sebelum mulai agar klik dijamin masuk!
      forceCleanModalsAndBackdrops();
      if (attempt > 1) {
        showOpnameBanner(`⏳ Lag terdeteksi, mengulang otomatis #${item.no} (Percobaan ${attempt}/${MAX_ITEM_RETRIES})...`);
        await sleep(1000);
      }

      lastRes = await executeOpnameStep(item, slot);
      if (lastRes && lastRes.success) {
        return lastRes;
      }

      // Jangan retry jika memang bukan masalah lag (misal URL salah atau satuan memang tidak ada rumus konversi)
      if (lastRes && lastRes.noRetry) {
        return lastRes;
      }
    }

    forceCleanModalsAndBackdrops();
    return lastRes || { success: false, reason: 'Gagal menginput item setelah retry anti-lag.' };
  }

  async function executeOpnameStep(item, slot = 'gudang') {
    const isSection = slot === 'section';
    const rawQty = Number(isSection ? item.qty_section : item.qty_gudang) || 0;
    const sourceUnit = (
      isSection
        ? item.satuan_by_gram_ml || item.satuan_by_sistem || item.satuan_by_kemasan
        : item.satuan_by_kemasan || item.satuan_by_sistem || item.satuan_by_gram_ml
    ) || '';
    const slotLabel = isSection ? 'SECTION' : 'GUDANG';

    // 1. Validasi Posisi Halaman Wajib: https://erp.esb.co.id/stock-opname/create
    if (
      !window.location.href.includes('/stock-opname/create') &&
      !window.location.href.includes('/stock-opname/update')
    ) {
      return {
        success: false,
        noRetry: true,
        reason: `Harus berada di halaman https://erp.esb.co.id/stock-opname/create (Saat ini: ${window.location.pathname}).`
      };
    }

    showOpnameBanner(`[${slotLabel}] #${item.no} ${item.nama} (${rawQty} ${sourceUnit})...`);
    checkAbort();

    // 2. Pastikan #productNameInput siap; jika masih terisi sisa item sebelumnya yang lambat clear, tunggu sebentar
    const productInput = await waitForElement(
      '#productNameInput, input.stockOpnameDetailProductNameInput, input[name="TrStockOpnameHeadForm[joinStockOpnameDetail][Input][productName]"]',
      8000,
      150
    );
    if (!productInput) {
      return {
        success: false,
        reason: 'Field Product Name (#productNameInput) tidak ditemukan di halaman Stock Opname.'
      };
    }

    // Buka modal Browse Product (jika saat klik pertama lag dan belum terbuka dalam 3 dtk, klik sekali lagi)
    triggerClick(productInput);
    let modalSearchInput = await waitForElement(
      'input[name="MsProductDetailForm[productName]"], .modal.in input[name*="productName" i]:not(#productNameInput), .modal.show input[name*="productName" i]:not(#productNameInput)',
      4000,
      150
    );

    if (!modalSearchInput) {
      forceCleanOnlyOrphanBackdrops();
      await sleep(300);
      triggerClick(productInput);
      modalSearchInput = await waitForElement(
        'input[name="MsProductDetailForm[productName]"], .modal.in input[name*="productName" i]:not(#productNameInput), .modal.show input[name*="productName" i]:not(#productNameInput)',
        10000,
        180
      );
    }

    if (!modalSearchInput) {
      forceCleanModalsAndBackdrops();
      return {
        success: false,
        reason: 'Modal pencarian produk lambat/gagal terbuka.'
      };
    }

    const browseModal = modalSearchInput.closest('.modal') || document.querySelector('.modal.in, .modal.show');
    // Tunggu isi awal modal benar-benar tenang sebelum klik Show All Unit
    await waitForModalGridSettled(browseModal, 350, 10000);

    // 4. Klik tombol "Show All Unit" (.btnShowAllProduct) & TUNGGU SAMPAI RELOAD SELESAI PENUH
    //    agar respons AJAX Show All Unit tidak menimpa ketikan pencarian nama produk saat ngelag!
    if (browseModal) {
      const btnShowAll = browseModal.querySelector('a.btnShowAllProduct, .btnShowAllProduct, a[title*="Show All Unit" i]');
      if (btnShowAll && isVisible(btnShowAll)) {
        const hrefStr = btnShowAll.getAttribute('href') || '';
        const inlineOpacity = parseFloat(btnShowAll.style.opacity || '1');
        if (hrefStr.includes('showAllProduct=1') || inlineOpacity < 0.8) {
          const prevShowAllTbody = browseModal.querySelector('table tbody, .kv-grid-table tbody');
          const prevShowAllHtml = prevShowAllTbody ? prevShowAllTbody.innerHTML : '';
          triggerClick(btnShowAll);
          await waitForTableDomReplacedOrSettled(browseModal, prevShowAllTbody, prevShowAllHtml, 650, 14000);
        }
      }
    }

    // 5. Cari nama produk di MsProductDetailForm[productName] dengan sabar anti-lag
    const packInfo = parseAtPackaging(item.nama);
    const searchKeywords = buildProductSearchKeywords(item.nama);
    let chosenCandidate = null;
    const seenAnyUnits = [];

    for (const kw of searchKeywords) {
      checkAbort();
      const activeSearchEl =
        (browseModal && browseModal.querySelector('input[name="MsProductDetailForm[productName]"]')) ||
        document.querySelector('input[name="MsProductDetailForm[productName]"]');

      if (!activeSearchEl) break;

      const prevSearchTbody = browseModal ? browseModal.querySelector('table tbody, .kv-grid-table tbody') : null;
      const prevSearchHtml = prevSearchTbody ? prevSearchTbody.innerHTML : '';

      setInputAndEnter(activeSearchEl, kw, true);
      // Tunggu AJAX filter tabel terganti & selesai penuh (hingga 12 detik jika server ESB sedang lag)
      await waitForTableDomReplacedOrSettled(browseModal, prevSearchTbody, prevSearchHtml, 550, 12000);

      // Polling hasil baris hingga 4 detik tambahan jika DOM tabel sedang dirender ulang
      const pollRowStart = Date.now();
      while (Date.now() - pollRowStart < 4000) {
        checkAbort();
        const rows = browseModal
          ? Array.from(browseModal.querySelectorAll('table tbody tr, .kv-grid-table tbody tr'))
          : [];
        const best = pickBestOpnameProductRow(browseModal || document, rows, item, rawQty, sourceUnit, packInfo);

        if (best) {
          if (best.conv && best.conv.canConvert) {
            chosenCandidate = best;
            break;
          } else if (best.uomText && !seenAnyUnits.includes(best.uomText)) {
            seenAnyUnits.push(best.uomText);
          }
        }

        // Jika sudah eksplisit keluar baris "No results found / Tidak ada data", langsung lanjut keyword berikutnya
        const emptyCell = browseModal && browseModal.querySelector('table tbody .empty, table tbody td[colspan]');
        if (emptyCell && Date.now() - pollRowStart > 700) {
          const et = (emptyCell.textContent || '').toLowerCase();
          if (/no\s*results|tidak\s*ada|not\s*found|kosong/.test(et)) break;
        }

        if (seenAnyUnits.length > 0) break;
        await sleep(250);
      }

      if (chosenCandidate) break;
    }

    if (!chosenCandidate) {
      await closeModalSafely(browseModal);
      if (seenAnyUnits.length > 0) {
        return {
          success: false,
          noRetry: true,
          reason: `Satuan tidak cocok & tidak ada rumus konversi: JSON [${rawQty} ${sourceUnit}] vs ESB [${seenAnyUnits.join(', ')}].`
        };
      }
      return {
        success: false,
        reason: `Produk "${cleanProductNameWithoutAt(item.nama)}" tidak ditemukan di modal Stock Opname ESB.`
      };
    }

    // 6. Ceklist / Pilih baris produk yang cocok di modal Browse Product
    const performSelectCandidateRow = async (rowEl) => {
      const rowCheckOrBtn = rowEl.querySelector(
        'input[type="checkbox"], input[type="radio"], a.select-row, button.select-row, .glyphicon-check, .glyphicon-ok, .fa-check'
      );
      if (rowCheckOrBtn) {
        if (rowCheckOrBtn.type === 'checkbox' || rowCheckOrBtn.type === 'radio') {
          if (!rowCheckOrBtn.checked) triggerClick(rowCheckOrBtn);
          await sleep(250);
          if (browseModal && isVisible(browseModal)) {
            const modalConfirmBtn =
              browseModal.querySelector('.modal-footer button.btn-primary, .modal-footer button.btn-success, #btn-select-product, button.btn-select') ||
              Array.from(browseModal.querySelectorAll('button, a.btn')).find((b) => {
                if (!isVisible(b) || b.classList.contains('btnShowAllProduct')) return false;
                const t = (b.textContent || '').trim().toLowerCase();
                return ['select', 'pilih', 'add', 'ok', 'choose', 'save'].includes(t);
              });
            if (modalConfirmBtn) triggerClick(modalConfirmBtn);
          }
        } else {
          triggerClick(rowCheckOrBtn);
        }
      } else {
        const clickableCell = rowEl.querySelector('td a') || rowEl.querySelector('td') || rowEl;
        triggerClick(clickableCell);
      }
    };

    checkAbort();
    await performSelectCandidateRow(chosenCandidate.row);

    // Tunggu dengan sabar (hingga 12 detik saat ngelag!) sampai #productNameInput benar-benar terisi produk terpilih
    const waitPickStart = Date.now();
    let retriedRowClick = false;
    while (Date.now() - waitPickStart < 12000) {
      checkAbort();
      const valNow = (document.querySelector('#productNameInput')?.value || '').trim();
      if (valNow !== '') break;

      // Jika sudah 3.5 detik belum masuk dan modal masih terbuka karena lag klik, coba klik baris sekali lagi
      if (!retriedRowClick && Date.now() - waitPickStart > 3500 && browseModal && isVisible(browseModal) && chosenCandidate.row.isConnected) {
        retriedRowClick = true;
        await performSelectCandidateRow(chosenCandidate.row);
      }
      await sleep(200);
    }

    // PENTING: Sapu bersih modal & backdrop hitam yatim yang mungkin nyangkut setelah produk terpilih!
    await sleep(250);
    if (browseModal && isVisible(browseModal)) {
      await closeModalSafely(browseModal);
    } else {
      forceCleanOnlyOrphanBackdrops();
    }

    const filledProductVal = (document.querySelector('#productNameInput')?.value || '').trim();
    if (!filledProductVal) {
      return {
        success: false,
        reason: `Gagal menarik produk "${chosenCandidate.productText}" ke kolom input utama (lag).`
      };
    }

    // 7. Isi Field Current Stock (Qty hasil konversi) & PASTIKAN nilainya benar-benar masuk sebelum klik #btnAdd!
    checkAbort();
    const finalInputQty = chosenCandidate.conv.convertedQty;
    const activeProductInput = document.querySelector('#productNameInput') || productInput;
    const inputRow = activeProductInput.closest('tr') || activeProductInput.closest('.row') || document;

    const currentStockInput = await waitForElement(() => {
      return (
        document.querySelector(
          'input[name="TrStockOpnameHeadForm[joinStockOpnameDetail][Input][qty]"]:not([readonly]), input[name="TrStockOpnameHeadForm[joinStockOpnameDetail][Input][actualQty]"]:not([readonly]), input[name="TrStockOpnameHeadForm[joinStockOpnameDetail][Input][currentStock]"]:not([readonly]), input[name="TrStockOpnameHeadForm[joinStockOpnameDetail][Input][realQty]"]:not([readonly])'
        ) ||
        inputRow.querySelector(
          'input[name*="joinStockOpnameDetail"][name*="[Input]"]:not([readonly]):not([type="hidden"]):not(#productNameInput)'
        ) ||
        Array.from(inputRow.querySelectorAll('input[type="text"]:not([readonly]), input[type="number"]:not([readonly])')).find(
          (el) => el !== activeProductInput && isVisible(el)
        )
      );
    }, 6000, 150);

    if (!currentStockInput) {
      return {
        success: false,
        reason: 'Field input Current Stock tidak ditemukan pada baris Input Stock Opname.'
      };
    }

    showOpnameBanner(`[${slotLabel}] Isi Stok: ${finalInputQty} ${chosenCandidate.uomText || ''} -> Add Product...`);

    const applyQtyValue = () => {
      if (!currentStockInput.id) {
        currentStockInput.setAttribute('data-esb-opn-qty-active', '1');
      }
      const qtySel = currentStockInput.id
        ? `#${CSS.escape(currentStockInput.id)}`
        : '[data-esb-opn-qty-active="1"]';

      setInputAndEnter(currentStockInput, String(finalInputQty), false);
      window.dispatchEvent(
        new CustomEvent('esb:set-opname-qty', {
          detail: { selector: qtySel, qty: finalInputQty }
        })
      );
      if (!currentStockInput.id) {
        currentStockInput.removeAttribute('data-esb-opn-qty-active');
      }
    };

    applyQtyValue();
    await sleep(350);

    // Cek ulang jika karena lag AJAX UOM ESB barusan me-reset nilai Current Stock ke 0 padahal finalInputQty > 0
    if (finalInputQty > 0) {
      const readBack = parseFloat(String(currentStockInput.value || '0').replace(/,/g, ''));
      if (isNaN(readBack) || Math.abs(readBack - finalInputQty) > 0.01) {
        await sleep(300);
        applyQtyValue();
        await sleep(300);
      }
    }

    // 8. Klik tombol <a id="btnAdd" href="#" class="btn btn-primary">Add Product</a> & tunggu sabar sampai baris masuk!
    checkAbort();
    const btnAdd =
      document.getElementById('btnAdd') ||
      inputRow.querySelector('a#btnAdd, button#btnAdd, .btn-add-product') ||
      Array.from(document.querySelectorAll('a.btn-primary, button.btn-primary')).find((el) =>
        /add\s*product/i.test((el.textContent || '').trim())
      );

    if (!btnAdd) {
      return {
        success: false,
        reason: 'Tombol Add Product (#btnAdd) tidak ditemukan di halaman Stock Opname.'
      };
    }

    triggerClick(btnAdd);
    await sleep(450);

    // Tunggu hingga 15 detik (antisipasi lag saat tabel sudah >100 baris!) sampai #productNameInput kembali kosong!
    const waitAddClear = Date.now();
    let retriedAddClick = false;

    while (Date.now() - waitAddClear < 15000) {
      checkAbort();

      // Cek apakah muncul popup Bootbox peringatan (misal item duplikat)
      const alertDanger = document.querySelector('.bootbox.modal.in .bootbox-body, .swal2-html-container');
      if (alertDanger && isVisible(alertDanger)) {
        const msgTxt = (alertDanger.textContent || '').trim();
        const okBtn = document.querySelector(
          '.bootbox.modal.in button[data-bb-handler="ok"], .bootbox.modal.in button[data-bb-handler="confirm"], .bootbox.modal.in button.btn-primary, .swal2-confirm'
        );
        if (okBtn && isVisible(okBtn)) {
          triggerClick(okBtn);
          await sleep(350);
        }
        forceCleanModalsAndBackdrops();
        if ((document.querySelector('#productNameInput')?.value || '').trim() !== '') {
          // Kosongkan #productNameInput atau laporkan agar item berikutnya tidak nyangkut
          return {
            success: false,
            noRetry: true,
            reason: `Peringatan ESB saat Add Product: ${msgTxt || 'Produk sudah ada di tabel.'}`
          };
        }
      }

      const remainingVal = (document.querySelector('#productNameInput')?.value || '').trim();
      if (remainingVal === '') {
        await sleep(200); // Beri jeda inisialisasi inputmask baris baru agar tidak bentrok dengan item berikutnya
        break; // Sukses masuk ke tabel!
      }

      // Jika sudah 4 detik belum masuk karena klik pertama kena lag render, re-apply qty & klik #btnAdd 1x lagi
      if (!retriedAddClick && Date.now() - waitAddClear > 4000) {
        retriedAddClick = true;
        applyQtyValue();
        await sleep(200);
        triggerClick(btnAdd);
      }

      await sleep(220);
    }

    // Pastikan sekali lagi bersih dari overlay hitam yatim sebelum selesai
    forceCleanOnlyOrphanBackdrops();

    if ((document.querySelector('#productNameInput')?.value || '').trim() !== '') {
      return {
        success: false,
        reason: 'Halaman ESB terlalu berat saat menekan Add Product (timeout 15 detik).'
      };
    }

    return {
      success: true,
      esbName: chosenCandidate.productText,
      esbUnit: chosenCandidate.uomText || normalizeUom(sourceUnit),
      rawQty,
      rawUnit: sourceUnit,
      inputQty: finalInputQty,
      formula: chosenCandidate.conv.formula || ''
    };
  }
})();

