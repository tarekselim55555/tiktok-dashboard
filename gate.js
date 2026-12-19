/* بوابة الدخول — passcode gate. Loads before app.js.
   Signs in to Supabase with a fixed email + the passcode as the password,
   keeps the session in localStorage, refreshes it when it expires, and
   stamps every Supabase REST call with the user token. */
(function () {
  var SUPABASE_URL = 'https://jczknuotarixndllyjmb.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_AJyv8S3ubtzNDLtv4xuNNg_4XsUwD4w';
  var LOGIN_EMAIL = 'tarekselim55555+tiktokdash@gmail.com';
  var LS_KEY = 'td_session_v1';

  function loadSession() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { return null; }
  }
  function saveSession(s) { localStorage.setItem(LS_KEY, JSON.stringify(s)); }
  function clearSession() { localStorage.removeItem(LS_KEY); }

  var session = loadSession();
  var originalFetch = window.fetch.bind(window);

  function storeTokens(d) {
    session = {
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      exp: Date.now() + (d.expires_in || 3600) * 1000
    };
    saveSession(session);
  }

  async function refreshSession() {
    if (!session || !session.refresh_token) return false;
    try {
      var res = await originalFetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      if (!res.ok) { clearSession(); session = null; return false; }
      storeTokens(await res.json());
      return true;
    } catch (e) { return false; }
  }

  async function currentToken() {
    if (!session) return null;
    if (Date.now() > session.exp - 60000) {
      var ok = await refreshSession();
      if (!ok) { showGate(); return null; }
    }
    return session.access_token;
  }

  /* Stamp every REST call with the user token. While locked, answer reads
     with empty data so the app stays quiet behind the gate. */
  window.fetch = function (url, opts) {
    opts = opts || {};
    if (typeof url === 'string' && url.indexOf(SUPABASE_URL + '/rest/') === 0) {
      return currentToken().then(function (t) {
        if (!t) {
          return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        var headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + t });
        return originalFetch(url, Object.assign({}, opts, { headers: headers }));
      });
    }
    return originalFetch(url, opts);
  };

  function injectStyle() {
    var css =
      'html.td-locked body > *:not(#td-gate) { display: none !important; }' +
      '#td-gate { position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center; justify-content: center;' +
      '  background: #0f1115; direction: rtl; font-family: inherit; padding: 16px; }' +
      '#td-gate .td-card { width: 100%; max-width: 340px; background: #1a1d24; border: 1px solid #2a2e38;' +
      '  border-radius: 16px; padding: 28px 22px; text-align: center; color: #f2f3f5; }' +
      '#td-gate h1 { font-size: 20px; margin: 0 0 6px; }' +
      '#td-gate p { color: #9aa0ab; font-size: 13px; margin: 0 0 18px; }' +
      '#td-gate input { width: 100%; box-sizing: border-box; padding: 12px 14px; font-size: 16px; border-radius: 10px;' +
      '  border: 1px solid #3a3f4b; background: #0f1115; color: #f2f3f5; text-align: center; outline: none; }' +
      '#td-gate input:focus { border-color: #4f7cff; }' +
      '#td-gate button { width: 100%; margin-top: 12px; padding: 12px; font-size: 15px; font-weight: 700; border: 0;' +
      '  border-radius: 10px; background: #4f7cff; color: #fff; cursor: pointer; }' +
      '#td-gate button:disabled { opacity: .6; cursor: default; }' +
      '#td-gate .td-err { color: #ff6b6b; font-size: 13px; min-height: 18px; margin-top: 10px; }' +
      '#td-signout { position: fixed; bottom: 10px; inset-inline-start: 10px; z-index: 99998; font-size: 12px;' +
      '  color: #9aa0ab; background: none; border: 1px solid #3a3f4b; border-radius: 8px; padding: 5px 10px; cursor: pointer; }';
    var st = document.createElement('style');
    st.textContent = css;
    document.documentElement.appendChild(st);
  }

  function buildOverlay() {
    var ov = document.createElement('div');
    ov.id = 'td-gate';
    ov.innerHTML =
      '<div class="td-card">' +
      '<h1>أرقام التيك توك</h1>' +
      '<p>الصفحة دي خاصة. اكتب الكود السري علشان تدخل.</p>' +
      '<form id="td-form">' +
      '<input id="td-pass" type="password" inputmode="text" autocomplete="current-password" placeholder="الكود السري" aria-label="الكود السري">' +
      '<button id="td-go" type="submit">دخول</button>' +
      '<div class="td-err" id="td-err" role="alert"></div>' +
      '</form></div>';
    document.body.appendChild(ov);
    var form = ov.querySelector('#td-form');
    var input = ov.querySelector('#td-pass');
    var btn = ov.querySelector('#td-go');
    var err = ov.querySelector('#td-err');
    input.focus();
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      btn.textContent = 'لحظة…';
      try {
        var res = await originalFetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: LOGIN_EMAIL, password: input.value })
        });
        if (!res.ok) {
          err.textContent = 'الكود غلط. جرب تاني.';
          btn.disabled = false;
          btn.textContent = 'دخول';
          input.select();
          return;
        }
        storeTokens(await res.json());
        location.reload();
      } catch (e) {
        err.textContent = 'مشكلة في الاتصال. جرب تاني.';
        btn.disabled = false;
        btn.textContent = 'دخول';
      }
    });
  }

  window.tdShowGate = showGate;

  function showGate() {
    if (document.getElementById('td-gate')) return;
    document.documentElement.classList.add('td-locked');
    if (document.body) buildOverlay();
    else document.addEventListener('DOMContentLoaded', buildOverlay);
  }

  function addSignOut() {
    if (document.getElementById('td-signout')) return;
    var b = document.createElement('button');
    b.id = 'td-signout';
    b.type = 'button';
    b.textContent = 'خروج';
    b.addEventListener('click', function () { clearSession(); location.reload(); });
    document.body.appendChild(b);
  }

  injectStyle();
  if (session && session.access_token) {
    document.addEventListener('DOMContentLoaded', addSignOut);
  } else {
    showGate();
  }
})();
