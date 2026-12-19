// إعدادات الاتصال بـ Supabase
const SUPABASE_URL = 'https://jczknuotarixndllyjmb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_AJyv8S3ubtzNDLtv4xuNNg_4XsUwD4w';
const ACCOUNT_HANDLE = ''; // مثال: @selim.ai

const H = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
  'Content-Type': 'application/json',
};

async function api(path, opts = {}) {
  const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers: Object.assign({}, H, opts.headers || {}),
    body: opts.body,
  });
  if (res.status === 401 || res.status === 403) {
    try { localStorage.removeItem('td_session_v1'); } catch (e) {}
    if (typeof window.tdShowGate === 'function') window.tdShowGate();
  }
  const text = await res.text();
  if (!res.ok) throw new Error(text || ('HTTP ' + res.status));
  return text ? JSON.parse(text) : null;
}

const $ = (sel) => document.querySelector(sel);
const fmt = (n) => (n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('en-US'));
const num = (v) => {
  const n = Number(String(v).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const dateAr = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' ' +
         d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
};

function setStatus(el, msg, isErr) {
  el.textContent = msg || '';
  el.className = 'status' + (isErr ? ' err' : '');
}

/* ---------- الأرقام ---------- */

let metricsCache = [];

function delta(cur, prev) {
  if (cur == null || prev == null) return '';
  const d = Number(cur) - Number(prev);
  if (d === 0) return '<div class="delta flat">بدون تغيير</div>';
  const cls = d > 0 ? 'up' : 'down';
  const sign = d > 0 ? '+' : '−';
  return '<div class="delta ' + cls + '">' + sign + Math.abs(d).toLocaleString('en-US') + ' عن آخر تسجيل</div>';
}

function renderKpis(rows) {
  const cur = rows[0] || {};
  const prev = rows[1] || {};
  const items = [
    { label: 'المتابعين', key: 'followers' },
    { label: 'إجمالي الإعجابات', key: 'total_likes' },
    { label: 'الفيديوهات', key: 'video_count' },
    { label: 'مشاهدات 7 أيام', key: 'views_7d' },
  ];
  $('#kpis').innerHTML = items.map((it) =>
    '<div class="kpi"><div class="label">' + it.label + '</div>' +
    '<div class="value">' + fmt(cur[it.key]) + '</div>' +
    (rows.length > 1 ? delta(cur[it.key], prev[it.key]) : '<div class="delta flat">أول تسجيل</div>') +
    '</div>'
  ).join('');
}

function renderChart(rows) {
  const asc = rows.slice().reverse().filter((r) => r.followers != null);
  const box = $('#chart');
  if (asc.length < 2) {
    box.innerHTML = '<div class="empty">محتاج تسجيلين على الأقل علشان الخط يظهر.</div>';
    $('#chart-range').textContent = '';
    return;
  }
  const w = 640, h = 190, pad = 26;
  const vals = asc.map((r) => Number(r.followers));
  const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
  const span = max - min || 1;
  const x = (i) => pad + (i * (w - pad * 2)) / (asc.length - 1);
  const y = (v) => h - pad - ((v - min) * (h - pad * 2)) / span;
  const pts = vals.map((v, i) => x(i) + ',' + y(v)).join(' ');
  const area = 'M' + x(0) + ',' + (h - pad) + ' L' + pts.replace(/ /g, ' L') + ' L' + x(asc.length - 1) + ',' + (h - pad) + ' Z';
  box.innerHTML =
    '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="منحنى المتابعين">' +
    '<path d="' + area + '" fill="#e6f2f1" stroke="none"></path>' +
    '<polyline points="' + pts + '" fill="none" stroke="#0f766e" stroke-width="2.5" stroke-linejoin="round"></polyline>' +
    vals.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" fill="#0f766e"></circle>').join('') +
    '<text x="' + (w - pad) + '" y="' + (y(vals[vals.length - 1]) - 10) + '" text-anchor="end" font-size="13" fill="#12161c">' + fmt(vals[vals.length - 1]) + '</text>' +
    '<text x="' + pad + '" y="' + (h - 6) + '" font-size="12" fill="#5a6472">' + dateAr(asc[0].captured_at) + '</text>' +
    '<text x="' + (w - pad) + '" y="' + (h - 6) + '" text-anchor="end" font-size="12" fill="#5a6472">' + dateAr(asc[asc.length - 1].captured_at) + '</text>' +
    '</svg>';
  $('#chart-range').textContent = asc.length + ' تسجيل';
}

function renderLog(rows) {
  const box = $('#metrics-log');
  if (!rows.length) {
    box.innerHTML = '<div class="empty">مفيش أرقام مسجلة لسه. ابدأ بأول سطر فوق.</div>';
    return;
  }
  box.innerHTML = '<table><thead><tr><th>التاريخ</th><th>متابعين</th><th>إعجابات</th><th>فيديوهات</th><th>مشاهدات 7 أيام</th></tr></thead><tbody>' +
    rows.slice(0, 12).map((r) =>
      '<tr><td>' + dateAr(r.captured_at) + '</td><td class="num">' + fmt(r.followers) + '</td>' +
      '<td class="num">' + fmt(r.total_likes) + '</td><td class="num">' + fmt(r.video_count) + '</td>' +
      '<td class="num">' + fmt(r.views_7d) + '</td></tr>'
    ).join('') + '</tbody></table>';
}

async function loadNumbers() {
  const el = $('#numbers-status');
  try {
    const rows = await api('metrics?select=*&order=captured_at.desc&limit=60');
    metricsCache = rows || [];
    renderKpis(metricsCache);
    renderChart(metricsCache);
    renderLog(metricsCache);
    if (metricsCache.length) {
      setStatus(el, 'آخر تسجيل: ' + dateAr(metricsCache[0].captured_at));
    } else {
      setStatus(el, 'لسه مفيش أرقام. سجّل أرقام النهاردة من TikTok Studio.');
    }
  } catch (e) {
    setStatus(el, 'مشكلة في تحميل الأرقام: ' + e.message, true);
  }
}

$('#metrics-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = ev.target;
  const btn = $('#metrics-submit');
  const body = {
    followers: num(form.followers.value),
    total_likes: num(form.total_likes.value),
    video_count: num(form.video_count.value),
    views_7d: num(form.views_7d.value),
    profile_views_7d: num(form.profile_views_7d.value),
    avg_watch_seconds: num(form.avg_watch_seconds.value),
    note: form.note.value.trim() || null,
    source: 'manual',
  };
  if (body.followers == null && body.views_7d == null && body.total_likes == null) {
    setStatus($('#numbers-status'), 'اكتب رقم واحد على الأقل قبل الحفظ.', true);
    return;
  }
  btn.disabled = true;
  try {
    await api('metrics', { method: 'POST', body: JSON.stringify(body) });
    form.reset();
    await loadNumbers();
    setStatus($('#numbers-status'), 'تم تسجيل الأرقام.');
  } catch (e) {
    setStatus($('#numbers-status'), 'مش قادر أحفظ: ' + e.message, true);
  } finally {
    btn.disabled = false;
  }
});

