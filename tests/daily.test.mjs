import { test } from "node:test";
import assert from "node:assert/strict";
import { reports, caption } from "../src/daily.js";
const pair = (w) =>
  ["手游", "端游"].map((device, i) => ({
    category: "escort",
    billing_unit: "order",
    source_role: "order_page",
    source_kind: "direct_page",
    price: 88 + i * 40,
    guarantee_wan: w,
    guarantee_label: w + "W",
    region: "国服",
    device,
    difficulty: "机密",
    map: "航天",
    team_size: "双护",
    source_url: "https://example.org",
    club: "测试",
    published_at: "2026-09-01",
  }));
const feed = {
  fetched_at: "2026-12-30T17:00:00Z",
  offers: [...pair(788), ...pair(1288)],
};
test("daily reports use Shanghai collection date and show the dated source", () => {
  const [r] = reports(feed);
  assert.equal(r.stamp, "2026-12-31 01:00");
  assert.equal(r.rows[0].diff, 40);
  for (const c of ["玩家群", "社区长帖", "小红书", "短视频"])
    assert.match(caption(r, r.rows[0], c), /2026-09-01/);
});
test("no mixing sources, teams, restrictions, duplicates or unverified rates", () => {
  for (const change of [
    { club: "其他" },
    { team_size: "单护" },
    { limit: "新客" },
    { price_note: "起" },
    { price_max: 120 },
    { source_kind: "search_snippet" },
    { source_role: "article_ref" },
    { map: "大坝" },
    { price: 0 },
    { category: "runner" },
    { guarantee_label: "788W-1000W" },
  ])
    assert.deepEqual(
      reports({
        ...feed,
        offers: [{ ...feed.offers[0], ...change }, ...feed.offers.slice(1)],
      }),
      [],
    );
  assert.deepEqual(
    reports({ ...feed, offers: [...feed.offers, feed.offers[0]] }),
    [],
  );
});
