// Automatic collector for publicly published Delta Force (三角洲行动) companion & escort club quotes.
// Never fabricates clubs, prices, guarantees, or availability. Unreachable/challenged pages fail closed.

const DIRECT_SOURCES = [
  {
    id: 'tangzhoudj',
    club: '棠舟电竞',
    label: '棠舟电竞官网商品页',
    url: 'https://www.tangzhoudj.com/ywnr/list?yxlxid=12',
    source_role: 'order_page',
    custom_fetch: fetchTangzhoudjSource,
  },
  {
    id: 'dfpeiwan',
    club: '卓趣互娱',
    label: '卓趣互娱官网价目表',
    url: 'https://dfpeiwan.com/pricing/',
    contact_url: 'https://dfpeiwan.com/contact/',
    source_role: 'order_page',
    parser: parseDfpeiwan,
  },
  {
    id: 'shiyuan-17173',
    club: '十元战神电竞',
    label: '17173 公开报道',
    url: 'https://news.17173.com/c/tg/content/12112026/173642165.shtml?_platform=PC',
    source_role: 'article_ref',
    parser: parseShiyuan17173,
  },
  {
    id: 'xinwang-sina',
    club: '欣望club',
    label: '新浪公开动态',
    url: 'https://www.sina.cn/news/detail/5365486218903652.html',
    source_role: 'article_ref',
    parser: parseSinaClubPost,
  },
  {
    id: 'fansigu-sina',
    club: 'FSG凡思谷俱乐部',
    label: '新浪公开动态',
    url: 'https://www.sina.cn/news/detail/5302157014205169.html',
    source_role: 'direct_contact',
    parser: parseSinaClubPost,
  },
];

const FETCH_HEADERS = {
  Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9',
  'User-Agent': 'Mozilla/5.0 (compatible; GamePilot/1.0; +public-price-comparison)',
};

const BLOCK_PATTERN = /(?:验证码|人机验证|请登录|访问被拒绝|Access Denied|Just a moment|verify you are human|captcha)/i;

function decodeEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&middot;|&#183;/gi, '·')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

