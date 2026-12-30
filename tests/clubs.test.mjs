import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  collectDeltaClubs,
  extractOffersFromText,
  extractPublicContacts,
  parseDfpeiwan,
  parseShiyuan17173,
  parseSinaClubPost,
  parseTangzhoudjDetail,
} from "../worker/clubs.js";

test("parseDfpeiwan extracts package groups, mobile/pc prices, unit cost, and hourly companion rates", () => {
  const html = `
    <p>更新日期 2026-09-01</p>
    <section id="packages">
      <details class="price-package" open>
        <summary><span>国服</span><h3>机密航天</h3><strong>双护</strong><strong>+20W保底/把</strong></summary>
        <div class="package-row">
          <div class="tier"><strong>趣味体验 · 打2队</strong></div>
          <div class="money pc"><strong>¥48.8</strong></div>
          <div class="money mobile"><strong>¥38.8</strong></div>
          <div class="guarantee"><strong>累计打2队（不包撤离）</strong></div>
          <div class="limit"><span>新客1次 / 老客每月1次</span></div>
        </div>
        <div class="package-row">
          <div class="tier"><strong>保788W套餐</strong></div>
          <div class="money pc"><strong>¥128</strong></div>
          <div class="money mobile"><strong>¥88</strong></div>
          <div class="guarantee"><strong>788W</strong></div>
          <div class="limit"><span>不限</span></div>
        </div>
      </details>
      <details class="price-package international">
        <summary><span>国际服</span><h3>绝密航天</h3><strong>双护</strong><strong>+60W保底/把</strong></summary>
        <div class="package-row">
          <div class="tier"><strong>保1.5亿+套餐</strong></div>
          <div class="money pc"><strong>¥4376起</strong></div>
          <div class="money mobile"><strong>¥3376起</strong></div>
          <div class="guarantee"><strong>1.5亿+</strong></div>
          <div class="limit"><span>人工确认</span></div>
        </div>
      </details>
    </section>
    <section id="vip"></section>
    <section id="compensation">
      <article><span>机密航天</span><strong>+20W保底/把</strong></article>
      <article><span>绝密航天</span><strong>+60W保底/把</strong></article>
    </section>
    <section id="companion">
      <div class="companion-list">
        <article><h3>娱乐女陪玩</h3><p>轻松陪伴</p><strong>¥70 / 90<small>/小时</small></strong></article>
        <article><h3>定制大神</h3><p>指定人员</p><strong>¥200-330<small>/小时</small></strong></article>
      </div>
    </section>
  `;
  const offers = parseDfpeiwan(
    html,
    { id: "df", club: "卓趣互娱", label: "官网", url: "https://dfpeiwan.com/pricing/" },
    "2026-12-30T12:00:00Z",
  );
  assert.equal(offers.length, 8);
  const mobile788 = offers.find(
    (o) => o.region === "国服" && o.device === "手游" && o.guarantee_wan === 788,
  );
  assert.equal(mobile788.price, 88);
  assert.equal(mobile788.cost_per_1000w, 111.68);
  assert.equal(mobile788.published_at, "2026-09-01");
  assert.equal(mobile788.limit, null);

  const intlBig = offers.find((o) => o.region === "国际服" && o.device === "端游");
  assert.equal(intlBig.price, 4376);
  assert.equal(intlBig.guarantee_wan, 15000);
  assert.match(intlBig.price_note, /起/);

  const rangeHour = offers.find((o) => o.title === "定制大神");
  assert.equal(rangeHour.billing_unit, "hour");
  assert.equal(rangeHour.price, 200);
  assert.equal(rangeHour.price_max, 330);
});

