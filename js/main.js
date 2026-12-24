/* ==========================================================================
   ПРОМАВТОРЕМОНТ — скрипты сайта (без сторонних библиотек)
   ========================================================================== */
(function () {
  'use strict';

  document.documentElement.classList.remove('no-js');

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

  /* ------------------------------------------------------------------
     Блокировка прокрутки и ловушка фокуса (меню, модалки)
     ------------------------------------------------------------------ */
  var openLayers = 0;
  function lockScroll(state) {
    openLayers += state ? 1 : -1;
    document.body.classList.toggle('is-locked', openLayers > 0);
  }
  function trapFocus(container, event) {
    if (event.key !== 'Tab') return;
    var items = $$(FOCUSABLE, container).filter(function (el) { return el.offsetParent !== null; });
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
    else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
  }

  /* ------------------------------------------------------------------
     Мобильное меню (бургер, открывается справа)
     ------------------------------------------------------------------ */
  var drawer = $('#drawer');
  var drawerTrigger = null;
  function openDrawer(trigger, focusSearch) {
    if (!drawer) return;
    drawerTrigger = trigger;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    $$('[data-drawer-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    lockScroll(true);
    setTimeout(function () {
      var target = focusSearch ? $('.search__input', drawer) : $('.drawer__close', drawer);
      if (target) target.focus();
    }, 50);
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    $$('[data-drawer-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    lockScroll(false);
    if (drawerTrigger) drawerTrigger.focus();
  }
  $$('[data-drawer-open]').forEach(function (btn) {
    btn.addEventListener('click', function () { openDrawer(btn, btn.hasAttribute('data-drawer-search')); });
  });
  $$('[data-drawer-close]').forEach(function (btn) { btn.addEventListener('click', closeDrawer); });
  if (drawer) {
    drawer.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
      trapFocus($('.drawer__panel', drawer), e);
    });
    $$('a', drawer).forEach(function (a) { a.addEventListener('click', closeDrawer); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 960) closeDrawer(); });
  }

  /* Поиск: без бэкенда — не перезагружаем страницу */
  $$('.search').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('.search__input', form);
      if (input && !input.value.trim()) input.focus();
    });
  });

  /* ------------------------------------------------------------------
     Липкая кнопка: появляется после первого экрана (мобильная версия)
     ------------------------------------------------------------------ */
  var sticky = $('.sticky-cta');
  if (sticky) {
    document.body.classList.add('has-sticky-cta');
    var hideZone = $('[data-sticky-hide]');
    var ticking = false;
    var updateSticky = function () {
      var passed = window.scrollY > window.innerHeight * 0.9;
      var hidden = false;
      if (hideZone) {
        var r = hideZone.getBoundingClientRect();
        hidden = r.top < window.innerHeight && r.bottom > 0;
      }
      var visible = passed && !hidden;
      sticky.classList.toggle('is-visible', visible);
      sticky.setAttribute('aria-hidden', visible ? 'false' : 'true');
      $$('a, button', sticky).forEach(function (el) { el.tabIndex = visible ? 0 : -1; });
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { window.requestAnimationFrame(updateSticky); ticking = true; }
    }, { passive: true });
    updateSticky();
  }

  /* ------------------------------------------------------------------
     Плавное появление блоков (IntersectionObserver)
     ------------------------------------------------------------------ */
  var revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealItems.forEach(function (el) { io.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ------------------------------------------------------------------
     Карусели: стрелки + свайп (нативный скролл со snap)
     ------------------------------------------------------------------ */
  $$('[data-slider]').forEach(function (slider) {
    var id = slider.getAttribute('data-slider');
    var track = $('.slider__track', slider);
    if (!track) return;
    var prevBtns = $$('[data-slider-prev="' + id + '"]');
    var nextBtns = $$('[data-slider-next="' + id + '"]');

    var step = function () {
      var slide = $('.slider__slide', track);
      if (!slide) return track.clientWidth;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return slide.getBoundingClientRect().width + gap;
    };
    var update = function () {
      var max = track.scrollWidth - track.clientWidth - 2;
      prevBtns.forEach(function (b) { b.disabled = track.scrollLeft <= 2; });
      nextBtns.forEach(function (b) { b.disabled = track.scrollLeft >= max; });
    };
    prevBtns.forEach(function (b) { b.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); }); });
    nextBtns.forEach(function (b) { b.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); }); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);

    /* Перетаскивание мышью на десктопе */
    var isDown = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      isDown = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!isDown) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 5 && !moved) { moved = true; track.style.scrollSnapType = 'none'; track.style.scrollBehavior = 'auto'; }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!isDown) return;
      isDown = false;
      track.style.scrollSnapType = '';
      track.style.scrollBehavior = '';
    });
    track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });

    /* Клавиатура: стрелки влево/вправо на треке */
    track.addEventListener('keydown', function (e) {
      if (e.target !== track) return;
      if (e.key === 'ArrowRight') { track.scrollBy({ left: step(), behavior: 'smooth' }); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { track.scrollBy({ left: -step(), behavior: 'smooth' }); e.preventDefault(); }
    });

    /* Кнопки внутри скрытых слайдов недоступны с клавиатуры не будут — фокус прокручивает трек */
    track.addEventListener('focusin', function (e) {
      var slide = e.target.closest('.slider__slide');
      if (slide) slide.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
    update();
  });

  /* ------------------------------------------------------------------
     Галерея с миниатюрами
     ------------------------------------------------------------------ */
  $$('[data-gallery]').forEach(function (gallery) {
    var slides = $$('.gallery__slide', gallery);
    var thumbs = $$('.gallery__thumb', gallery);
    var dots = $$('.gallery__dots .slider__dot', gallery);
    var current = 0;
    var go = function (index) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === current); s.setAttribute('aria-hidden', i === current ? 'false' : 'true'); });
      thumbs.forEach(function (t, i) { t.classList.toggle('is-active', i === current); t.setAttribute('aria-pressed', i === current ? 'true' : 'false'); });
      dots.forEach(function (d, i) { d.classList.toggle('is-active', i === current); d.setAttribute('aria-current', i === current ? 'true' : 'false'); });
      var status = $('.gallery__status', gallery);
      if (status) status.textContent = 'Фото ' + (current + 1) + ' из ' + slides.length;
    };
    thumbs.forEach(function (t, i) { t.addEventListener('click', function () { go(i); }); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); }); });
    var prev = $('[data-gallery-prev]', gallery);
    var next = $('[data-gallery-next]', gallery);
    if (prev) prev.addEventListener('click', function () { go(current - 1); });
    if (next) next.addEventListener('click', function () { go(current + 1); });

    /* Свайп по главному фото */
    var main = $('.gallery__main', gallery);
    var sx = null, sy = null;
    main.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    main.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(current + (dx < 0 ? 1 : -1));
      sx = null;
    });
    go(0);
  });

  /* ------------------------------------------------------------------
     Табы-фильтр (проекты, каталог)
     ------------------------------------------------------------------ */
  $$('[data-filter]').forEach(function (tabs) {
    var target = document.getElementById(tabs.getAttribute('data-filter'));
    if (!target) return;
    var buttons = $$('[data-filter-value]', tabs);
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var value = btn.getAttribute('data-filter-value');
        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        $$('[data-category]', target).forEach(function (item) {
          var cats = item.getAttribute('data-category').split(' ');
          item.classList.toggle('is-hidden', value !== 'all' && cats.indexOf(value) === -1);
        });
      });
    });
  });

  /* ------------------------------------------------------------------
     Вкладки с панелями (ARIA tabs)
     ------------------------------------------------------------------ */
  $$('[data-tabs]').forEach(function (root) {
    var tabs = $$('[role="tab"]', root);
    var activate = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) { panel.hidden = !on; panel.classList.toggle('is-active', on); }
      });
      if (focus) tab.focus();
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activate(next, true); }
      });
    });
  });

  /* ------------------------------------------------------------------
     Раскрывающиеся блоки (фильтр на мобильных) и чипсы
     ------------------------------------------------------------------ */
  $$('[data-toggle]').forEach(function (btn) {
    var target = document.getElementById(btn.getAttribute('data-toggle'));
    if (!target) return;
    btn.addEventListener('click', function () {
      var open = !target.classList.contains('is-open');
      target.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Скрыть фильтр' : 'Показать фильтр';
    });
  });
  $$('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var on = !chip.classList.contains('is-active');
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });

  /* Каталог скотча: переключение представления и фильтрация по параметрам */
  $$('[data-catalog-view]').forEach(function (button) {
    button.addEventListener('click', function () {
      var root = button.closest('.tape-catalog');
      if (!root) return;
      var view = button.getAttribute('data-catalog-view');
      $$('[data-catalog-view]', root).forEach(function (item) {
        var active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      $$('[data-catalog-panel]', root).forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-catalog-panel') !== view;
      });
    });
  });
  $$('.tape-filter').forEach(function (filter) {
    var root = filter.closest('.tape-catalog');
    if (!root) return;
    var apply = function () {
      var selected = {};
      var category = $('[data-catalog-category].is-active', root);
      var color = category ? category.getAttribute('data-catalog-category') : 'all';
      $$('[data-filter-field]', filter).forEach(function (input) {
        if (input.checked) (selected[input.getAttribute('data-filter-field')] ||= []).push(input.value);
      });
      $$('[data-product]', root).forEach(function (item) {
        var visible = (color === 'all' || item.getAttribute('data-color') === color) && Object.keys(selected).every(function (field) {
          return selected[field].indexOf(item.getAttribute('data-' + field)) !== -1;
        });
        item.hidden = !visible;
      });
    };
    $$('[data-catalog-category]', root).forEach(function (button) {
      button.addEventListener('click', function () {
        $$('[data-catalog-category]', root).forEach(function (item) {
          var active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        apply();
      });
    });
    $$('[data-filter-field]', filter).forEach(function (input) { input.addEventListener('change', apply); });
    var reset = $('[data-filter-reset]', filter);
    if (reset) reset.addEventListener('click', function () {
      $$('[data-filter-field]', filter).forEach(function (input) { input.checked = false; });
      apply();
    });
  });
  $$('[data-filter-toggle]').forEach(function (toggle) {
    var root = toggle.closest('.tape-catalog');
    var filter = root && $('.tape-filter', root);
    if (!filter) return;
    var setOpen = function (open) {
      filter.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.classList.toggle('is-active', open);
    };
    toggle.addEventListener('click', function () { setOpen(filter.hidden); });
    var close = $('[data-filter-close]', filter);
    if (close) close.addEventListener('click', function () { setOpen(false); });
  });
  $$('[data-demo-submit]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var live = $('#live-region');
      if (live) live.textContent = 'Фильтр применён';
    });
  });

  /* ------------------------------------------------------------------
     FAQ — аккордеон
     ------------------------------------------------------------------ */
  $$('.faq__item').forEach(function (item) {
    var btn = $('.faq__question', item);
    var answer = $('.faq__answer', item);
    if (!btn || !answer) return;
    var setOpen = function (open) {
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      answer.style.height = open ? answer.scrollHeight + 'px' : '0px';
    };
    if (item.classList.contains('is-open')) answer.style.height = 'auto';
    btn.addEventListener('click', function () {
      var open = !item.classList.contains('is-open');
      if (!open && answer.style.height === 'auto') {
        answer.style.height = answer.scrollHeight + 'px';
        answer.offsetHeight; // reflow
      }
      setOpen(open);
    });
    answer.addEventListener('transitionend', function () {
      if (item.classList.contains('is-open')) answer.style.height = 'auto';
    });
  });

  /* ------------------------------------------------------------------
     Модальные окна
     ------------------------------------------------------------------ */
  var modalTrigger = null;
  function openModal(id, trigger) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modalTrigger = trigger || document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    lockScroll(true);
    setTimeout(function () {
      var focusEl = $('[data-autofocus]', modal) || $(FOCUSABLE, modal);
      if (focusEl) focusEl.focus();
    }, 60);
  }
  function closeModal(modal) {
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    if (modalTrigger && document.contains(modalTrigger)) modalTrigger.focus();
  }
  $$('[data-modal-open]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openModal(btn.getAttribute('data-modal-open'), btn);
    });
  });
  $$('.modal').forEach(function (modal) {
    $$('[data-modal-close]', modal).forEach(function (btn) {
      btn.addEventListener('click', function () { closeModal(modal); });
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal(modal);
      trapFocus($('.modal__dialog', modal), e);
    });
  });

  /* ------------------------------------------------------------------
     Маска телефона с выбором страны (международный формат)
     ------------------------------------------------------------------ */
  var COUNTRIES = [
    { code: 'RU', name: 'Россия', dial: '+7', mask: '(999) 999-99-99', flag: '🇷🇺' },
    { code: 'KZ', name: 'Казахстан', dial: '+7', mask: '(999) 999-99-99', flag: '🇰🇿' },
    { code: 'BY', name: 'Беларусь', dial: '+375', mask: '(99) 999-99-99', flag: '🇧🇾' },
    { code: 'UZ', name: 'Узбекистан', dial: '+998', mask: '(99) 999-99-99', flag: '🇺🇿' },
    { code: 'KG', name: 'Кыргызстан', dial: '+996', mask: '(999) 999-999', flag: '🇰🇬' },
    { code: 'AM', name: 'Армения', dial: '+374', mask: '(99) 999-999', flag: '🇦🇲' },
    { code: 'AZ', name: 'Азербайджан', dial: '+994', mask: '(99) 999-99-99', flag: '🇦🇿' },
    { code: 'TJ', name: 'Таджикистан', dial: '+992', mask: '(99) 999-99-99', flag: '🇹🇯' },
    { code: 'CN', name: 'Китай', dial: '+86', mask: '(999) 9999-9999', flag: '🇨🇳' },
    { code: 'TR', name: 'Турция', dial: '+90', mask: '(999) 999-99-99', flag: '🇹🇷' },
    { code: 'DE', name: 'Германия', dial: '+49', mask: '(9999) 9999999', flag: '🇩🇪' }
  ];

  function applyMask(digits, mask) {
    var out = '';
    var di = 0;
    for (var i = 0; i < mask.length && di < digits.length; i++) {
      if (mask[i] === '9') { out += digits[di++]; }
      else { out += mask[i]; }
    }
    return out;
  }
  function maskDigits(mask) { return (mask.match(/9/g) || []).length; }

  $$('[data-phone]').forEach(function (field) {
    var input = $('input[type="tel"]', field);
    var toggle = $('.phone-field__country', field);
    var list = $('.phone-field__list', field);
    if (!input) return;
    var country = COUNTRIES[0];

    var renderCountry = function () {
      var flag = $('.phone-field__flag', toggle);
      var img = $('img', toggle);
      if (country.code === 'RU') {
        if (img) img.hidden = false;
        if (flag) flag.hidden = true;
      } else {
        if (img) img.hidden = true;
        if (flag) { flag.hidden = false; flag.textContent = country.code; }
      }
      toggle.setAttribute('aria-label', 'Код страны: ' + country.name + ' ' + country.dial + '. Изменить');
      input.placeholder = country.dial + ' ' + country.mask.replace(/9/g, '0');
      input.dataset.digits = maskDigits(country.mask);
    };

    if (list) {
      list.innerHTML = '';
      COUNTRIES.forEach(function (c, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'phone-field__option';
        b.setAttribute('role', 'option');
        b.innerHTML = '<span aria-hidden="true">' + c.flag + '</span><span>' + c.name + '</span><span>' + c.dial + '</span>';
        b.addEventListener('click', function () {
          country = COUNTRIES[i];
          renderCountry();
          closeList();
          input.value = '';
          input.focus();
        });
        li.appendChild(b);
        list.appendChild(li);
      });
    }
    var closeList = function () { if (list) { list.hidden = true; toggle.setAttribute('aria-expanded', 'false'); } };
    var openList = function () { list.hidden = false; toggle.setAttribute('aria-expanded', 'true'); var first = $('button', list); if (first) first.focus(); };
    if (toggle && list) {
      toggle.addEventListener('click', function () { if (list.hidden) openList(); else closeList(); });
      list.addEventListener('keydown', function (e) {
        var items = $$('button', list);
        var idx = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { items[Math.min(idx + 1, items.length - 1)].focus(); e.preventDefault(); }
        if (e.key === 'ArrowUp') { items[Math.max(idx - 1, 0)].focus(); e.preventDefault(); }
        if (e.key === 'Escape') { closeList(); toggle.focus(); }
      });
      document.addEventListener('click', function (e) { if (!field.contains(e.target)) closeList(); });
    }

    var format = function () {
      var raw = input.value;
      var dialDigits = country.dial.replace(/\D/g, '');
      var digits = raw.replace(/\D/g, '');
      if (raw.trim().indexOf('+') === 0 && digits.indexOf(dialDigits) === 0) digits = digits.slice(dialDigits.length);
      else if (country.dial === '+7' && digits.length > 10 && (digits[0] === '7' || digits[0] === '8')) digits = digits.slice(1);
      else if (country.dial === '+7' && raw.length === 1 && digits === '8') digits = '';
      digits = digits.slice(0, maskDigits(country.mask));
      input.value = digits.length ? country.dial + ' ' + applyMask(digits, country.mask) : '';
      input.dataset.filled = digits.length;
    };
    input.addEventListener('input', format);
    input.addEventListener('focus', function () { if (!input.value) input.value = ''; });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && /\D$/.test(input.value) && input.selectionStart === input.value.length) {
        var digits = input.value.replace(/\D/g, '').slice(country.dial.replace(/\D/g, '').length);
        digits = digits.slice(0, -1);
        input.value = digits.length ? country.dial + ' ' + applyMask(digits, country.mask) : '';
        input.dataset.filled = digits.length;
        e.preventDefault();
      }
    });
    renderCountry();
  });

  /* ------------------------------------------------------------------
     Прикрепление файла
     ------------------------------------------------------------------ */
  var MAX_FILE = 15 * 1024 * 1024;
  var ALLOWED = /\.(pdf|png|jpe?g|dwg|dxf|step|stp|zip)$/i;
  $$('[data-attach]').forEach(function (box) {
    var input = $('input[type="file"]', box);
    var hint = $('.attach__hint', box);
    var initial = hint ? hint.textContent : '';
    input.addEventListener('change', function () {
      box.classList.remove('is-error', 'is-filled');
      var file = input.files && input.files[0];
      if (!file) { hint.textContent = initial; return; }
      if (!ALLOWED.test(file.name)) {
        box.classList.add('is-error');
        hint.textContent = 'Формат не поддерживается. Загрузите PDF, PNG, JPG, DWG или DXF';
        input.value = '';
        return;
      }
      if (file.size > MAX_FILE) {
        box.classList.add('is-error');
        hint.textContent = 'Файл больше 15 МБ. Сожмите его или отправьте архивом';
        input.value = '';
        return;
      }
      box.classList.add('is-filled');
      hint.textContent = file.name + ' · ' + (file.size / 1024 / 1024).toFixed(1) + ' МБ';
    });
  });

  /* ------------------------------------------------------------------
     Валидация и имитация отправки форм
     ------------------------------------------------------------------ */
  function setFieldState(field, message) {
    if (!field) return true;
    var err = $('.field__error', field);
    var input = $('.field__input', field);
    field.classList.toggle('is-error', !!message);
    field.classList.toggle('is-success', !message && input && input.value.trim() !== '');
    if (err) err.textContent = message || '';
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
    return !message;
  }
  function validateInput(input) {
    var field = input.closest('.field');
    var value = input.value.trim();
    if (input.type === 'tel') {
      var need = parseInt(input.dataset.digits || '10', 10);
      var have = parseInt(input.dataset.filled || '0', 10);
      if (!value) return setFieldState(field, input.required ? 'Укажите номер телефона' : '');
      return setFieldState(field, have < need ? 'Номер введён не полностью' : '');
    }
    if (input.type === 'email') {
      if (!value) return setFieldState(field, input.required ? 'Укажите электронную почту' : '');
      return setFieldState(field, /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : 'Проверьте адрес: пример — name@mail.ru');
    }
    if (input.name === 'name') {
      if (!value) return setFieldState(field, 'Напишите, как к вам обращаться');
      return setFieldState(field, /^[A-Za-zА-Яа-яЁё\s\-]{2,}$/.test(value) ? '' : 'Имя — минимум 2 буквы, без цифр');
    }
    if (input.required && !value) return setFieldState(field, 'Заполните поле');
    return setFieldState(field, '');
  }

  $$('[data-form]').forEach(function (form) {
    var inputs = $$('.field__input', form);
    var status = $('.form__status', form);
    inputs.forEach(function (input) {
      input.addEventListener('blur', function () { if (input.value.trim() || input.closest('.field').classList.contains('is-error')) validateInput(input); });
      input.addEventListener('input', function () { if (input.closest('.field').classList.contains('is-error')) validateInput(input); });
    });
    $$('.checkbox__input', form).forEach(function (cb) {
      cb.addEventListener('change', function () { cb.closest('.checkbox').classList.toggle('is-error', cb.required && !cb.checked); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      var firstInvalid = null;
      inputs.forEach(function (input) {
        if (!validateInput(input)) { ok = false; firstInvalid = firstInvalid || input; }
      });
      $$('.checkbox__input', form).forEach(function (cb) {
        var bad = cb.required && !cb.checked;
        cb.closest('.checkbox').classList.toggle('is-error', bad);
        cb.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) { ok = false; firstInvalid = firstInvalid || cb; }
      });
      if (status) {
        status.textContent = ok ? '' : 'Проверьте отмеченные поля и согласия';
        status.classList.toggle('is-error', !ok);
      }
      if (!ok) { firstInvalid.focus(); return; }

      var btn = $('[type="submit"]', form);
      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');
      if (status) status.textContent = 'Отправляем заявку…';

      /* Фронтенд-имитация отправки */
      setTimeout(function () {
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
        btn.classList.add('is-success');
        var label = btn.textContent;
        btn.textContent = 'Отправлено';
        if (status) status.textContent = 'Заявка отправлена';
        openModal(form.getAttribute('data-form-success') || 'modal-thanks', btn);
        setTimeout(function () {
          form.reset();
          $$('.field', form).forEach(function (f) { f.classList.remove('is-success', 'is-error'); });
          $$('[data-attach]').forEach(function (box) {
            if (box.querySelector('input').form === form) { box.classList.remove('is-filled'); var h = $('.attach__hint', box); if (h) h.textContent = 'PDF | PNG | DWG'; }
          });
          $$('input[type="tel"]', form).forEach(function (i) { i.dataset.filled = 0; });
          btn.classList.remove('is-success');
          btn.textContent = label;
          if (status) status.textContent = '';
        }, 2500);
      }, 1400);
    });
  });

  /* ------------------------------------------------------------------
     Корзина: добавление товара, счётчики количества
     ------------------------------------------------------------------ */
  var cartCount = 0;
  $$('[data-add-to-cart]').forEach(function (btn) {
    var label = $('.product-card__buy-label', btn) || btn;
    var initial = label.textContent;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (btn.classList.contains('is-added')) return;
      cartCount++;
      btn.classList.add('is-added');
      label.textContent = 'В корзине';
      $$('[data-cart-count]').forEach(function (el) { el.textContent = cartCount; el.hidden = false; });
      var live = $('#live-region');
      if (live) live.textContent = 'Товар добавлен в корзину';
      setTimeout(function () { btn.classList.remove('is-added'); label.textContent = initial; }, 2500);
    });
  });

  function formatPrice(n) { return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽'; }
  function recalcCart() {
    var root = $('[data-cart]');
    if (!root) return;
    var total = 0, count = 0;
    $$('[data-cart-item]', root).forEach(function (item) {
      var price = parseInt(item.getAttribute('data-price'), 10);
      var qty = parseInt($('.qty__input', item).value, 10) || 1;
      total += price * qty; count += qty;
      var sum = $('[data-item-sum]', item);
      if (sum) sum.textContent = formatPrice(price * qty);
    });
    var subtotal = total;
    var delivery = $('input[name="delivery"]:checked');
    var dPrice = delivery ? parseInt(delivery.getAttribute('data-price') || '0', 10) : 0;
    total += dPrice;
    $$('[data-cart-subtotal]').forEach(function (el) { el.textContent = formatPrice(subtotal); });
    $$('[data-cart-delivery]').forEach(function (el) { el.textContent = dPrice ? formatPrice(dPrice) : 'Бесплатно'; });
    $$('[data-cart-total]').forEach(function (el) { el.textContent = formatPrice(total); });
    $$('[data-cart-qty]').forEach(function (el) { el.textContent = count; });
  }
  $$('.qty').forEach(function (qty) {
    var input = $('.qty__input', qty);
    var min = parseInt(input.min || '1', 10);
    var set = function (v) { input.value = Math.max(min, Math.min(999, v)); recalcCart(); };
    $('[data-qty-minus]', qty).addEventListener('click', function () { set((parseInt(input.value, 10) || min) - 1); });
    $('[data-qty-plus]', qty).addEventListener('click', function () { set((parseInt(input.value, 10) || min) + 1); });
    input.addEventListener('change', function () { set(parseInt(input.value, 10) || min); });
  });
  var tapeWholesaleOrder = $('[data-tape-wholesale-order]');
  if (tapeWholesaleOrder) {
    tapeWholesaleOrder.addEventListener('click', function () {
      var qtyInput = $('#tape-wholesale-qty');
      var question = $('#tape-faq-question');
      if (!qtyInput || !question) return;
      var amount = Math.max(1, Math.min(999, parseInt(qtyInput.value, 10) || 1));
      qtyInput.value = amount;
      var prefix = 'Оптовый заказ прозрачного скотча: ';
      if (!question.value.trim() || question.value.indexOf(prefix) === 0) question.value = prefix + amount + ' шт.';
    });
  }
  $$('[data-cart-remove]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('[data-cart-item]');
      item.remove();
      $$('input[name="delivery"]').forEach(function (r) { r.addEventListener('change', recalcCart); });
  var selectAll = $('[data-cart-select-all]');
  if (selectAll) {
    selectAll.addEventListener('change', function () {
      $$('[data-cart-check]').forEach(function (c) { c.checked = selectAll.checked; });
    });
  }
  var removeSelected = $('[data-cart-remove-selected]');
  if (removeSelected) {
    removeSelected.addEventListener('click', function () {
      $$('[data-cart-check]:checked').forEach(function (c) { c.closest('[data-cart-item]').remove(); });
      if (selectAll) selectAll.checked = false;
      recalcCart();
      var root = $('[data-cart]');
      if (root && !$$('[data-cart-item]', root).length) { var empty = $('[data-cart-empty]'); if (empty) empty.hidden = false; }
    });
  }
  recalcCart();
      var live = $('#live-region');
      if (live) live.textContent = 'Товар удалён из корзины';
      var root = $('[data-cart]');
      if (root && !$$('[data-cart-item]', root).length) {
        var empty = $('[data-cart-empty]');
        if (empty) empty.hidden = false;
      }
    });
  });
  recalcCart();

  /* Выбор варианта (радиокнопки-карточки) — синхронизация классов */
  $$('.choice__input').forEach(function (input) {
    input.addEventListener('change', function () {
      $$('input[name="' + input.name + '"]').forEach(function (i) { i.closest('.choice').classList.toggle('is-checked', i.checked); });
    });
  });
})();
