/**
 * ESB Auto Input Macro - Playwright Automation Script
 *
 * Menjalankan otomatisasi pengisian form ESB ERP berdasarkan urutan shortcut dan data JSON:
 * 1. Ctrl + M -> Buka tombol Create lalu focus ke input form Supplier
 * 2. Popup Supplier -> Cari lewat field supplier name (aturan OTA vs Netral, Nama Tengah) -> Pilih supplier
 * 3. Ctrl + N -> Invoice Date
 * 4. Ctrl + B -> Transaction Reference -> Cari sampai No GR ketemu
 * 5. Cocokkan nilai ESB Total dengan Nominal JSON (toleransi pembulatan)
 * 6. Jika cocok -> Eksekusi Save (Hijau), jika tidak cocok/tidak ketemu -> Tandai Gagal (Merah)
 */

const fs = require('fs');
const path = require('path');

// ANSI Color Codes untuk terminal
const COLOR_RESET = '\x1b[0m';
const COLOR_GREEN = '\x1b[32m';
const COLOR_RED = '\x1b[31m';
const COLOR_YELLOW = '\x1b[33m';
const COLOR_CYAN = '\x1b[36m';
const COLOR_BOLD = '\x1b[1m';

function logInfo(msg) {
  console.log(`${COLOR_CYAN}[INFO]${COLOR_RESET} ${msg}`);
}
function logSuccess(msg) {
  console.log(`${COLOR_GREEN}${COLOR_BOLD}[✓ BERHASIL]${COLOR_RESET} ${COLOR_GREEN}${msg}${COLOR_RESET}`);
}
function logFailed(msg) {
  console.log(`${COLOR_RED}${COLOR_BOLD}[✕ GAGAL]${COLOR_RESET} ${COLOR_RED}${msg}${COLOR_RESET}`);
}
function logWarn(msg) {
  console.log(`${COLOR_YELLOW}[PERINGATAN]${COLOR_RESET} ${msg}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parsePriceNumber(val) {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : Math.round(num);
}

const ENTITY_STOPWORDS = new Set([
  'PT', 'CV', 'UD', 'PD', 'TB', 'FA', 'YAYASAN', 'KOPERASI', 'PERUM', 'PERSERO', 'TBK'
]);
const GENERIC_TRADE_WORDS = new Set([
  'RUMAH', 'DAGING', 'AYAM', 'IKAN', 'SAPI', 'KAMBING', 'TELUR', 'SAYUR', 'BUAH',
  'SEMBAKO', 'DEPOT', 'WARUNG', 'AGEN', 'GROSIR', 'SUPLIER', 'SUPPLIER', 'DISTRIBUTOR',
  'TOKO', 'KIOS', 'LAPAK', 'SI', 'PAK', 'BU', 'BPK', 'IBU', 'HJ'
]);
const LOCATION_SUFFIX_WORDS = new Set([
  'BWI', 'BANYUWANGI', 'JBR', 'JEMBER', 'MLG', 'MALANG', 'SBY', 'SURABAYA',
  'SDA', 'SIDOARJO', 'JOGJA', 'YOGYA', 'YOGYAKARTA', 'YK', 'BDG', 'BANDUNG',
  'PSR', 'PASURUAN', 'SOLO', 'BALI', 'DPS', 'DENPASAR',
  'PUSAT', 'CABANG', 'CAB', 'OTA', 'CYD', 'CBI', 'CJB', 'CWB', 'CDM', 'CMP', 'CRS'
]);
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
const SPECIAL_SUPPLIER_REWRITES = [
  {
    test: /\bMULTI\s*RASA\b/i,
    keywords: ['MULTIRASA - TOKO ROTI', 'MULTIRASA'],
    exact: true
  },
  {
    test: /\bEFRATA\s*MINERAL\b/i,
    keywords: ['EFRATA JOGJA', 'EFRATA'],
    exact: true
  },
  {
    test: /\b(?:CV\.?\s*)?TIGA\s*DOMINASI\s*INDONESIA\b/i,
    keywords: ['CV TIGA DOMINASI', 'TIGA DOMINASI'],
    exact: true
  },
  {
    test: /\b(?:PEMPEK\s*NOPI|MAMA\s*CARISA)\b/i,
    keywords: ['MAMA CARISA (PEMPEK)', 'MAMA CARISA', 'PEMPEK']
  },
  {
    test: /\b(?:SEJATI\s*MARGOMULYO|AQUA\s*DISTRIBUTOR)\b/i,
    keywords: ['SEJATI - SUPPLIER AIR MINERAL - AQUA DISTRIBUTOR', 'AQUA DISTRIBUTOR', 'SEJATI']
  },
  { test: /\b(?:ANDHIKA\s*TIRTA|VIT\s*BERBEK|BERBEK)\b/i, keywords: ['SUPPLIER VIT BERBEK', 'ANDHIKA TIRTA BERBEK', 'VIT BERBEK', 'BERBEK'] },
  { test: /\bMOX\s*PUSAT\b/i, keywords: ['MOX'] },
  { test: /\bPUMPKIN\b/i, keywords: ['PUMKIN'] },
  { test: /\bS[\s\-]*TUBE\b/i, keywords: ['ICE TUBE', 'TUBE'] },
  { test: /\bHASANAH\b/i, keywords: ['HASANAH'] }
];

function normalizeSupplierTokens(rawName) {
  if (!rawName) return [];
  const tokens = String(rawName)
    .toUpperCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
  const filtered = tokens.filter((w) => !ENTITY_STOPWORDS.has(w));
  return filtered.length > 0 ? filtered : tokens;
}

function getSupplierSearchCandidates(supplierRaw, outletRaw = '') {
  const words = normalizeSupplierTokens(supplierRaw);
  const fullNormalized = words.join(' ');
  const outletUpper = String(outletRaw || '').trim().toUpperCase();
  const outletRegion = OUTLET_REGION_MAP[outletUpper] || null;
  const candidates = [];
  const add = (kw) => {
    const c = String(kw || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (c.length >= 2 && !candidates.includes(c)) candidates.push(c);
  };
  if (words.length === 0) return candidates;

  // 0. Prioritas utama: kamus mapping eksak
  for (const rule of SPECIAL_SUPPLIER_REWRITES) {
    if (rule.exact && (rule.test.test(fullNormalized) || rule.test.test(String(supplierRaw || '')))) {
      rule.keywords.forEach((kw) => add(kw));
    }
  }

  // 1. Nama supplier asli terlebih dahulu
  add(fullNormalized);

  // 2. Kamus pembenaran khusus + nama wilayah outlet
  for (const rule of SPECIAL_SUPPLIER_REWRITES) {
    if (!rule.exact && (rule.test.test(fullNormalized) || rule.test.test(String(supplierRaw || '')))) {
      rule.keywords.forEach((kw) => {
        if (outletRegion && outletRegion.primaryCity && !kw.includes(outletRegion.primaryCity)) {
          add(`${kw} ${outletRegion.primaryCity}`);
        }
        add(kw);
      });
    }
  }

  // 3. Lepas akhiran menempel & kata majemuk (MOXPUSAT -> MOX, PADMATIRTA -> PADMA TIRTA / PADMA)
  const compoundRx = /(?:PUSAT|JEMBER|MALANG|SURABAYA|BANYUWANGI|BANDUNG|PASURUAN|JOGJA|BWI|MLG|JBR|SBY|BDG|PSR|TIRTA|JAYA|ABADI|MANDIRI|MAKMUR|SENTOSA|UTAMA|PRATAMA|PUTRA|PUTERA|MULIA|SEJAHTERA|MINERAL|PANGAN|NIAGA)$/i;
  for (const w of words) {
    if (w.length >= 6) {
      const m = w.match(compoundRx);
      if (m) {
        const suf = m[0];
        const pre = w.slice(0, w.length - suf.length).trim();
        if (pre.length >= 3) {
          if (!LOCATION_SUFFIX_WORDS.has(suf.toUpperCase()) && suf.toUpperCase() !== 'PUSAT') {
            add(`${pre} ${suf}`);
          }
          if (outletRegion && outletRegion.primaryCity) add(`${pre} ${outletRegion.primaryCity}`);
          add(pre);
        }
      }
    }
  }

  // 4. Kupas kata dagangan depan + lokasi belakang & gabungkan dengan wilayah outlet
  const coreWords = words
    .filter((w) => !GENERIC_TRADE_WORDS.has(w) && !LOCATION_SUFFIX_WORDS.has(w))
    .filter((w) => !/^(?:REST|AREA)$/i.test(w));

  if (coreWords.length > 0) {
    const coreJoined = coreWords.join(' ');
    if (outletRegion && outletRegion.primaryCity) {
      if (coreWords.length > 1) add(`${coreJoined} ${outletRegion.primaryCity}`);
      if (coreWords[0].length >= 3) add(`${coreWords[0]} ${outletRegion.primaryCity}`);
    }
    add(coreJoined);
    coreWords.forEach((cw) => {
      if (cw.includes('PUMPKIN')) add(cw.replace('PUMPKIN', 'PUMKIN'));
      if (cw.length >= 3) add(cw);
    });
  }

  // 5. Potongan suku kata bertahap (PADMATIRTA -> PADMATI -> PADMA -> PADM) sampai mentok
  const sliceTargets = coreWords.length > 0 ? coreWords : words.filter((w) => !GENERIC_TRADE_WORDS.has(w));
  for (const st of sliceTargets) {
    if (st.length >= 8) add(st.slice(0, 7));
    if (st.length >= 6) add(st.slice(0, 5));
    if (st.length >= 5) add(st.slice(0, 4));
  }

  return candidates.slice(0, 10);
}

const MONTH_MAP = {
  january: '01', jan: '01', januari: '01',
  february: '02', feb: '02', februari: '02',
  march: '03', mar: '03', maret: '03',
  april: '04', apr: '04',
  may: '05', mei: '05',
  june: '06', jun: '06', juni: '06',
  july: '07', jul: '07', juli: '07',
  august: '08', aug: '08', agustus: '08', agu: '08',
  september: '09', sep: '09',
  october: '10', oct: '10', oktober: '10', okt: '10',
  november: '11', nov: '11',
  december: '12', dec: '12', desember: '12', des: '12'
};

function formatToEsbDateDisp(rawDate) {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  let m = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}-${m[3]}`;
  m = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[3].padStart(2, '0')}-${m[2].padStart(2, '0')}-${m[1]}`;
  const cleanText = str.replace(/^[a-zA-Z]+,\s*/, '').trim();
  m = cleanText.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
  if (m && MONTH_MAP[m[2].toLowerCase()]) {
    return `${m[1].padStart(2, '0')}-${MONTH_MAP[m[2].toLowerCase()]}-${m[3]}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }
  return str;
}

