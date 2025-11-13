// Configuración editable rápida
const STORE_URLS = {
  android: '', // Ej.: 'https://play.google.com/store/apps/details?id=com.fixo'
  ios: '', // Ej.: 'https://apps.apple.com/app/id1234567890'
};
const LEAD_ENDPOINT = 'http://localhost:5050/api/leads'; // Endpoint local (Flask) para recoger leads

// Utilidades
const qs = (sel, ctx = document) => ctx.querySelector(sel);
const qsa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const lerp = (a, b, t) => a + (b - a) * t;

function showToast(message = 'Hecho') {
  const t = qs('#toast');
  t.textContent = message;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

function parseUTMs() {
  const params = new URLSearchParams(location.search);
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  const out = {};
  keys.forEach(k => { if (params.get(k)) out[k] = params.get(k); });
  return out;
}

function saveLead(data) {
  const leads = JSON.parse(localStorage.getItem('fixo_leads') || '[]');
  leads.push(data);
  localStorage.setItem('fixo_leads', JSON.stringify(leads));
}

async function sendLeadToEndpoint(data) {
  if (!LEAD_ENDPOINT) return false;
  try {
    const res = await fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch (e) {
    console.warn('Error enviando lead:', e);
    return false;
  }
}

let countersAnimated = false;
function animateCounters() {
  qsa('.stat .num').forEach(el => {
    const target = parseInt(el.getAttribute('data-target'), 10) || 0;
    const duration = 1200;
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const val = Math.floor(target * (0.2 + 0.8 * p));
      el.textContent = val.toLocaleString('es-ES');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

function animateCountersOnce() {
  if (countersAnimated) return;
  countersAnimated = true;
  animateCounters();
}

function openModal(id) {
  const m = qs(id);
  if (!m) return;
  m.classList.add('show');
  m.setAttribute('aria-hidden', 'false');
}
function closeModal(id) {
  const m = qs(id);
  if (!m) return;
  m.classList.remove('show');
  m.setAttribute('aria-hidden', 'true');
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function collectForm(form) {
  const fd = new FormData(form);
  const interests = fd.getAll('interests');
  return {
    name: fd.get('name') || null,
    email: fd.get('email') || null,
    phone: fd.get('phone') || null,
    userType: fd.get('userType') || null,
    interests: interests && interests.length ? interests : (fd.get('interests') ? [fd.get('interests')] : []),
    consent: !!fd.get('consent'),
    utm: parseUTMs(),
    timestamp: new Date().toISOString(),
  };
}

function handleLeadSubmit(form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = collectForm(form);
    // Validaciones básicas
    if (!data.email || !validateEmail(data.email)) {
      showToast('Introduce un email válido');
      return;
    }
    if (form.id === 'leadForm' && (!data.name || !data.userType || !data.consent)) {
      showToast('Completa los campos obligatorios');
      return;
    }
    saveLead(data);
    await sendLeadToEndpoint(data);
    form.reset();
    showToast('¡Gracias! Te avisaremos del lanzamiento');
  });
}

function setupStoreButtons() {
  const play = qs('#btnPlay');
  const app = qs('#btnAppStore');
  if (play) {
    play.addEventListener('click', (e) => {
      if (STORE_URLS.android) return; // dejar que navegue
      e.preventDefault();
      openModal('#storeModal');
    });
  }
  if (app) {
    app.addEventListener('click', (e) => {
      if (STORE_URLS.ios) return; // dejar que navegue
      e.preventDefault();
      openModal('#storeModal');
    });
  }
  // Si hay URLs, asignarlas
  if (STORE_URLS.android && play) play.setAttribute('href', STORE_URLS.android);
  if (STORE_URLS.ios && app) app.setAttribute('href', STORE_URLS.ios);
}

function setupModal() {
  const modal = qs('#storeModal');
  if (!modal) return;
  qsa('[data-close]', modal).forEach(el => el.addEventListener('click', () => closeModal('#storeModal')));
  const f = qs('#storeModalForm');
  if (f) {
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = new FormData(f).get('email');
      if (!validateEmail(email)) { showToast('Introduce un email válido'); return; }
      const data = { email, context: 'store-notify', utm: parseUTMs(), timestamp: new Date().toISOString() };
      saveLead(data);
      await sendLeadToEndpoint(data);
      f.reset();
      closeModal('#storeModal');
      showToast('Te avisaremos en cuanto esté disponible');
    });
  }
}

function setupNav() {
  const toggle = qs('.menu-toggle');
  const links = qs('.nav-links');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => {
    const isOpen = links.style.display === 'block';
    links.style.display = isOpen ? 'none' : 'block';
  });
}

function setupScrollReveal() {
  // Stagger setup: asignar delays a los hijos con data-animate
  qsa('[data-stagger]').forEach(container => {
    const children = qsa('[data-animate]', container);
    children.forEach((el, idx) => el.style.setProperty('--d', idx));
  });

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        obs.unobserve(entry.target);
        if (entry.target.classList.contains('stats')) {
          animateCountersOnce();
        }
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -10%' });

  qsa('[data-animate]').forEach(el => observer.observe(el));
  const stats = qs('.stats');
  if (stats) observer.observe(stats);
}

function setupParallax() {
  const bg = qs('.hero-bg');
  const blobBlue = qs('.hero-blob-blue');
  const blobOrange = qs('.hero-blob-orange');
  if (!bg) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  let ticking = false;
  let state = { y: 0, by: 0, oy: 0 };
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        state.y = Math.min(60, y * 0.08);
        state.by = Math.min(80, y * 0.12);
        state.oy = Math.min(50, y * 0.06);
        // Fondo principal
        bg.style.transform = `translateY(${state.y}px)`;
        // Blobs con distinta velocidad
        if (blobBlue) blobBlue.style.transform = `translateY(${state.by}px) translateX(${state.by * 0.2}px)`;
        if (blobOrange) blobOrange.style.transform = `translateY(${state.oy}px) translateX(${state.oy * -0.25}px)`;
        ticking = false;
      });
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
}

function initTilt(selector = '[data-tilt]') {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  qsa(selector).forEach(el => {
    let rx = 0, ry = 0, sx = 1, sy = 1;
    const maxTilt = el.classList.contains('hero-card') ? 6 : 4;
    const scale = el.classList.contains('hero-card') ? 1.012 : 1.006;
    function apply() {
      el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`;
    }
    function onMove(e) {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width / 2)));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height / 2)));
      rx = lerp(rx, dy * maxTilt, 0.25);
      ry = lerp(ry, -dx * maxTilt, 0.25);
      apply();
    }
    function onLeave() {
      rx = 0; ry = 0;
      el.style.transition = `transform 380ms var(--ease-fluid)`;
      apply();
      setTimeout(() => { el.style.transition = ''; }, 400);
    }
    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupStoreButtons();
  setupModal();
  setupNav();
  setupScrollReveal();
  setupParallax();
  initTilt();

  const leadForm = qs('#leadForm');
  const leadFormSecondary = qs('#leadFormSecondary');
  if (leadForm) handleLeadSubmit(leadForm);
  if (leadFormSecondary) handleLeadSubmit(leadFormSecondary);
});