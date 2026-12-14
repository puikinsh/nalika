import { dashboardChart } from './chart-theme.js';
import { Popover, Tooltip } from '../../vendor/bootstrap/6.0.0-alpha.2/js/bootstrap.bundle.min.js';
'use strict';

/* ─── Bootstrap Tooltips & Popovers ──────────────────────────────────── */

function initTooltips() {
  document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (el) {
    Tooltip.getOrCreateInstance(el);
  });
}

function initPopovers() {
  document.querySelectorAll('[data-bs-toggle="popover"]').forEach(function (el) {
    Popover.getOrCreateInstance(el);
  });
}

/* ─── Scroll to Top (replaces jQuery ScrollUp) ───────────────────────── */

function initScrollToTop() {
  var btn = document.createElement('a');
  btn.id = 'scrollUp';
  btn.href = '#';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<i class="bi bi-chevron-up" aria-hidden="true"></i>';
  btn.className = 'nk-back-top';
  document.body.appendChild(btn);

  window.addEventListener('scroll', function () {
    if (window.scrollY > 300) {
      btn.style.display = 'block';
      btn.style.opacity = '1';
    } else {
      btn.style.opacity = '0';
      setTimeout(function () {
        if (window.scrollY <= 300) btn.style.display = 'none';
      }, 300);
    }
  }, { passive: true });

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
}

/* ─── Counter Animation (replaces CounterUp + Waypoints) ─────────────── */

function initCounters() {
  var counters = document.querySelectorAll('.counter');
  if (!counters.length) return;

  function animateCounter(el) {
    var target = parseInt(el.textContent.replace(/,/g, ''), 10);
    if (isNaN(target)) return;
    var duration = 1500;
    var start = 0;
    var startTime = null;

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var current = Math.floor(progress * target);
      el.textContent = current.toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = target.toLocaleString();
      }
    }

    requestAnimationFrame(step);
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(function (counter) {
    observer.observe(counter);
  });
}

/* ─── SimpleBar (replaces mCustomScrollbar) ──────────────────────────── */

function initScrollbars() {
  document.querySelectorAll('.comment-scrollbar').forEach(function (el) {
    if (typeof SimpleBar !== 'undefined') {
      new SimpleBar(el, { autoHide: true });
    }
  });
}

/* ─── AOS (replaces WOW.js + animate.css) ────────────────────────────── */

function initAOS() {
  if (typeof AOS !== 'undefined') {
    AOS.init({
      duration: 800,
      once: true,
      offset: 100,
    });
  }
}

/* ─── Swiper Carousel (replaces Owl Carousel) ────────────────────────── */

function initProductCarousel() {
  var container = document.getElementById('owl-demo');
  if (!container || typeof Swiper === 'undefined') return;

  // Wrap slides in Swiper structure if not already done
  if (!container.querySelector('.swiper-wrapper')) {
    var slides = Array.from(container.children);
    var wrapper = document.createElement('div');
    wrapper.className = 'swiper-wrapper';
    slides.forEach(function (slide) {
      slide.classList.add('swiper-slide');
      wrapper.appendChild(slide);
    });
    container.appendChild(wrapper);

    // Add navigation buttons
    var prevBtn = document.createElement('div');
    prevBtn.className = 'swiper-button-prev';
    container.appendChild(prevBtn);

    var nextBtn = document.createElement('div');
    nextBtn.className = 'swiper-button-next';
    container.appendChild(nextBtn);
  }

  container.classList.add('swiper');

  new Swiper('#owl-demo', {
    slidesPerView: 4,
    spaceBetween: 20,
    speed: 2000,
    navigation: {
      nextEl: '.swiper-button-next',
      prevEl: '.swiper-button-prev',
    },
    breakpoints: {
      0: { slidesPerView: 1 },
      480: { slidesPerView: 1 },
      768: { slidesPerView: 2 },
      980: { slidesPerView: 3 },
      1200: { slidesPerView: 4 },
    },
  });
}

/* ─── Price Range Slider (replaces jQuery UI slider) ─────────────────── */

