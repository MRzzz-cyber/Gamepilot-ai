export function reports(feed) {
  const groups = new Map();
  for (const x of feed?.offers || []) {
    if (
      x.category !== "escort" ||
      x.billing_unit !== "order" ||
      x.source_role !== "order_page" ||
      x.source_kind !== "direct_page" ||
      x.limit ||
      x.price_note ||
      x.price_max ||
      !Number.isFinite(x.price) ||
      x.price <= 0 ||
      !Number.isInteger(x.guarantee_wan) ||
      x.guarantee_wan <= 0 ||
      !/^\d+[wW万]$/.test(x.guarantee_label) ||
      parseInt(x.guarantee_label, 10) !== x.guarantee_wan ||
      !["国服", "国际服"].includes(x.region) ||
      !["手游", "端游"].includes(x.device) ||
      !["机密", "绝密"].includes(x.difficulty) ||
      !x.map ||
      !x.team_size ||
      !x.source_url?.startsWith("https://") ||
      !x.club ||
      !Number.isFinite(Date.parse(feed.fetched_at))
    )
      continue;
    for (const device of [true, false]) {
      const labels = device ? ["手游", "端游"] : ["机密", "绝密"];
      const fixed = device ? x.difficulty : x.device;
      const key = JSON.stringify([
        x.club,
        x.source_url,
        x.published_at,
        x.region,
        x.map,
        x.team_size,
        fixed,
      ]);
      if (!groups.has(key))
        groups.set(key, {
          labels,
          club: x.club,
          url: x.source_url,
          published: x.published_at || "未注明",
          scope: [x.region, x.map, x.team_size, fixed].join(" · "),
          pairs: new Map(),
        });
      const pairs = groups.get(key).pairs;
      if (!pairs.has(x.guarantee_wan)) pairs.set(x.guarantee_wan, [[], []]);
      pairs
        .get(x.guarantee_wan)
        [labels.indexOf(device ? x.device : x.difficulty)].push(x.price);
    }
  }
  return Array.from(groups.values(), ({ pairs, ...r }) => {
    const rows = [...pairs]
      .filter(([, p]) => p.every((a) => a.length === 1))
      .sort(([a], [b]) => a - b)
      .slice(0, 5)
      .map(([w, [[a], [b]]]) => ({
        w,
        a,
        b,
        diff: +Math.abs(a - b).toFixed(2),
      }));
    return {
      ...r,
      rows,
      stamp: new Date(feed.fetched_at)
        .toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" })
        .slice(0, 16),
    };
  })
    .filter((r) => r.rows.length >= 2)
    .sort((a, b) => b.rows.length - a.rows.length);
}

export function caption(r, row, channel) {
  const [a, b] = r.labels;
  const hook = `同保底 ${row.w} 万，${a}和${b}差多少？`;
  const detail = `${r.scope}\n${a} ¥${row.a}，${b} ¥${row.b}，标价相差 ¥${row.diff}。`;
  const lines = r.rows
    .map((x) => `${x.w}万　¥${x.a} / ¥${x.b}　差 ¥${x.diff}`)
    .join("\n");
  const source = `比价猫 · ${r.stamp} 北京时间采集\n${r.club}单店公开价，价目日期 ${r.published}。未计加价，非成交价，保底为商家描述。`;
  const ask = "你更关心炸单补偿，还是指定地图的加价？";
  if (channel === "短视频")
    return `开场｜三角洲行动，${hook}\n画面｜圈出 ${row.w} 万这一行\n口播｜${detail.replace("\n", "。")}别忘了问清结算规则。${ask}\n片尾｜${source}`;
  if (channel === "玩家群")
    return `【三角洲比价日报】${hook}\n${detail}\n${source}\n${ask}`;
  return (
    `三角洲行动｜${hook}\n\n${detail}\n\n保底档位　${a} / ${b}　价差\n${lines}\n\n${source}\n${ask}` +
    (channel === "小红书" ? "\n#三角洲行动 #游戏消费 #比价笔记" : "")
  );
}
