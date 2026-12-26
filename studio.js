// Интерфейс: настоящий мини-апп с настоящими анкетами (изменения не сохраняются) + замена иконок перетаскиванием. Всё только в этом окне.
(function () {
  var noop = function () {};
  window.Telegram = { WebApp: { initData: "demo", initDataUnsafe: { user: { language_code: "ru" } }, platform: "android", version: "8.0", colorScheme: "dark",
    ready: noop, expand: noop, disableVerticalSwipes: noop, setHeaderColor: noop, setBackgroundColor: noop, onEvent: noop, offEvent: noop, openLink: noop, openTelegramLink: noop, openInvoice: noop,
    isVersionAtLeast: function () { return false; }, showConfirm: function (m, cb) { if (cb) cb(true); },
    BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop }, HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop } } };
  // Настоящие данные: запросы чтения идут через админ-панель, любые изменения только имитируются
  var real = window.fetch.bind(window), API = String((window.SM_CONFIG || {}).api || ""), ADMIN = "", waiting = {}, seq = 0;
  try { ADMIN = new URL(API).origin; } catch (e) { /* адрес не задан */ }
  var reply = function (body, status) { return new Response(JSON.stringify(body), { status: status, headers: { "Content-Type": "application/json" } }); };
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== window.parent || e.origin !== ADMIN || !d || d.t !== "sm-studio-res" || !waiting[d.n]) return;
    waiting[d.n](reply(d.body, d.status)); delete waiting[d.n];
  });
  window.fetch = function (url, o) {
    var u = String(url);
    if (!API || u.indexOf(API) !== 0) return real(url, o);
    if (o && o.method && o.method !== "GET") return Promise.resolve(reply({ ok: true }, 200));
    return new Promise(function (done) { var n = ++seq; waiting[n] = done; window.parent.postMessage({ t: "sm-studio-get", n: n, path: u.slice(API.replace(/\/$/, "").length) }, ADMIN); });
  };

  // ---- замена иконок ----
  var map = {}, held = null, SEL = "button, .chip";
  function key(n) { return (n.id || String(n.className).split(" ")[0]) + "|" + (n.getAttribute("aria-label") || ""); }
  function paint(n) {
    var v = map[key(n)];
    if (!v || n.dataset.ic === v) return;
    n.dataset.ic = v; n.textContent = "";
    if (v.indexOf("data:") === 0) { var i = document.createElement("img"); i.src = v; i.style.cssText = "width:60%;height:60%;object-fit:contain;pointer-events:none"; n.appendChild(i); }
    else n.textContent = v;
  }
  function paintAll() { Array.prototype.forEach.call(document.querySelectorAll(SEL), function (n) { if (!n.closest("#studioBar")) paint(n); }); }
  function target(e) { var n = e.target.closest ? e.target.closest(SEL) : null; return n && !n.closest("#studioBar") ? n : null; }
  function put(n, v) { map[key(n)] = v; delete n.dataset.ic; paintAll(); }
  addEventListener("dragover", function (e) { e.preventDefault(); }, true);
  addEventListener("drop", function (e) {
    e.preventDefault(); e.stopPropagation();
    var n = target(e); if (!n) return;
    var f = e.dataTransfer.files[0];
    if (f) { if (f.type.indexOf("image/") === 0) { var r = new FileReader(); r.onload = function () { put(n, r.result); }; r.readAsDataURL(f); } return; }
    var t = e.dataTransfer.getData("text/plain"); if (t) put(n, t);
  }, true);
  function start() {
    var app = document.createElement("script"); app.src = "app.js"; document.body.appendChild(app);
    var bar = document.createElement("div"); bar.id = "studioBar";
    bar.style.cssText = "position:fixed;left:6px;top:50%;transform:translateY(-50%);z-index:999;display:flex;flex-direction:column;gap:4px;max-height:80%;overflow-y:auto;padding:4px;border-radius:14px;background:rgba(0,0,0,.6)";
    function chip(txt, fn, drag) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.draggable = !!drag;
      b.style.cssText = "width:34px;height:34px;flex:none;border:0;border-radius:10px;background:#2a2a33;color:#fff;font-size:18px;cursor:pointer";
      if (drag) b.ondragstart = function (e) { e.dataTransfer.setData("text/plain", txt); };
      b.onclick = fn; bar.appendChild(b); return b;
    }
    var list = [], open = false;
    chip("☰", function () { open = !open; list.forEach(function (b) { b.style.display = open ? "" : "none"; }); });
    // на телефоне: нажать иконку в палитре, потом кнопку в интерфейсе
    ["❤️", "💖", "👍", "🔥", "⭐", "✕", "👎", "💌", "✈️", "🚀", "💬", "👤", "⚙️", "✏️", "💎", "🚩"].forEach(function (i) { list.push(chip(i, function () { held = held === i ? null : i; }, true)); });
    list.push(chip("↺", function () { location.reload(); }));
    list.forEach(function (b) { b.style.display = "none"; });
    document.body.appendChild(bar);
    new MutationObserver(paintAll).observe(document.body, { childList: true, subtree: true });
  }
  // Студия запускается только внутри админ-панели (она на домене Worker-а и открывается после входа по паролю)
  addEventListener("DOMContentLoaded", function () {
    var admin = ADMIN, started = false;
    if (window.parent === window || !admin) { document.body.textContent = "Студия открывается только из админ-панели."; return; }
    addEventListener("message", function (e) {
      if (started || e.source !== window.parent || e.origin !== admin || e.data !== "sm-studio-ok") return;
      started = true; start();
    });
    window.parent.postMessage("sm-studio-hello", admin);
  });
  addEventListener("click", function (e) { var n = held && target(e); if (!n) return; e.preventDefault(); e.stopPropagation(); put(n, held); held = null; }, true);
})();