/* ---------- المراجعة ---------- */

function videoCard(v, mode) {
  const scriptId = 'script-' + v.id;
  const open = v.script
    ? '<div class="row"><button type="button" class="btn ghost" data-toggle="' + scriptId + '">اقرأ السكربت</button></div>' +
      '<div class="script" id="' + scriptId + '" hidden>' + escapeHtml(v.script) + '</div>'
    : '';
  const link = v.video_url
    ? '<a class="btn" href="' + escapeAttr(v.video_url) + '" target="_blank" rel="noopener">افتح الفيديو</a>'
    : '';
  let actions = '';
  if (mode === 'pending') {
    actions = '<div class="row">' +
      '<button type="button" class="btn approve" data-act="approve" data-id="' + v.id + '">موافق، ينزل</button>' +
      '<button type="button" class="btn reject" data-act="reject" data-id="' + v.id + '">مرفوض</button>' +
      link + '</div>';
  } else if (mode === 'approved') {
    actions = '<div class="row">' +
      '<button type="button" class="btn primary" data-act="posted" data-id="' + v.id + '">اتنشر</button>' +
      '<button type="button" class="btn ghost" data-act="reject" data-id="' + v.id + '">غيّر رأيي</button>' +
      link + '</div>';
  } else {
    actions = '<div class="row">' +
      '<button type="button" class="btn ghost" data-act="approve" data-id="' + v.id + '">رجّعه للموافقة</button>' +
      link + '</div>';
  }
  return '<div class="video">' +
    '<h3>' + escapeHtml(v.title || 'فيديو بدون عنوان') + '</h3>' +
    (v.hook ? '<p class="hook">' + escapeHtml(v.hook) + '</p>' : '') +
    (v.video_url ? '<video data-src="' + escapeAttr(v.video_url + '#t=0.1') + '"' +
      (v.thumb_url ? ' poster="' + escapeAttr(v.thumb_url) + '"' : '') +
      ' controls playsinline preload="none" style="width:100%;max-width:300px;max-height:60vh;border-radius:12px;background:#000;display:block;margin:8px auto"></video>' : '') +
    open +
    '<div class="meta">' + (v.status === 'posted' ? '<span class="pill ok">اتنشر</span> ' : '') +
    'أضيف ' + dateAr(v.created_at) + (v.decided_at ? ' · القرار ' + dateAr(v.decided_at) : '') + '</div>' +
    actions + '</div>';
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) { return escapeHtml(s).replace(/`/g, '&#96;'); }

/* الفيديوهات بتتحمل بس لما تبقى في الشاشة، عشان الصفحة تفتح بسرعة على الموبايل */
const lazyVideos = ('IntersectionObserver' in window)
  ? new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        lazyVideos.unobserve(el);
        const src = el.getAttribute('data-src');
        if (src && !el.getAttribute('src')) {
          el.setAttribute('src', src);
          try { el.load(); } catch (e) {}
        }
      });
    }, { rootMargin: '300px 0px' })
  : null;

function hydrateVideos(root) {
  (root || document).querySelectorAll('video[data-src]').forEach((v) => {
    if (lazyVideos) lazyVideos.observe(v);
    else if (!v.getAttribute('src')) v.setAttribute('src', v.getAttribute('data-src'));
  });
}

async function loadVideos() {
  const el = $('#review-status');
  try {
    const rows = await api('videos?select=*&order=created_at.desc&limit=100');
    const list = rows || [];
    const pending = list.filter((v) => v.status === 'pending');
    const approved = list.filter((v) => v.status === 'approved' || v.status === 'posted');
    const rejected = list.filter((v) => v.status === 'rejected');

    $('#pending-count').textContent = pending.length ? pending.length + ' فيديو' : '';
    $('#pending-list').innerHTML = pending.length
      ? pending.map((v) => videoCard(v, 'pending')).join('')
      : '<div class="empty">مفيش فيديوهات مستنية المراجعة دلوقتي. أول ما فريق الإنتاج يضيف فيديو هيظهر هنا.</div>';
    $('#approved-list').innerHTML = approved.length
      ? approved.map((v) => videoCard(v, 'approved')).join('')
      : '<div class="empty">مفيش فيديوهات موافق عليها لسه.</div>';
    $('#rejected-list').innerHTML = rejected.length
      ? rejected.map((v) => videoCard(v, 'rejected')).join('')
      : '<div class="empty">مفيش حاجة مرفوضة.</div>';
    hydrateVideos(document);

    if (!pending.length && !list.length) {
      setStatus(el, 'الجدول فاضي. الفيديوهات بتوصل هنا من فريق الإنتاج.');
    } else {
      setStatus(el, pending.length + ' مستنية قرارك، ' + approved.length + ' موافق عليها.');
    }
  } catch (e) {
    setStatus(el, 'مشكلة في تحميل الفيديوهات: ' + e.message, true);
  }
}

/* حالة الجدول المسموح بيها: pending | approved | rejected | posted
   (check constraint videos_status_check). أزرار الصفحة بتستخدم approve/reject،
   فلازم تتحول للقيم اللي الجدول بيقبلها. */
const NEXT_STATUS = { approve: 'approved', reject: 'rejected', posted: 'posted' };

function errMsg(e) {
  const raw = String((e && e.message) || e || '');
  try {
    const j = JSON.parse(raw);
    if (j.code === '23514') return 'القيمة مش مقبولة في الجدول';
    if (j.message) return j.message;
  } catch (_) {}
  return raw;
}

document.addEventListener('click', async (ev) => {
  const toggle = ev.target.closest('[data-toggle]');
  if (toggle) {
    const box = document.getElementById(toggle.getAttribute('data-toggle'));
    if (box) box.hidden = !box.hidden;
    return;
  }
  const btn = ev.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.getAttribute('data-act');
  const id = btn.getAttribute('data-id');
  const next = NEXT_STATUS[act];
  if (!next) return;
  const now = new Date().toISOString();
  const patch = { status: next, decided_at: now };
  if (next === 'posted') patch.posted_at = now;
  btn.disabled = true;
  try {
    await api('videos?id=eq.' + id, { method: 'PATCH', body: JSON.stringify(patch) });
    await loadVideos();
  } catch (e) {
    setStatus($('#review-status'), 'مش قادر أسجل القرار: ' + errMsg(e), true);
    btn.disabled = false;
  }
});

/* ---------- التنقل ---------- */

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('is-on', t === tab);
      t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
    });
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + tab.dataset.view; });
    if (tab.dataset.view === 'numbers') { loadNumbers(); loadPlatforms(); }
    if (tab.dataset.view === 'review') loadVideos();
  });
});

/* ---------- المحتوى الثابت ---------- */

document.addEventListener('DOMContentLoaded', () => {
  if (ACCOUNT_HANDLE) $('#account-line').textContent = ACCOUNT_HANDLE + ' · أرقام ومراجعة الفيديوهات';
  $('#auto-list').innerHTML = [
    'تيك توك: المتابعين والإعجابات، ولكل فيديو المشاهدات والإعجابات والتعليقات والمشاركات والحفظ، من الصفحات العامة. كل ساعة.',
    'يوتيوب: مشاهدات وإعجابات كل فيديو من الـRSS العام للقناة، وعدد المشتركين لو اليوتيوب بيظهره. كل ساعة. التعليقات مش بتتسحب.',
    'إنستجرام: بيحاول يسحب من الصفحة العامة. إنستجرام بيقفل ده كتير، فلو فشل بيظهر هنا كده وتقدر تدخل الأرقام يدوي.',
    'زرار "حدّث دلوقتي" بيسحب فورًا (مرة كل دقيقتين).',
    'الفيديوهات نفسها: بتوصل هنا من فريق الإنتاج بجدول، من غير ما تنسخ حاجة بإيدك.',
  ].map((t) => '<li>' + t + '</li>').join('');
  $('#manual-list').innerHTML = [
    'مشاهدات آخر 7 أيام، وزيارات البروفايل، ومتوسط وقت المشاهدة: من TikTok Studio، تيك توك مش بتطلعها لأي حد برة.',
    'الاحتفاظ بالمشاهدة (Retention)، وأماكن الجمهور، ومصادر الترافيك: من TikTok Studio بس.',
    'متابعين جايين من كل فيديو، ونسبة إكمال المشاهدة: من صفحة الفيديو في Studio.',
  ].map((t) => '<li>' + t + '</li>').join('');
  loadNumbers();
});


/* ---------- المنصات (سحب أوتوماتيك) ---------- */
const PLAT = { tiktok: 'تيك توك', youtube: 'يوتيوب', instagram: 'إنستجرام' };
const REFRESH_URL = 'https://selim-tiktok-numbers.netlify.app/.netlify/functions/refresh';

async function loadPlatforms() {
  const st = $('#platform-status');
  try {
    const [ch, posts, log] = await Promise.all([
      api('channel_stats?select=*&order=captured_at.desc&limit=60'),
      api('post_stats?select=*&order=published_at.desc.nullslast&limit=200'),
      api('pull_log?select=*&order=ran_at.desc&limit=12'),
    ]);
    const cards = Object.keys(PLAT).map((p) => {
      const rows = (ch || []).filter((r) => r.platform === p);
      const cur = rows[0], prev = rows[1];
      const lastLog = (log || []).find((l) => l.platform === p);
      if (!cur) {
        return '<div class="video"><h3>' + PLAT[p] + '</h3><div class="empty">' +
          (lastLog && !lastLog.ok ? 'مش قادر أسحب: ' + escapeHtml(lastLog.note) : 'لسه مفيش أرقام.') + '</div></div>';
      }
      const item = (label, k) => '<div class="kpi"><div class="label">' + label + '</div><div class="value">' + fmt(cur[k]) + '</div>' +
        (prev ? delta(cur[k], prev[k]) : '') + '</div>';
      return '<div class="video"><h3>' + PLAT[p] + '</h3><div class="kpis">' +
        item('المتابعين', 'followers') + item('المشاهدات', 'total_views') + item('الإعجابات', 'total_likes') + item('الفيديوهات', 'video_count') +
        '</div>' + (lastLog && !lastLog.ok ? '<div class="status err">آخر سحب فشل: ' + escapeHtml(lastLog.note) + '</div>' : '') +
        '<div class="muted">آخر تحديث: ' + dateAr(cur.captured_at) + '</div></div>';
    });
    $('#platform-cards').innerHTML = cards.join('');
    const list = posts || [];
    $('#posts-table').innerHTML = list.length
      ? '<div class="table-wrap"><table><thead><tr><th>المنصة</th><th>الفيديو</th><th>مشاهدات</th><th>إعجابات</th><th>تعليقات</th><th>مشاركات</th><th>حفظ</th></tr></thead><tbody>' +
        list.map((r) => '<tr><td>' + PLAT[r.platform] + '</td><td>' +
          (r.url ? '<a href="' + escapeAttr(r.url) + '" target="_blank" rel="noopener">' : '') + escapeHtml((r.title || 'بدون عنوان').slice(0, 50)) + (r.url ? '</a>' : '') +
          (r.published_at ? '<div class="muted">' + dateAr(r.published_at) + '</div>' : '') + '</td>' +
          ['views', 'likes', 'comments', 'shares', 'saves'].map((k) => '<td class="num">' + fmt(r[k]) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>'
      : '<div class="empty">لسه مفيش فيديوهات اتسحبت.</div>';
    const last = (ch || [])[0];
    setStatus(st, last ? 'آخر سحب: ' + dateAr(last.captured_at) : 'لسه مفيش سحب.');
  } catch (e) {
    setStatus(st, 'مشكلة في تحميل أرقام المنصات: ' + e.message, true);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadPlatforms();
  const b = $('#refresh-btn');
  b.addEventListener('click', async () => {
    b.disabled = true;
    setStatus($('#platform-status'), 'بسحب الأرقام...');
    try { await fetch(REFRESH_URL, { mode: 'no-cors' }); } catch (e) {}
    await loadPlatforms();
    b.disabled = false;
  });
});