test("parseShiyuan17173 splits mobile/pc quotes and runner offers", () => {
  const html = `
    <html><body>
      <div>2026-12-11 17:36:42</div>
      <p>打手没打过算炸单，机密加20W保底，绝密加60W保底</p>
      <p>· 机密体验单：29.9元 / 39.9元，保底288W</p>
      <p>· 跑刀单：40元保1000W，手游端游同价</p>
    </body></html>
  `;
  const offers = parseShiyuan17173(
    html,
    { id: "sy", club: "十元战神电竞", label: "17173", url: "https://news.17173.com/demo" },
    "2026-12-30T12:00:00Z",
  );
  assert.equal(offers.length, 3);
  const mobileExp = offers.find((o) => o.device === "手游");
  assert.equal(mobileExp.price, 29.9);
  assert.equal(mobileExp.category, "experience");
  assert.equal(mobileExp.cost_per_1000w, 103.82);

  const runner = offers.find((o) => o.category === "runner");
  assert.equal(runner.price, 40);
  assert.equal(runner.device, "端游/手游");
  assert.equal(runner.cost_per_1000w, 40);
});

test("extractOffersFromText isolates neighbor fields and redacts private contacts", () => {
  const xinwang =
    "#三角洲行动陪玩# 宝宝这里欣望club 新人首单58保688w 体验单88保988w 护航单98保1088w 双倒算炸单补60w ➕V：secret12345";
  const offers1 = extractOffersFromText(xinwang, {
    idPrefix: "xw",
    club: "欣望club",
    source_url: "https://www.sina.cn/news/detail/1.html",
    source_label: "新浪",
    source_kind: "direct_page",
    fetched_at: "2026-12-30T12:00:00Z",
  });
  assert.equal(offers1.length, 3);
  assert.equal(offers1[0].limit, "限新客/首单");
  assert.equal(offers1[1].limit, null);
  assert.equal(offers1[2].limit, null);
  assert.equal(offers1[0].compensation, "炸单+60W");
  assert.ok(!JSON.stringify(offers1).includes("secret12345"));

  const fsgHtml = `
    <article class="article-content">
      <p>凡思谷俱乐部价格表 体验单 68R保400W-1000万（每人仅限一单） 机密个人单 68/h/人（无保底） 绝密个人单 88/h/人（无保底） 爽吃单 108R/单 保底688W</p>
      <div class="publish-info">发布于 广东</div>
    </article>
    <div>2026-05-24 17:50</div>
  `;
  const offers2 = parseSinaClubPost(
    fsgHtml,
    { id: "fsg", club: "FSG凡思谷俱乐部", label: "新浪", url: "https://www.sina.cn/news/detail/2.html" },
    "2026-12-30T12:00:00Z",
  );
  const exp = offers2.find((o) => o.title === "体验单");
  assert.equal(exp.guarantee_wan, 400);
  assert.equal(exp.guarantee_label, "400W-1000W");
  assert.equal(exp.limit, "限新客/首单");
  const secretHour = offers2.find((o) => o.title === "机密个人单");
  assert.equal(secretHour.difficulty, "机密");
  assert.equal(secretHour.price_note, "无保底");
  assert.equal(secretHour.team_size, "单人");
});

