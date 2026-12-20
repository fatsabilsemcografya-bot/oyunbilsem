import { createClient } from "npm:@supabase/supabase-js@2.120.1";
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization,apikey,content-type,x-client-info",
  "Cache-Control": "no-store",
};

function check(test: unknown, message = "Bu işlem için yetkin yok.") {
  if (!test) throw new Error(message);
}
const ok = ({ data, error }: any) => {
  check(!error, "İşlem kaydedilemedi. Alanları ve güncel durumu kontrol et.");
  return data;
};
const valid = (s: any, limit: number) =>
  typeof s === "string" && s.trim().length >= 2 && s.length <= limit;
const games = () => db.from("ob_games");
const members = () => db.from("ob_members");
const site = () => db.from("ob_site");
const version = "2026-12-v1";
const digest = async (raw: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
const invites = () => db.from("ob_invitations");
const now = () => new Date().toISOString();
const today = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10);
const sender = "OynayaBİLSEM <uyelik@oynayabilsem.com>";
async function invite(b: any, admin: string) {
  check(
    ["teacher", "admin"].includes(b.role) &&
      valid(b.label, 48) &&
      valid(b.email, 200) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) &&
      b.informed === true,
    "Yetişkin alıcı adresini, rolü ve bilgilendirmeyi kontrol edin.",
  );
  const key = Deno.env.get("RESEND_API_KEY");
  check(key, "Resend API anahtarını yapılandırın.");
  const email = b.email.toLowerCase().trim();
  check(
    !ok(await members().select("id").eq("email", email).maybeSingle()),
    "Bu adres zaten kayıtlı.",
  );
  ok(await invites().delete().lte("expires_at", now()));
  const raw = crypto.randomUUID() + crypto.randomUUID();
  const hash = await digest(raw);
  const link = "https://oynayabilsem.com/davet.html#" + raw;
  const role = b.role === "teacher" ? "öğretmen" : "site yöneticisi";
  const { error } = await invites().insert({
    digest: hash,
    email,
    label: b.label,
    role: b.role,
    created_by: admin,
  });
  check(
    !error,
    "Bu adreste bekleyen davet olabilir. Önce mevcut daveti iptal edin.",
  );
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
        "Idempotency-Key": "ob-" + hash,
      },
      body: JSON.stringify({
        from: sender,
        to: [email],
        template: {
          id: "8478976c-c102-43de-b25a-639dc15a0469",
          variables: { ROLE: role, INVITE_URL: link },
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!result.ok || !(await result.json()).id) throw Error();
    return true;
  } catch {
    await invites().delete().eq("digest", hash);
    throw Error(
      "Davet gönderilemedi. Resend gönderici alanını ve anahtarını kontrol edin.",
    );
  }
}
async function activate(b: any) {
  check(
    typeof b.code === "string" &&
      b.code.length === 72 &&
      b.accepted === version &&
      typeof b.password === "string" &&
      b.password.length >= 12 &&
      b.password.length <= 64,
    "Bağlantı, parola veya sözleşme bilgileri eksik.",
  );
  const invitation = ok(
    await invites()
      .delete()
      .eq("digest", await digest(b.code))
      .gt("expires_at", now())
      .select()
      .maybeSingle(),
  );
  check(
    invitation,
    "Davet geçersiz, kullanılmış veya süresi dolmuş. Yeni davet isteyin.",
  );
  const creator = ok(
    await members()
      .select("role,active")
      .eq("id", invitation.created_by)
      .maybeSingle(),
  );
  check(
    creator?.active && creator.role === "admin",
    "Yönetici erişimi değişti. Yeni davet isteyin.",
  );
  const { email, label, role } = invitation;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: b.password,
    email_confirm: true,
  });
  check(
    !error && data.user,
    "Hesap açılamadı. Yöneticiyle iletişime geçin ve yeni davet isteyin.",
  );
  const result = await members().insert({
    id: data.user!.id,
    label,
    email,
    role,
    terms_version: version,
    accepted_at: now(),
  });
  if (result.error) await db.auth.admin.deleteUser(data.user!.id);
  return ok(result);
}

