import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const cors = {
  "Access-Control-Allow-Origin": "https://perekypich.online",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return json({ error: "Требуется вход" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Сервер не настроен" }, 503);

  const authClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: "Сессия недействительна" }, 401);

  // app_metadata is server-managed; user_metadata is user-editable and is never trusted for roles.
  const role = user.app_metadata?.game_role;
  if (role !== "owner" && role !== "admin") return json({ error: "Нет прав владельца" }, 403);

  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Некорректный JSON" }, 400); }

  const action = String(body.action || "");
  const actor = user.id;
  const audit = async (name: string, target: string | null, details: Record<string, unknown>) => {
    const { error } = await admin.from("admin_audit").insert({
      admin_user_id: actor, action: name, target_id: target, details,
    });
    if (error) console.error("audit write failed", error.message);
  };

  try {
    if (action === "dashboard") {
      const [p, l, c] = await Promise.all([
        admin.from("game_players").select("*", { count: "exact", head: true }),
        admin.from("game_listings").select("*", { count: "exact", head: true }),
        admin.from("game_clans").select("*", { count: "exact", head: true }),
      ]);
      if (p.error || l.error || c.error) throw new Error("Не удалось загрузить статистику");
      return json({ players: p.count || 0, listings: l.count || 0, clans: c.count || 0 });
    }

    if (action === "players") {
      const query = String(body.query || "").trim().slice(0, 80).replace(/[%,()]/g, "");
      let q = admin.from("game_players")
        .select("id,nickname,balance,level,is_banned,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (query) q = q.ilike("nickname", `%${query}%`);
      const { data, error } = await q;
      if (error) throw error;
      return json({ players: data || [] });
    }

    if (action === "adjust_balance") {
      const id = String(body.player_id || "");
      const amount = Number(body.amount);
      const reason = String(body.reason || "").trim().slice(0, 240);
      if (!id || !Number.isSafeInteger(amount) || amount === 0 || !reason)
        return json({ error: "Укажи ID, целую ненулевую сумму и причину" }, 400);
      const { data: player, error: readError } = await admin
        .from("game_players").select("balance").eq("id", id).maybeSingle();
      if (readError || !player) return json({ error: "Игрок не найден" }, 404);
      const next = Number(player.balance) + amount;
      if (!Number.isSafeInteger(next) || next < 0)
        return json({ error: "Баланс не может быть отрицательным" }, 400);
      const { error } = await admin.from("game_players")
        .update({ balance: next, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
      await audit("adjust_balance", id, { amount, reason, previous: player.balance, next });
      return json({ ok: true, balance: next });
    }

    if (action === "set_ban") {
      const id = String(body.player_id || "");
      const banned = body.banned === true;
      const reason = String(body.reason || "").trim().slice(0, 240);
      if (!id) return json({ error: "Не указан ID игрока" }, 400);
      const { data, error } = await admin.from("game_players")
        .update({ is_banned: banned, ban_reason: banned ? (reason || "Нарушение правил") : null,
          updated_at: new Date().toISOString() })
        .eq("id", id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Игрок не найден" }, 404);
      await audit(banned ? "ban_player" : "unban_player", id, { reason });
      return json({ ok: true });
    }

    if (action === "listings") {
      const { data, error } = await admin.from("game_listings")
        .select("id,title,price,status,created_at,player_id")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return json({ listings: data || [] });
    }

    if (action === "set_listing_status") {
      const id = String(body.listing_id || "");
      const status = String(body.status || "");
      if (!id || !["active", "removed", "sold"].includes(status))
        return json({ error: "Некорректное объявление или статус" }, 400);
      const { data, error } = await admin.from("game_listings")
        .update({ status }).eq("id", id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Объявление не найдено" }, 404);
      await audit("set_listing_status", id, { status });
      return json({ ok: true });
    }

    if (action === "clans") {
      const { data, error } = await admin.from("game_clans")
        .select("id,name,members_count,created_at")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return json({ clans: data || [] });
    }

    if (action === "delete_clan") {
      const id = String(body.clan_id || "");
      if (!id) return json({ error: "Не указан ID клана" }, 400);
      const { data, error } = await admin.from("game_clans")
        .delete().eq("id", id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Клан не найден" }, 404);
      await audit("delete_clan", id, {});
      return json({ ok: true });
    }

    if (action === "audit_log") {
      const { data, error } = await admin.from("admin_audit")
        .select("id,admin_user_id,action,target_id,details,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return json({ entries: data || [] });
    }

    return json({ error: "Неизвестное действие" }, 400);
  } catch (e) {
    console.error("perekup-admin error", e);
    return json({ error: "Внутренняя ошибка сервера" }, 500);
  }
});