const roles = {
  teacher: "Öğretmen · Yükleyici",
  admin: "Site yöneticisi",
};
const states = {
  pending: "İncelemede",
  revision: "Düzeltme istendi",
  published: "Yayında",
};
const names = {
  home: "Genel bakış",
  projects: "Oyunlar",
  upload: "Oyun yükle",
  users: "Kullanıcılar",
  edit: "Site düzeni",
  profile: "Hesabım",
};
let data,
  tab = "home",
  editing = null,
  requested = "home";
const token = () => sessionStorage.getItem("ob-token");
async function request(route, payload, publicOnly = false) {
  if (!endpoint) throw Error("Hesap sistemi henüz etkinleştirilmedi.");
  let r = await fetch(endpoint + route, {
    method: "POST",
    headers: {
      apikey: publishable,
      "Content-Type": "application/json",
      ...(!publicOnly && token() ? { Authorization: "Bearer " + token() } : {}),
    },
    body: JSON.stringify(payload),
  });
  let raw = await r.text(),
    j = {};
  try {
    j = raw ? JSON.parse(raw) : {};
  } catch {
    if (!r.ok)
      throw Error(
        r.status === 413
          ? "Dosya boyutu sunucu sınırını aşıyor. Daha küçük kapak veya oyun dosyası seç."
          : "Sunucu yanıt veremedi (HTTP " + r.status + "). Tekrar dene.",
      );
  }
  if (!r.ok)
    throw Error(
      route.startsWith("/auth")
        ? "E-posta ve parolanı kontrol et."
        : j.error || "İşlem gerçekleştirilemedi.",
    );
  return j;
}
function setToast(text = "", kind = "") {
  toast.textContent = text;
  toast.className = kind;
  const fs = document.getElementById("formStatus");
  if (fs) {
    fs.textContent = text;
    fs.className = kind;
  }
}
const GAME_CSP =
  "default-src 'none';script-src 'unsafe-inline' blob:;style-src 'unsafe-inline';img-src data: blob:;media-src data: blob:;font-src data:;base-uri 'none';form-action 'none';object-src 'none'";