function stripTags(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|tr|h[1-6]|article|section)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u200b/g, '')
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function redactContacts(text) {
  return String(text || '')
    .replace(/(?:➕|加|\+)?\s*(?:V|VX|vx|微信|微|QQ|qq|Q|wx|WX)\s*[:：]?\s*[A-Za-z0-9_-]{5,28}/g, '')
    .replace(/\b1[3-9]\d{9}\b/g, '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '')
    .replace(/主页私聊或者|主页私聊|私聊下单/g, '')
    .trim();
}

export function extractPublicContacts(html, sourceUrl = '') {
  const raw = String(html || '');
  const text = stripTags(raw);
  const contacts = [];
  const seen = new Set();
  const add = (type, label, value, url = null) => {
    const cleanVal = String(value || '').trim().slice(0, 64);
    if (!cleanVal) return;
    const key = `${type}|${cleanVal.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    contacts.push({
      type,
      label,
      value: cleanVal,
      url: url && /^https:\/\//i.test(url) ? url : null,
      source_url: sourceUrl || null,
    });
  };

  // Direct WhatsApp links (e.g. https://wa.me/8617633398476)
  for (const m of raw.matchAll(/href=["'](https:\/\/wa\.me\/(\d{8,15}))[^"']*["']/gi)) {
    add('whatsapp', 'WhatsApp', `+${m[2]}`, m[1]);
  }
  // Direct QQ links (e.g. https://qm.qq.com/cgi-bin/qm/qr?...)
  const qqLink = raw.match(/href=["'](https:\/\/qm\.qq\.com\/[^"']+)["']/i)?.[1] || null;
  // Explicit QQ number labels in text (e.g. "账号 1084847676 ... QQ" or "QQ：1084847676")
  for (const m of text.matchAll(/(?:QQ|qq|Q群|客服QQ)\s*[:：]?\s*(\d{6,12})/g)) {
    add('qq', 'QQ', m[1], qqLink);
  }
  const copyQq = text.match(/账号\s*(\d{6,12})\s*打开\s*QQ/i)?.[1];
  if (copyQq) add('qq', 'QQ', copyQq, qqLink);

  // Explicit WeChat handles (e.g. "➕V：YuYaDin", "微信号: abc_123", "VX：xyz8899")
  for (const m of text.matchAll(
    /(?:➕|加)\s*[vV]\s*[:：]\s*([A-Za-z][A-Za-z0-9_-]{4,24})|(?:微信(?:号)?|VX|vx|wx|WX|V信)\s*[:：]\s*([A-Za-z][A-Za-z0-9_-]{4,24})/g
  )) {
    const handle = (m[1] || m[2] || '').trim();
    if (handle && !/^(?:http|https|www|com)$/i.test(handle)) {
      add('wechat', '微信', handle, null);
    }
  }

  // Official public customer-service phone / email (e.g. "联系电话：19078801967", "客服邮箱：xxx@qq.com")
  for (const m of text.matchAll(/(?:联系电话|客服电话|服务电话)\s*[:：]?\s*(1[3-9]\d{9}|400[-\d]{7,10})/g)) {
    add('phone', '客服电话', m[1], `tel:${m[1]}`);
  }
  for (const m of text.matchAll(/(?:客服邮箱|联系邮箱)\s*[:：]?\s*([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g)) {
    add('email', '客服邮箱', m[1], `mailto:${m[1]}`);
  }

  return contacts;
}

function attachContacts(offers, contacts) {
  if (!contacts?.length) return offers;
  return offers.map((o) => {
    const merged = o.contacts?.length ? o.contacts : contacts;
    return {
      ...o,
      contacts: merged,
      source_role: deriveSourceRole(o.source_kind, merged, o.source_role),
    };
  });
}

function deriveSourceRole(sourceKind, contacts, explicitRole) {
  if (explicitRole === 'order_page') return 'order_page';
  if (Array.isArray(contacts) && contacts.length > 0) return 'direct_contact';
  return 'article_ref';
}

function parseMoney(raw) {
  const n = Number(String(raw || '').replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 && n <= 1000000 ? Number(n.toFixed(2)) : null;
}

function parseGuaranteeWan(label) {
  const s = String(label || '').trim();
  if (!s) return null;
  const yi = s.match(/(\d+(?:\.\d+)?)\s*亿/);
  if (yi) return Math.round(Number(yi[1]) * 10000);
  const range = s.match(/(\d+(?:\.\d+)?)\s*[wW万]?\s*[-–~至到]\s*(\d+(?:\.\d+)?)\s*([wW万])/);
  if (range) return Math.round(Number(range[1]));
  const wan = s.match(/(\d+(?:\.\d+)?)\s*[wW万]/);
  if (wan) return Math.round(Number(wan[1]));
  return null;
}

function costPer1000w(price, guaranteeWan, billingUnit) {
  if (billingUnit !== 'order' || !(price > 0) || !(guaranteeWan > 0)) return null;
  return Number(((price / guaranteeWan) * 1000).toFixed(2));
}

function makeOffer(fields) {
  const price = parseMoney(fields.price);
  if (price === null) return null;
  const priceMaxRaw = fields.price_max != null ? parseMoney(fields.price_max) : null;
  const price_max = priceMaxRaw != null && priceMaxRaw > price ? priceMaxRaw : null;
  const billing_unit = fields.billing_unit === 'hour' ? 'hour' : 'order';
  const guarantee_wan =
    fields.guarantee_wan != null && Number.isFinite(fields.guarantee_wan) && fields.guarantee_wan > 0
      ? Math.round(fields.guarantee_wan)
      : parseGuaranteeWan(fields.guarantee_label);
  const cost = billing_unit === 'order' ? costPer1000w(price, guarantee_wan, billing_unit) : null;
  return {
    id: String(fields.id),
    club: String(fields.club || '未注明俱乐部').slice(0, 32),
    title: String(fields.title || '三角洲服务').slice(0, 60),
    category: fields.category || 'escort', // escort | experience | runner | companion
    region: fields.region || '未注明',
    device: fields.device || '未注明',
    difficulty: fields.difficulty || '未注明',
    map: fields.map || null,
    price,
    price_max,
    price_note: fields.price_note || null,
    billing_unit,
    guarantee_wan: guarantee_wan || null,
    guarantee_label: fields.guarantee_label ? String(fields.guarantee_label).slice(0, 40) : null,
    cost_per_1000w: cost,
    team_size: fields.team_size || null,
    compensation: fields.compensation ? String(fields.compensation).slice(0, 50) : null,
    limit: fields.limit ? String(fields.limit).slice(0, 40) : null,
    rules_summary: fields.rules_summary ? redactContacts(fields.rules_summary).slice(0, 120) : null,
    source_url: String(fields.source_url),
    order_url: fields.order_url ? String(fields.order_url) : null,
    source_label: String(fields.source_label || '').slice(0, 36),
    source_kind: fields.source_kind || 'direct_page',
    source_role: deriveSourceRole(fields.source_kind, fields.contacts, fields.source_role),
    order_count: Number.isFinite(fields.order_count) && fields.order_count > 0 ? Math.round(fields.order_count) : null,
    contacts: Array.isArray(fields.contacts) ? fields.contacts : [],
    published_at: fields.published_at || null,
    fetched_at: fields.fetched_at || new Date().toISOString(),
  };
}

export function parseDfpeiwan(html, source, fetchedAt) {
  const offers = [];
  const raw = String(html || '');
  const updatedMatch = raw.match(/更新日期\s*(20\d{2}-\d{2}-\d{2})/);
  const publishedAt = updatedMatch ? updatedMatch[1] : null;

  // Map compensation rules summary
  const compRules = [];
  const compBlock = raw.match(/id="compensation"[\s\S]*?<\/section>/);
  if (compBlock) {
    for (const m of compBlock[0].matchAll(/<article[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<strong[^>]*>([^<]+)<\/strong>/g)) {
      compRules.push(`${decodeEntities(m[1]).trim()}${decodeEntities(m[2]).trim()}`);
    }
  }
  const rulesSummary = compRules.length
    ? `全程录屏 · 超保底归老板 · ${compRules.slice(0, 2).join(' ')}`
    : '全程录屏 · 超保底归老板';

  // Parse escort & experience package tables
  const pkgSection = raw.match(/id="packages"[\s\S]*?id="vip"/);
  if (pkgSection) {
    let groupIdx = 0;
    for (const block of pkgSection[0].matchAll(/<details\b[^>]*class="price-package[^"]*"[^>]*>([\s\S]*?)<\/details>/g)) {
      const inner = block[1];
      const summaryHtml = inner.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] || '';
      const region = decodeEntities(summaryHtml.match(/<span[^>]*>([^<]+)<\/span>/)?.[1] || '').trim() || '未注明';
      const modeTitle = decodeEntities(summaryHtml.match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1] || '').trim();
      const difficulty = /绝密/.test(modeTitle) ? '绝密' : /机密/.test(modeTitle) ? '机密' : '未注明';
      const map = /航天/.test(modeTitle) ? '航天' : /巴克什/.test(modeTitle) ? '巴克什' : /监狱/.test(modeTitle) ? '监狱' : null;
      const metaStrong = [...summaryHtml.matchAll(/<strong[^>]*>([^<]+)<\/strong>/g)].map((m) => decodeEntities(m[1]).trim());
      const teamSize = metaStrong[0] || null;
      const compensation = metaStrong[1] || null;

      let rowIdx = 0;
      for (const rowMatch of inner.matchAll(/<div class="package-row"[^>]*>([\s\S]*?)(?=<div class="package-row"|<\/div>\s*<\/details>|$)/g)) {
        const row = rowMatch[1];
        const tier = decodeEntities(row.match(/class="tier"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>/)?.[1] || '').trim();
        const pcText = decodeEntities(row.match(/class="money pc"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>/)?.[1] || '').trim();
        const mobileText = decodeEntities(row.match(/class="money mobile"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>/)?.[1] || '').trim();
        const guarantee = decodeEntities(row.match(/class="guarantee"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>/)?.[1] || '').trim();
        const limit = decodeEntities(row.match(/class="limit"[\s\S]*?<span[^>]*>([^<]+)<\/span>/)?.[1] || '').trim();
        if (!tier) continue;
        const category = /体验/.test(tier) ? 'experience' : 'escort';
        const guaranteeWan = parseGuaranteeWan(guarantee);
        const devices = [
          ['端游', pcText, 'pc'],
          ['手游', mobileText, 'mobile'],
        ];
        for (const [device, moneyText, devCode] of devices) {
          const numMatch = moneyText.match(/([0-9]+(?:\.[0-9]+)?)/);
          if (!numMatch) continue;
          const isFrom = /起/.test(moneyText);
          const offer = makeOffer({
            id: `${source.id}-g${groupIdx}-r${rowIdx}-${devCode}`,
            club: source.club,
            title: `${modeTitle} · ${tier}`,
            category,
            region,
            device,
            difficulty,
            map,
            price: numMatch[1],
            price_note: isFrom ? '起（人工确认）' : null,
            billing_unit: 'order',
            guarantee_wan: guaranteeWan,
            guarantee_label: guarantee || null,
            team_size: teamSize,
            compensation,
            limit: limit && limit !== '不限' ? limit : null,
            rules_summary: rulesSummary,
            source_url: source.url,
            source_label: source.label,
            source_kind: 'direct_page',
            published_at: publishedAt,
            fetched_at: fetchedAt,
          });
          if (offer) offers.push(offer);
        }
        rowIdx++;
      }
      groupIdx++;
    }
  }

  // Parse hourly companion rates
  const compList = raw.match(/<div class="companion-list"[^>]*>([\s\S]*?)<\/div>\s*<\/section>/);
  if (compList) {
    let idx = 0;
    for (const art of compList[1].matchAll(/<article[^>]*>([\s\S]*?)<\/article>/g)) {
      const h = art[1];
      const name = decodeEntities(h.match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1] || '').trim();
      const desc = decodeEntities(h.match(/<p[^>]*>([^<]+)<\/p>/)?.[1] || '').trim();
      const strongText = stripTags(h.match(/<strong[^>]*>([\s\S]*?)<\/strong>/)?.[1] || '');
      const nums = [...strongText.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])).filter((n) => n > 0);
      if (!name || !nums.length) continue;
      const offer = makeOffer({
        id: `${source.id}-c${idx}`,
        club: source.club,
        title: name,
        category: 'companion',
        region: '国服',
        device: '未注明',
        difficulty: '不限',
        price: nums[0],
        price_max: nums.length > 1 ? nums[1] : null,
        price_note: '国际服约×1.3',
        billing_unit: 'hour',
        rules_summary: desc || '按时长计费',
        source_url: source.url,
        source_label: source.label,
        source_kind: 'direct_page',
        published_at: publishedAt,
        fetched_at: fetchedAt,
      });
      if (offer) offers.push(offer);
      idx++;
    }
  }

  return offers;
}

export function parseShiyuan17173(html, source, fetchedAt) {
  const offers = [];
  const text = stripTags(html);
  const dateMatch = text.match(/(20\d{2}-\d{2}-\d{2})\s+\d{2}:\d{2}:\d{2}/);
  const publishedAt = dateMatch ? dateMatch[1] : null;
  const compensation = /机密加20W保底.*绝密加60W保底/.test(text)
    ? '机密+20W / 绝密+60W / 监狱+80W'
    : '炸单按地图补保底';
  const rulesSummary = '人工实战考核 · 追缴原价赔偿 · 偷吃整单退款 · 支持录屏回放';

  const lines = text.split('\n');
  let idx = 0;
  for (const line of lines) {
    // Pattern: "· 机密体验单：29.9元 / 39.9元，保底288W"
    const dual = line.match(
      /(机密体验单|绝密体验单|双护机密|双护绝密|机密护航|绝密护航)\s*[:：]\s*(\d+(?:\.\d+)?)\s*元\s*\/\s*(\d+(?:\.\d+)?)\s*元[^0-9]*(?:保底|保)\s*(\d+(?:\.\d+)?\s*[wW万亿]\+?)/
    );
    if (dual) {
      const [, name, mobilePrice, pcPrice, guarantee] = dual;
      const category = /体验/.test(name) ? 'experience' : 'escort';
      const difficulty = /绝密/.test(name) ? '绝密' : /机密/.test(name) ? '机密' : '未注明';
      const teamSize = /双护/.test(name) ? '双护' : null;
      const comp = difficulty === '绝密' ? '+60W保底/把' : difficulty === '机密' ? '+20W保底/把' : compensation;
      for (const [device, price, code] of [
        ['手游', mobilePrice, 'mobile'],
        ['端游', pcPrice, 'pc'],
      ]) {
        const offer = makeOffer({
          id: `${source.id}-${idx}-${code}`,
          club: source.club,
          title: name,
          category,
          region: '国服',
          device,
          difficulty,
          price,
          billing_unit: 'order',
          guarantee_label: guarantee,
          team_size: teamSize,
          compensation: comp,
          rules_summary: rulesSummary,
          source_url: source.url,
          source_label: source.label,
          source_kind: 'direct_page',
          published_at: publishedAt,
          fetched_at: fetchedAt,
        });
        if (offer) offers.push(offer);
      }
      idx++;
      continue;
    }

    // Pattern: "· 跑刀单：40元保1000W，手游端游同价"
    const single = line.match(
      /(跑刀单|体验单|护航单|爽吃单)\s*[:：]\s*(\d+(?:\.\d+)?)\s*元\s*(?:保底|保)\s*(\d+(?:\.\d+)?\s*[wW万亿]\+?)/
    );
    if (single) {
      const [, name, price, guarantee] = single;
      const device = /手游端游同价|端手同价/.test(line) ? '端游/手游' : '未注明';
      const category = /跑刀/.test(name) ? 'runner' : /体验/.test(name) ? 'experience' : 'escort';
      const offer = makeOffer({
        id: `${source.id}-${idx}-all`,
        club: source.club,
        title: name,
        category,
        region: '国服',
        device,
        difficulty: /绝密/.test(name) ? '绝密' : /机密/.test(name) ? '机密' : '未注明',
        price,
        billing_unit: 'order',
        guarantee_label: guarantee,
        compensation,
        rules_summary: rulesSummary,
        source_url: source.url,
        source_label: source.label,
        source_kind: 'direct_page',
        published_at: publishedAt,
        fetched_at: fetchedAt,
      });
      if (offer) offers.push(offer);
      idx++;
    }
  }
  return offers;
}

function extractClubName(text, fallback = null) {
  const clean = redactContacts(String(text || '').replace(/#[^#\s]+#/g, ' '));
  const patterns = [
    /这里\s*([A-Za-z0-9\u4e00-\u9fa5]{2,12}(?:俱乐部|电竞|club|Club|CLUB|互娱))/,
    /([A-Za-z0-9\u4e00-\u9fa5]{2,12}(?:俱乐部|电竞|club|Club|CLUB|互娱))/,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (!m) continue;
    const cleaned = m[1]
      .replace(/^(?:你好|宝宝|这里|首选|推荐|关于|评测|揭秘|盘点|专业|靠谱|正规)+/g, '')
      .trim();
    if (
      cleaned.length >= 3 &&
      !/(?:三角洲|行动|陪玩|护航|推荐|价格表|怎么选|宝宝|哪个好|纯绿|正规|靠谱|避坑|行业|市场)/.test(
        cleaned,
      ) &&
      !/^(?:俱乐部|电竞|club|互娱)$/i.test(cleaned)
    ) {
      return cleaned;
    }
  }
  return fallback;
}

function extractCompNote(text) {
  const m = String(text || '').match(/(?:双倒算?炸单|炸单)\s*(?:补|加)\s*(\d+\s*[wW万](?:保底)?(?:\/把)?)/);
  if (m) return `炸单+${m[1].replace(/w/i, 'W')}`;
  return null;
}

export function extractOffersFromText(text, meta) {
  const clean = redactContacts(String(text || '').replace(/#[^#\s]+#/g, ' '));
  const club = meta.club || extractClubName(clean);
  if (!club) return [];
  const offers = [];
  const seen = new Set();
  const compensation = extractCompNote(clean);
  const rulesSummary = meta.rules_summary || null;

  const pushUnique = (fields) => {
    const key = `${fields.billing_unit}|${fields.price}|${fields.guarantee_label || ''}|${fields.difficulty || ''}|${fields.category}`;
    if (seen.has(key)) return;
    seen.add(key);
    const offer = makeOffer({
      ...fields,
      id: `${meta.idPrefix}-${offers.length}`,
      club,
      source_url: meta.source_url,
      source_label: meta.source_label,
      source_kind: meta.source_kind,
      published_at: meta.published_at || null,
      fetched_at: meta.fetched_at,
      compensation: fields.compensation || compensation,
      rules_summary: fields.rules_summary || rulesSummary,
    });
    if (offer) offers.push(offer);
  };

  // 1) Labeled package + guarantee: e.g. "新人首单58保688w", "体验单68R保400W-1000万", "护航单98保1088w"
  for (const m of clean.matchAll(
    /(新人首单|首单|体验单|护航单|跑刀单|爽吃单|猛攻单|机密单|绝密单|单人单|双护单)?\s*(\d{2,4}(?:\.\d+)?)\s*(?:[rR元块¥￥]|\/单)?(?:\s*\/\s*单)?\s*(?:保底|保)\s*(\d+(?:\.\d+)?\s*(?:[wW万]\s*[-–~至]\s*)?\d*(?:\.\d+)?\s*[wW万亿]\+?)/g
  )) {
    const rawLabel = (m[1] || '').trim();
    const price = Number(m[2]);
    if (price < 15 || price > 10000) continue;
    const rawGuarantee = m[3].replace(/\s+/g, '').replace(/w/gi, 'W');
    const guaranteeLabel = rawGuarantee.replace(/万/g, 'W');
    const before = clean.slice(Math.max(0, m.index - 6), m.index);
    const afterRaw = clean.slice(m.index + m[0].length, m.index + m[0].length + 18);
    // Stop trailing context at the start of the next price or newline so neighboring offers never bleed in.
    const after = afterRaw.split(/(?:\n|\s+\d{2,4}\s*[rR元块¥￥/]|新人首单|体验单|护航单|跑刀单|爽吃单)/)[0];
    // Avoid double-matching "炸单补60w"
    if (/炸单|补单/.test(before)) continue;
    const title = rawLabel || (/(?:爽吃)/.test(before) ? '爽吃单' : '护航保底单');
    const category = /跑刀/.test(title)
      ? 'runner'
      : /体验|首单/.test(title)
        ? 'experience'
        : 'escort';
    const local = `${title} ${after}`;
    const difficulty = /绝密/.test(local) ? '绝密' : /机密/.test(local) ? '机密' : '未注明';
    const limit = /仅限一单|限1次|新客|首单/.test(local) ? '限新客/首单' : null;
    pushUnique({
      title,
      category,
      region: /国际服/.test(clean) && !/国服/.test(clean) ? '国际服' : '国服',
      device: /手游/.test(local) && !/端游/.test(local) ? '手游' : /端游/.test(local) && !/手游/.test(local) ? '端游' : '未注明',
      difficulty,
      price,
      billing_unit: 'order',
      guarantee_label: guaranteeLabel,
      limit,
    });
  }

  // 2) Hourly companion rate: e.g. "机密个人单 68/h/人（无保底）", "绝密个人单 88/h/人", "100元/小时"
  for (const m of clean.matchAll(
    /((?:机密|绝密|娱乐|技术|大神|魔王)?(?:个人单|陪玩|单人陪玩|女陪玩|男陪玩)?)\s*(\d{2,3}(?:\.\d+)?)\s*(?:[rR元块]?)\s*\/\s*(?:h|H|小时)(?:\s*\/\s*人)?/g
  )) {
    const label = (m[1] || '').trim() || '时长陪玩';
    const price = Number(m[2]);
    if (price < 10 || price > 1000) continue;
    const afterRaw = clean.slice(m.index + m[0].length, m.index + m[0].length + 14);
    const after = afterRaw.split(/(?:\n|机密|绝密|\d{2,4}\s*\/)/)[0];
    const difficulty = /绝密/.test(label) ? '绝密' : /机密/.test(label) ? '机密' : '不限';
    const teamSize = /\/人|个人/.test(m[0] + label) ? '单人' : null;
    const noGuarantee = /无保底/.test(after) ? '无保底' : null;
    pushUnique({
      title: label,
      category: 'companion',
      region: /国际服/.test(clean) && !/国服/.test(clean) ? '国际服' : '国服',
      device: '未注明',
      difficulty,
      price,
      billing_unit: 'hour',
      team_size: teamSize,
      price_note: noGuarantee,
    });
  }

  return offers;
}

export function parseSinaClubPost(html, source, fetchedAt) {
  const raw = String(html || '');
  const article = raw.match(/<article[^>]*class="article-content"[^>]*>([\s\S]*?)<\/article>/)?.[1] || '';
  const descMeta = raw.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/)?.[1] || '';
  const rawTextSource = article || descMeta;
  const text = stripTags(rawTextSource);
  const contacts = extractPublicContacts(rawTextSource || raw, source.url);
  const dateMatch = raw.match(/(20\d{2}-\d{2}-\d{2})\s+\d{2}:\d{2}/);
  const publishedAt = dateMatch ? dateMatch[1] : null;
  const locMatch = text.match(/发布于\s*([\u4e00-\u9fa5A-Za-z]+)/);
  const rulesSummary = locMatch ? `发布于${locMatch[1]} · 价格以俱乐部最新公示为准` : '公开动态摘录 · 价格以最新公示为准';
  const offers = extractOffersFromText(text, {
    idPrefix: source.id,
    club: source.club,
    source_url: source.url,
    source_label: source.label,
    source_kind: 'direct_page',
    published_at: publishedAt,
    fetched_at: fetchedAt,
    rules_summary: rulesSummary,
  });
  return attachContacts(offers, contacts);
}

async function fetchContactPage(contactUrl) {
  if (!contactUrl) return [];
  try {
    const res = await fetch(contactUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: FETCH_HEADERS,
    });
    if (res.status !== 200) return [];
    const html = (await res.text()).slice(0, 250000);
    if (BLOCK_PATTERN.test(html.slice(0, 8000))) return [];
    const found = extractPublicContacts(html, contactUrl);
    if (found.length) return found;
    return [
      {
        type: 'page',
        label: '官网联系页',
        value: '查看官网客服方式',
        url: contactUrl,
        source_url: contactUrl,
      },
    ];
  } catch {
    return [];
  }
}

export function parseTangzhoudjDetail(html, detailUrl, listTitle, source, fetchedAt) {
  const raw = String(html || '');
  const text = stripTags(raw);
  const priceMatch = text.match(/[¥￥]\s*([0-9]+(?:\.[0-9]+)?)\s*\/\s*(小时|次|单|局)/);
  if (!priceMatch) return null;
  const price = Number(priceMatch[1]);
  const unitRaw = priceMatch[2];
  const billingUnit = unitRaw === '小时' ? 'hour' : 'order';
  const title = decodeEntities(
    raw.match(/<h[1-3][^>]*>([^<]+)<\/h[1-3]>/i)?.[1] || listTitle || '',
  )
    .replace(/\s+/g, ' ')
    .trim();
  const displayTitle = listTitle || title || '三角洲服务';
  const orderMatch = text.match(/已点单\s*[:：]?\s*(\d+)/);
  const orderCount = orderMatch ? Number(orderMatch[1]) : null;
  const guaranteeMatch = text.match(/保底\s*(\d+(?:\.\d+)?\s*[wW万亿]\+?)/);
  const guaranteeLabel = guaranteeMatch
    ? guaranteeMatch[1].replace(/\s+/g, '').replace(/w/gi, 'W').replace(/万/g, 'W')
    : null;
  const difficulty = /绝密/.test(displayTitle)
    ? '绝密'
    : /机密/.test(displayTitle)
      ? '机密'
      : '未注明';
  const map = /航天/.test(displayTitle + text.slice(0, 2000))
    ? '航天'
    : /巴克什/.test(displayTitle)
      ? '巴克什'
      : /监狱/.test(displayTitle)
        ? '监狱'
        : null;
  const category =
    billingUnit === 'hour'
      ? 'companion'
      : /体验/.test(displayTitle)
        ? 'experience'
        : /跑刀/.test(displayTitle)
          ? 'runner'
          : 'escort';
  const teamSize = /【单陪】/.test(displayTitle)
    ? '单陪'
    : /【双陪】/.test(displayTitle)
      ? '双陪'
      : /双护/.test(displayTitle)
        ? '双护'
        : null;
  const idMatch = detailUrl.match(/id=(\d+)/);
  const contacts = [
    {
      type: 'page',
      label: '官网扫码下单页',
      value: '支持页面直接扫码下单',
      url: detailUrl,
      source_url: detailUrl,
    },
    ...extractPublicContacts(raw, detailUrl),
  ];
  return makeOffer({
    id: `${source.id}-${idMatch ? idMatch[1] : displayTitle}`,
    club: source.club,
    title: displayTitle,
    category,
    region: '国服',
    device: '未注明',
    difficulty,
    map,
    price,
    billing_unit: billingUnit,
    guarantee_label: guaranteeLabel,
    team_size: teamSize,
    order_count: orderCount,
    rules_summary: '官网商品页含扫码下单及售后条款 · 绝不藏红 · 支持追诉',
    source_url: detailUrl,
    order_url: detailUrl,
    source_label: source.label,
    source_kind: 'direct_page',
    source_role: 'order_page',
    contacts,
    published_at: null,
    fetched_at: fetchedAt,
  });
}

async function fetchTangzhoudjSource(source) {
  const started = Date.now();
  const fetchedAt = new Date().toISOString();
  try {
    const res = await fetch(source.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: FETCH_HEADERS,
    });
    if (res.status !== 200) {
      return {
        offers: [],
        source: {
          id: source.id,
          club: source.club,
          label: source.label,
          url: source.url,
          kind: 'direct_page',
          source_role: 'order_page',
          ok: false,
          http_status: res.status,
          count: 0,
          reason: `HTTP ${res.status}`,
          duration_ms: Date.now() - started,
          fetched_at: fetchedAt,
        },
      };
    }
    const listHtml = (await res.text()).slice(0, 600000);
    if (BLOCK_PATTERN.test(listHtml.slice(0, 8000))) {
      return {
        offers: [],
        source: {
          id: source.id,
          club: source.club,
          label: source.label,
          url: source.url,
          kind: 'direct_page',
          source_role: 'order_page',
          ok: false,
          count: 0,
          reason: '需要验证或登录',
          duration_ms: Date.now() - started,
          fetched_at: fetchedAt,
        },
      };
    }
    const seen = new Set();
    const candidates = [];
    for (const m of listHtml.matchAll(/<a\s+href="(\/ywnr\/detail\?id=\d+)"\s+title="([^"]+)"/g)) {
      const path = m[1];
      const title = decodeEntities(m[2]).trim();
      if (seen.has(path)) continue;
      if (/大富翁|填填乐|俄罗斯|块块归位|服务器/.test(title)) continue;
      seen.add(path);
      candidates.push({ url: `https://www.tangzhoudj.com${path}`, title });
    }
    // Prioritize escort/experience packages + key single/duo companion tiers (cap at 16 detail fetches).
    const escort = candidates.filter((c) => /热门单|监狱|体验单|小非心|专攻|猩红/.test(c.title)).slice(0, 8);
    const companion = candidates.filter((c) => /【(?:单陪|双陪)】/.test(c.title)).slice(0, 8);
    const chosen = [...escort, ...companion].slice(0, 16);
    const details = await Promise.all(
      chosen.map(async (item) => {
        try {
          const dr = await fetch(item.url, {
            redirect: 'follow',
            signal: AbortSignal.timeout(7000),
            headers: FETCH_HEADERS,
          });
          if (dr.status !== 200) return null;
          const dh = (await dr.text()).slice(0, 300000);
          return parseTangzhoudjDetail(dh, item.url, item.title, source, fetchedAt);
        } catch {
          return null;
        }
      }),
    );
    const offers = details.filter(Boolean);
    return {
      offers,
      source: {
        id: source.id,
        club: source.club,
        label: source.label,
        url: source.url,
        kind: 'direct_page',
        source_role: 'order_page',
        ok: offers.length > 0,
        http_status: res.status,
        count: offers.length,
        has_contact: offers.some((o) => o.contacts?.length > 0),
        reason: offers.length ? null : '未解析出有效商品页报价',
        duration_ms: Date.now() - started,
        fetched_at: fetchedAt,
      },
    };
  } catch (err) {
    return {
      offers: [],
      source: {
        id: source.id,
        club: source.club,
        label: source.label,
        url: source.url,
        kind: 'direct_page',
        source_role: 'order_page',
        ok: false,
        count: 0,
        reason: err?.name === 'TimeoutError' ? '抓取超时' : '网络请求失败',
        duration_ms: Date.now() - started,
        fetched_at: fetchedAt,
      },
    };
  }
}

