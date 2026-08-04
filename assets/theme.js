/* ==========================================================================
   Jerky Store theme — theme.js
   Vanilla JS, no dependencies. Custom elements + small helpers.
   ========================================================================== */

(function () {
  'use strict';

  var routes = window.routes || {};
  var strings = window.themeStrings || {};
  var settings = window.themeSettings || {};

  /* --- Helpers ------------------------------------------------------------ */

  function formatMoney(cents, format) {
    if (typeof cents === 'string') cents = cents.replace('.', '');
    var value = '';
    var placeholderRegex = /\{\{\s*(\w+)\s*\}\}/;
    var moneyFormat = format || settings.moneyFormat || '€{{amount_with_comma_separator}}';

    function formatWithDelimiters(number, precision, thousands, decimal) {
      precision = typeof precision === 'undefined' ? 2 : precision;
      thousands = thousands || ',';
      decimal = decimal || '.';
      if (isNaN(number) || number == null) return 0;
      number = (number / 100.0).toFixed(precision);
      var parts = number.split('.');
      var dollarsAmount = parts[0].replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1' + thousands);
      var centsAmount = parts[1] ? decimal + parts[1] : '';
      return dollarsAmount + centsAmount;
    }

    switch (moneyFormat.match(placeholderRegex) ? moneyFormat.match(placeholderRegex)[1] : 'amount') {
      case 'amount':
        value = formatWithDelimiters(cents, 2);
        break;
      case 'amount_no_decimals':
        value = formatWithDelimiters(cents, 0);
        break;
      case 'amount_with_comma_separator':
        value = formatWithDelimiters(cents, 2, '.', ',');
        break;
      case 'amount_no_decimals_with_comma_separator':
        value = formatWithDelimiters(cents, 0, '.', ',');
        break;
      default:
        value = formatWithDelimiters(cents, 2);
    }

    return moneyFormat.replace(placeholderRegex, value);
  }

  function trapFocus(container) {
    var focusable = container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length) focusable[0].focus();
  }

  function fetchConfig(type) {
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/' + (type || 'json') },
    };
  }

  window.themeUtils = { formatMoney: formatMoney };

  /* --- Scroll reveal ------------------------------------------------------ */

  function initScrollTriggers() {
    var els = document.querySelectorAll('.scroll-trigger:not(.is-visible)');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach(function (el) { observer.observe(el); });
  }

  document.addEventListener('DOMContentLoaded', initScrollTriggers);
  document.addEventListener('shopify:section:load', initScrollTriggers);

  /* --- Sticky header ------------------------------------------------------ */

  (function () {
    var lastScroll = 0;
    var header = null;

    function onScroll() {
      if (!header) header = document.querySelector('.header-wrapper');
      if (!header) return;
      var current = window.scrollY;
      if (current > 260 && current > lastScroll + 8) {
        header.classList.add('header-wrapper--hidden');
        lastScroll = current;
      } else if (current < lastScroll - 8 || current < 260) {
        header.classList.remove('header-wrapper--hidden');
        lastScroll = current;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
  })();

  /* --- Drawers ------------------------------------------------------------ */

  function openDrawer(drawer) {
    if (!drawer) return;
    drawer.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    drawer.setAttribute('aria-hidden', 'false');
    trapFocus(drawer);
  }

  function closeDrawer(drawer) {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    document.body.style.overflow = '';
    drawer.setAttribute('aria-hidden', 'true');
  }

  window.themeDrawers = { open: openDrawer, close: closeDrawer };

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-drawer-open]');
    if (opener) {
      event.preventDefault();
      openDrawer(document.getElementById(opener.getAttribute('data-drawer-open')));
      return;
    }
    var closer = event.target.closest('[data-drawer-close]');
    if (closer) {
      event.preventDefault();
      closeDrawer(closer.closest('.drawer, .search-modal'));
      return;
    }
    var overlay = event.target.closest('.drawer__overlay');
    if (overlay) {
      closeDrawer(overlay.closest('.drawer'));
      return;
    }
    if (event.target.classList && event.target.classList.contains('search-modal')) {
      closeDrawer(event.target);
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      document.querySelectorAll('.drawer.is-open, .search-modal.is-open').forEach(function (d) {
        closeDrawer(d);
      });
    }
  });

  /* --- Search modal ------------------------------------------------------- */

  document.addEventListener('click', function (event) {
    var toggle = event.target.closest('[data-search-open]');
    if (!toggle) return;
    event.preventDefault();
    var modal = document.getElementById('SearchModal');
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var input = modal.querySelector('input[type="search"]');
    if (input) input.focus();
  });

  /* --- Predictive search --------------------------------------------------- */

  var PredictiveSearch = (function () {
    var timer = null;
    var requestId = 0;

    function init() {
      var input = document.querySelector('[data-predictive-search-input]');
      var results = document.querySelector('[data-predictive-search-results]');
      if (!input || !results || settings.predictiveSearch === false) return;

      input.addEventListener('input', function () {
        clearTimeout(timer);
        var query = input.value.trim();
        if (query.length < 2) {
          results.innerHTML = '';
          return;
        }
        timer = setTimeout(function () { search(query, results); }, 250);
      });
    }

    function search(query, results) {
      var url =
        (routes.predictive_search_url || '/search/suggest') +
        '.json?q=' + encodeURIComponent(query) +
        '&resources[type]=product,query,collection&resources[limit]=6&resources[options][unavailable_products]=last';

      var thisRequest = ++requestId;
      fetch(url)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (thisRequest !== requestId) return;
          var products = (data.resources.results.products || []).slice(0, 6);
          var queries = (data.resources.results.queries || []).slice(0, 4);
          var html = '';

          if (queries.length) {
            html += '<div class="predictive-search__suggestions">';
            queries.forEach(function (q) {
              html +=
                '<a class="active-facets__chip" href="' + q.url + '">' + q.styled_text + '</a> ';
            });
            html += '</div>';
          }

          if (products.length) {
            html += '<div class="predictive-search__grid" style="margin-top:1.2rem">';
            products.forEach(function (p) {
              html +=
                '<a class="predictive-search__item" href="' + p.url + '">' +
                (p.featured_image && p.featured_image.url
                  ? '<span class="predictive-search__item-image media media--square"><img src="' +
                    p.featured_image.url + '&width=120" alt="" loading="lazy"></span>'
                  : '') +
                '<span><span class="predictive-search__item-title">' + p.title + '</span>' +
                '<span class="predictive-search__item-price" style="display:block">' +
                formatMoney(p.price_min * 100) + '</span></span></a>';
            });
            html += '</div>';
          }

          results.innerHTML = html;
        })
        .catch(function () { results.innerHTML = ''; });
    }

    return { init: init };
  })();

  document.addEventListener('DOMContentLoaded', PredictiveSearch.init);

  /* --- Quantity input ------------------------------------------------------ */

  var QuantityInput = class extends HTMLElement {
    constructor() {
      super();
      this.input = this.querySelector('input');
      this.querySelectorAll('button').forEach(function (button) {
        button.addEventListener('click', this.onButtonClick.bind(this));
      }, this);
    }

    onButtonClick(event) {
      event.preventDefault();
      var previousValue = this.input.value;
      if (event.currentTarget.name === 'plus') {
        this.input.stepUp();
      } else {
        this.input.stepDown();
      }
      if (previousValue !== this.input.value) {
        this.input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  };
  customElements.define('quantity-input', QuantityInput);

  /* --- Cart ---------------------------------------------------------------- */

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.toggleAttribute('hidden', count === 0);
    });
  }

  function refreshCartDrawer(openAfter) {
    return fetch(window.location.pathname + '?sections=cart-drawer')
      .then(function (r) { return r.json(); })
      .then(function (sections) {
        var drawer = document.getElementById('CartDrawer');
        if (drawer && sections['cart-drawer']) {
          var parsed = new DOMParser().parseFromString(sections['cart-drawer'], 'text/html');
          var fresh = parsed.getElementById('CartDrawer');
          if (fresh) drawer.innerHTML = fresh.innerHTML;
        }
        return fetch((routes.cart_url || '/cart') + '.js')
          .then(function (r) { return r.json(); })
          .then(function (cart) {
            updateCartCount(cart.item_count);
            if (openAfter && drawer) openDrawer(drawer);
            return cart;
          });
      });
  }

  window.themeCart = { refreshDrawer: refreshCartDrawer, updateCount: updateCartCount };

  // Quantity / remove inside cart drawer + cart page
  document.addEventListener('change', function (event) {
    var input = event.target.closest('[data-cart-quantity-input]');
    if (!input) return;
    var quantity = parseInt(input.value, 10);
    if (isNaN(quantity) || quantity < 0) {
      input.value = input.defaultValue || 1;
      return;
    }
    changeCartLine(input.getAttribute('data-line'), quantity, input);
  });

  document.addEventListener('click', function (event) {
    var removeBtn = event.target.closest('[data-cart-remove]');
    if (!removeBtn) return;
    event.preventDefault();
    changeCartLine(removeBtn.getAttribute('data-line'), 0, removeBtn);
  });

  function changeCartLine(line, quantity, sourceEl) {
    var inCartPage = !!sourceEl.closest('[data-cart-page]');
    var body = JSON.stringify({ line: parseInt(line, 10), quantity: quantity });

    fetch((routes.cart_change_url || '/cart/change') + '.js', Object.assign(fetchConfig(), { body: body }))
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        updateCartCount(cart.item_count);
        if (inCartPage) {
          refreshCartPage();
        } else {
          refreshCartDrawer(false);
        }
      })
      .catch(function () { window.location.reload(); });
  }

  function refreshCartPage() {
    var container = document.querySelector('[data-cart-page]');
    if (!container) return;
    var sectionId = container.getAttribute('data-section-id');
    fetch(window.location.pathname + '?sections=' + sectionId)
      .then(function (r) { return r.json(); })
      .then(function (sections) {
        var html = sections[sectionId];
        if (!html) return;
        var parsed = new DOMParser().parseFromString(html, 'text/html');
        var fresh = parsed.querySelector('[data-cart-page]');
        if (fresh) container.innerHTML = fresh.innerHTML;
      })
      .catch(function () { window.location.reload(); });
  }

  /* --- Product form (AJAX add to cart) -------------------------------------- */

  var ProductForm = class extends HTMLElement {
    constructor() {
      super();
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.form.querySelector('[name="id"]').disabled = false;
      this.submitButton = this.querySelector('[type="submit"]');
      this.form.addEventListener('submit', this.onSubmitHandler.bind(this));
    }

    onSubmitHandler(event) {
      if (settings.cartType !== 'drawer' || document.body.classList.contains('template-cart')) return;
      event.preventDefault();
      if (this.submitButton.getAttribute('aria-disabled') === 'true') return;

      var spinner = document.createElement('span');
      spinner.className = 'loading-spinner';
      this.submitButton.setAttribute('aria-disabled', 'true');
      this.submitButton.appendChild(spinner);

      var formData = new FormData(this.form);
      var self = this;

      fetch((routes.cart_add_url || '/cart/add') + '.js', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/javascript' },
        body: formData,
      })
        .then(function (r) { return r.json(); })
        .then(function (response) {
          if (response.status && response.status !== 200) {
            self.showError(response.description || strings.cartError);
            return;
          }
          refreshCartDrawer(true);
        })
        .catch(function () {
          self.showError(strings.cartError || 'Error');
        })
        .finally(function () {
          self.submitButton.removeAttribute('aria-disabled');
          if (spinner.parentNode) spinner.parentNode.removeChild(spinner);
        });
    }

    showError(message) {
      var error = this.querySelector('[data-form-error]');
      if (!error) return;
      error.textContent = message;
      error.removeAttribute('hidden');
      setTimeout(function () { error.setAttribute('hidden', ''); }, 5000);
    }
  };
  customElements.define('product-form', ProductForm);

  /* --- Variant picker -------------------------------------------------------- */

  var VariantPicker = class extends HTMLElement {
    constructor() {
      super();
      var dataEl = this.querySelector('[data-variants-json]');
      if (!dataEl) return;
      this.variants = JSON.parse(dataEl.textContent);
      this.container = this.closest('[data-product-container]') || document;
      this.addEventListener('change', this.onVariantChange.bind(this));
    }

    onVariantChange() {
      var options = this.getSelectedOptions();
      var variant = this.variants.find(function (v) {
        return v.options.every(function (option, index) {
          return option === options[index];
        });
      });
      this.updateState(variant);
    }

    getSelectedOptions() {
      var options = [];
      this.querySelectorAll('fieldset').forEach(function (fieldset) {
        var checked = fieldset.querySelector('input:checked');
        if (checked) options.push(checked.value);
      });
      this.querySelectorAll('select[data-option-select]').forEach(function (select) {
        options.push(select.value);
      });
      return options;
    }

    updateState(variant) {
      var idInput = this.container.querySelector('[name="id"]');
      var button = this.container.querySelector('[data-add-to-cart]');
      var buttonText = this.container.querySelector('[data-add-to-cart-text]');
      var priceEl = this.container.querySelector('[data-price-wrapper]');

      if (!variant) {
        if (button) {
          button.setAttribute('aria-disabled', 'true');
          button.disabled = true;
        }
        if (buttonText) buttonText.textContent = strings.unavailable || 'Unavailable';
        return;
      }

      if (idInput) {
        idInput.value = variant.id;
        idInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      // Label values
      this.querySelectorAll('fieldset').forEach(function (fieldset) {
        var checked = fieldset.querySelector('input:checked');
        var labelValue = fieldset.querySelector('[data-selected-value]');
        if (checked && labelValue) labelValue.textContent = checked.value;
      });

      // Price (preserve the server-rendered tax/shipping note)
      if (priceEl) {
        var taxNote = priceEl.querySelector('.price__tax-note');
        var taxNoteHtml = taxNote ? taxNote.outerHTML : '';
        var html = '';
        if (variant.compare_at_price && variant.compare_at_price > variant.price) {
          html +=
            '<span class="price__sale">' + formatMoney(variant.price) + '</span>' +
            '<s class="price__compare">' + formatMoney(variant.compare_at_price) + '</s>';
        } else {
          html += '<span>' + formatMoney(variant.price) + '</span>';
        }
        if (variant.unit_price && variant.unit_price_measurement) {
          var ref = variant.unit_price_measurement.reference_value === 1
            ? ''
            : variant.unit_price_measurement.reference_value;
          html +=
            '<span class="price__unit">' + formatMoney(variant.unit_price) + ' / ' +
            ref + variant.unit_price_measurement.reference_unit + '</span>';
        }
        priceEl.innerHTML = html + taxNoteHtml;
      }

      // Availability
      if (button && buttonText) {
        if (variant.available) {
          button.removeAttribute('aria-disabled');
          button.disabled = false;
          buttonText.textContent = strings.addToCart || 'Add to cart';
        } else {
          button.setAttribute('aria-disabled', 'true');
          button.disabled = true;
          buttonText.textContent = strings.soldOut || 'Sold out';
        }
      }

      // Media
      if (variant.featured_media && variant.featured_media.id) {
        var thumb = this.container.querySelector(
          '[data-media-thumb][data-media-id="' + variant.featured_media.id + '"]'
        );
        if (thumb) thumb.click();
      }

      // URL
      if (window.history.replaceState) {
        var url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        window.history.replaceState({}, '', url.toString());
      }
    }
  };
  customElements.define('variant-picker', VariantPicker);

  /* --- Product media gallery -------------------------------------------------- */

  document.addEventListener('click', function (event) {
    var thumb = event.target.closest('[data-media-thumb]');
    if (!thumb) return;
    event.preventDefault();
    var container = thumb.closest('[data-product-container]') || document;
    var mediaId = thumb.getAttribute('data-media-id');
    container.querySelectorAll('[data-media-main]').forEach(function (main) {
      main.toggleAttribute('hidden', main.getAttribute('data-media-id') !== mediaId);
    });
    container.querySelectorAll('[data-media-thumb]').forEach(function (t) {
      t.setAttribute('aria-current', t === thumb ? 'true' : 'false');
    });
  });

  /* --- Sliders ------------------------------------------------------------------ */

  var SliderComponent = class extends HTMLElement {
    constructor() {
      super();
      this.slider = this.querySelector('.slider');
      this.prevButton = this.querySelector('[data-slider-prev]');
      this.nextButton = this.querySelector('[data-slider-next]');
      if (!this.slider) return;

      if (this.prevButton) this.prevButton.addEventListener('click', this.scrollPrev.bind(this));
      if (this.nextButton) this.nextButton.addEventListener('click', this.scrollNext.bind(this));
      this.slider.addEventListener('scroll', this.updateButtons.bind(this), { passive: true });
      window.addEventListener('resize', this.updateButtons.bind(this), { passive: true });
      this.updateButtons();
    }

    itemWidth() {
      var item = this.slider.firstElementChild;
      if (!item) return 0;
      var gap = parseFloat(getComputedStyle(this.slider).columnGap || 0);
      return item.getBoundingClientRect().width + gap;
    }

    scrollPrev(event) {
      event.preventDefault();
      this.slider.scrollBy({ left: -this.itemWidth(), behavior: 'smooth' });
    }

    scrollNext(event) {
      event.preventDefault();
      this.slider.scrollBy({ left: this.itemWidth(), behavior: 'smooth' });
    }

    updateButtons() {
      if (!this.prevButton || !this.nextButton) return;
      var maxScroll = this.slider.scrollWidth - this.slider.clientWidth - 2;
      this.prevButton.disabled = this.slider.scrollLeft <= 2;
      this.nextButton.disabled = this.slider.scrollLeft >= maxScroll;
    }
  };
  customElements.define('slider-component', SliderComponent);

  /* --- Facets (collection filtering) --------------------------------------------- */

  var FacetFiltersForm = class extends HTMLElement {
    constructor() {
      super();
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.debounceTimer = null;
      this.form.addEventListener('change', this.onChange.bind(this));
      this.form.addEventListener('submit', this.onSubmit.bind(this));

      window.addEventListener('popstate', function () {
        window.location.reload();
      });
    }

    onChange() {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(this.applyFilters.bind(this), 350);
    }

    onSubmit(event) {
      event.preventDefault();
      this.applyFilters();
    }

    applyFilters() {
      var formData = new FormData(this.form);
      var params = new URLSearchParams(formData);
      // Drop empty price fields so they don't pollute the URL
      ['filter.v.price.gte', 'filter.v.price.lte'].forEach(function (key) {
        if (params.get(key) === '') params.delete(key);
      });
      var url = window.location.pathname + '?' + params.toString();
      this.renderPage(url);
    }

    renderPage(url) {
      var grid = document.getElementById('ProductGridContainer');
      if (grid) grid.style.opacity = '0.4';

      fetch(url)
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var parsed = new DOMParser().parseFromString(text, 'text/html');
          ['ProductGridContainer', 'ActiveFacets', 'CollectionCount'].forEach(function (id) {
            var target = document.getElementById(id);
            var source = parsed.getElementById(id);
            if (target && source) target.innerHTML = source.innerHTML;
          });
          // Update facet counts without nuking open/closed state
          document.querySelectorAll('.facets__group').forEach(function (group) {
            var index = group.getAttribute('data-index');
            var source = parsed.querySelector('.facets__group[data-index="' + index + '"]');
            if (source) {
              var targetList = group.querySelector('.facets__list, .facets__price');
              var sourceList = source.querySelector('.facets__list, .facets__price');
              if (targetList && sourceList) targetList.innerHTML = sourceList.innerHTML;
            }
          });
          if (grid) grid.style.opacity = '';
          window.history.pushState({}, '', url);
        })
        .catch(function () {
          window.location.href = url;
        });
    }
  };
  customElements.define('facet-filters-form', FacetFiltersForm);

  // Sort select outside the facet form
  document.addEventListener('change', function (event) {
    var sortSelect = event.target.closest('[data-sort-by]');
    if (!sortSelect) return;
    var url = new URL(window.location.href);
    url.searchParams.set('sort_by', sortSelect.value);
    url.searchParams.delete('page');
    var facetForm = document.querySelector('facet-filters-form');
    if (facetForm && facetForm.form) {
      // Keep the chosen sort in the facet form so later filter changes preserve it
      var hidden = facetForm.form.querySelector('input[name="sort_by"]');
      if (!hidden) {
        hidden = document.createElement('input');
        hidden.type = 'hidden';
        hidden.name = 'sort_by';
        facetForm.form.appendChild(hidden);
      }
      hidden.value = sortSelect.value;
    }
    if (facetForm && facetForm.renderPage) {
      facetForm.renderPage(url.pathname + url.search);
    } else {
      window.location.href = url.toString();
    }
  });

  // Mobile facets toggle
  document.addEventListener('click', function (event) {
    var toggle = event.target.closest('[data-facets-toggle]');
    if (!toggle) return;
    event.preventDefault();
    var wrapper = document.querySelector('.facets-wrapper');
    if (wrapper) wrapper.classList.toggle('is-open-mobile');
    document.body.style.overflow = wrapper && wrapper.classList.contains('is-open-mobile') ? 'hidden' : '';
  });

  /* --- Localization forms ---------------------------------------------------------- */

  document.addEventListener('change', function (event) {
    var select = event.target.closest('[data-localization-select]');
    if (!select) return;
    var form = select.closest('form');
    if (form) form.submit();
  });
})();
