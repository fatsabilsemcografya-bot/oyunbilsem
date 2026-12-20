const code = location.hash.slice(1),
  form = document.querySelector("#activation"),
  info = document.querySelector("#status");
history.replaceState(null, "", location.pathname);
if (!/^[a-f0-9-]{72}$/.test(code)) {
  form.hidden = true;
  info.textContent =
    "Etkin bir davet bağlantısı gerekli. E-postandaki bağlantıyı yeniden aç.";
}
form.onsubmit = async (event) => {
  event.preventDefault();
  if (form.password.value !== form.again.value) {
    info.textContent = "Parolalar eşleşmiyor.";
    return;
  }
  const button = form.querySelector("button");
  button.disabled = true;
  info.textContent = "Doğrulanıyor…";
  try {
    const r = await fetch(endpoint + "/functions/v1/atolye", {
      method: "POST",
      headers: { apikey: publishable, "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "activate",
        password: form.password.value,
        accepted: "2026-12-v1",
        code,
      }),
    });
    const result = await r.json();
    if (!r.ok) throw Error(result.error || "Davet doğrulanamadı.");
    form.reset();
    form.hidden = true;
    info.textContent = "Adresin doğrulandı. Ana sayfadan giriş yapabilirsin.";
  } catch (e) {
    info.textContent =
      e instanceof TypeError ? "Bağlantı kurulamadı. Tekrar dene." : e.message;
  } finally {
    button.disabled = false;
  }
};