async function fetchDirectSource(source) {
  if (typeof source.custom_fetch === 'function') {
    return source.custom_fetch(source);
  }
  const started = Date.now();
  const fetchedAt = new Date().toISOString();
  try {
    const res = await fetch(source.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
      headers: FETCH_HEADERS,
    });
    if (res.status !== 200) {
      return {
        offers: [],
        source: {
          id: source.id,
          club: source.club,
          label: source.label,
          url: source.url,
          kind: 'direct_page',
          ok: false,
          http_status: res.status,
          count: 0,
          reason: `HTTP ${res.status}`,
          duration_ms: Date.now() - started,
          fetched_at: fetchedAt,
        },
      };
    }
    const html = (await res.text()).slice(0, 600000);
    if (BLOCK_PATTERN.test(html.slice(0, 10000))) {
      return {
        offers: [],
        source: {
          id: source.id,
          club: source.club,
          label: source.label,
          url: source.url,
          kind: 'direct_page',
          ok: false,
          http_status: res.status,
          count: 0,
          reason: '需要验证或登录，已跳过',
          duration_ms: Date.now() - started,
          fetched_at: fetchedAt,
        },
      };
    }
    const parsedOffers = source.parser(html, source, fetchedAt);
    const pageContacts = source.contact_url
      ? await fetchContactPage(source.contact_url)
      : [];
    const offers = attachContacts(parsedOffers, pageContacts).map((o) => ({
      ...o,
      order_url: source.source_role === 'order_page' ? source.contact_url || source.url : o.order_url,
      source_role: deriveSourceRole(o.source_kind, o.contacts, source.source_role),
    }));
    return {
      offers,
      source: {
        id: source.id,
        club: source.club,
        label: source.label,
        url: source.url,
        kind: 'direct_page',
        source_role: offers[0]?.source_role || source.source_role || 'article_ref',
        ok: offers.length > 0,
        http_status: res.status,
        count: offers.length,
        has_contact: offers.some((o) => o.contacts?.length > 0),
        published_at: offers[0]?.published_at || null,
        reason: offers.length ? null : '未解析出有效报价',
        duration_ms: Date.now() - started,
        fetched_at: fetchedAt,
      },
    };
  } catch (err) {
    return {
      offers: [],
      source: {
        id: source.id,
        club: source.club,
        label: source.label,
        url: source.url,
        kind: 'direct_page',
        ok: false,
        count: 0,
        reason: err?.name === 'TimeoutError' ? '抓取超时' : '网络请求失败',
        duration_ms: Date.now() - started,
        fetched_at: fetchedAt,
      },
    };
  }
}