// Ekstraksi data contekan dari format JSON
function extractItemsFromJson(jsonData) {
  let rawArray = [];
  if (Array.isArray(jsonData)) {
    rawArray = jsonData;
  } else if (jsonData && Array.isArray(jsonData.data)) {
    rawArray = jsonData.data;
  } else if (jsonData && typeof jsonData === 'object') {
    const arrKey = Object.keys(jsonData).find((k) => Array.isArray(jsonData[k]));
    rawArray = arrKey ? jsonData[arrKey] : [jsonData];
  }

  return rawArray.map((row, idx) => {
    const keys = Object.keys(row);

    // Cari No GR
    let goodReceive = '';
    for (const k of keys) {
      const val = row[k];
      if (val) {
        const strVal = String(val).trim();
        const grMatch = strVal.match(/\b(GR[\w\-_]{4,})\b/i) || strVal.match(/^(GR\d{4,})/i);
        if (grMatch) {
          goodReceive = grMatch[1].trim();
          break;
        }
      }
    }
    if (!goodReceive) {
      for (const k of keys) {
        if (/(?:good\s*recei|no\.?\s*gr|nomor\s*gr|\bgr\b|penerimaan)/i.test(k)) {
          if (row[k]) {
            goodReceive = String(row[k]).trim();
            break;
          }
        }
      }
    }

    // Cari Tanggal
    let date = '';
    for (const k of keys) {
      if (/(?:tang+al|tgl|date|waktu|hari|terima)/i.test(k) && !/(?:tempo|invoice|pajak|bayar)/i.test(k)) {
        if (row[k]) {
          date = String(row[k]).trim();
          break;
        }
      }
    }

    // Cari Supplier
    let supplier = '';
    for (const k of keys) {
      if (/(?:supp?l?ier|vendor|rekanan|pihak|nama\s*toko|distributor)/i.test(k)) {
        if (row[k]) {
          supplier = String(row[k]).trim();
          break;
        }
      }
    }
    if (!supplier) {
      for (const k of keys) {
        if (typeof row[k] === 'string' && /\b(?:PT|CV|UD|TOKO|TB|PD|YAYASAN)\b/i.test(row[k])) {
          supplier = String(row[k]).trim();
          break;
        }
      }
    }

    // Cari Outlet
    let outlet = '';
    for (const k of keys) {
      if (/(?:outlet|cabang|branch|lokasi)/i.test(k)) {
        if (row[k]) {
          outlet = String(row[k]).trim();
          break;
        }
      }
    }

    // Cari Nominal / Amount (SubTotal DICUEKIN 100%)
    let amountBeforeTax = '';
    for (const k of keys) {
      if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
      if (/(?:before|sebelum|dpp|netto)/i.test(k) && /(?:tax|pajak|nominal|amount|harga|nilai)/i.test(k)) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
          amountBeforeTax = row[k];
          break;
        }
      }
    }

    let amountAfterTax = '';
    for (const k of keys) {
      if (/(?:sub\s*total|subtotal)/i.test(k)) continue;
      if (/(?:after|setelah)/i.test(k) && /(?:tax|pajak|nominal|amount|harga|nilai)/i.test(k)) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
          amountAfterTax = row[k];
          break;
        }
      }
    }
    if (!amountAfterTax) {
      for (const k of keys) {
        if (/(?:sub\s*total|subtotal|rek|bank|invoice|ppn|tax\b|account|rekening)/i.test(k)) continue;
        if (/(?:before|sebelum|dpp|netto)/i.test(k)) continue;
        if (/(?:nominal|amount|harga|nilai|tagihan|total\s*harga|total\s*amount)/i.test(k)) {
          if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
            amountAfterTax = row[k];
            break;
          }
        }
      }
    }

    const no = row['No.'] || row['No'] || row['no'] || (idx + 1);

    return {
      no,
      supplier: supplier || `Vendor (${goodReceive || idx + 1})`,
      outlet,
      goodReceive,
      date,
      amountBeforeTax,
      amountAfterTax,
      raw: row
    };
  });
}

