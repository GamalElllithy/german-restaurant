(function () {
  const D = window.GR;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const state = {
    lang: store.get('gr_lang', 'en'),
    cart: store.get('gr_cart', []), // [{id, qty, note}]
    cat: 'all', q: '', filters: new Set(), map: null
  };
  const t = k => D.i18n[state.lang][k] || D.i18n.en[k] || k;
  const L = o => o[state.lang] || o.en;
  const dishL = (d, k) => state.lang === 'ar' ? d['ar' === k ? 'ar' : k] : d[k];
  const name = d => state.lang === 'ar' ? d.ar : d.en;
  const desc = d => state.lang === 'ar' ? d.dar : d.den;
  const nf = new Intl.NumberFormat(state.lang === 'ar' ? 'ar-EG' : 'en-US');
  const money = n => state.lang === 'ar' ? new Intl.NumberFormat('ar-EG').format(Math.round(n)) + ' ج.م' : 'EGP ' + new Intl.NumberFormat('en-US').format(Math.round(n));
  const num = n => new Intl.NumberFormat(state.lang === 'ar' ? 'ar-EG' : 'en-US').format(n);
  const dish = id => D.dishes.find(d => d.id === id);
  const WA = D.wa;
  const waUrl = txt => `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;
  const brName = id => { const b = D.branches.find(x => x.id === id) || D.branches[0]; return state.lang === 'ar' ? b.ar : b.en; };
  const img = (n, w) => `img/${n}.webp`;
  const saveCart = () => { store.set('gr_cart', state.cart); updateCart(); };

  /* ---------- language ---------- */
  function applyLang() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    $('#langBtn').textContent = state.lang === 'ar' ? 'EN' : 'عربي';
    $$('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
    store.set('gr_lang', state.lang);
  }

  /* ---------- cart math ---------- */
  function totals(mode) {
    const sub = state.cart.reduce((s, c) => s + dish(c.id).price * c.qty, 0);
    const delivery = mode === 'pickup' || sub === 0 ? 0 : (sub >= 600 ? 0 : 40);
    return { sub, vat: sub * 14 / 114, delivery, total: sub + delivery };
  }
  function addToCart(id, qty = 1, note = '') {
    const ex = state.cart.find(c => c.id === id && c.note === note);
    if (ex) ex.qty += qty; else state.cart.push({ id, qty, note });
    saveCart(); toast(t('added'));
    const b = $('#cartCount'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }
  function updateCart() {
    const n = state.cart.reduce((s, c) => s + c.qty, 0);
    $('#cartCount').textContent = num(n);
    $('#cartBtn').classList.toggle('has', n > 0);
    renderDrawer();
    if (location.hash.startsWith('#/checkout')) renderCheckoutSummary();
  }
  function lineHtml(c, i, ctl = true) {
    const d = dish(c.id);
    return `<div class="line"><img src="${img(d.img)}" alt=""><div class="li"><b>${name(d)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}<span>${money(d.price)}</span></div>
    ${ctl ? `<div class="qty"><button data-q="${i}" data-d="-1" aria-label="-">&minus;</button><i>${num(c.qty)}</i><button data-q="${i}" data-d="1" aria-label="+">+</button></div>` : `<div class="qty-s">&times;${num(c.qty)}</div>`}
    <div class="lt">${money(d.price * c.qty)}</div></div>`;
  }
  function sumHtml(mode) {
    const tt = totals(mode);
    return `<div class="sum"><p><span>${t('subtotal')}</span><b>${money(tt.sub)}</b></p>
    <p class="muted"><span>${t('vat')}</span><b>${money(tt.vat)}</b></p>
    <p><span>${t('delivery')}</span><b>${tt.delivery ? money(tt.delivery) : t('free')}</b></p>
    <p class="tot"><span>${t('total')}</span><b>${money(tt.total)}</b></p></div>`;
  }
  function renderDrawer() {
    const body = $('#drawerBody'), foot = $('#drawerFoot');
    if (!state.cart.length) {
      body.innerHTML = `<div class="empty"><div class="plate"></div><p>${t('empty')}</p><a class="pill gold" href="#/menu" data-close>${t('empty_c')}</a></div>`;
      foot.innerHTML = ''; return;
    }
    body.innerHTML = state.cart.map((c, i) => lineHtml(c, i)).join('');
    const tt = totals('delivery');
    const left = 600 - tt.sub;
    foot.innerHTML = (left > 0 ? `<div class="freebar"><span>${t('free_over')} ${money(600)}</span><div><i style="width:${Math.min(100, tt.sub / 6)}%"></i></div></div>` : '') + sumHtml('delivery') + `<a class="pill gold wide" href="#/checkout" data-close>${t('checkout')}</a>`;
  }
  function openDrawer(o) {
    $('#drawer').classList.toggle('open', o); $('#scrim').classList.toggle('on', o || $('#modal').classList.contains('open'));
    $('#drawer').setAttribute('aria-hidden', String(!o));
    document.body.classList.toggle('lock', o);
  }

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  let toastT;
  function toast(m) { const e = $('#toast'); if (!e) return; e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1800); }
  const tagHtml = d => d.tags.map(x => `<em class="tag ${x}">${t('tag_' + x)}</em>`).join('');
  const card = d => `<article class="dcard reveal" data-dish="${d.id}" tabindex="0">
      <div class="ph"><img loading="lazy" src="${img(d.img)}" alt="${esc(name(d))}"><div class="tags">${tagHtml(d)}</div></div>
      <div class="cb"><h3>${name(d)}</h3><p>${desc(d)}</p>
      <div class="cf"><b>${money(d.price)}</b><button class="add" data-add="${d.id}" aria-label="${t('add')}">+ ${t('add')}</button></div></div></article>`;

  /* ---------- pages ---------- */
  function home() {
    const feat = D.dishes.filter(d => d.tags.includes('chef')).slice(0, 5);
    const hero = 'GERMAN'.split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
    return `
    <section class="hero" id="hero">
      <div class="hero-bg" id="heroBg" style="background-image:url(img/hero.webp)"></div><div class="hero-fade"></div>
      <div class="wrap hero-in">
        <p class="kicker rv-up" style="--d:.2s">${t('hero_k')}</p>
        <h1 class="mega" aria-label="German Restaurant">${hero}</h1><p class="sub">${t('hero_sub')}</p>
        <p class="lead rv-up" style="--d:.9s">${t('hero_p')}</p>
        <div class="btns rv-up" style="--d:1.1s"><a class="pill gold lg" href="#/menu">${t('hero_c1')}</a><button class="pill ghost lg" data-book>${t('hero_c2')}</button></div>
      </div>
      <div class="scrollhint"><span>${t('scroll')}</span><i></i></div>
    </section>

    <section class="sec about" id="about"><div class="wrap grid2">
      <div class="reveal imgstack"><img class="i1" loading="lazy" src="img/chef.webp" alt="Chef cooking over open flame"><img class="i2" loading="lazy" src="img/interior.webp" alt="German Restaurant dining room"></div>
      <div class="reveal"><p class="kicker">${t('about_k')}</p><h2>${t('about_h')}</h2><p>${t('about_p1')}</p><p>${t('about_p2')}</p>
        <ul class="facts"><li>${t('fact1')}</li><li>${t('fact2')}</li><li>${t('fact3')}</li></ul>
      </div></div></section>

    <section class="sec dark" id="featured"><div class="wrap">
      <div class="sec-h reveal"><div><p class="kicker">${t('feat_k')}</p><h2>${t('feat_h')}</h2></div><a class="pill ghost" href="#/menu">${t('see_menu')}</a></div>
      <div class="dgrid">${feat.map(card).join('')}</div></div></section>

    <section class="moon" id="moon"><div class="moon-bg" style="background-image:url(img/moon_pier.webp)"></div><div class="wrap moon-in reveal">
      <p class="kicker">${t('moon_k')}</p><h2>${t('moon_h')}</h2><p class="lead">${t('moon_p')}</p><button class="pill gold lg" data-book>${t('moon_c')}</button>
      <div class="moon-pics"><img loading="lazy" src="img/moon_dinner.webp" alt="Table set for dinner on a balcony at night"><img loading="lazy" src="img/moon_table.webp" alt="Candlelit dinner table at night"><img loading="lazy" src="img/stars.webp" alt="Chairs under a starry night sky"></div>
    </div></section>

    <section class="paris" id="paris"><div class="wrap grid2">
      <div class="reveal"><p class="kicker">${t('par_k')}</p><h2>${t('par_h')}</h2><p class="lead">${t('par_p')}</p><button class="pill gold lg" data-book>${t('par_c')}</button></div>
      <div class="reveal pgrid"><img loading="lazy" src="img/paris_sunset.webp" alt="Eiffel Tower at sunset over the Seine"><img loading="lazy" src="img/paris_terrace.webp" alt="Restaurant terrace with a view of the Eiffel Tower"><img loading="lazy" src="img/paris_orange.webp" alt="Eiffel Tower silhouette at sunset"></div>
    </div></section>

    <section class="sec" id="gallery"><div class="wrap">
      <div class="sec-h reveal"><div><p class="kicker">${t('gal_k')}</p><h2>${t('gal_h')}</h2></div></div>
      <div class="gal">${D.gallery.map((g, i) => `<figure class="reveal g${i}" data-lb="${g}"><img loading="lazy" src="img/${g}.webp" alt="${esc(t('gal_h'))} ${i + 1}"></figure>`).join('')}</div></div></section>

    <section class="sec dark" id="reviews"><div class="wrap">
      <div class="sec-h reveal"><div><p class="kicker">${t('rev_k')}</p><h2>${t('rev_h')}</h2></div></div>
      <div class="revs">${D.reviews.map(r => `<blockquote class="reveal"><div class="stars">${'&#9733;'.repeat(r.s)}${'&#9734;'.repeat(5 - r.s)}</div><p>${L(r)}</p><cite>${r.n}</cite></blockquote>`).join('')}</div></div></section>

    <section class="cta"><div class="wrap reveal"><h2>${t('book')}</h2><p>${t('hero_p')}</p><div class="btns"><button class="pill gold lg" data-book>${t('hero_c2')}</button><a class="pill ghost lg" href="#/menu">${t('hero_c1')}</a></div></div></section>`;
  }
  function hrs(s) {
    const [h, m] = s.split(':').map(Number);
    const d = new Date(2026, 0, 1, h, m);
    return d.toLocaleTimeString(state.lang === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' });
  }
  function cairoNow() {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    const g = k => p.find(x => x.type === k).value;
    const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { day: days[g('weekday')], min: (Number(g('hour')) % 24) * 60 + Number(g('minute')) };
  }
  function isOpen() {
    const n = cairoNow(), tm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const today = D.hours.find(h => h.d === n.day), yest = D.hours.find(h => h.d === (n.day + 6) % 7);
    let o = tm(today.o), c = tm(today.c); if (c <= o) c += 1440;
    if (n.min >= o && n.min < c) return true;
    let yc = tm(yest.c), yo = tm(yest.o); if (yc <= yo && n.min < yc) return true;
    return false;
  }
  function initVisit() {
    const open = isOpen(), b = $('#openBadge');
    if (b) { b.textContent = open ? t('open_now') : t('closed_now'); b.classList.toggle('on', open); }
    const day = cairoNow().day; $$('.hours p').forEach(p => p.classList.toggle('today', Number(p.dataset.day) === day));
    return;
    if (!window.L || !$('#map')) return;
    const map = L_.map('map', { scrollWheelZoom: false, zoomControl: true }).setView([30.04, 31.2], 9);
    L_.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { className: 'dark-tiles', attribution: '&copy; OpenStreetMap contributors', maxZoom: 18 }).addTo(map);
    const mk = {};
    D.branches.forEach(br => {
      mk[br.id] = L_.marker([br.lat, br.lng], { icon: L_.divIcon({ className: '', html: '<div class="pin"><i></i></div>', iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(map)
        .bindPopup(`<b>${L(br)}</b><br>${state.lang === 'ar' ? br.aar : br.aen}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${br.lat},${br.lng}">${t('directions')}</a>`);
    });
    map.fitBounds(D.branches.map(b => [b.lat, b.lng]), { padding: [40, 40] });
    state.map = { map, mk };
    $$('[data-branch]').forEach(el => el.onclick = () => { const br = D.branches.find(x => x.id === el.dataset.branch); map.flyTo([br.lat, br.lng], 14, { duration: 1.2 }); mk[br.id].openPopup(); });
    setTimeout(() => map.invalidateSize(), 300);
  }

  function menuPage() {
    return `<section class="pagehead"><div class="wrap"><p class="kicker">${t('menu_k')}</p><h1>${t('menu_h')}</h1>
      <div class="tools"><div class="search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="q" type="search" placeholder="${t('search')}" value="${esc(state.q)}"></div>
      <div class="chips" id="chips">${['veg', 'spicy', 'chef'].map(f => `<button class="chip ${state.filters.has(f) ? 'on' : ''}" data-f="${f}">${t('f_' + f)}</button>`).join('')}</div></div>
      <div class="tabs" id="tabs"><button class="tab ${state.cat === 'all' ? 'on' : ''}" data-cat="all">${t('all')}</button>${D.categories.map(c => `<button class="tab ${state.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${L(c)}</button>`).join('')}</div>
    </div></section>
    <section class="wrap menu-wrap"><div id="mgrid"></div></section>`;
  }
  function renderGrid() {
    const q = state.q.trim().toLowerCase();
    const list = D.dishes.filter(d => (state.cat === 'all' || d.cat === state.cat) &&
      [...state.filters].every(f => d.tags.includes(f)) &&
      (!q || (d.en + ' ' + d.ar + ' ' + d.den + ' ' + d.dar).toLowerCase().includes(q)));
    const g = $('#mgrid');
    if (!list.length) { g.innerHTML = `<p class="none">${t('none')}</p>`; return; }
    if (state.cat === 'all' && !q && !state.filters.size) {
      g.innerHTML = D.categories.map(c => `<h3 class="cat-h">${L(c)}</h3><div class="dgrid">${list.filter(d => d.cat === c.id).map(card).join('')}</div>`).join('');
    } else g.innerHTML = `<div class="dgrid">${list.map(card).join('')}</div>`;
    reveal();
  }
  function bindMenu() {
    $('#q').oninput = e => { state.q = e.target.value; renderGrid(); };
    $('#tabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; state.cat = b.dataset.cat; $$('.tab').forEach(x => x.classList.toggle('on', x === b)); renderGrid(); };
    $('#chips').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; state.filters.has(f) ? state.filters.delete(f) : state.filters.add(f); b.classList.toggle('on'); renderGrid(); };
    renderGrid();
  }

  function checkoutPage() {
    if (!state.cart.length) return `<section class="pagehead"><div class="wrap"><h1>${t('your_order')}</h1><div class="empty big"><div class="plate"></div><p>${t('empty')}</p><a class="pill gold" href="#/menu">${t('empty_c')}</a></div></div></section>`;
    const o = store.get('gr_form', { mode: 'delivery', pay: 'cash', branch: 'zam' });
    return `<section class="pagehead"><div class="wrap"><p class="kicker">${t('co_k')}</p><h1>${t('co_h')}</h1></div></section>
    <section class="wrap co"><form id="coForm" class="coform" novalidate>
      <h3>${t('co_details')}</h3>
      <div class="seg" id="modeSeg"><label><input type="radio" name="mode" value="delivery" ${o.mode === 'delivery' ? 'checked' : ''}><span>${t('delivery_m')}</span></label><label><input type="radio" name="mode" value="pickup" ${o.mode === 'pickup' ? 'checked' : ''}><span>${t('pickup_m')}</span></label></div>
      <div class="f2"><label>${t('name')} *<input name="name" required autocomplete="name" value="${esc(o.name || '')}"></label>
      <label>${t('phone')} *<input name="phone" required inputmode="tel" autocomplete="tel" value="${esc(o.phone || '')}"></label></div>
      <label id="addrRow">${t('address')} *<input name="address" autocomplete="street-address" value="${esc(o.address || '')}"></label>
      <label>${t('branch')}<select name="branch">${D.branches.map(b => `<option value="${b.id}" ${o.branch === b.id ? 'selected' : ''}>${L(b)}</option>`).join('')}</select></label>
      <h3>${t('pay')}</h3>
      <div class="seg"><label><input type="radio" name="pay" value="cash" ${o.pay === 'cash' ? 'checked' : ''}><span>${t('cash')}</span></label></div>
      <p class="err" id="err" hidden>${t('required')}</p>
      <button class="pill gold lg wide" type="submit">${t('place')}</button>
    </form>
    <aside class="review"><h3>${t('review')}</h3><div id="coLines"></div><div id="coSum"></div></aside></section>`;
  }
  function renderCheckoutSummary() {
    const f = $('#coForm'); if (!f) return;
    const mode = f.mode.value;
    $('#coLines').innerHTML = state.cart.map((c, i) => lineHtml(c, i)).join('');
    $('#coSum').innerHTML = sumHtml(mode);
    $('#addrRow').style.display = mode === 'delivery' ? '' : 'none';
    if (!state.cart.length) route();
  }
  function bindCheckout() {
    const f = $('#coForm'); if (!f) return;
    renderCheckoutSummary();
    f.addEventListener('change', renderCheckoutSummary);
    $('#coLines').onclick = qtyClick;
    f.onsubmit = e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const bad = !v.name.trim() || !v.phone.trim() || (v.mode === 'delivery' && !v.address.trim());
      $('#err').hidden = !bad; if (bad) return;
      store.set('gr_form', v);
      const tt = totals(v.mode);
      const order = { no: 'NR-' + Math.floor(10000 + Math.random() * 89999), v, lines: state.cart.map(c => ({ ...c })), tt, eta: v.mode === 'delivery' ? 45 : 25 };
      store.set('gr_last', order);
      const ar = state.lang === 'ar';
      const ls = state.cart.map(c => { const d = dish(c.id); return `- ${c.qty} x ${name(d)}${c.note ? ' (' + c.note + ')' : ''}: ${money(d.price * c.qty)}`; }).join('\n');
      const msg = ar
        ? `أهلاً جيرمان، عايز أطلب:\n${ls}\nالإجمالي: ${money(tt.total)}\nنوع الطلب: ${v.mode === 'delivery' ? 'توصيل' : 'استلام'} - فرع ${brName(v.branch)}\nالاسم: ${v.name}\nالموبايل: ${v.phone}${v.mode === 'delivery' ? '\nالعنوان: ' + v.address : ''}`
        : `Hi German, I'd like to order:\n${ls}\nTotal: ${money(tt.total)}\n${v.mode === 'delivery' ? 'Delivery' : 'Pickup'} - ${brName(v.branch)} branch\nName: ${v.name}\nPhone: ${v.phone}${v.mode === 'delivery' ? '\nAddress: ' + v.address : ''}`;
      order.wa = waUrl(msg); store.set('gr_last', order);
      window.open(order.wa, '_blank', 'noopener');
      state.cart = []; saveCart(); location.hash = '#/confirm';
    };
  }
  function confirmPage() {
    const o = store.get('gr_last', null);
    if (!o) return `<section class="pagehead"><div class="wrap"><div class="empty big"><div class="plate"></div><a class="pill gold" href="#/menu">${t('empty_c')}</a></div></div></section>`;
    const lines = o.lines.map(c => { const d = dish(c.id); return `<div class="line"><img src="${img(d.img)}" alt=""><div class="li"><b>${name(d)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div><div class="qty-s">&times;${num(c.qty)}</div><div class="lt">${money(d.price * c.qty)}</div></div>`; }).join('');
    return `<section class="confirm"><div class="wrap narrow"><div class="check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg></div>
      <h1>${t('cf_h')}</h1><p class="lead">${t('cf_p')}</p>
      <div class="ticket"><div class="tk"><span>${t('order_no')}</span><b>${o.no}</b></div><div class="tk"><span>${t('eta')}</span><b>${num(o.eta)} ${t('mins')}</b></div><div class="tk"><span>${t('branch')}</span><b>${L(D.branches.find(b => b.id === o.v.branch))}</b></div></div>
      <div class="review plain">${lines}<div class="sum"><p class="tot"><span>${t('total')}</span><b>${money(o.tt.total)}</b></p></div></div>
      <a class="pill gold lg" target="_blank" rel="noopener" href="${o.wa || waUrl('')}">${t('wa_open')}</a> <a class="pill ghost lg" href="#/menu">${t('new_order')}</a></div></section>`;
  }
  function creditsPage() {
    const names = ['hero', 'chef', 'interior', 'table', 'setting', 'flame', ...D.dishes.map(d => d.img)];
    return `<section class="pagehead"><div class="wrap"><h1>${t('cr_h')}</h1><p class="lead">${t('cr_p')}</p><p><a class="pill ghost" target="_blank" rel="noopener" href="https://www.pexels.com/license/">Pexels License</a></p></div></section>`;
  }

  /* ---------- modal ---------- */
  function openModal(html, cls = '') {
    const m = $('#modal'); $('#modalCard').className = 'modal-card ' + cls; $('#modalCard').innerHTML = html;
    m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); $('#scrim').classList.add('on'); document.body.classList.add('lock');
  }
  function closeModal() {
    $('#modal').classList.remove('open'); $('#modal').setAttribute('aria-hidden', 'true');
    if (!$('#drawer').classList.contains('open')) { $('#scrim').classList.remove('on'); document.body.classList.remove('lock'); }
  }
  function dishModal(id) {
    const d = dish(id); let qty = 1;
    openModal(`<button class="x" data-x aria-label="${t('close')}">&times;</button>
      <div class="dm"><div class="dmi"><img src="${img(d.img)}" alt="${esc(name(d))}"></div>
      <div class="dmb"><div class="tags">${tagHtml(d)}</div><h2>${name(d)}</h2><p>${desc(d)}</p>
      <label class="nt">${t('note')}<textarea id="dnote" rows="2"></textarea></label>
      <div class="dmf"><div class="qty big"><button id="qm" aria-label="-">&minus;</button><i id="qv">${num(1)}</i><button id="qp" aria-label="+">+</button></div>
      <button class="pill gold lg grow" id="dadd">${t('add_cart')} &middot; <span id="dtot">${money(d.price)}</span></button></div></div></div>`, 'dish');
    const upd = () => { $('#qv').textContent = num(qty); $('#dtot').textContent = money(d.price * qty); };
    $('#qm').onclick = () => { qty = Math.max(1, qty - 1); upd(); };
    $('#qp').onclick = () => { qty = Math.min(20, qty + 1); upd(); };
    $('#dadd').onclick = () => { addToCart(id, qty, $('#dnote').value.trim()); closeModal(); };
  }
  function bookModal() {
    const today = new Date().toISOString().slice(0, 10);
    openModal(`<button class="x" data-x aria-label="${t('close')}">&times;</button><div class="bk"><h2>${t('bk_h')}</h2>
      <form id="bkForm"><label>${t('name')}<input name="name" required></label><label>${t('phone')}<input name="phone" inputmode="tel" required></label>
      <div class="f2"><label>${t('date')}<input type="date" name="date" min="${today}" value="${today}" required></label><label>${t('time')}<input type="time" name="time" value="20:00" required></label></div>
      <div class="f2"><label>${t('guests')}<select name="g">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>${t('branch')}<select name="b">${D.branches.map(b => `<option>${L(b)}</option>`).join('')}</select></label></div>
      <button class="pill gold lg wide" type="submit">${t('send')}</button></form></div>`, 'book');
    $('#bkForm').onsubmit = e => { e.preventDefault(); const f = e.target, ar = state.lang === 'ar';
      const msg = ar ? `أهلاً جيرمان، عايز أحجز ترابيزة:\nالاسم: ${f.name.value}\nالموبايل: ${f.phone.value}\nالتاريخ: ${f.date.value} الساعة ${f.time.value}\nعدد الأفراد: ${f.g.value}\nالفرع: ${f.b.value}`
        : `Hi German, I'd like to book a table:\nName: ${f.name.value}\nPhone: ${f.phone.value}\nDate: ${f.date.value} at ${f.time.value}\nGuests: ${f.g.value}\nBranch: ${f.b.value}`;
      const link = waUrl(msg); window.open(link, '_blank', 'noopener');
      $('#modalCard').innerHTML = `<button class="x" data-x>&times;</button><div class="bk done"><div class="check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg></div><h2>${t('bk_ok')}</h2><a class="pill gold lg" target="_blank" rel="noopener" href="${link}">${t('wa_open')}</a></div>`; };
  }
  function lightbox(n) { openModal(`<button class="x" data-x>&times;</button><img class="lbimg" src="img/${n}.webp" alt="">`, 'lb'); }

  /* ---------- effects ---------- */
  let io;
  function reveal() {
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.dataset.count !== undefined) countUp(e.target); } }), { threshold: .12 });
    $$('.reveal:not(.in)').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(el); });
    $$('[data-count]').forEach(el => io.observe(el));
  }
  function countUp(el) {
    const end = +el.dataset.count, suf = el.dataset.suf || '', t0 = performance.now();
    (function f(now) { const p = Math.min(1, (now - t0) / 1400), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = num(v) + suf; if (p < 1) requestAnimationFrame(f); })(t0);
  }
  function initEffects() {
    
    window.addEventListener('pointermove', e => { const hb = $('#heroBg'); if (hb && scrollY < innerHeight) hb.style.setProperty('--mx', ((e.clientX / innerWidth) - .5) * -24 + 'px'), hb.style.setProperty('--my', ((e.clientY / innerHeight) - .5) * -16 + 'px'); });
    const nav = $('#nav'), prog = $('#progress');
    const onS = () => {
      nav.classList.toggle('solid', scrollY > 40);
      const h = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
      const hb = $('#heroBg'); if (hb && scrollY < innerHeight * 1.2) hb.style.setProperty('--py', scrollY * .25 + 'px');
    };
    addEventListener('scroll', onS, { passive: true }); onS();
  }

  /* ---------- router ---------- */
  let pendingGo = null;
  function route() {
    const h = location.hash || '#/'; const v = $('#view');
    const r = h.split('?')[0];
    document.body.classList.remove('menuopen'); $('#links').classList.remove('open'); $('#burger').classList.remove('on');
    if (r === '#/menu') { v.innerHTML = menuPage(); bindMenu(); }
    else if (r === '#/checkout') { v.innerHTML = checkoutPage(); bindCheckout(); }
    else if (r === '#/confirm') { v.innerHTML = confirmPage(); }
    else if (r === '#/credits') { v.innerHTML = creditsPage(); }
    else { v.innerHTML = home(); initVisit(); }
    $$('.links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === r && !a.dataset.go));
    v.classList.remove('fade'); void v.offsetWidth; v.classList.add('fade');
    if (pendingGo && r === '#/') { const el = document.getElementById(pendingGo); pendingGo = null; if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 120); }
    else scrollTo(0, 0);
    reveal();
  }

  /* ---------- events ---------- */
  function qtyClick(e) {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const i = +b.dataset.q, c = state.cart[i]; if (!c) return;
    c.qty += +b.dataset.d; if (c.qty <= 0) state.cart.splice(i, 1);
    saveCart();
  }
  document.addEventListener('click', e => {
    const tg = e.target;
    const add = tg.closest('[data-add]'); if (add) { e.stopPropagation(); addToCart(add.dataset.add); return; }
    const dc = tg.closest('[data-dish]'); if (dc) { dishModal(dc.dataset.dish); return; }
    if (tg.closest('[data-book]') || tg.closest('#bookBtn')) { bookModal(); return; }
    if (tg.closest('[data-x]')) { closeModal(); return; }
    const lb = tg.closest('[data-lb]'); if (lb) { lightbox(lb.dataset.lb); return; }
    const go = tg.closest('[data-go]'); if (go) { e.preventDefault(); pendingGo = go.dataset.go; if ((location.hash || '#/') === '#/' ) { route(); } else location.hash = '#/'; return; }
    if (tg.closest('[data-close]')) openDrawer(false);
    if (tg.closest('#cartBtn')) { openDrawer(true); return; }
    if (tg.closest('#drawerClose')) { openDrawer(false); return; }
    if (tg.id === 'scrim') { openDrawer(false); closeModal(); return; }
    if (tg.id === 'modal') { closeModal(); return; }
    if (tg.closest('#langBtn')) { state.lang = state.lang === 'en' ? 'ar' : 'en'; applyLang(); updateCart(); route(); return; }
    if (tg.closest('#burger')) { $('#links').classList.toggle('open'); $('#burger').classList.toggle('on'); return; }
    if (tg.closest('#links a')) { $('#links').classList.remove('open'); $('#burger').classList.remove('on'); }
  });
  $('#drawerBody').addEventListener('click', qtyClick);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { openDrawer(false); closeModal(); } if (e.key === 'Enter' && e.target.matches('.dcard')) dishModal(e.target.dataset.dish); });
  window.addEventListener('hashchange', route);

  window.L_ = window.L;
  applyLang(); updateCart(); initEffects(); route();
})();

/* signature */
(function () {
  const art = String.raw`
  ____    _    __  __    _    _
 / ___|  / \  |  \/  |  / \  | |
| |  _  / _ \ | |\/| | / _ \ | |
| |_| |/ ___ \| |  | |/ ___ \| |___
 \____/_/   \_\_|  |_/_/   \_\_____|_`;
  console.log('%c' + art, 'color:#d8a94f;font-family:monospace;font-size:12px;line-height:1.1');
  console.log('%cDesigned & built by Gamal Ellithy%c  HTML | CSS | JavaScript. No frameworks, no templates.', 'color:#f1ece4;font-weight:700;font-size:13px', 'color:#9a948a;font-size:12px');
  console.log('%cCurious about the code? You found the right place. Type hello() for a note.', 'color:#d8a94f;font-size:12px');
  window.hello = () => { console.log('%cHi, I\'m Gamal. I build front-end projects like this one. If you liked it, say hi on WhatsApp: https://wa.me/' + D.wa, 'color:#d8a94f;font-size:13px'); return '_'; };
})();