test("collectDeltaClubs fails closed when sources block or return HTTP errors", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("请输入验证码 verify you are human", { status: 200 });
  try {
    const res = await collectDeltaClubs({}, { discover: false, refresh: true });
    assert.equal(res.offer_count, 0);
    assert.equal(res.sources.length, 5);
    assert.ok(res.sources.every((s) => s.ok === false));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("parseTangzhoudjDetail extracts direct ordering SKU, guarantee, order count, and contacts", () => {
  const html = `
    <html><body>
      <h1>热门单・268・绝密.</h1>
      <div>￥ 268.00 / 次</div>
      <div>已点单：13141</div>
      <p>保底888W 联系电话：19078801967 客服邮箱：help@example.com</p>
    </body></html>
  `;
  const offer = parseTangzhoudjDetail(
    html,
    "https://www.tangzhoudj.com/ywnr/detail?id=406",
    "热门单・268・绝密.",
    { id: "tz", club: "棠舟电竞", label: "棠舟电竞官网商品页" },
    "2026-12-30T14:00:00Z",
  );
  assert.equal(offer.price, 268);
  assert.equal(offer.guarantee_wan, 888);
  assert.equal(offer.order_count, 13141);
  assert.equal(offer.source_role, "order_page");
  assert.equal(offer.order_url, "https://www.tangzhoudj.com/ywnr/detail?id=406");
  assert.equal(isActionableOffer(offer), true);
  assert.equal(isActionableOffer({ source_role: "article_ref", contacts: [] }), false);
  assert.ok(offer.contacts.some((c) => c.type === "phone" && c.value === "19078801967"));
});

test("worker routes /api/clubs via dynamic import to keep search tests standalone", () => {
  const worker = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
  assert.ok(worker.includes("'/api/clubs'"));
  assert.ok(worker.includes("import('./clubs.js')"));
});

import {
  filterClubOffers,
  groupOffersByCategory,
  isActionableOffer,
  sortClubOffers,
} from "../src/clubFilter.js";

test("club filters keep same-type offers separated, enforce price bands, and sort smoothly", () => {
  const sample = [
    { id: "r1", category: "runner", region: "国服", device: "端游/手游", difficulty: "未注明", price: 40, cost_per_1000w: 40 },
    { id: "e1", category: "escort", region: "国服", device: "端游", difficulty: "机密", price: 1688, guarantee_wan: 15000, cost_per_1000w: 112.5 },
    { id: "e2", category: "escort", region: "国服", device: "端游", difficulty: "机密", price: 128, guarantee_wan: 788, cost_per_1000w: 162.4 },
    { id: "e3", category: "escort", region: "国服", device: "端游", difficulty: "绝密", price: 328, guarantee_wan: 1888, cost_per_1000w: 173.7 },
    { id: "c1", category: "companion", region: "国服", device: "未注明", difficulty: "不限", price: 100 },
  ];

  // Default filter only shows escort, sorted low-to-high price (never mixing ¥40 runner next to ¥1,688 escort)
  const escort = sortClubOffers(filterClubOffers(sample, { category: "escort" }), "price_asc");
  assert.deepEqual(escort.map((x) => x.price), [128, 328, 1688]);

  // Price band + difficulty filters
  const band = filterClubOffers(sample, { category: "escort", priceBand: "100to300", difficulty: "机密" });
  assert.deepEqual(band.map((x) => x.id), ["e2"]);

  // "all" groups by category so different types never mix in one grid
  const groups = groupOffersByCategory(sample, "price_asc");
  assert.deepEqual(groups.map((g) => g.key), ["escort", "runner", "companion"]);
  assert.deepEqual(groups[0].items.map((x) => x.price), [128, 328, 1688]);
});

test("extractOffersFromText strips chat prefixes and ignores generic modifiers as club names", () => {
  const discovered = extractOffersFromText("你好宝宝 这里晚春CLUB 59r保底488w", {
    idPrefix: "auto",
    source_url: "https://www.sina.cn/news/detail/3.html",
    source_label: "新浪",
    source_kind: "direct_page",
    fetched_at: "2026-12-30T12:00:00Z",
  });
  assert.equal(discovered.length, 1);
  assert.equal(discovered[0].club, "晚春CLUB");

  const generic = extractOffersFromText("三角洲陪玩 纯绿俱乐部 40元/小时 80元/小时", {
    idPrefix: "gen",
    source_url: "https://post.smzdm.com/p/demo/",
    source_label: "smzdm",
    source_kind: "search_snippet",
    fetched_at: "2026-12-30T12:00:00Z",
  });
  assert.equal(generic.length, 0);
});

test("extractPublicContacts captures WhatsApp, QQ, and explicit WeChat handles without inventing values", () => {
  const html = `
    <a href="https://wa.me/8617633398476">WhatsApp</a>
    <a href="https://qm.qq.com/cgi-bin/qm/qr?k=abc123">QQ</a>
    <div>账号 1084847676 打开 QQ</div>
    <p>主页私聊或者➕V：YuYaDin</p>
  `;
  const contacts = extractPublicContacts(html, "https://example.com/contact");
  assert.deepEqual(
    contacts.map((c) => [c.type, c.value]),
    [
      ["whatsapp", "+8617633398476"],
      ["qq", "1084847676"],
      ["wechat", "YuYaDin"],
    ],
  );
  assert.equal(contacts[0].url, "https://wa.me/8617633398476");
  assert.equal(contacts[2].url, null);
  assert.deepEqual(extractPublicContacts("<p>暂无联系方式</p>", "https://example.com"), []);
});
