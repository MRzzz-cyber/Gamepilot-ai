// Optional Cloudflare D1 persistence layer for Delta Force club offers, price history,
// merchant submissions, and player price/safety feedback.
// Fails gracefully when env.DB is not bound so the Worker keeps running on live collection + edge cache.

export const ALLOWED_FEEDBACK_KINDS = new Set([
  'price_up',
  'expired',
  'hidden_fee',
  'verified_good',
]);

export function hasD1(env) {
  return typeof env?.DB?.prepare === 'function';
}

function toCents(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

export async function ensureClubSnapshots(env, offers) {
  if (!hasD1(env) || !Array.isArray(offers) || !offers.length) {
    return { saved: false, reason: hasD1(env) ? 'no_offers' : 'db_not_configured', inserted_history: 0 };
  }

  const now = new Date().toISOString();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  let insertedHistory = 0;

  try {
    // Load latest stored prices so we only append history rows when a price actually changes or is new.
    const existingRows = await env.DB.prepare(
      'SELECT id, price_cents FROM club_offers',
    ).all();
    const prevPriceMap = new Map(
      (existingRows?.results || []).map((r) => [r.id, r.price_cents]),
    );

    const stmts = [];
    for (const o of offers) {
      const priceCents = toCents(o.price);
      if (priceCents === null) continue;
      const maxCents = toCents(o.price_max);
      stmts.push(
        env.DB.prepare(
          `INSERT INTO club_offers (
            id, club, title, category, region, device, difficulty, billing_unit,
            price_cents, price_max_cents, guarantee_wan, guarantee_label, cost_per_1000w,
            source_url, order_url, source_label, source_kind, source_role, order_count,
            contacts_json, published_at, last_seen_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            price_cents = excluded.price_cents,
            price_max_cents = excluded.price_max_cents,
            guarantee_wan = excluded.guarantee_wan,
            guarantee_label = excluded.guarantee_label,
            cost_per_1000w = excluded.cost_per_1000w,
            order_count = COALESCE(excluded.order_count, club_offers.order_count),
            contacts_json = excluded.contacts_json,
            last_seen_at = excluded.last_seen_at,
            updated_at = excluded.updated_at`,
        ).bind(
          String(o.id),
          String(o.club || ''),
          String(o.title || ''),
          String(o.category || 'escort'),
          String(o.region || '未注明'),
          String(o.device || '未注明'),
          String(o.difficulty || '未注明'),
          String(o.billing_unit || 'order'),
          priceCents,
          maxCents,
          o.guarantee_wan ?? null,
          o.guarantee_label ?? null,
          o.cost_per_1000w ?? null,
          String(o.source_url || ''),
          o.order_url ?? null,
          o.source_label ?? null,
          o.source_kind ?? null,
          o.source_role ?? null,
          o.order_count ?? null,
          JSON.stringify(Array.isArray(o.contacts) ? o.contacts : []),
          o.published_at ?? null,
          now,
          now,
        ),
      );

      if (!prevPriceMap.has(o.id) || prevPriceMap.get(o.id) !== priceCents) {
        stmts.push(
          env.DB.prepare(
            'INSERT INTO club_price_history (offer_id, price_cents, guarantee_wan, observed_at) VALUES (?, ?, ?, ?)',
          ).bind(String(o.id), priceCents, o.guarantee_wan ?? null, now),
        );
        insertedHistory++;
      }
    }

    if (stmts.length) {
      // D1 batch executes atomically in chunks.
      for (let i = 0; i < stmts.length; i += 40) {
        await env.DB.batch(stmts.slice(i, i + 40));
      }
    }

    const histRows = await env.DB.prepare(
      `SELECT offer_id, MIN(price_cents) AS min_7d, MAX(price_cents) AS max_7d, COUNT(*) AS pts
       FROM club_price_history
       WHERE observed_at >= ?
       GROUP BY offer_id`,
    )
      .bind(sevenDaysAgo)
      .all();

    const fbRows = await env.DB.prepare(
      `SELECT offer_id, kind, COUNT(*) AS cnt
       FROM club_feedback
       GROUP BY offer_id, kind`,
    ).all();

    const histMap = new Map((histRows?.results || []).map((r) => [r.offer_id, r]));
    const fbMap = new Map();
    for (const r of fbRows?.results || []) {
      const curr = fbMap.get(r.offer_id) || {};
      curr[r.kind] = Number(r.cnt) || 0;
      fbMap.set(r.offer_id, curr);
    }

    const enriched = offers.map((o) => {
      const h = histMap.get(o.id);
      const fb = fbMap.get(o.id) || null;
      return {
        ...o,
        history_7d: h
          ? {
              min_price: Number((h.min_7d / 100).toFixed(2)),
              max_price: Number((h.max_7d / 100).toFixed(2)),
              points: Number(h.pts) || 1,
              is_lowest_7d: h.pts > 1 && toCents(o.price) <= h.min_7d,
            }
          : null,
        feedback_counts: fb,
      };
    });

    return { saved: true, inserted_history: insertedHistory, offers: enriched };
  } catch (err) {
    return {
      saved: false,
      reason: 'db_error',
      error: String(err?.message || 'unknown').slice(0, 120),
      inserted_history: 0,
    };
  }
}

export function validateClubSubmission(body) {
  const club_name = String(body?.club_name || '').trim().slice(0, 48);
  const service_types = Array.isArray(body?.service_types)
    ? body.service_types.map((s) => String(s).trim()).filter(Boolean).slice(0, 6).join(',')
    : String(body?.service_types || '').trim().slice(0, 80);
  const source_url_raw = String(body?.source_url || '').trim().slice(0, 300);
  const contact_channel = String(body?.contact_channel || '').trim().slice(0, 120);
  const note = String(body?.note || '').trim().slice(0, 300);

  if (club_name.length < 2) return { ok: false, error: '请填写俱乐部名称（至少 2 个字）' };
  if (!contact_channel) return { ok: false, error: '请填写公开联系方式（微信 / QQ / 官网客服页）' };
  if (source_url_raw && !/^https?:\/\/\S+$/i.test(source_url_raw)) {
    return { ok: false, error: '价目表或官网链接需以 http:// 或 https:// 开头' };
  }
  return {
    ok: true,
    data: {
      club_name,
      service_types: service_types || '护航保底',
      source_url: source_url_raw || null,
      contact_channel,
      note: note || null,
    },
  };
}

export async function saveClubSubmission(env, rawBody) {
  const validated = validateClubSubmission(rawBody);
  if (!validated.ok) return { ok: false, status: 400, error: validated.error };

  const created_at = new Date().toISOString();
  if (!hasD1(env)) {
    return {
      ok: true,
      saved: false,
      reason: 'db_not_configured',
      submission: { ...validated.data, created_at },
      message: '已生成标准报料信息。云端数据库尚未绑定，请一键复制发给管理员或保存记录。',
    };
  }

  try {
    const res = await env.DB.prepare(
      `INSERT INTO club_submissions (club_name, service_types, source_url, contact_channel, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
    )
      .bind(
        validated.data.club_name,
        validated.data.service_types,
        validated.data.source_url,
        validated.data.contact_channel,
        validated.data.note,
        created_at,
      )
      .run();
    return {
      ok: true,
      saved: true,
      id: res?.meta?.last_row_id ?? null,
      submission: { ...validated.data, created_at },
      message: '已提交至待审核队列，审核核实后会展示在俱乐部报价列表中。',
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      saved: false,
      error: '提交保存失败，请稍后重试或复制内容反馈给管理员。',
    };
  }
}

export function validateClubFeedback(body) {
  const offer_id = String(body?.offer_id || '').trim().slice(0, 120);
  const club = String(body?.club || '').trim().slice(0, 48);
  const kind = String(body?.kind || '').trim();
  const note = String(body?.note || '').trim().slice(0, 200);
  if (!offer_id || !club) return { ok: false, error: '缺少报价标识信息' };
  if (!ALLOWED_FEEDBACK_KINDS.has(kind)) return { ok: false, error: '无效的反馈类型' };
  return { ok: true, data: { offer_id, club, kind, note: note || null } };
}

export async function saveClubFeedback(env, rawBody) {
  const validated = validateClubFeedback(rawBody);
  if (!validated.ok) return { ok: false, status: 400, error: validated.error };

  const created_at = new Date().toISOString();
  if (!hasD1(env)) {
    return {
      ok: true,
      saved: false,
      reason: 'db_not_configured',
      feedback: { ...validated.data, created_at },
      message: '已在当前浏览器记录你的反馈（云端数据库待启用）。',
    };
  }

  try {
    await env.DB.prepare(
      `INSERT INTO club_feedback (offer_id, club, kind, note, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
      .bind(
        validated.data.offer_id,
        validated.data.club,
        validated.data.kind,
        validated.data.note,
        created_at,
      )
      .run();

    const rows = await env.DB.prepare(
      'SELECT kind, COUNT(*) AS cnt FROM club_feedback WHERE offer_id = ? GROUP BY kind',
    )
      .bind(validated.data.offer_id)
      .all();
    const counts = {};
    for (const r of rows?.results || []) {
      counts[r.kind] = Number(r.cnt) || 0;
    }
    return {
      ok: true,
      saved: true,
      counts,
      message: '感谢反馈，已记录到云端。',
    };
  } catch {
    return { ok: false, status: 500, saved: false, error: '反馈写入失败，已在本地保留。' };
  }
}
