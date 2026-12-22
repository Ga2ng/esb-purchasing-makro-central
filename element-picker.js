/**
 * ESB Shortcut Manager - Element Picker Module
 * Menangani pemilihan elemen visual langsung pada halaman web ESB
 */

(function (root) {
  let isPicking = false;
  let activeElement = null;
  let overlayContainer = null;
  let highlightBox = null;
  let tooltipBox = null;
  let topBanner = null;
  let onSelectCallback = null;
  let onCancelCallback = null;

  // Cek apakah ID elemen tampak acak / auto-generated oleh framework
  function isDynamicId(id) {
    if (!id || typeof id !== 'string') return true;
    if (/^(ext-gen|ember|react-select|guid-|uid-|_ngcontent|\d+)/i.test(id)) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}/i.test(id)) return true; // UUID
    if (/\d{6,}/.test(id)) return true; // angka panjang
    return false;
  }

  // Bersihkan selector string
  function escapeAttr(val) {
    if (!val) return '';
    return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  // Buat Primary CSS Selector yang tangguh tanpa bergantung pada :nth-child
  function generatePrimarySelector(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
    const tagName = el.tagName.toLowerCase();

    // 1. Cek ID statis yang unik
    if (el.id && !isDynamicId(el.id)) {
      try {
        const idSelector = `#${CSS.escape(el.id)}`;
        if (document.querySelectorAll(idSelector).length === 1) {
          return idSelector;
        }
      } catch (e) {
        // Fallback jika CSS.escape gagal
      }
    }

    // 2. Cek atribut name
    const name = el.getAttribute('name');
    if (name) {
      const nameSelector = `${tagName}[name="${escapeAttr(name)}"]`;
      if (document.querySelectorAll(nameSelector).length === 1) {
        return nameSelector;
      }
    }

    // 3. Cek atribut data-testid / data-id / data-field
    for (const attr of ['data-testid', 'data-id', 'data-field', 'data-name', 'data-qa']) {
      const val = el.getAttribute(attr);
      if (val) {
        const dataSelector = `${tagName}[${attr}="${escapeAttr(val)}"]`;
        if (document.querySelectorAll(dataSelector).length === 1) {
          return dataSelector;
        }
      }
    }

    // 4. Cek placeholder
    const placeholder = el.getAttribute('placeholder');
    if (placeholder) {
      const phSelector = `${tagName}[placeholder="${escapeAttr(placeholder)}"]`;
      if (document.querySelectorAll(phSelector).length === 1) {
        return phSelector;
      }
    }

    // 5. Cek aria-label & aria-labelledby (penting untuk dropdown Select2)
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) {
      const ariaSelector = `${tagName}[aria-label="${escapeAttr(ariaLabel)}"]`;
      if (document.querySelectorAll(ariaSelector).length === 1) {
        return ariaSelector;
      }
    }

    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy && !isDynamicId(ariaLabelledBy)) {
      const ariaBySelector = `${tagName}[aria-labelledby="${escapeAttr(ariaLabelledBy)}"]`;
      if (document.querySelectorAll(ariaBySelector).length === 1) {
        return ariaBySelector;
      }
    }

    // 6. Cek type + class unik
    const type = el.getAttribute('type');
    const classes = Array.from(el.classList).filter(
      (c) => !/^(active|focus|hover|valid|invalid|ng-|ember-)/i.test(c)
    );
    if (classes.length > 0) {
      const classSelector = `${tagName}${type ? `[type="${type}"]` : ''}.${classes.map((c) => CSS.escape(c)).join('.')}`;
      if (document.querySelectorAll(classSelector).length === 1) {
        return classSelector;
      }
    }

    // 7. Kombinasi dengan container / modal / form terdekat
    const container = el.closest('form, .modal, [role="dialog"], .swal2-popup, .card, .panel, .box');
    if (container) {
      let containerPrefix = '';
      if (container.id && !isDynamicId(container.id)) {
        containerPrefix = `#${CSS.escape(container.id)} `;
      } else if (container.getAttribute('name')) {
        containerPrefix = `${container.tagName.toLowerCase()}[name="${escapeAttr(container.getAttribute('name'))}"] `;
      } else if (container.classList.length > 0) {
        const firstClass = container.classList[0];
        containerPrefix = `.${CSS.escape(firstClass)} `;
      }

      const candidate = `${containerPrefix}${tagName}${name ? `[name="${escapeAttr(name)}"]` : (placeholder ? `[placeholder="${escapeAttr(placeholder)}"]` : '')}`;
      if (candidate.trim() && candidate !== containerPrefix) {
        return candidate.trim();
      }
    }

    // 8. Fallback umum: gabungan tag + type / class
    let fallback = tagName;
    if (type) fallback += `[type="${type}"]`;
    if (name) fallback += `[name="${escapeAttr(name)}"]`;
    else if (classes.length > 0) fallback += `.${CSS.escape(classes[0])}`;

    return fallback;
  }

  // Buat Fallback Selector alternatif
  function generateFallbackSelector(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
    const tagName = el.tagName.toLowerCase();
    const type = el.getAttribute('type');
    const name = el.getAttribute('name');
    const placeholder = el.getAttribute('placeholder');
    const ariaLabel = el.getAttribute('aria-label');
    const classes = Array.from(el.classList).filter(
      (c) => !/^(active|focus|hover|valid|invalid|ng-|ember-)/i.test(c)
    );

    // Prioritaskan kombinasi yang berbeda dari primary selector
    if (placeholder) {
      return `${tagName}${type ? `[type="${type}"]` : ''}[placeholder="${escapeAttr(placeholder)}"]`;
    }

    if (ariaLabel) {
      return `${tagName}[aria-label="${escapeAttr(ariaLabel)}"]`;
    }

    if (name) {
      return `${tagName}[name="${escapeAttr(name)}"]`;
    }

    if (classes.length > 0) {
      return `${tagName}.${classes.slice(0, 2).map((c) => CSS.escape(c)).join('.')}`;
    }

    // Hierarchy fallback sederhana berbasis parent container tanpa nth-child
    const parent = el.parentElement;
    if (parent && parent.tagName.toLowerCase() !== 'body') {
      const parentTag = parent.tagName.toLowerCase();
      const parentClass = parent.classList.length > 0 ? `.${CSS.escape(parent.classList[0])}` : '';
      return `${parentTag}${parentClass} > ${tagName}${type ? `[type="${type}"]` : ''}`;
    }

    return `${tagName}${type ? `[type="${type}"]` : ''}`;
  }

  // Ekstrak informasi lengkap elemen yang dipilih
  function extractElementInfo(el) {
    const tagName = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || '').toLowerCase();
    const id = el.id || '';
    const name = el.getAttribute('name') || '';
    const className = typeof el.className === 'string' ? el.className.trim() : '';
    const placeholder = el.getAttribute('placeholder') || '';
    const ariaLabel = el.getAttribute('aria-label') || '';
    const textContent = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);

    const primarySelector = generatePrimarySelector(el);
    const fallbackSelector = generateFallbackSelector(el);

    // Deteksi tipe elemen khusus: Checkbox, Radio, Button
    const isCheckbox = (tagName === 'input' && (type === 'checkbox' || type === 'radio')) || el.getAttribute('role') === 'checkbox';
    const isButton = tagName === 'button' || type === 'button' || type === 'submit' || el.getAttribute('role') === 'button';

    // Tentukan aksi default: jika checkbox atau button, sarankan CLICK, selainnya FOCUS
    const suggestedAction = (isCheckbox || isButton) ? 'CLICK' : 'FOCUS';

    // Sarankan nama shortcut yang cerdas berdasarkan label, placeholder, atau name
    let suggestedName = '';
    if (isCheckbox) {
      const label = el.closest('label') || document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      const labelText = label ? label.textContent.trim().slice(0, 30) : '';
      suggestedName = labelText || (name ? `Checkbox ${name}` : 'Checkbox Option');
    } else if (placeholder) {
      suggestedName = placeholder;
    } else if (ariaLabel) {
      suggestedName = ariaLabel;
    } else if (name) {
      suggestedName = name.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    } else if (textContent && textContent.length <= 25) {
      suggestedName = textContent;
    } else {
      suggestedName = `${tagName.toUpperCase()} Input`;
    }

    return {
      tagName,
      type,
      id,
      name,
      className,
      placeholder,
      ariaLabel,
      textContent,
      primarySelector,
      fallbackSelector,
      suggestedName,
      isCheckbox,
      isButton,
      suggestedAction
    };
  }

  // Membuat visual overlay
  function createOverlayUI() {
    if (overlayContainer) return;

    overlayContainer = document.createElement('div');
    overlayContainer.id = '__esb_picker_container';
    overlayContainer.setAttribute('style', `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 2147483640;
    `);

    // Kotak highlight
    highlightBox = document.createElement('div');
    highlightBox.id = '__esb_picker_highlight';
    highlightBox.setAttribute('style', `
      position: fixed;
      pointer-events: none;
      border: 2px solid #06b6d4;
      background: rgba(6, 182, 212, 0.2);
      box-shadow: 0 0 12px rgba(6, 182, 212, 0.6);
      border-radius: 4px;
      display: none;
      z-index: 2147483641;
      transition: all 0.05s ease-out;
    `);

    // Tooltip info elemen yang di-hover
    tooltipBox = document.createElement('div');
    tooltipBox.id = '__esb_picker_tooltip';
    tooltipBox.setAttribute('style', `
      position: fixed;
      pointer-events: none;
      background: #0f172a;
      color: #38bdf8;
      border: 1px solid #0284c7;
      padding: 4px 8px;
      border-radius: 4px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
      display: none;
      z-index: 2147483642;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.5);
    `);

    // Top banner instruksi
    topBanner = document.createElement('div');
    topBanner.id = '__esb_picker_banner';
    topBanner.setAttribute('style', `
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: #0f172a;
      border: 1px solid #06b6d4;
      color: #f8fafc;
      padding: 8px 16px;
      border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 12px;
      z-index: 2147483645;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
      pointer-events: auto;
    `);

    topBanner.innerHTML = `
      <span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#06b6d4; animation: esbPulse 1.5s infinite;"></span>
      <span><strong>Mode Pemilihan Elemen Aktif:</strong> Klik elemen form ESB untuk memilih | Tekan <kbd style="background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #475569; font-size:11px;">ESC</kbd> untuk batal</span>
      <button id="__esb_cancel_btn" style="background:#ef4444; color:#fff; border:none; padding:4px 10px; border-radius:4px; font-size:12px; font-weight:600; cursor:pointer; margin-left:8px;">Batal</button>
    `;

    // Tambahkan keyframe style untuk pulse
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      @keyframes esbPulse {
        0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(6, 182, 212, 0.7); }
        70% { transform: scale(1.1); box-shadow: 0 0 0 6px rgba(6, 182, 212, 0); }
        100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }
      }
    `;
    document.head.appendChild(styleEl);

    overlayContainer.appendChild(highlightBox);
    overlayContainer.appendChild(tooltipBox);
    document.body.appendChild(overlayContainer);
    document.body.appendChild(topBanner);

    const cancelBtn = document.getElementById('__esb_cancel_btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        cancelPicker();
      });
    }
  }

  function renderHighlightForTarget(el) {
    if (!highlightBox || !tooltipBox || !el) return;

    const rect = el.getBoundingClientRect();

    highlightBox.style.display = 'block';
    highlightBox.style.top = `${rect.top}px`;
    highlightBox.style.left = `${rect.left}px`;
    highlightBox.style.width = `${rect.width}px`;
    highlightBox.style.height = `${rect.height}px`;
    highlightBox.style.borderColor = '#06b6d4';
    highlightBox.style.background = 'rgba(6, 182, 212, 0.2)';
    highlightBox.style.boxShadow = '0 0 12px rgba(6, 182, 212, 0.6)';

    const tag = el.tagName.toLowerCase();
    const idStr = el.id ? `#${el.id}` : '';
    const classStr = el.classList.length > 0 ? `.${el.classList[0]}` : '';
    const nameStr = el.getAttribute('name') ? `[name="${el.getAttribute('name')}"]` : '';
    const tooltipText = `${tag}${idStr}${nameStr || classStr}`;

    tooltipBox.textContent = tooltipText.length > 40 ? tooltipText.slice(0, 37) + '...' : tooltipText;
    tooltipBox.style.display = 'block';
    tooltipBox.style.borderColor = '#0284c7';
    tooltipBox.style.color = '#38bdf8';

    let tooltipTop = rect.top - 28;
    if (tooltipTop < 10) {
      tooltipTop = rect.bottom + 6;
    }
    tooltipBox.style.top = `${tooltipTop}px`;
    tooltipBox.style.left = `${Math.max(10, rect.left)}px`;
  }

  function removeOverlayUI() {
    if (overlayContainer && overlayContainer.parentNode) {
      overlayContainer.parentNode.removeChild(overlayContainer);
    }
    if (topBanner && topBanner.parentNode) {
      topBanner.parentNode.removeChild(topBanner);
    }
    overlayContainer = null;
    highlightBox = null;
    tooltipBox = null;
    topBanner = null;
  }

  // Update posisi highlight mengikuti kursor
  function onMouseMove(e) {
    if (!isPicking) return;

    // Abaikan elemen picker sendiri
    if (
      e.target === topBanner ||
      (topBanner && topBanner.contains(e.target)) ||
      e.target === highlightBox ||
      e.target === tooltipBox ||
      e.target === overlayContainer
    ) {
      return;
    }

    activeElement = e.target;
    renderHighlightForTarget(activeElement);
  }

  // Intersepsi klik saat mode picker aktif
  function onElementClick(e) {
    if (!isPicking) return;

    if (e.target.id === '__esb_cancel_btn') {
      return;
    }

    // Cegah aksi asli elemen ESB (form submit, link navigate, popup toggle)
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const target = activeElement || e.target;
    if (!target || target === document.body || target === document.documentElement) {
      return;
    }

    const info = extractElementInfo(target);
    stopPicker();

    if (typeof onSelectCallback === 'function') {
      onSelectCallback(info);
    }
  }

  // Tangani tombol keyboard ESC untuk membatalkan
  function onKeyDown(e) {
    if (!isPicking) return;
    if (e.key === 'Escape' || e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelPicker();
    }
  }

  function startPicker(onSelect, onCancel) {
    if (isPicking) return;
    isPicking = true;
    onSelectCallback = onSelect;
    onCancelCallback = onCancel;

    createOverlayUI();

    // Pasang listener di fase capture (true) agar mendahului event handler web ESB
    window.addEventListener('mousemove', onMouseMove, true);
    window.addEventListener('click', onElementClick, true);
    window.addEventListener('mousedown', preventDefaultEvent, true);
    window.addEventListener('mouseup', preventDefaultEvent, true);
    window.addEventListener('keydown', onKeyDown, true);
  }

  function preventDefaultEvent(e) {
    if (!isPicking) return;
    if (e.target.id === '__esb_cancel_btn') return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }

  function stopPicker() {
    isPicking = false;
    window.removeEventListener('mousemove', onMouseMove, true);
    window.removeEventListener('click', onElementClick, true);
    window.removeEventListener('mousedown', preventDefaultEvent, true);
    window.removeEventListener('mouseup', preventDefaultEvent, true);
    window.removeEventListener('keydown', onKeyDown, true);
    removeOverlayUI();
  }

  function cancelPicker() {
    stopPicker();
    if (typeof onCancelCallback === 'function') {
      onCancelCallback();
    }
  }

  const ElementPicker = {
    isPicking() {
      return isPicking;
    },
    start: startPicker,
    stop: stopPicker,
    cancel: cancelPicker,
    extractElementInfo
  };

  root.ESBElementPicker = ElementPicker;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