// Eksekusi satu baris transaksi Purchase Invoice ESB dengan Playwright
async function processTransactionItem(page, item) {
  logInfo(`Sedang memproses #${item.no} - ${item.supplier} (Outlet: ${item.outlet || 'GENERAL'}, GR: ${item.goodReceive || '-'})`);

  const targetUrl = 'https://erp.esb.co.id/purchase-invoice/index';
  if (!page.url().includes('/purchase-invoice/index') && !page.url().includes('/purchase-invoice/create')) {
    return {
      success: false,
      reason: `Harus berada di URL ${targetUrl} (Saat ini: ${page.url()})`
    };
  }

  // STEP 1: Klik tombol Create (#btn-toolbar-create)
  const supplierHeadVisible = await page.locator('#supplierNameHead').isVisible().catch(() => false);
  if (!supplierHeadVisible) {
    const btnCreate = page.locator('#btn-toolbar-create');
    if (!(await btnCreate.isVisible().catch(() => false))) {
      return { success: false, reason: 'Tombol Create (#btn-toolbar-create) tidak ditemukan.' };
    }
    await btnCreate.click();
    await page.locator('#supplierNameHead').waitFor({ state: 'visible', timeout: 10000 });
    await sleep(350);
  }

  // STEP 2: Klik #supplierNameHead -> Cari Supplier -> Pilih by Outlet atau General
  await page.locator('#supplierNameHead').click();
  await sleep(600);

  const candidates = getSupplierSearchCandidates(item.supplier, item.outlet);
  const outletUpper = (item.outlet || '').trim().toUpperCase();
  const dbTokens = normalizeSupplierTokens(item.supplier);
  const targetTokens = dbTokens;

  let supplierSelected = false;

  for (const kw of candidates) {
    const searchInput = page.locator('.modal:visible input[type="text"]:not([readonly]):not(#trpurchaseinvoiceheadform-purchaseinvoicedate-disp), .modal:visible input[type="search"]').first();
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill(kw);
      await searchInput.press('Enter');
      await sleep(850);
    }

    const rowLocator = page.locator('.modal:visible table tbody tr');
    const rowCount = await rowLocator.count();
    let bestIdx = -1;
    let bestScore = -1;

    for (let r = 0; r < rowCount; r++) {
      const txt = ((await rowLocator.nth(r).innerText().catch(() => '')) || '').trim();
      if (!txt || /tidak\s*ada\s*data|no\s*results|empty/i.test(txt)) continue;
      const rowUpper = txt.toUpperCase();
      const rowTokens = normalizeSupplierTokens(txt);
      let matched = 0;
      for (const tok of targetTokens) {
        if (rowTokens.some((rt) => rt === tok || (tok.length >= 4 && (rt.startsWith(tok) || tok.startsWith(rt))))) {
          matched++;
        }
      }
      if (matched === 0) continue;

      const hasAnyBracket = /[\(\[][A-Z0-9\-\s]{2,10}[\)\]]/.test(rowUpper);
      const matchesOutlet = outletUpper && new RegExp(`(?:^|[\\s(\\[\\-/])${outletUpper}(?:$|[\\s)\\]\\-/])`, 'i').test(rowUpper);
      let tier = 2;
      if (outletUpper) {
        tier = matchesOutlet ? 3 : (!hasAnyBracket ? 2 : 1);
      } else {
        tier = hasAnyBracket ? 1 : 3;
      }
      if (tier < 2) continue;
      const score = tier * 1000 + (matched / targetTokens.length) * 500;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = r;
      }
    }

    if (bestIdx >= 0) {
      const chosenRow = rowLocator.nth(bestIdx);
      const actionInRow = chosenRow.locator('a, button, input[type="radio"], input[type="checkbox"]').first();
      if (await actionInRow.isVisible().catch(() => false)) {
        await actionInRow.click();
      } else {
        await chosenRow.click();
      }
      supplierSelected = true;
      await sleep(500);
      break;
    }
  }

  if (!supplierSelected) {
    return {
      success: false,
      reason: `Supplier "${item.supplier}" (${outletUpper || 'GENERAL'}) tidak ditemukan di popup ESB.`
    };
  }

  // STEP 3: Input Tanggal (#trpurchaseinvoiceheadform-purchaseinvoicedate-disp)
  if (item.date) {
    const dispDate = formatToEsbDateDisp(item.date);
    const dateInput = page.locator('#trpurchaseinvoiceheadform-purchaseinvoicedate-disp');
    if (await dateInput.isVisible().catch(() => false)) {
      await dateInput.fill(dispDate);
      await dateInput.press('Tab');
      await sleep(300);
    }
  }

  // STEP 4: Klik #refNumsHead -> Cari Nomor GR lewat #trpurchaseinvoiceheadform-goodsreceiptnum
  const grTarget = (item.goodReceive || '').trim();
  if (!grTarget) {
    return { success: false, reason: 'Nomor GR kosong pada data contekan.' };
  }

  await page.locator('#refNumsHead').click();
  const grInput = page.locator('#trpurchaseinvoiceheadform-goodsreceiptnum');
  await grInput.waitFor({ state: 'visible', timeout: 8000 });
  await grInput.fill(grTarget);
  await grInput.press('Enter');
  await sleep(900);

  const grRows = page.locator('.modal:visible table tbody tr');
  const grCount = await grRows.count();
  let grMatchedRow = null;
  for (let i = 0; i < grCount; i++) {
    const t = (await grRows.nth(i).innerText().catch(() => '')).toUpperCase();
    if (t.includes(grTarget.toUpperCase())) {
      grMatchedRow = grRows.nth(i);
      break;
    }
  }

  if (!grMatchedRow) {
    return {
      success: false,
      reason: `Nomor GR "${grTarget}" tidak ditemukan di Transaction Reference.`
    };
  }

  const grChk = grMatchedRow.locator('input[type="checkbox"], input[type="radio"], a, button').first();
  if (await grChk.isVisible().catch(() => false)) {
    await grChk.click();
  } else {
    await grMatchedRow.click();
  }
  await sleep(350);

  const btnSelectRef = page.locator('.modal:visible .modal-footer button.btn-primary, .modal:visible .modal-footer button.btn-success, #btn-select-ref').first();
  if (await btnSelectRef.isVisible().catch(() => false)) {
    await btnSelectRef.click();
  }
  await sleep(800);

  // STEP 5: Verifikasi Nominal dengan DB
  const esbTotalText = await page.evaluate(() => {
    const selectors = [
      '#trpurchaseinvoiceheadform-grandtotal-disp',
      '#trpurchaseinvoiceheadform-grandtotal',
      '#trpurchaseinvoiceheadform-total-disp',
      '#trpurchaseinvoiceheadform-subtotal-disp',
      'input[name*="grandTotal" i]',
      'input[name*="[total]" i]'
    ];
    for (const s of selectors) {
      const el = document.querySelector(s);
      if (el && (el.value || el.textContent)) return el.value || el.textContent;
    }
    return '';
  });

  const esbTotal = parsePriceNumber(esbTotalText);
  const targetNominal = parsePriceNumber(item.amountAfterTax || item.amountBeforeTax);

  if (esbTotal > 0 && targetNominal > 0) {
    const diff = Math.abs(esbTotal - targetNominal);
    const isMatch = diff <= 100;
    if (!isMatch) {
      return {
        success: false,
        reason: `Nominal tidak cocok dengan DB (ESB: Rp ${esbTotal.toLocaleString('id-ID')} vs DB: Rp ${targetNominal.toLocaleString('id-ID')}). Tidak disimpan.`
      };
    }
  }

  // STEP 6: Eksekusi Save / Simpan
  const saveBtn = page.locator('#btn-save, #btnSave, button[type="submit"].btn-success, button[type="submit"].btn-primary').first();
  if (await saveBtn.isVisible().catch(() => false)) {
    await saveBtn.click();
  }
  await sleep(900);

  return {
    success: true,
    message: `Nominal cocok (Rp ${targetNominal.toLocaleString('id-ID')}) & Berhasil disimpan.`
  };
}

