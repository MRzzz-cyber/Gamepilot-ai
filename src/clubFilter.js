export const CATEGORIES = [
  ["escort", "护航保底"],
  ["experience", "体验单"],
  ["runner", "跑刀单"],
  ["companion", "时长陪玩"],
  ["all", "全部"],
];

export const CAT_LABELS = {
  escort: "护航保底",
  experience: "体验单",
  runner: "跑刀单",
  companion: "时长陪玩",
};

export const PRICE_BANDS = [
  ["all", "不限价格", 0, Infinity],
  ["under100", "¥100内", 0, 100],
  ["100to300", "¥100–300", 100, 300],
  ["300to800", "¥300–800", 300, 800],
  ["over800", "¥800+", 800, Infinity],
];

export function matchPriceBand(price, bandKey) {
  const n = Number(price);
  if (!Number.isFinite(n)) return false;
  if (bandKey === "under100") return n <= 100;
  if (bandKey === "100to300") return n > 100 && n <= 300;
  if (bandKey === "300to800") return n > 300 && n <= 800;
  if (bandKey === "over800") return n > 800;
  return true;
}

export function isActionableOffer(item) {
  return (
    item?.source_role === "order_page" ||
    item?.source_role === "direct_contact" ||
    (Array.isArray(item?.contacts) && item.contacts.length > 0)
  );
}

export function filterClubOffers(offers, filters = {}) {
  const {
    category = "escort",
    region = "all",
    device = "all",
    difficulty = "all",
    priceBand = "all",
    keyword = "",
    onlyActionable = false,
  } = filters;
  const q = String(keyword || "").trim().toLowerCase();
  return (offers || []).filter((item) => {
    if (onlyActionable && !isActionableOffer(item)) return false;
    if (category !== "all" && item.category !== category) return false;
    if (region !== "all" && item.region !== region) return false;
    if (device !== "all" && item.device !== device && item.device !== "端游/手游") {
      return false;
    }
    if (difficulty !== "all" && item.difficulty !== difficulty) return false;
    if (priceBand !== "all" && !matchPriceBand(item.price, priceBand)) return false;
    if (q) {
      const hay = [
        item.club,
        item.title,
        item.region,
        item.device,
        item.difficulty,
        item.guarantee_label,
        item.compensation,
        item.rules_summary,
        item.source_label,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortClubOffers(offers, sort = "price_asc") {
  const out = [...offers];
  out.sort((a, b) => {
    if (sort === "price_desc") return b.price - a.price || (b.guarantee_wan || 0) - (a.guarantee_wan || 0);
    if (sort === "guarantee_desc")
      return (b.guarantee_wan || -1) - (a.guarantee_wan || -1) || a.price - b.price;
    if (sort === "newest")
      return String(b.published_at || "").localeCompare(String(a.published_at || "")) || a.price - b.price;
    if (sort === "cost") {
      const aHas = a.cost_per_1000w != null;
      const bHas = b.cost_per_1000w != null;
      if (aHas && bHas) return a.cost_per_1000w - b.cost_per_1000w || a.price - b.price;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return a.price - b.price;
    }
    // Default: strict low-to-high price order so ¥40 never sits next to ¥1,688
    return a.price - b.price || (a.guarantee_wan || 0) - (b.guarantee_wan || 0);
  });
  return out;
}

export function groupOffersByCategory(offers, sort = "price_asc") {
  const order = ["escort", "experience", "runner", "companion"];
  return order
    .map((key) => {
      const items = sortClubOffers(
        offers.filter((x) => x.category === key),
        key === "companion" && (sort === "cost" || sort === "guarantee_desc")
          ? "price_asc"
          : sort,
      );
      if (!items.length) return null;
      const prices = items.map((x) => x.price);
      return {
        key,
        label: CAT_LABELS[key] || key,
        items,
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
      };
    })
    .filter(Boolean);
}
