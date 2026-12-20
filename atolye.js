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
  let j = await r.json();
  if (!r.ok)
    throw Error(
      route.startsWith("/auth")
        ? "E-posta ve parolanı kontrol et."
        : j.error || "İşlem gerçekleştirilemedi.",
    );
  return j;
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
    hero.querySelector("h1").innerHTML =
      esc(s.headline) + "<br><strong>" + esc(s.accent) + "</strong>";
    hero.classList.toggle("kids", s.banner === "sergi");
    intro.textContent = s.intro;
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
  try {
    const { body } = await api(preview ? "preview" : "play", { id: g.id });
    gameTitle.textContent = g.title + " · " + g.team;
    frame.srcdoc =
      `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline' blob:;style-src 'unsafe-inline';img-src data: blob:;media-src data: blob:;font-src data:;base-uri 'none';form-action 'none';object-src 'none'">` +
      body;
    stage.showModal();
    frame.focus();
  } catch (e) {
    alert(msg(e));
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
        return `<div class="entry"><img alt="" src="${esc(g.cover)}"><div class="grow"><b>${esc(g.title)}</b><small>${esc(g.team)} · ${cats[g.category]} · ${new Date(g.modified).toLocaleDateString("tr-TR")}</small>${g.valid_until ? "<small>İzin sonu " + esc(g.valid_until) + " · " + esc(g.permit_code) + "</small>" : ""}${g.feedback ? "<p>" + esc(g.feedback) + "</p>" : ""}</div><span class="chip ${g.state}">${states[g.state]}</span>${action("preview", "Oyna", i)}${mine && g.state === "revision" ? action("replace", "Düzenle", i) : ""}${review && g.state !== "revision" ? action("review", "İncele", i) : ""}</div>`;
      })
      .join("") || '<div class="empty">Burada henüz oyun yok.</div>'
  );
}
function show(name, g = null) {
  tab = name;
  editing = g;
  toast.textContent = "";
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
    html += `<form data-act="submit"><h3>${g ? "Düzeltilmiş sürümü gönder" : "Yeni oyun"}</h3><p>Yalnızca kimlik bilgileri ayıklanmış dosyaları gönder. Başlık, dosya içeriği, yorumlar ve kapağı tek tek kontrol et.</p>${field("Oyun adı", "title", g?.title || "")}${select("Kategori", "category", Object.fromEntries(cats.map((v, i) => [i, v]).slice(1)), g?.category || 8)}<label>Kapak · JPG, PNG veya WebP (en fazla 5 MB)<input name="cover" type="file" accept="image/png,image/jpeg,image/webp" ${g ? "" : "required"}></label><label>Oyun · tek HTML dosyası (en fazla 2 MB)<input name="body" type="file" accept=".html,.htm" required></label><p>Resim, ses, CSS ve JavaScript dosyaya gömülü olmalı. Oyun internet bağlantısı veya hesap gerektirmemeli.</p><label class="tick"><input type="checkbox" name="anonymous" required> Dosyada, kapakta veya başlıkta öğrenci bilgisi ve kişiyi tanımlayacak içerik bulunmadığını kontrol ettim.</label><label class="tick"><input type="checkbox" name="rights" required> Eser, temsil ve gerekli izinler kontrol edildi.</label><a href="izinler.html" target="_blank" rel="noopener">Yayın öncesi kontrol listesi</a>${submit("İncelemeye gönder")}</form>`;
  if (name === "edit")
    html += `<form data-act="settings">${field("Ana başlık", "headline", s.headline, 32)}${field("Vurgulu satır", "accent", s.accent, 32)}${field("Açıklama", "intro", s.intro, 150)}<label>Duyuru (isteğe bağlı)<input name="notice" maxlength="180" value="${esc(s.notice)}"></label>${select("Kapak görseli", "banner", { evren: "Bilim ve sanat evreni", sergi: "Oyun tasarlayan öğrenciler" }, s.banner)}${select("Yayımlanmış oyun yoksa", "demos", { yes: "Örnek oyunları göster", no: "Sergi mesajı göster" }, s.demos ? "yes" : "no")}${submit("Değişiklikleri yayımla")}</form>`;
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
panel.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]");
  if (!b) return;
  const { go, idx } = b.dataset,
    g = data.games[idx];
  if (go === "preview") return openGame(g, true);
  if (go === "replace") return show("upload", g);
  if (go === "review") {
    editing = g;
    toast.textContent = "";
    page.innerHTML = `<h2>Oyun incelemesi</h2><form data-act="review"><h3>${esc(g.title)} · ${esc(g.team)}</h3>${action("preview", "Oyunu dene", idx)}<p>Dosyayı dene, kişisel bilgileri ve hakları kontrol et. Notlara öğrenci bilgisi yazma.</p><label>Geri bildirim<textarea maxlength="600" name="feedback"></textarea></label><button name="state" value="revision">${g.state === "published" ? "Yayından kaldır ve düzeltme iste" : "Düzeltme iste"}</button>${g.state === "pending" ? '<label>Anonim izin kayıt kodu<input name="permit"  maxlength="32" placeholder="Örn. ESER-024"></label><label>İznin geçerli olduğu son gün<input type="date" name="until"></label><label class="tick"><input type="checkbox" name="cleared"> Eser hakları, gerekli veli ve kurum izinleri, güvenlik ve anonimlik kontrol edildi.</label><button class="login" name="state" value="published">Onayla ve yayımla</button>' : ""}</form>`;
    return;
  }
  show(go);
  if (go === "projects" && idx) {
    const sel = page.querySelector("select");
    sel.value = idx;
    sel.dispatchEvent(new Event("change"));
  }
});
async function thumbnail(file) {
  if (!file.size) return editing?.cover;
  if (file.size > 5242880) throw Error("Kapak 5 MB sınırını aşıyor.");
  const img = await createImageBitmap(file),
    c = document.createElement("canvas");
  c.width = 640;
  c.height = 400;
  const k = Math.max(640 / img.width, 400 / img.height);
  c.getContext("2d").drawImage(
    img,
    (640 - img.width * k) / 2,
    (400 - img.height * k) / 2,
    img.width * k,
    img.height * k,
  );
  img.close();
  return c.toDataURL("image/webp", 0.78);
}
page.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    a = form.dataset.act,
    b = Object.fromEntries(new FormData(form)),
    btn = e.submitter;
  btn.disabled = true;
  toast.textContent = "Kaydediliyor…";
  try {
    if (a === "decision") {
      const approve = btn.value === "approve";
      if (
        !confirm(
          approve
            ? "Öğretmen bilgilerini ve veri işleme koşullarını kontrol ettiniz mi? Onayınızla doğrulama bağlantısı gönderilecek."
            : "Başvuru silinsin mi? E-posta gönderilmeyecek.",
        )
      )
        return;
      await api(btn.value, { id: b.id, informed: approve });
      await loadPanel("users");
      toast.textContent = approve
        ? "Başvuru onaylandı ve doğrulama iletisi gönderildi."
        : "Başvuru reddedildi.";
      return;
    }
    if (a === "account") b.informed = b.informed === "on";
    if (a === "review") b.cleared = b.cleared === "on";
    if (a === "submit") {
      b.anonymous = b.anonymous === "on";
      b.rights = b.rights === "on";
      if (b.body.size > 2097152) throw Error("Oyun 2 MB sınırını aşıyor.");
      b.id = editing?.id;
      b.category = +b.category;
      b.cover = await thumbnail(b.cover);
      b.body = await b.body.text();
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
    toast.textContent =
      a === "account"
        ? "Davet Resend tarafından kabul edildi."
        : a === "submit"
          ? "Oyun incelemeye gönderildi."
          : "Değişiklikler kaydedildi.";
  } catch (err) {
    toast.textContent = msg(err);
  } finally {
    btn.disabled = false;
  }
};
if (token()) enter.textContent = "Panelim";
catalog();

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