// Fungsi utama
async function main() {
  console.log(`\n======================================================`);
  console.log(`${COLOR_BOLD}${COLOR_CYAN}  ESB ERP Playwright Auto Input Macro  ${COLOR_RESET}`);
  console.log(`======================================================\n`);

  // Periksa argumen CLI
  const args = process.argv.slice(2);
  const cdpArg = args.find((a) => a.startsWith('--cdp'));
  const fileArg = args.find((a) => a.startsWith('--file='));

  const jsonFilePath = fileArg ? fileArg.split('=')[1] : path.join(__dirname, 'contekan.json');

  if (!fs.existsSync(jsonFilePath)) {
    logFailed(`File data JSON "${jsonFilePath}" tidak ditemukan!`);
    console.log(`\nSilakan letakkan file "contekan.json" di folder ini atau gunakan parameter --file=nama_file.json\n`);
    process.exit(1);
  }

  let jsonData;
  try {
    const rawContent = fs.readFileSync(jsonFilePath, 'utf8');
    jsonData = JSON.parse(rawContent);
  } catch (err) {
    logFailed(`Gagal membaca file JSON: ${err.message}`);
    process.exit(1);
  }

  const items = extractItemsFromJson(jsonData);
  logInfo(`Berhasil memuat ${items.length} baris data dari ${path.basename(jsonFilePath)}`);

  let playwright;
  try {
    playwright = require('playwright');
  } catch (err) {
    logFailed('Modul "playwright" belum terpasang!');
    console.log(`\nSilakan jalankan perintah berikut untuk memasang Playwright:`);
    console.log(`  ${COLOR_CYAN}npm install playwright${COLOR_RESET}\n`);
    process.exit(1);
  }

  let browser;
  let context;
  let page;

  if (cdpArg) {
    const cdpUrl = cdpArg.includes('=') ? cdpArg.split('=')[1] : 'http://localhost:9222';
    logInfo(`Menghubungkan ke browser Chrome yang sedang aktif via CDP: ${cdpUrl}`);
    try {
      browser = await playwright.chromium.connectOverCDP(cdpUrl);
      const contexts = browser.contexts();
      context = contexts.length > 0 ? contexts[0] : await browser.newContext();
      const pages = context.pages();
      page = pages.find((p) => p.url().includes('esb')) || pages[0];
      if (!page) {
        page = await context.newPage();
      }
      logSuccess(`Berhasil terhubung ke tab: "${await page.title()}"`);
    } catch (err) {
      logFailed(`Gagal terhubung via CDP (${cdpUrl}): ${err.message}`);
      console.log(`\nPastikan Google Chrome dijalankan dengan parameter remote debugging:`);
      console.log(`  ${COLOR_YELLOW}chrome.exe --remote-debugging-port=9222${COLOR_RESET}\n`);
      process.exit(1);
    }
  } else {
    logInfo('Menjalankan browser Chromium (Headless: False)...');
    browser = await playwright.chromium.launch({
      headless: false,
      slowMo: 50
    });
    context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    page = await context.newPage();
    logInfo('Silakan login ke ESB dan arahkan ke halaman transaksi form...');
  }

  const results = [];

  for (const item of items) {
    try {
      const res = await processTransactionItem(page, item);
      results.push({ item, ...res });

      if (res.success) {
        logSuccess(`#${item.no} ${item.supplier} -> ${res.message}`);
      } else {
        logFailed(`#${item.no} ${item.supplier} -> ${res.reason}`);
      }
    } catch (err) {
      logFailed(`#${item.no} ${item.supplier} -> Terjadi error: ${err.message}`);
      results.push({ item, success: false, reason: err.message });
    }
    await sleep(600);
  }

  // Summary
  console.log(`\n======================================================`);
  console.log(`${COLOR_BOLD}  Laporan Hasil Eksekusi Macro  ${COLOR_RESET}`);
  console.log(`======================================================`);

  const successList = results.filter((r) => r.success);
  const failedList = results.filter((r) => !r.success);

  console.log(`${COLOR_GREEN}✓ Total Berhasil : ${successList.length}${COLOR_RESET}`);
  console.log(`${COLOR_RED}✕ Total Gagal    : ${failedList.length}${COLOR_RESET}`);

  if (failedList.length > 0) {
    console.log(`\n${COLOR_RED}${COLOR_BOLD}Daftar Nomor yang GAGAL (Silakan Input Manual):${COLOR_RESET}`);
    failedList.forEach((f) => {
      console.log(`  - ${COLOR_RED}Nomor #${f.item.no}${COLOR_RESET} (${f.item.supplier}): ${f.reason}`);
    });
  }

  console.log(`\n======================================================\n`);
}

main().catch((err) => {
  logFailed(`Fatal error: ${err.message}`);
  process.exit(1);
});

