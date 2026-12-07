import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const cors = {
  "Access-Control-Allow-Origin": "https://perekypich.online",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return json({ error: "Требуется вход" }, 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authClient = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Сессия недействительна" }, 401);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: role, error: roleError } = await admin.schema("private").from("admin_users").select("role").eq("user_id", userData.user.id).maybeSingle();
  if (roleError || !role || !["owner", "admin"].includes(role.role)) return json({ error: "Нет прав владельца" }, 403);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Некорректный JSON" }, 400); }
  const action = String(body.action || "");
  const actor = userData.user.id;
  const audit = async (name: string, target: string | null, details: Record<string, unknown>) => {
    await admin.from("admin_audit").insert({ admin_user_id: actor, action: name, target_id: target, details });
  };
  try {
    if (action === "dashboard") {
      const [p,l,c] = await Promise.all([
        admin.from("game_players").select("*", { count: "exact", head: true }),
        admin.from("game_listings").select("*", { count: "exact", head: true }),
        admin.from("game_clans").select("*", { count: "exact", head: true }),
      ]);
      if (p.error || l.error || c.error) throw new Error("Не удалось загрузить статистику");
      return json({ players: p.count || 0, listings: l.count || 0, clans: c.count || 0 });
    }
    if (action === "players") {
      const query = String(body.query || "").trim().slice(0, 80);
      let q = admin.from("game_players").select("id,nickname,balance,level,is_banned,created_at").order("created_at", { ascending: false }).limit(50);
      if (query) q = q.or(`nickname.ilike.%${query.replace(/[%,()]/g, "")}%,id.eq.${query}`);
      const { data, error } = await q;
      if (error) throw error;
      return json({ players: data || [] });
    }
    if (action === "adjust_balance") {
      const id = String(body.player_id || "");
      const amount = Number(body.amount);
      const reason = String(body.reason || "").slice(0, 240);
      if (!id || !Number.isSafeInteger(amount) || amount === 0 || !reason) return json({ error: "Укажи ID, целую ненулевую сумму и причину" }, 400);
      const { data: player, error: readError } = await admin.from("game_players").select("balance").eq("id", id).single();
      if (readError) return json({ error: "Игрок не найден" }, 404);
      const next = Number(player.balance) + amount;
      if (!Number.isSafeInteger(next) || next < 0) return json({ error: "Баланс не может быть отрицательным" }, 400);
      const { error } = await admin.from("game_players").update({ balance: next, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
      await audit("adjust_balance", id, { amount, reason, previous: player.balance, next });
      return json({ ok: true, balance: next });
    }
    if (action === "set_ban") {
      const id = String(body.player_id || "");
      const banned = body.banned === true;
      const reason = String(body.reason || "").slice(0, 240);
      if (!id) return json({ error: "Не указан ID игрока" }, 400);
      const { error } = await admin.from("game_players").update({ is_banned: banned, ban_reason: banned ? (reason || "Нарушение правил") : null, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
      await audit(banned ? "ban_player" : "unban_player", id, { reason });
      return json({ ok: true });
    }
    return json({ error: "Неизвестное действие" }, 400);
  } catch (e) {
    console.error("perekup-admin error", e);
    return json({ error: "Внутренняя ошибка сервера" }, 500);
  }
});
