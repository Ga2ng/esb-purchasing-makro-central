/**
 * ESB Shortcut Manager - Shortcut Manager & Keyboard Listener
 * Menangani pendaftaran, pencocokan keyboard shortcut, dan pemindahan fokus elemen
 */

(function (root) {
  let shortcutsList = [];
  let isListenerAttached = false;
  let toastContainer = null;

  // Format event keyboard menjadi representasi string kanonikal (contoh: "Alt + Z", "Ctrl + Shift + F")
  function formatKeyEvent(e) {
    // Abaikan jika yang ditekan hanya tombol modifier itu sendiri
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
      return null;
    }

    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    if (e.metaKey) parts.push('Meta');

    let key = e.key;

    // Normalisasi nama tombol
    if (key === ' ') {
      key = 'Space';
    } else if (key.length === 1) {
      key = key.toUpperCase();
    } else if (key.startsWith('Arrow')) {
      key = key.replace('Arrow', ''); // Up, Down, Left, Right
    }

    parts.push(key);
    return parts.join(' + ');
  }

  // Cek apakah elemen saat ini terlihat (visible) di layar
  function isElementVisible(el) {
    if (!el) return false;
    // Elemen tersembunyi dengan display none atau visibility hidden
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    // Cek offsetParent (kecuali fixed/sticky atau element root)
    if (el.offsetParent === null && style.position !== 'fixed' && style.position !== 'sticky') {
      return false;
    }
    return true;
  }

  // Cari elemen berdasarkan selector utama, fallback, dan pencarian kontekstual modal ESB
  function findTargetElement(shortcut) {
    let el = null;

    // 1. Coba primary selector
    if (shortcut.primarySelector) {
      try {
        const found = document.querySelectorAll(shortcut.primarySelector);
        for (const item of found) {
          if (isElementVisible(item)) {
            el = item;
            break;
          }
        }
        if (!el && found.length > 0) {
          el = found[0]; // fallback jika visibilitas ambigu
        }
      } catch (err) {
        console.warn('[ESBShortcut] Primary selector invalid:', shortcut.primarySelector, err);
      }
    }

    // 2. Coba fallback selector jika primary gagal atau elemen tidak terlihat
    if ((!el || !isElementVisible(el)) && shortcut.fallbackSelector) {
      try {
        const foundFallback = document.querySelectorAll(shortcut.fallbackSelector);
        for (const item of foundFallback) {
          if (isElementVisible(item)) {
            el = item;
            break;
          }
        }
        if (!el && foundFallback.length > 0) {
          el = foundFallback[0];
        }
      } catch (err) {
        console.warn('[ESBShortcut] Fallback selector invalid:', shortcut.fallbackSelector, err);
      }
    }

    // 3. Jika elemen berada dalam modal yang sedang aktif/terbuka
    if (!el || !isElementVisible(el)) {
      const activeModals = document.querySelectorAll(
        '.modal.show, .modal.in, [role="dialog"]:not([aria-hidden="true"]), .swal2-container, .popup.active'
      );
      for (const modal of activeModals) {
        try {
          if (shortcut.primarySelector) {
            const inModal = modal.querySelector(shortcut.primarySelector);
            if (inModal && isElementVisible(inModal)) {
              el = inModal;
              break;
            }
          }
          if (shortcut.fallbackSelector) {
            const inModalFallback = modal.querySelector(shortcut.fallbackSelector);
            if (inModalFallback && isElementVisible(inModalFallback)) {
              el = inModalFallback;
              break;
            }
          }
        } catch (e) {
          // Abaikan
        }
      }
    }

    return el;
  }

  // Tampilkan toast notifikasi in-page sederhana
  function showToast(message, type = 'info') {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = '__esb_toast_container';
      toastContainer.setAttribute('style', `
        position: fixed;
        bottom: 24px;
        right: 24px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        z-index: 2147483647;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      `);
      document.body.appendChild(toastContainer);
    }

    const toast = document.createElement('div');
    const isWarning = type === 'warning' || type === 'error';
    const bg = isWarning ? '#ef4444' : '#0f172a';
    const border = isWarning ? '#dc2626' : '#06b6d4';
    const color = '#f8fafc';

    toast.setAttribute('style', `
      background: ${bg};
      border: 1px solid ${border};
      color: ${color};
      padding: 10px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
      opacity: 0;
      transform: translateY(10px);
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      pointer-events: auto;
      max-width: 320px;
    `);
    toast.textContent = message;

    toastContainer.appendChild(toast);

    // Animasi masuk
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    });

    // Hilang otomatis setelah 2.5 detik
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 2500);
  }

  // Berikan efek visual ring highlight ketika elemen difokuskan
  function applyFocusHighlight(el) {
    if (!el) return;
    const originalTransition = el.style.transition;
    const originalBoxShadow = el.style.boxShadow;
    const originalOutline = el.style.outline;

    el.style.transition = 'all 0.15s ease-in-out';
    el.style.outline = '2px solid #06b6d4';
    el.style.boxShadow = '0 0 12px rgba(6, 182, 212, 0.8)';

    setTimeout(() => {
      el.style.outline = originalOutline;
      el.style.boxShadow = originalBoxShadow;
      el.style.transition = originalTransition;
    }, 1200);
  }

  // Deteksi apakah elemen adalah komponen dropdown Select2 (atau berada di dalamnya)
  function findSelect2Selection(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return null;
    if (el.classList && el.classList.contains('select2-selection')) return el;
    const closest = el.closest ? el.closest('.select2-selection') : null;
    if (closest) return closest;
    const inside = el.querySelector ? el.querySelector('.select2-selection') : null;
    if (inside) return inside;
    // Jika target adalah <select> asli yang dibungkus Select2
    if (el.tagName === 'SELECT' && el.nextElementSibling && el.nextElementSibling.classList && el.nextElementSibling.classList.contains('select2-container')) {
      return el.nextElementSibling.querySelector('.select2-selection');
    }
    return null;
  }

  // Buka / toggle dropdown Select2 (Select2 mendengarkan event mousedown, bukan click biasa)
  function triggerSelect2Interaction(selectionEl, mode = 'CLICK') {
    if (!selectionEl) return false;

    try {
      selectionEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch (e) {
      selectionEl.scrollIntoView(false);
    }

    const isExpanded = selectionEl.getAttribute('aria-expanded') === 'true';

    // Fokuskan combobox Select2 dulu
    try {
      selectionEl.focus({ preventScroll: true });
    } catch (e) {
      selectionEl.focus();
    }

    // Jika mode FOCUS dan dropdown sudah terbuka, cukup fokuskan kolom search-nya
    if (mode === 'FOCUS' && isExpanded) {
      const openSearch = document.querySelector('.select2-container--open .select2-search__field');
      if (openSearch && isElementVisible(openSearch)) {
        openSearch.focus();
      }
      applyFocusHighlight(selectionEl);
      return true;
    }

    // Kirim rangkaian MouseEvent lengkap (mousedown -> mouseup -> click) agar jQuery Select2 merespons
    const mouseOpts = {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 0,
      buttons: 1,
      which: 1
    };

    try {
      selectionEl.dispatchEvent(new PointerEvent('pointerdown', { ...mouseOpts, pointerId: 1, isPrimary: true }));
    } catch (e) {
      // Abaikan jika browser tidak mendukung PointerEvent
    }
    selectionEl.dispatchEvent(new MouseEvent('mousedown', mouseOpts));
    try {
      selectionEl.dispatchEvent(new PointerEvent('pointerup', { ...mouseOpts, pointerId: 1, isPrimary: true }));
    } catch (e) {
      // Abaikan
    }
    selectionEl.dispatchEvent(new MouseEvent('mouseup', mouseOpts));
    selectionEl.dispatchEvent(new MouseEvent('click', mouseOpts));

    applyFocusHighlight(selectionEl);

    // Setelah dropdown terbuka, otomatis fokuskan input pencarian Select2 jika ada
    setTimeout(() => {
      const openSearch = document.querySelector('.select2-container--open .select2-search__field');
      if (openSearch && isElementVisible(openSearch)) {
        openSearch.focus();
      }
    }, 60);

    return true;
  }

  // Eksekusi shortcut berdasarkan action: FOCUS atau CLICK
  function executeShortcut(shortcut, options = {}) {
    const el = findTargetElement(shortcut);

    if (!el) {
      if (options.showToast !== false) {
        showToast(`⚠️ Elemen "${shortcut.name}" tidak ditemukan di halaman atau modal belum dibuka.`, 'warning');
      }
      return false;
    }

    const action = (shortcut.action || 'FOCUS').toUpperCase();

    // ==========================================
    // 0. KHUSUS DROPDOWN SELECT2 (baik mode CLICK maupun FOCUS)
    // ==========================================
    const select2Selection = findSelect2Selection(el);
    if (select2Selection) {
      triggerSelect2Interaction(select2Selection, action);
      if (options.showToast !== false) {
        const icon = action === 'CLICK' ? '🖱️' : '🎯';
        showToast(`${icon} Dropdown Select2: ${shortcut.name}`, 'info');
      }
      return true;
    }

    // ==========================================
    // 1. ACTION: CLICK (Khusus Checkbox, Radio, Button, Toggle)
    // ==========================================
    if (action === 'CLICK') {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      } catch (e) {
        el.scrollIntoView(false);
      }

      // Jalankan native click atau synthetic click
      if (typeof el.click === 'function') {
        el.click();
      } else {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      }

      // Dispatch event change dan input untuk memastikan form reaktif ESB merespons
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }

      applyFocusHighlight(el);

      if (options.showToast !== false) {
        let stateHint = '';
        if (el.type === 'checkbox') {
          stateHint = el.checked ? ' (Dicentang ✓)' : ' (Batal Centang ✕)';
        }
        showToast(`🖱️ Klik: ${shortcut.name}${stateHint}`, 'info');
      }

      return true;
    }

    // ==========================================
    // 2. ACTION: FOCUS (Default untuk Input Form)
    // ==========================================
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch (e) {
      el.scrollIntoView(false);
    }

    el.focus();

    // Jika selectOnFocus aktif dan elemen adalah input teks / textarea
    const shouldSelect = shortcut.selectOnFocus !== undefined ? shortcut.selectOnFocus : options.selectOnFocusDefault;
    if (shouldSelect && typeof el.select === 'function') {
      try {
        el.select();
      } catch (e) {
        // Abaikan jika tipe input tidak mendukung select
      }
    }

    applyFocusHighlight(el);

    if (options.showToast !== false) {
      showToast(`🎯 Fokus: ${shortcut.name}`, 'info');
    }

    return true;
  }

  // Handler event keydown utama
  function handleKeyDown(e) {
    if (e.repeat) return; // Cegah pemanggilan berulang kali saat tombol ditahan

    const combo = formatKeyEvent(e);
    if (!combo) return;

    // Cari shortcut yang cocok
    const normalizedCombo = combo.toUpperCase();
    const matched = shortcutsList.find((s) => (s.keyCombo || '').trim().toUpperCase() === normalizedCombo);

    if (!matched) {
      // Bukan shortcut terdaftar, biarkan browser menangani secara normal
      return;
    }

    // Cek apakah pengguna sedang mengetik di input / textarea / contenteditable
    const activeEl = document.activeElement;
    const isTyping =
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.isContentEditable ||
        activeEl.getAttribute('contenteditable') === 'true');

    // Ketentuan TASK.md:
    // "Hindari shortcut saat pengguna sedang mengetik di input lain, textarea, atau contenteditable.
    //  Kecuali target shortcut memang elemen input yang sedang dituju."
    // Jika shortcut menggunakan tombol modifier (Alt/Ctrl/Shift) ATAU target shortcut adalah input form,
    // eksekusi diizinkan untuk berpindah field dengan lancar.
    // Jika shortcut tidak memiliki modifier dan pengguna sedang mengetik di text input, jangan bajak ketikan.
    const hasModifier = e.ctrlKey || e.altKey || e.metaKey;
    if (isTyping && !hasModifier) {
      return;
    }

    // Cegah aksi bawaan jika shortcut benar-benar cocok
    e.preventDefault();
    e.stopPropagation();

    // Jalankan action shortcut (saat ini action: FOCUS)
    executeShortcut(matched);
  }

  const ShortcutManager = {
    init() {
      if (isListenerAttached) return;
      window.addEventListener('keydown', handleKeyDown, true);
      isListenerAttached = true;
      this.loadShortcuts();
    },

    destroy() {
      if (!isListenerAttached) return;
      window.removeEventListener('keydown', handleKeyDown, true);
      isListenerAttached = false;
    },

    async loadShortcuts() {
      if (root.ESBStorage) {
        try {
          const list = await root.ESBStorage.getShortcuts();
          shortcutsList = Array.isArray(list) ? list : [];
        } catch (err) {
          console.error('[ESBShortcut] Error loading shortcuts:', err);
        }
      }
    },

    setShortcuts(list) {
      shortcutsList = Array.isArray(list) ? list : [];
    },

    getShortcuts() {
      return shortcutsList;
    },

    executeShortcut,
    findTargetElement,
    isElementVisible,
    formatKeyEvent,
    showToast
  };

  root.ESBShortcutManager = ShortcutManager;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
