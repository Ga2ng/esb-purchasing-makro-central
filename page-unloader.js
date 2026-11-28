/**
 * ESB Shortcut Manager - Main World Unload Guard
 * Berjalan di MAIN world pada document_start untuk mencegah popup native browser
 * "Changes you made may not be saved" (beforeunload / jquery.dirrty) di halaman ESB
 * agar tidak memblokir jalannya makro maupun refresh halaman.
 */

(function () {
  function shouldSuppressUnload() {
    return (
      window.location.pathname.includes('/purchase-invoice') ||
      document.documentElement.getAttribute('data-esb-suppress-unload') === '1'
    );
  }

  // 1. Cegat event beforeunload di fase capture paling awal (sebelum jQuery & dirrty.js milik ESB)
  window.addEventListener(
    'beforeunload',
    function (e) {
      if (shouldSuppressUnload()) {
        e.stopImmediatePropagation();
        delete e.returnValue;
      }
    },
    true
  );

  // 2. Netralisir window.onbeforeunload pada halaman Purchase Invoice
  try {
    const origDesc = Object.getOwnPropertyDescriptor(window, 'onbeforeunload');
    Object.defineProperty(window, 'onbeforeunload', {
      configurable: true,
      get: function () {
        if (shouldSuppressUnload()) return null;
        return origDesc && origDesc.get ? origDesc.get.call(window) : null;
      },
      set: function (val) {
        if (shouldSuppressUnload()) return;
        if (origDesc && origDesc.set) {
          origDesc.set.call(window, val);
        }
      }
    });
  } catch (err) {
    // Abaikan jika properti tidak dapat di-redefine
  }

  // 3. Matikan hanya listener beforeunload tanpa merusak state form ESB saat Save
  function suppressBeforeUnloadOnly() {
    try {
      document.documentElement.setAttribute('data-esb-suppress-unload', '1');
      if (window.jQuery) {
        window.jQuery(window).off('beforeunload');
      }
    } catch (e) {}
  }

  window.addEventListener('esb:clean-dirty-form', suppressBeforeUnloadOnly);

  // 4. Jembatan trigger input + Enter langsung lewat window.jQuery (MAIN world)
  //    agar filter GridView / AJAX modal Yii2 ESB (#trpurchaseinvoiceheadform-goodsreceiptnum & Supplier) 100% merespons!
  window.addEventListener('esb:jquery-fill-enter', function (ev) {
    try {
      const detail = ev && ev.detail ? ev.detail : {};
      const el = detail.selector ? document.querySelector(detail.selector) : document.activeElement;
      if (!el || !window.jQuery) return;

      const $el = window.jQuery(el);
      $el.focus();
      $el.val(detail.value !== undefined ? detail.value : el.value);
      $el.trigger('input');
      $el.trigger('change');

      if (detail.pressEnter) {
        $el.trigger(window.jQuery.Event('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 }));
        $el.trigger(window.jQuery.Event('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 }));
        $el.trigger(window.jQuery.Event('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 }));
      }
    } catch (e) {}
  });

  // 5. Helper khusus Mode Ongkir: Buka Select2 COA Costs & isi Inputmask Decimal Amount dengan bersih di MAIN world
  window.addEventListener('esb:open-cost-coa-select2', function () {
    try {
      if (!window.jQuery) return;
      const selectEl =
        document.querySelector('select[name="TrPurchaseInvoiceHeadForm[joinPurchaseInvoiceCosts][Input][coaNo]"]') ||
        document.querySelector('select[id*="joinPurchaseInvoiceCostsInputcoaNo" i]') ||
        document.querySelector('select[name*="joinPurchaseInvoiceCosts"][name*="coaNo"]');

      if (selectEl) {
        const $sel = window.jQuery(selectEl);
        if (typeof $sel.select2 === 'function') {
          $sel.select2('open');
          return;
        }
      }

      const rendered = document.querySelector(
        'span.select2-selection__rendered[id*="joinPurchaseInvoiceCostsInputcoaNo" i], span.select2-selection[aria-labelledby*="joinPurchaseInvoiceCostsInputcoaNo" i]'
      );
      if (rendered) {
        const box = rendered.closest('.select2-selection') || rendered;
        window.jQuery(box).trigger('mousedown').trigger('mouseup').trigger('click');
      }
    } catch (e) {}
  });

  window.addEventListener('esb:set-cost-decimal-amount', function (ev) {
    try {
      const detail = ev && ev.detail ? ev.detail : {};
      const amountVal = detail.amount;
      const inputEl =
        document.querySelector('input[name="TrPurchaseInvoiceHeadForm[joinPurchaseInvoiceCosts][Input][amount]"]') ||
        document.querySelector('input.purchaseInvoiceCostAmountInput');
      if (!inputEl) return;

      inputEl.focus();
      if (inputEl.inputmask && typeof inputEl.inputmask.setValue === 'function') {
        inputEl.inputmask.setValue(String(amountVal));
      } else if (window.jQuery) {
        window.jQuery(inputEl).val(String(amountVal));
      } else {
        inputEl.value = String(amountVal);
      }

      if (window.jQuery) {
        const $inp = window.jQuery(inputEl);
        $inp.trigger('input').trigger('keyup').trigger('change');
        if (detail.pressEnter) {
          $inp.trigger(window.jQuery.Event('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 }));
          $inp.trigger(window.jQuery.Event('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 }));
        }
        $inp.trigger('blur');
      }
    } catch (e) {}
  });
})();