async function discoverViaBrave(env, knownUrls) {
  const started = Date.now();
  const fetchedAt = new Date().toISOString();
  if (!env?.BRAVE_SEARCH_API_KEY) {
    return {
      offers: [],
      sources: [],
      meta: { enabled: false, reason: 'missing_brave_key', requests: 0 },
    };
  }
  const query = '三角洲行动 陪玩 俱乐部 价格表 保底';
  try {
    const u = new URL('https://api.search.brave.com/res/v1/web/search');
    u.searchParams.set('q', query);
    u.searchParams.set('count', '20');
    u.searchParams.set('text_decorations', 'false');
    const r = await fetch(u, {
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': env.BRAVE_SEARCH_API_KEY,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      return {
        offers: [],
        sources: [
          {
            id: 'brave-discovery',
            club: '全网发现',
            label: 'Brave 搜索发现',
            url: 'https://search.brave.com/',
            kind: 'search_snippet',
            ok: false,
            http_status: r.status,
            count: 0,
            reason: `搜索服务 HTTP ${r.status}`,
            duration_ms: Date.now() - started,
            fetched_at: fetchedAt,
          },
        ],
        meta: { enabled: true, requests: 1, http_status: r.status },
      };
    }
    const data = await r.json();
    const results = Array.isArray(data?.web?.results) ? data.web.results : [];
    const offers = [];
    const extraSinaUrls = [];
    const sources = [];

    for (let i = 0; i < results.length; i++) {
      const hit = results[i];
      const urlStr = String(hit?.url || '');
      if (!urlStr.startsWith('https://') || knownUrls.has(urlStr)) continue;
      const title = String(hit?.title || '');
      const desc = String(hit?.description || '');
      const combined = `${title}\n${desc}`;
      if (!/三角洲/.test(combined)) continue;

      let parsedUrl;
      try {
        parsedUrl = new URL(urlStr);
      } catch {
        continue;
      }
      if (
        (parsedUrl.hostname === 'www.sina.cn' || parsedUrl.hostname === 'sina.cn') &&
        parsedUrl.pathname.startsWith('/news/detail/') &&
        extraSinaUrls.length < 3
      ) {
        extraSinaUrls.push({ url: urlStr, title, idx: i });
        knownUrls.add(urlStr);
        continue;
      }

      const club = extractClubName(combined);
      if (!club) continue;
      const extracted = attachContacts(
        extractOffersFromText(combined, {
          idPrefix: `brave-${i}`,
          club,
          source_url: urlStr,
          source_label: `搜索摘录 · ${parsedUrl.hostname.replace(/^www\./, '')}`,
          source_kind: 'search_snippet',
          published_at: hit?.page_age ? String(hit.page_age).slice(0, 10) : null,
          fetched_at: fetchedAt,
          rules_summary: '来自公开搜索摘要，具体规则以俱乐部原页为准',
        }),
        extractPublicContacts(combined, urlStr),
      );
      if (extracted.length) {
        knownUrls.add(urlStr);
        offers.push(...extracted);
        sources.push({
          id: `brave-${i}`,
          club,
          label: parsedUrl.hostname.replace(/^www\./, ''),
          url: urlStr,
          kind: 'search_snippet',
          ok: true,
          count: extracted.length,
          published_at: extracted[0]?.published_at || null,
          duration_ms: Date.now() - started,
          fetched_at: fetchedAt,
        });
      }
    }

    // Fetch up to 3 newly discovered public Sina club price posts for fuller text & exact dates
    if (extraSinaUrls.length) {
      const fetchedExtras = await Promise.all(
        extraSinaUrls.map((item) =>
          fetchDirectSource({
            id: `sina-auto-${item.idx}`,
            club: extractClubName(item.title) || null,
            label: '新浪公开动态（自动发现）',
            url: item.url,
            parser: (html, src, ts) => {
              const out = parseSinaClubPost(html, src, ts);
              return out;
            },
          })
        )
      );
      for (const res of fetchedExtras) {
        if (res.offers.length) {
          res.source.club = res.offers[0].club;
          offers.push(...res.offers);
        }
        if (res.source.club || res.source.ok) sources.push(res.source);
      }
    }

    return {
      offers,
      sources,
      meta: {
        enabled: true,
        requests: 1,
        raw_results: results.length,
        discovered_count: offers.length,
        duration_ms: Date.now() - started,
      },
    };
  } catch (err) {
    return {
      offers: [],
      sources: [],
      meta: {
        enabled: true,
        requests: 1,
        error: err?.name === 'TimeoutError' ? 'timeout' : 'network_error',
      },
    };
  }
}