const ALLOWED_EMBED_HOSTS = /(^|\.)itch\.(io|zone)$/i;
function isItchWidgetUrl(url) {
  try {
    const u = new URL(url);
    return (
      /(^|\.)itch\.io$/i.test(u.hostname) && /^\/embed\/\d+/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}
function parseItchEmbedUrl(input, allowWidget = false) {
  const s = String(input || "").trim();
  if (!s) return null;
  let candidate = null;
  const iframeMatch = s.match(
    /<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i,
  );
  if (iframeMatch) {
    candidate = iframeMatch[1] || iframeMatch[2] || iframeMatch[3];
  } else if (/^https?:\/\//i.test(s) && !/\s/.test(s)) {
    candidate = s;
  }
  if (!candidate) return null;
  candidate = candidate.replaceAll("&amp;", "&").trim();
  try {
    const u = new URL(candidate);
    if (u.protocol !== "https:") return null;
    if (!ALLOWED_EMBED_HOSTS.test(u.hostname)) return null;
    if (!allowWidget && isItchWidgetUrl(u.href)) return null;
    return u.href;
  } catch {
    return null;
  }
}
function isPureEmbedHtml(body, allowWidget = true) {
  const s = String(body || "");
  if (/<script\b|<canvas\b/i.test(s)) return null;
  return parseItchEmbedUrl(s, allowWidget);
}
function makeItchEmbedDoc(url) {
  const safe = esc(url);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;background:#000}</style></head><body><iframe src="${safe}" allowfullscreen allow="fullscreen; autoplay; gamepad"></iframe></body></html>`;
}
function wrapGameHtml(body) {
  const meta =
    '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    GAME_CSP +
    '">';
  const s = String(body || "");
  if (/<head[^>]*>/i.test(s)) return s.replace(/<head[^>]*>/i, (m) => m + meta);
  if (/^\s*<!doctype[^>]*>/i.test(s))
    return s.replace(/^\s*<!doctype[^>]*>/i, (m) => m + meta);
  return "<!DOCTYPE html>" + meta + s;
}
async function api(action, body = {}) {
  return (
    await request(
      "/functions/v1/atolye",
      { ...body, action },
      ["catalog", "play"].includes(action),
    )
  ).result;
}
const msg = (e) =>
  e instanceof TypeError ? "Bağlantı kurulamadı. Tekrar dene." : e.message;
async function catalog() {
  if (!endpoint) return;
  try {
    const { site: s, games: list } = await api("catalog");
    paintTheme(s);
    hero.classList.toggle("kids", s.banner === "sergi");
    notice.textContent = s.notice;
    notice.hidden = !s.notice;
    games.splice(4);
    projeler.length = 0;
    for (let g of list) {
      projeler.push(g);
      games.push([g.title, g.category, null, g.cover, g.team, g]);
    }
    pool = list.length
      ? list.map((_, i) => i + 4)
      : s.demos
        ? [0, 1, 2, 3]
        : [];
    reset();
  } catch {
    notice.hidden = false;
    notice.textContent =
      "Öğrenci sergisine bağlanılamadı. Tekrar denemek için sayfayı yenile.";
  }
}
async function openGame(g, preview) {
  const loadContent = (html) => {
    const embedUrl = isPureEmbedHtml(html);
    frame.onload = () => {
      stageLoading.hidden = true;
      frame.focus();
    };
    if (embedUrl) {
      if (isItchWidgetUrl(embedUrl)) {
        stageLoading.classList.add("error");
        stageMessage.textContent =
          "Bu kayıt itch.io tanıtım kartı (/embed/...) kullanıyor. Doğrudan siteden oynanabilmesi için itch.io'daki /embed-upload/... bağlantısını (veya tek HTML oyun dosyasını) yükleyin.";
        stageRetry.hidden = true;
        stageLoading.hidden = false;
        restartGame.hidden = true;
        return;
      }
      frame.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-forms",
      );
      frame.removeAttribute("srcdoc");
      frame.src = embedUrl;
    } else {
      frame.setAttribute("sandbox", "allow-scripts");
      frame.removeAttribute("src");
      frame.srcdoc = wrapGameHtml(html);
    }
  };
  gameTitle.textContent = g.title + " · " + (g.team || "Atölye oyunu");
  stageLoading.classList.remove("error");
  stageRetry.hidden = true;
  restartGame.hidden = true;
  stageMessage.textContent = "Oyun yükleniyor…";
  stageLoading.hidden = false;
  frame.onload = null;
  frame.removeAttribute("srcdoc");
  frame.setAttribute("sandbox", "allow-scripts");
  if (!stage.open) stage.showModal();
  try {
    const { body } = await api(preview ? "preview" : "play", { id: g.id });
    if (!stage.open) return;
    if (!body) throw Error("Oyun dosyası bulunamadı.");
    restartGame.hidden = false;
    restartGame.onclick = () => {
      stageLoading.classList.remove("error");
      stageRetry.hidden = true;
      stageMessage.textContent = "Oyun yeniden başlatılıyor…";
      stageLoading.hidden = false;
      frame.removeAttribute("srcdoc");
      frame.src = "about:blank";
      requestAnimationFrame(() => loadContent(body));
    };
    loadContent(body);
  } catch (e) {
    if (!stage.open) return;
    stageLoading.classList.add("error");
    stageMessage.textContent = msg(e);
    stageRetry.hidden = false;
    stageRetry.onclick = () => openGame(g, preview);
  }
}
function signout() {
  sessionStorage.removeItem("ob-token");
  data = null;
  enter.textContent = "Giriş yap";
  signup.hidden = false;
  page.replaceChildren();
  identity.replaceChildren();
  menu.replaceChildren();
  toast.textContent = "";
  panel.hidden = true;
  document.body.classList.remove("managing");
}
logout.onclick = () => {
  request("/auth/v1/logout", {}).catch(() => {});
  signout();
  catalog();
};
back.onclick = () => {
  panel.hidden = true;
  document.body.classList.remove("managing");
  catalog();
};
async function loadPanel(section) {
  data = await api("dashboard");
  enter.textContent = "Panelim";
  signup.hidden = true;
  panel.hidden = false;
  document.body.classList.add("managing");
  identity.innerHTML =
    "<b>" +
    esc(data.me.label) +
    "</b><small>" +
    roles[data.me.role] +
    "</small>";
  show(section === "users" && data.me.role !== "admin" ? "home" : section);
}
function access(section) {
  requested = section;
  authError.textContent = "";
  if (!token()) return authBox.showModal();
  loadPanel(section).catch((e) => {
    signout();
    authBox.showModal();
    authError.textContent = msg(e);
  });
}
enter.onclick = () => access("home");
join.onclick = () => (location.href = "dene.html");
signin.onsubmit = async (e) => {
  e.preventDefault();
  const btn = signin.querySelector("button");
  btn.disabled = true;
  authError.textContent = "Giriş yapılıyor…";
  try {
    let s = await request(
      "/auth/v1/token?grant_type=password",
      Object.fromEntries(new FormData(signin)),
      true,
    );
    sessionStorage.setItem("ob-token", s.access_token);
    signin.reset();
    await loadPanel(requested);
    authBox.close();
  } catch (err) {
    signout();
    authError.textContent = msg(err);
  } finally {
    btn.disabled = false;
  }
};
const field = (label, n, v = "", max = 50, type = "text", extra = "") =>
  `<label>${label}<input name="${n}" type="${type}" value="${esc(v)}" maxlength="${max}" ${extra} required></label>`;
const select = (label, n, options, v) =>
  `<label>${label}<select name="${n}">${Object.entries(options)
    .map(
      ([k, t]) =>
        `<option value="${k}" ${v == k ? "selected" : ""}>${t}</option>`,
    )
    .join("")}</select></label>`;
const submit = (t) => `<button class="login">${t}</button>`;
const action = (a, t, k = "") =>
  `<button type="button" data-go="${a}" data-idx="${k}">${t}</button>`;
function rows(list) {
  return (
    list
      .map((g) => {
        let i = data.games.indexOf(g),
          mine = g.owner === data.me.id;
        let review = data.me.role === "admin";
        return `<div class="entry"><img alt="" src="${esc(g.cover)}"><div class="grow"><b>${esc(g.title)}</b><small>${esc(g.team)} · ${cats[g.category]} · ${new Date(g.modified).toLocaleDateString("tr-TR")}</small>${g.valid_until ? "<small>İzin sonu " + esc(g.valid_until) + " · " + esc(g.permit_code) + "</small>" : ""}${g.feedback ? "<p>" + esc(g.feedback) + "</p>" : ""}</div><span class="chip ${g.state}">${states[g.state]}</span>${action("preview", "Oyna", i)}${mine && g.state === "revision" ? action("replace", "Düzenle", i) : ""}${review && g.state !== "revision" ? action("review", "İncele", i) : ""}${review ? action("deleteGame", "Sil", i) : ""}</div>`;
      })
      .join("") ||
    `<div class="empty"><span>Burada henüz oyun yok.</span>${data.me.role === "student" ? "" : action("upload", "＋ Oyun yükle")}</div>`
  );
}
function show(name, g = null) {
  tab = name;
  editing = g;
  setToast("");
  const { me, games: list, site: s } = data;
  names.users =
    "Kullanıcılar" +
    (data.requests?.length ? " (" + data.requests.length + ")" : "");
  menu.innerHTML = [
    "home",
    "projects",
    ...(me.role === "student" ? [] : ["upload"]),
    ...(me.role === "admin" ? ["users", "edit"] : []),
    "profile",
  ]
    .map((k) => action(k, names[k]))
    .join("");
  menu.querySelector('[data-go="' + name + '"]')?.classList.add("chosen");
  let html = "<h2>" + names[name] + "</h2>";
  if (name === "home")
    html +=
      `<div class="welcome"><strong>Merhaba, ${esc(me.label)}!</strong><p>${me.role === "teacher" ? "Oyununu yükle ve yöneticinin inceleme notlarını buradan takip et." : "İnceleme bekleyen oyunları dene ve öğrencilere geri bildirim ver."}</p>${action("upload", "＋ Oyun yükle")}</div><div class="stats">${Object.keys(
        states,
      )
        .map(
          (k) =>
            `<button data-go="projects" data-idx="${k}"><small>${states[k]}</small><b>${list.filter((x) => x.state === k).length}</b></button>`,
        )
        .join("")}</div><h3>Son güncellenenler</h3>` +
      rows(list.slice(0, 5)) +
      action("projects", "Tüm oyunlar →");
  if (name === "projects")
    html +=
      select("Durum", "filter", { all: "Tüm durumlar", ...states }, "all") +
      '<div id="results">' +
      rows(list) +
      "</div>";
  if (name === "upload")
    html += `<form data-act="submit"><h3>${g ? "Düzeltilmiş sürümü gönder" : "Yeni oyun"}</h3><p>Yalnızca kimlik bilgileri ayıklanmış dosyaları gönder. Başlık, dosya içeriği, yorumlar ve kapağı tek tek kontrol et.</p>${field("Oyun adı", "title", g?.title || "")}${select("Kategori", "category", Object.fromEntries(cats.map((v, i) => [i, v]).slice(1)), g?.category || 8)}<label>Kapak · JPG, PNG veya WebP (en fazla 5 MB)<input name="cover" type="file" accept="image/png,image/jpeg,image/webp" ${g ? "" : "required"}></label><label>Oyun · tek HTML dosyası (en fazla 2 MB)<input name="body" type="file" accept=".html,.htm"></label><label>veya itch.io iframe kodu / bağlantısı<textarea name="embed" maxlength="2000" placeholder='Örn. <iframe src="https://itch.io/embed-upload/..." ...></iframe> veya https://itch.io/embed-upload/...'></textarea></label><p>Tek HTML dosyasında resim, ses, CSS ve JavaScript gömülü olmalıdır. Alternatif olarak itch.io üzerinde yayımlanmış oyunun <code>https://itch.io/embed-upload/...</code> veya <code>itch.zone</code> iframe kodunu yapıştırabilir ya da bu kodu içeren bir HTML dosyası yükleyebilirsin.</p><label class="tick"><input type="checkbox" name="anonymous" required> Dosyada, kapakta veya başlıkta öğrenci bilgisi ve kişiyi tanımlayacak içerik bulunmadığını kontrol ettim.</label><label class="tick"><input type="checkbox" name="rights" required> Eser, temsil ve gerekli izinler kontrol edildi.</label><a href="izinler.html" target="_blank" rel="noopener">Yayın öncesi kontrol listesi</a>${submit("İncelemeye gönder")}<div id="formStatus" role="status" aria-live="polite"></div></form>`;
  if (name === "edit")
    html += `<form data-act="settings">${field("Ana başlık", "headline", s.headline, 32)}${field("Vurgulu satır", "accent", s.accent, 32)}${field("Açıklama", "intro", s.intro, 150)}<label>Duyuru (isteğe bağlı)<input name="notice" maxlength="180" value="${esc(s.notice)}"></label>${select("Kapak görseli", "banner", { evren: "Seçilen temanın görseli", sergi: "Oyun tasarlayan öğrenciler" }, s.banner)}${select("Yayımlanmış oyun yoksa", "demos", { yes: "Örnek oyunları göster", no: "Sergi mesajı göster" }, s.demos ? "yes" : "no")}${submit("Değişiklikleri yayımla")}</form>`;
  if (name === "users")
    html +=
      `<h3>Onay bekleyen öğretmenler (${data.requests?.length || 0})</h3>` +
      ((data.requests || [])
        .map(
          (r) =>
            `<form class="entry" data-act="decision"><input type="hidden" name="id" value="${r.id}"><div class="grow"><b>${esc(r.label)}</b><small>${esc(r.email)} · ${new Date(r.created_at).toLocaleDateString("tr-TR")}</small><small>${r.notified ? "Yönetici bildirimi gönderildi" : "Yönetici bildirimi henüz iletilmedi"}</small></div><button value="reject">Reddet</button><button class="login" value="approve">Onayla ve e-posta gönder</button></form>`,
        )
        .join("") || "<p>Bekleyen başvuru yok.</p>") +
      `<details><summary>＋ Yetişkin davet et</summary><form data-act="account"><p>Öğrenci e-postası veya bilgisi girmeyin. Öğrenciler oyunlarını hesap açmadan cihazlarında deneyebilir.</p>${data.mailConfigured ? "" : "<p>Resend anahtarı henüz tanımlanmadı. Gönderim kapalı.</p>"}${field("Görünen ad", "label", "", 48)}${field("Yetişkin e-postası", "email", "", 200, "email")}${select("Rol", "role", roles, "teacher")}<label class="tick"><input name="informed" type="checkbox" required> Alıcının yetişkin olduğunu, ön bilgilendirmeyi ve yurt dışı aktarımı dahil işleme şartlarını kontrol ettim.</label><a href="posta-onizleme.html" target="_blank" rel="noopener">Davet e-postasını önizle</a><button class="login" ${data.mailConfigured ? "" : "disabled"}>Doğrulama daveti gönder</button></form></details>` +
      (data.invites || [])
        .map(
          (u) =>
            `<form class="entry" data-act="cancel"><input type="hidden" name="email" value="${esc(u.email)}"><div class="grow">${esc(u.email)} · ${roles[u.role]}<small>Davet süresi ${new Date(u.expires_at).toLocaleString("tr-TR")}</small></div>${submit("Daveti iptal et")}</form>`,
        )
        .join("") +
      data.users
        .map(
          (u) =>
            `<form class="entry" data-act="access"><input type="hidden" name="id" value="${u.id}"><div class="grow"><b>${esc(u.label)}</b><small>${esc(u.email)}</small></div>${u.id === me.id ? "Kendi hesabın" : select("Rol", "role", roles, u.role) + select("Erişim", "active", { yes: "Etkin", no: "Kapalı" }, u.active ? "yes" : "no") + submit("Kaydet")}</form>`,
        )
        .join("");
  if (name === "profile")
    html += `<form data-act="password"><b>${esc(me.email)}</b>${field("Yeni parola", "password", "", 64, "password", 'minlength="12" autocomplete="new-password"')}${submit("Parolayı değiştir")}</form>`;
  page.innerHTML = html;
  if (name === "projects")
    page.querySelector("select").onchange = (e) =>
      (results.innerHTML = rows(
        list.filter(
          (x) => e.target.value === "all" || x.state === e.target.value,
        ),
      ));
  panel.scrollTop = 0;
}
panel.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-go]");
  if (!b) return;
  const { go, idx } = b.dataset,
    g = data.games[idx];
  if (go === "deleteGame") {
    if (data.me.role !== "admin" || !g || b.disabled) return;
    if (!confirm("“" + g.title + "” oyununu kalıcı olarak silmek istiyor musun?\n\nOyun kaydı ve kapak silinecek, paylaşım bağlantısı çalışmayacak. Bu işlem geri alınamaz.")) return;
    b.disabled = true;
    let deleted = false;
    try {
      await api("deleteGame", {id:g.id, modified:g.modified, confirmed:true});
      deleted = true;
      await loadPanel("projects");
      setToast("Oyun silindi.", "ok");
    } catch (err) {
      setToast(deleted ? "Oyun silindi. Listeyi görmek için sayfayı yenile." : msg(err), "error");
    } finally { b.disabled = false; }
    return;
  }
  if (go === "preview") return openGame(g, true);
  if (go === "replace") return show("upload", g);
  if (go === "review") {
    editing = g;
    setToast("");
    page.innerHTML = `<div class="review-head"><h2>Oyun incelemesi</h2>${action("projects", "← Oyunlara dön")}</div><form data-act="review"><h3>${esc(g.title)} · ${esc(g.team)}</h3>${action("preview", "▶ Oyunu dene", idx)}<p>Dosyayı dene, kişisel bilgileri ve hakları kontrol et. Notlara öğrenci bilgisi yazma.</p><label>Geri bildirim<textarea maxlength="600" name="feedback">${esc(g.feedback || "")}</textarea></label><button name="state" value="revision">${g.state === "published" ? "Yayından kaldır ve düzeltme iste" : "Düzeltme iste"}</button>${g.state === "pending" ? '<div class="publish-box"><strong>Yayın onayı</strong><label>Anonim izin kayıt kodu<input name="permit" maxlength="32" placeholder="Örn. ESER-024"></label><label>İznin geçerli olduğu son gün<input type="date" name="until"></label><label class="tick"><input type="checkbox" name="cleared"> Eser hakları, gerekli veli ve kurum izinleri, güvenlik ve anonimlik kontrol edildi.</label><button class="login" name="state" value="published">Onayla ve yayımla</button></div>' : ""}<div id="formStatus" role="status" aria-live="polite"></div></form>`;
    return;
  }
  show(go);
  if (go === "projects" && idx) {
    const sel = page.querySelector("select");
    sel.value = idx;
    sel.dispatchEvent(new Event("change"));
  }
});
async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bm = await createImageBitmap(file);
      return {
        img: bm,
        w: bm.width,
        h: bm.height,
        done: () => bm.close?.(),
      };
    } catch {}
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () =>
      resolve({
        img: im,
        w: im.naturalWidth,
        h: im.naturalHeight,
        done: () => URL.revokeObjectURL(url),
      });
    im.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Error("Kapak görseli okunamadı. Geçerli bir JPG, PNG veya WebP dosyası seç."));
    };
    im.src = url;
  });
}
async function thumbnail(file) {
  if (!file || !file.size) return editing?.cover;
  if (file.size > 5242880) throw Error("Kapak 5 MB sınırını aşıyor.");
  const { img, w, h, done } = await decodeImage(file);
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 400;
  const k = Math.max(640 / w, 400 / h);
  c.getContext("2d").drawImage(
    img,
    (640 - w * k) / 2,
    (400 - h * k) / 2,
    w * k,
    h * k,
  );
  done();
  let out = "";
  for (const q of [0.78, 0.62, 0.46, 0.32]) {
    out = c.toDataURL("image/webp", q);
    if (!out.startsWith("data:image/webp;base64,"))
      throw Error(
        "Bu tarayıcı WebP kapak dönüşümünü desteklemiyor. Lütfen güncel Chrome, Edge veya Firefox kullan.",
      );
    if (out.length < 220000) return out;
  }
  throw Error(
    "Kapak görseli sıkıştırılsa da boyut sınırını aşıyor. Daha sade bir görsel seç.",
  );
}
page.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    a = form.dataset.act,
    b = Object.fromEntries(new FormData(form)),
    btn =
      e.submitter ||
      form.querySelector('button[type="submit"],button.login,button');
  if (btn) btn.disabled = true;
  setToast(a === "submit" ? "Oyun hazırlanıyor ve yükleniyor…" : "Kaydediliyor…");
  try {
    if (a === "decision") {
      const approve = btn?.value === "approve";
      if (
        !confirm(
          approve
            ? "Öğretmen bilgilerini ve veri işleme koşullarını kontrol ettiniz mi? Onayınızla doğrulama bağlantısı gönderilecek."
            : "Başvuru silinsin mi? E-posta gönderilmeyecek.",
        )
      ) {
        setToast("");
        return;
      }
      await api(btn.value, { id: b.id, informed: approve });
      await loadPanel("users");
      setToast(
        approve
          ? "Başvuru onaylandı ve doğrulama iletisi gönderildi."
          : "Başvuru reddedildi.",
        "ok",
      );
      return;
    }
    if (a === "account") b.informed = b.informed === "on";
    if (a === "review") b.cleared = b.cleared === "on";
    if (a === "submit") {
      b.anonymous = b.anonymous === "on";
      b.rights = b.rights === "on";
      const embedRaw = String(b.embed || "").trim();
      delete b.embed;
      const hasFile = b.body && b.body.size > 0;
      if (!hasFile && !embedRaw)
        throw Error(
          "Bir HTML oyun dosyası seç veya itch.io iframe kodu / bağlantısı yapıştır.",
        );
      let finalBody = "";
      if (embedRaw) {
        const rawUrl = parseItchEmbedUrl(embedRaw, true);
        if (rawUrl && isItchWidgetUrl(rawUrl))
          throw Error(
            "Bu itch.io tanıtım kartı (/embed/...) kodu olduğu için oyun doğrudan açılmaz. itch.io panelinden oyun içi HTML5 embed kodu olan https://itch.io/embed-upload/... bağlantısını (veya tek HTML dosyasını) yapıştır.",
          );
        const embedUrl = parseItchEmbedUrl(embedRaw, false);
        if (!embedUrl)
          throw Error(
            "Geçerli bir oynanabilir itch.io bağlantısı gir (örn. https://itch.io/embed-upload/... veya https://html-classic.itch.zone/...).",
          );
        finalBody = makeItchEmbedDoc(embedUrl);
      } else {
        if (b.body.size > 2097152) throw Error("Oyun 2 MB sınırını aşıyor.");
        const fileText = await b.body.text();
        if (new TextEncoder().encode(fileText).length > 2097152)
          throw Error("Oyun dosyası 2 MB sınırını aşıyor.");
        const rawEmbed = isPureEmbedHtml(fileText, true);
        if (rawEmbed && isItchWidgetUrl(rawEmbed))
          throw Error(
            "Bu HTML dosyası itch.io tanıtım kartı (/embed/...) içeriyor. Doğrudan oynatmak için https://itch.io/embed-upload/... bağlantısını kullan veya tek HTML oyun dosyasını yükle.",
          );
        const embedUrl = isPureEmbedHtml(fileText, false);
        if (embedUrl) {
          finalBody = makeItchEmbedDoc(embedUrl);
        } else if (
          /<(html|body|script|canvas|div|main|!doctype)\b/i.test(fileText)
        ) {
          if (
            /<iframe\b/i.test(fileText) &&
            !/<(script|canvas)\b/i.test(fileText)
          )
            throw Error(
              "Güvenlik nedeniyle yalnızca itch.io veya itch.zone HTTPS iframe gömme kodları kabul edilir.",
            );
          finalBody = fileText;
        } else if (/<iframe\b/i.test(fileText)) {
          throw Error(
            "Güvenlik nedeniyle yalnızca itch.io veya itch.zone HTTPS iframe gömme kodları kabul edilir.",
          );
        } else {
          throw Error(
            "Seçilen dosya geçerli bir HTML oyun dosyası veya itch.io iframe kodu gibi görünmüyor.",
          );
        }
      }
      b.id = editing?.id;
      b.category = +b.category;
      b.cover = await thumbnail(b.cover);
      if (!b.cover) throw Error("Kapak görseli seç.");
      b.body = finalBody;
    }
    if (a === "review")
      Object.assign(b, {
        id: editing.id,
        modified: editing.modified,
        previous: editing.state,
        state: btn.value,
      });
    if (a === "access") b.active = b.active === "yes";
    if (a === "settings") b.demos = b.demos === "yes";
    if (a === "password") {
      const r = await fetch(endpoint + "/auth/v1/user", {
        method: "PUT",
        headers: {
          apikey: publishable,
          Authorization: "Bearer " + token(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(b),
      });
      if (!r.ok)
        throw Error(
          "Parola değiştirilemedi. Tekrar giriş yapıp farklı bir parola dene.",
        );
    } else await api(a, b);
    await loadPanel(["review", "submit"].includes(a) ? "projects" : tab);
    setToast(
      a === "account"
        ? "Davet Resend tarafından kabul edildi."
        : a === "submit"
          ? "Oyun incelemeye gönderildi."
          : "Değişiklikler kaydedildi.",
      "ok",
    );
  } catch (err) {
    setToast(msg(err), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
};
if (token()) enter.textContent = "Panelim";
catalog().then(()=>{followGameLink();window.addEventListener("hashchange",followGameLink)});

signup.onclick = () => {
  teacherForm.hidden = false;
  registrationStatus.textContent = "";
  registration.showModal();
};
teacherForm.onsubmit = async (e) => {
  e.preventDefault();
  const btn = teacherForm.querySelector("button");
  btn.disabled = true;
  try {
    const f = Object.fromEntries(new FormData(teacherForm));
    await api("register", { ...f, adult: f.adult === "on" });
    teacherForm.reset();
    teacherForm.hidden = true;
    registrationStatus.textContent =
      "Yeni başvurular yönetici incelemesine alınır. Onaydan sonra e-postanı kontrol et. Zaten hesabın varsa giriş yapabilirsin.";
  } catch (err) {
    registrationStatus.textContent = msg(err);
  } finally {
    btn.disabled = false;
  }
};
if (location.hash === "#basvurular") access("users");
if (location.hash === "#kayit") signup.click();
if (location.hash === "#giris") enter.click();