async function run(req: Request) {
  const b = await req.json(),
    a = b.action;
  if (a === "activate") return activate(b);
  const cols = "id,title,category,team,cover,modified";
  if (a === "catalog")
    return {
      site: ok(await site().select().single()),
      games: ok(
        await games()
          .select(cols)
          .eq("state", "published")
          .gte("valid_until", today())
          .order("modified", { ascending: false }),
      ),
    };
  if (a === "play")
    return ok(
      await games()
        .select("body")
        .eq("id", b.id)
        .eq("state", "published")
        .gte("valid_until", today())
        .single(),
    );
  const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
  check(token, "Giriş yapmalısın.");
  const {
    data: { user },
  } = await db.auth.getUser(token);
  check(user, "Oturum sona erdi. Yeniden giriş yap.");
  const me = ok(await members().select().eq("id", user!.id).maybeSingle());
  check(me?.active, "Hesabın etkin değil. Site yöneticisine başvur.");
  const admin = me.role === "admin",
    staff = admin || me.role === "teacher";
  if (a === "dashboard") {
    let q = games()
      .select(cols + ",owner,state,feedback,valid_until,permit_code")
      .order("modified", { ascending: false });
    return {
      me,
      games: ok(await (staff ? q : q.eq("owner", me.id))),
      users: admin ? ok(await members().select().order("label")) : [],
      invites: admin
        ? ok(
            await invites()
              .select("email,role,expires_at")
              .gt("expires_at", now()),
          )
        : [],
      mailConfigured: admin && !!Deno.env.get("RESEND_API_KEY"),
      site: admin ? ok(await site().select().single()) : null,
    };
  }
  if (a === "preview") {
    let q = games().select("body").eq("id", b.id);
    return ok(await (staff ? q : q.eq("owner", me.id)).single());
  }
  if (a === "submit") {
    check(
      staff && b.anonymous === true && b.rights === true,
      "Öğrenci bilgilerini kaldırın ve izinleri doğrulayın.",
    );
    const { title, category, cover, body } = b;
    const team = "Atölye oyunu";
    check(
      valid(title, 50) &&
        valid(team, 50) &&
        Number.isInteger(category) &&
        category >= 1 &&
        category <= 10 &&
        typeof cover === "string" &&
        /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(cover) &&
        cover.length < 220000 &&
        typeof body === "string" &&
        new TextEncoder().encode(body).length <= 2097152 &&
        /<(html|body|script|canvas|div|main|!doctype)\b/i.test(body),
      "HTML dosyasını, kapağı ve proje bilgilerini kontrol et.",
    );
    const record = {
      permit_code: null,
      reviewed_at: null,
      reviewed_by: null,
      valid_until: null,
      title,
      team,
      category,
      cover,
      body,
      state: "pending",
      feedback: "",
      modified: new Date().toISOString(),
    };
    if (b.id)
      return ok(
        await games()
          .update(record)
          .eq("id", b.id)
          .eq("owner", me.id)
          .eq("state", "revision")
          .select("id")
          .single(),
      );
    const { count, error } = await games()
      .select("id", { count: "exact", head: true })
      .eq("owner", me.id)
      .eq("state", "pending");
    check(
      !error && (count ?? 10) < 10,
      "En fazla 10 oyun inceleme bekleyebilir.",
    );
    return ok(
      await games()
        .insert({ ...record, owner: me.id })
        .select("id")
        .single(),
    );
  }
  if (a === "review") {
    check(staff && ["revision", "published"].includes(b.state));
    check(
      b.state === "published" || valid(b.feedback, 600),
      "Bir düzeltme notu yaz.",
    );
    const publishing = b.state === "published";
    if (publishing)
      check(
        b.cleared === true &&
          typeof b.permit === "string" &&
          /^[A-Za-z0-9_-]{4,32}$/.test(b.permit) &&
          typeof b.until === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(b.until) &&
          b.until >= today(),
        "İzin kodu, geçerlilik tarihi ve yayın kontrolü gerekli.",
      );
    let q = games()
      .update({
        ...(publishing
          ? {
              permit_code: b.permit,
              valid_until: b.until,
              reviewed_at: now(),
              reviewed_by: me.id,
            }
          : {}),
        state: b.state,
        feedback: b.state === "revision" ? b.feedback : "",
        modified: new Date().toISOString(),
      })
      .eq("id", b.id)
      .eq("modified", b.modified)
      .eq("state", b.state === "published" ? "pending" : b.previous);
    check(["pending", "published"].includes(b.previous));
    if (!admin) q = q.neq("owner", me.id);
    return ok(await q.select("id").single());
  }
  check(admin);
  if (a === "settings") {
    const { headline, accent, intro, notice, banner, demos } = b;
    return ok(
      await site()
        .update({ headline, accent, intro, notice, banner, demos })
        .eq("id", 1)
        .select()
        .single(),
    );
  }
  if (a === "account") return invite(b, me.id);
  if (a === "cancel") return ok(await invites().delete().eq("email", b.email));
  if (a === "access") {
    check(
      typeof b.id === "string" &&
        /^[a-f0-9-]{36}$/.test(b.id) &&
        b.id !== me.id &&
        ["teacher", "admin"].includes(b.role) &&
        typeof b.active === "boolean",
    );
    return ok(
      await members()
        .update({ role: b.role, active: b.active })
        .eq("id", b.id)
        .select("id")
        .single(),
    );
  }
  throw new Error("Geçersiz istek.");
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  try {
    return Response.json({ result: await run(req) }, { headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "İşlem başarısız." },
      { headers, status: 400 },
    );
  }
});
