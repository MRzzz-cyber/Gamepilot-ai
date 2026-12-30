export function quote(item, detail, budget) {
  const unavailable =
    ["sold", "stale"].includes(detail?.status) ||
    (detail?.detail_game && !detail.game_match);
  const updated = detail?.game_match && detail.price > 0;
  const price = unavailable ? null : updated ? detail.price : item.price;
  const source = updated
    ? "详情页"
    : item.price_audit?.source === "商品详情页"
      ? "详情页"
      : item.price_audit?.source?.includes("列表")
        ? "列表"
        : "索引";
  const time = updated ? detail.checked_at : item.price_audit?.verified_at;
  const a = item.delta_attributes || {};
  const fields = Object.entries({
    登录方式: (detail?.game_match && detail.attributes?.server) || item.server,
    总资产: a.total_assets,
    哈夫币: a.hafcoins,
    行动等级: a.operation_level,
    烽火段位: a.operation_rank,
    战场等级: a.warfare_level,
    近战外观: a.melee_count,
    干员外观: a.operator_skin_count,
    枪械外观: a.weapon_skin_count,
  }).filter(([, v]) => v != null && v !== "");
  const warning = unavailable
    ? "已失效或游戏不符"
    : price > budget
      ? "详情价超出预算"
      : detail && !updated
        ? "未能确认详情价，保留原报价"
        : "";
  return { ...item, price, source, time, fields, warning, unavailable };
}

export function hourly({ amount, unit, count }, minutes) {
  if (!(Number(amount) > 0 && Number(amount) <= 1e7)) return null;
  if (unit === "hour") return Number(amount);
  if (unit === "round")
    return minutes > 0 && minutes <= 1440 ? (amount * 60) / minutes : null;
  return count > 0 && count <= 10000 && Number.isFinite(amount / count)
    ? amount / count
    : null;
}
