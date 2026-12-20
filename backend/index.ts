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
const roles = ["student", "teacher", "admin"];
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
async function run(req: Request) {
  const b = await req.json(),
    a = b.action;
  const cols = "id,title,category,team,cover,modified";
  if (a === "catalog")
    return {
      site: ok(await site().select().single()),
      games: ok(
        await games()
          .select(cols)
          .eq("state", "published")
          .order("modified", { ascending: false }),
      ),
    };
  if (a === "play")
    return ok(
      await games()
        .select("body")
        .eq("id", b.id)
        .eq("state", "published")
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
      .select(cols + ",owner,state,feedback")
      .order("modified", { ascending: false });
    return {
      me,
      games: ok(await (staff ? q : q.eq("owner", me.id))),
      users: admin ? ok(await members().select().order("label")) : [],
      site: admin ? ok(await site().select().single()) : null,
    };
  }
  if (a === "preview") {
    let q = games().select("body").eq("id", b.id);
    return ok(await (staff ? q : q.eq("owner", me.id)).single());
  }
  if (a === "submit") {
    const { title, team, category, cover, body } = b;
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
    let q = games()
      .update({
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
  if (a === "account") {
    check(
      roles.includes(b.role) &&
        valid(b.label, 48) &&
        valid(b.email, 200) &&
        typeof b.password === "string" &&
        b.password.length >= 12,
      "E-posta, ad, rol ve en az 12 karakterli parola gerekli.",
    );
    const { data, error } = await db.auth.admin.createUser({
      email: b.email,
      password: b.password,
      email_confirm: true,
    });
    check(
      !error && data.user,
      "Hesap oluşturulamadı. E-posta kullanımda olabilir.",
    );
    const result = await members().insert({
      id: data.user!.id,
      label: b.label,
      email: data.user!.email,
      role: b.role,
    });
    if (result.error) await db.auth.admin.deleteUser(data.user!.id);
    return ok(result);
  }
  if (a === "access") {
    check(
      b.id !== me.id && roles.includes(b.role) && typeof b.active === "boolean",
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