function initPriceSlider() {
  var sliderEl = document.getElementById('slider-range');
  var amountEl = document.getElementById('amount');
  if (!sliderEl || typeof noUiSlider === 'undefined') return;
  if (sliderEl.noUiSlider) return;

  noUiSlider.create(sliderEl, {
    start: [60, 570],
    connect: true,
    range: {
      min: 40,
      max: 600,
    },
    format: {
      to: function (value) { return Math.round(value); },
      from: function (value) { return Number(value); },
    },
  });

  if (amountEl) {
    sliderEl.noUiSlider.on('update', function (values) {
      amountEl.value = '£' + values[0] + ' - £' + values[1];
    });
  }
}

/* ─── FullCalendar (v6, no jQuery required) ──────────────────────────── */

function initCalendar() {
  var calendarEl = document.getElementById('calendar');
  if (!calendarEl || typeof FullCalendar === 'undefined') return;

  var calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay',
    },
    editable: true,
    selectable: true,
    events: [
      { title: 'Business Lunch', start: new Date().toISOString().slice(0, 10), className: 'bg-primary' },
      { title: 'Conference', start: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10), className: 'bg-success' },
      { title: 'Meeting', start: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10), className: 'bg-warning' },
      { title: 'Birthday Party', start: new Date(Date.now() + 86400000 * 12).toISOString().slice(0, 10), className: 'bg-danger' },
    ],
  });

  calendar.render();
}

function initDashboardCharts() {
  if (typeof ApexCharts === 'undefined') return;
  var sparkConfigs = [
    { id: 'sparkline22', data: [4200, 4960, 4550, 5130, 4880, 5300, 5600], color: '#00a985' },
    { id: 'sparkline23', data: [31500, 28400, 29100, 33800, 31100, 30900, 34000], color: '#2686d4' },
    { id: 'sparkline24', data: [91000, 96000, 99000, 126000, 120000, 125000, 133000], color: '#9c7ade' },
    { id: 'sparkline25', data: [452, 447, 415, 425, 390, 412, 400], color: '#e96575' },
    { id: 'sparkline53', data: [1500, 1700, 1630, 1900, 2220, 2100, 2345], color: '#2686d4' },
    { id: 'sparkline54', data: [1630, 1500, 1810, 1720, 1910, 1530, 1780], color: '#e96575' },
    { id: 'sparkline51', data: [30, 40, 20, 50, 60, 40, 70], color: '#ab8ce4' },
    { id: 'sparkline52', data: [60, 50, 70, 40, 80, 60, 90], color: '#00c292' },
  ];

  sparkConfigs.forEach(function (cfg) {
    var el = document.getElementById(cfg.id);
    if (el) {
      dashboardChart(el, {
        chart: { type: 'area', height: 60, sparkline: { enabled: true }, background: 'transparent' },
        series: [{ data: cfg.data }],
        colors: [cfg.color],
        stroke: { curve: 'smooth', width: 2 },
        fill: { type: 'gradient', gradient: { opacityFrom: 0.4, opacityTo: 0 } },
        tooltip: { theme: 'dark', fixed: { enabled: false }, y: { title: { formatter: function () { return ''; } } } },
      }).render();
    }
  });
}

/* ─── Initialize Everything ──────────────────────────────────────────── */

// AOS must be initialized outside DOMContentLoaded when scripts are at body bottom
initAOS();

document.addEventListener('DOMContentLoaded', function () {
  initTooltips();
  initPopovers();
  initScrollToTop();
  initCounters();
  initScrollbars();
  initProductCarousel();
  initPriceSlider();
  initCalendar();
  initDashboardCharts();
  const message = document.getElementById('nk-message-editor');
  if (message && typeof Quill !== 'undefined') {
    const editor = new Quill(message, {
      theme: 'snow',
      modules: { toolbar: [['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link']] },
    });
    message.removeAttribute('contenteditable');
    message.removeAttribute('role');
    message.removeAttribute('aria-multiline');
    message.removeAttribute('aria-label');
    editor.root.setAttribute('aria-label', 'Message body');
    editor.root.setAttribute('role', 'textbox');
    editor.root.setAttribute('aria-multiline', 'true');
  }
});
