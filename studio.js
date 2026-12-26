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

  // ---- иконки: сообщаем панели админки, что на экране, и применяем замены ----
  var map = {}, orig = new WeakMap(), sent = "";
  var NAMES = { likesBtn: "Кто меня лайкнул", meBtn: "Моя анкета", navUp: "Предыдущая анкета", navDown: "Следующая анкета", premBtn: "Премиум", "ed-close": "Закрыть редактирование", star: "Сделать фото главным", x: "Удалить фото", "lab-edit": "Редактировать анкету", "lab-x": "Закрыть карточку", like: "Лайк", skip: "Пропустить", dislike: "Пропустить", report: "Пожаловаться", msg: "Написать сообщение", snd: "Звук", pinl: "Получить премиум" };
  function cls(n) { return n.id || String(n.className).split(" ").filter(function (c) { return c && c !== "on" && c !== "ava"; }).join("."); }
  function key(n) { return cls(n) + "|" + (n.getAttribute("aria-label") || ""); }
  function paint(n) {
    var v = map[key(n)];
    if (!v) { if (orig.has(n)) { n.innerHTML = orig.get(n); orig.delete(n); delete n.dataset.ic; } return; }
    if (n.dataset.ic === v) return;
    if (!orig.has(n)) orig.set(n, n.innerHTML);
    n.dataset.ic = v; n.textContent = "";
    if (v.indexOf("data:") === 0) { var i = document.createElement("img"); i.src = v; i.style.cssText = "width:28px;height:28px;object-fit:contain;pointer-events:none"; n.appendChild(i); }
    else n.textContent = v;
  }
  function buttons() { return Array.prototype.slice.call(document.querySelectorAll("button")); }
  function paintAll() { buttons().forEach(paint); }
  function seen(n) {
    var r = n.getBoundingClientRect();
    if (!r.width || r.bottom <= 0 || r.top >= innerHeight) return false;
    var top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!top && (top === n || n.contains(top));
  }
  function picture(n) {
    var s = n.querySelector("svg"), i = n.querySelector("img");
    if (i) { // свои иконки (icons-ui/*.png): передаём саму картинку, чужой адрес админке загружать нельзя
      if (i.src.indexOf("data:") === 0 || i.src.indexOf(ADMIN + "/") === 0) return i.src;
      if (!i.complete || !i.naturalWidth) return "…";
      try {
        var cv = document.createElement("canvas"), k = 64 / Math.max(i.naturalWidth, i.naturalHeight);
        cv.width = Math.round(i.naturalWidth * k); cv.height = Math.round(i.naturalHeight * k);
        cv.getContext("2d").drawImage(i, 0, 0, cv.width, cv.height);
        return cv.toDataURL("image/png");
      } catch (e) { return "🖼"; }
    }
    if (s) { var c = s.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.style.color = "#fff"; return "data:image/svg+xml," + encodeURIComponent(c.outerHTML); }
    return n.textContent.trim().slice(0, 4) || "·";
  }
  function where() {
    var open = function (id) { var e = document.getElementById(id); return e && !e.hidden; };
    if (document.getElementById("labCard")) return "Моя анкета (карточка)";
    if (open("premium")) return "Премиум"; if (open("match")) return "Мэтч"; if (open("editor")) return "Редактирование анкеты"; if (open("screen")) return "Служебный экран";
    return document.querySelector(".lb-back") ? "Кто меня лайкнул" : "Лента";
  }
  function report() {
    var list = [], used = {};
    buttons().forEach(function (n) {
      var k = key(n), known = NAMES[n.id] || n.getAttribute("aria-label") || NAMES[cls(n).split(".").pop()];
      if (used[k] || !seen(n) || !(known || n.dataset.ic || n.querySelector("svg,img") || n.textContent.trim().length <= 3)) return;
      used[k] = true;
      list.push({ key: k, label: known || n.title || cls(n), icon: picture(n) });
    });
    var m = { t: "sm-studio-icons", screen: where(), items: list, has: Object.keys(map) }, j = JSON.stringify(m);
    if (j !== sent) { sent = j; window.parent.postMessage(m, ADMIN); }
  }
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== window.parent || e.origin !== ADMIN || !d || d.t !== "sm-studio-set") return;
    if (d.value) map[d.key] = d.value; else delete map[d.key];
    buttons().forEach(function (n) { if (key(n) === d.key) { delete n.dataset.ic; paint(n); } });
  });
  function start() {
    var app = document.createElement("script"); app.src = "app.js?v=107"; document.body.appendChild(app);
    new MutationObserver(paintAll).observe(document.body, { childList: true, subtree: true });
    setInterval(report, 600);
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
})();