function dedupeOffers(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = [
      item.club.toLowerCase(),
      item.category,
      item.region,
      item.device,
      item.billing_unit,
      item.price,
      item.guarantee_wan || item.guarantee_label || '',
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export async function collectDeltaClubs(env, options = {}) {
  const wantDiscover = options.discover !== false;
  const forceRefresh = options.refresh === true;
  const cacheUrl = `https://gamepilot-cache.internal/api/clubs?v=5&discover=${wantDiscover ? '1' : '0'}`;
  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;

  if (cache && !forceRefresh) {
    try {
      const hit = await cache.match(cacheUrl);
      if (hit) {
        const cachedData = await hit.json();
        return { ...cachedData, cached: true };
      }
    } catch {
      // Ignore cache read failures and continue with live fetch.
    }
  }

  const started = Date.now();
  const directResults = await Promise.all(DIRECT_SOURCES.map(fetchDirectSource));
  const knownUrls = new Set(DIRECT_SOURCES.map((s) => s.url));
  let offers = directResults.flatMap((r) => r.offers);
  const sources = directResults.map((r) => r.source);

  let discovery = { enabled: false, requests: 0 };
  if (wantDiscover) {
    const brave = await discoverViaBrave(env, knownUrls);
    offers = offers.concat(brave.offers);
    sources.push(...brave.sources);
    discovery = brave.meta;
  }

  offers = dedupeOffers(offers);
  const { ensureClubSnapshots, hasD1 } = await import('./db.js');
  const dbConfigured = hasD1(env);
  let snapshot = { saved: false, reason: 'db_not_configured', inserted_history: 0 };
  if (dbConfigured && offers.length > 0) {
    snapshot = await ensureClubSnapshots(env, offers);
    if (snapshot.saved && Array.isArray(snapshot.offers)) {
      offers = snapshot.offers;
    }
  }
  const clubs = [...new Set(offers.map((x) => x.club))];
  const payload = {
    game: '三角洲行动',
    fetched_at: new Date().toISOString(),
    elapsed_ms: Date.now() - started,
    cached: false,
    db_configured: dbConfigured,
    storage_mode: snapshot.saved ? 'd1' : 'edge_cache',
    history_updated: snapshot.inserted_history || 0,
    club_count: clubs.length,
    offer_count: offers.length,
    clubs,
    offers,
    sources,
    discovery,
    note: '报价自动采集自公开俱乐部网页、行业媒体及社交动态，非实时接单库存；下单前请核对考核、赔付及退款规则。',
  };

  if (cache && offers.length > 0) {
    try {
      const cacheRes = new Response(JSON.stringify(payload), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=1800',
        },
      });
      await cache.put(cacheUrl, cacheRes);
    } catch {
      // Ignore cache write errors.
    }
  }

  return payload;
}
