import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { hourly } from "./pricing";

const CATEGORIES = [
  ["all", "全部"],
  ["escort", "护航保底"],
  ["experience", "体验单"],
  ["runner", "跑刀单"],
  ["companion", "时长陪玩"],
];

const CAT_LABELS = {
  escort: "护航保底",
  experience: "体验单",
  runner: "跑刀单",
  companion: "时长陪玩",
};

const blank = () => ({ amount: "", unit: "hour", count: "", name: "" });

function fmtPrice(item) {
  const base = "¥" + Number(item.price).toLocaleString("zh-CN");
  const range =
    item.price_max != null
      ? `–¥${Number(item.price_max).toLocaleString("zh-CN")}`
      : "";
  const unit = item.billing_unit === "hour" ? "/h" : "";
  const from = item.price_note?.startsWith("起") ? "起" : "";
  return base + range + from + unit;
}

function fmtPer1000w(value) {
  return value == null ? "—" : `¥${Number(value).toFixed(1)}/千万`;
}

function fmtShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ClubCompare({ items, close }) {
  const allHourly = items.every((x) => x.billing_unit === "hour");
  const allGuaranteed = items.every((x) => x.cost_per_1000w != null);
  const summary = allGuaranteed
    ? (() => {
        const vals = items.map((x) => x.cost_per_1000w);
        const low = Math.min(...vals);
        const high = Math.max(...vals);
        const idx = vals.indexOf(low);
        return high - low < 0.05
          ? "折合每千万保底成本基本一致。"
          : `按最低保底折算，${items[idx].club}（${items[idx].title}）单价最低，比最高者每千万少 ¥${(high - low).toFixed(1)}。注意核对限购、地图、设备及炸单规则。`;
      })()
    : allHourly
      ? (() => {
          const vals = items.map((x) => x.price);
          const low = Math.min(...vals);
          const high = Math.max(...vals);
          const idx = vals.indexOf(low);
          return high - low < 0.05
            ? "起步时价相同，请核对档位与服务内容。"
            : `${items[idx].club}（${items[idx].title}）起步时价最低，比最高者每小时少 ¥${(high - low).toFixed(1)}。`;
        })()
      : "不同计费方式（按保底单 vs 按小时）不能直接比较单价，请结合目标与预算判断。";

  const rows = [
    ["俱乐部", (x) => x.club],
    ["服务项目", (x) => x.title],
    ["公开报价", (x) => fmtPrice(x)],
    ["计费/保底", (x) => (x.billing_unit === "hour" ? "按小时" : x.guarantee_label ? `保 ${x.guarantee_label}` : "按单")],
    ["折合/千万保底", (x) => fmtPer1000w(x.cost_per_1000w)],
    ["区服/设备", (x) => `${x.region} · ${x.device}`],
    ["难度/配置", (x) => [x.difficulty !== "未注明" ? x.difficulty : null, x.team_size].filter(Boolean).join(" · ") || "未注明"],
    ["炸单补偿", (x) => x.compensation || "未注明"],
    ["限购说明", (x) => x.limit || "不限/未注明"],
    ["规则要点", (x) => x.rules_summary || "以原页为准"],
    ["发布日期", (x) => x.published_at || "未注明"],
    [
      "来源",
      (x) => (
        <a target="_blank" rel="noreferrer" href={x.source_url}>
          原页 ↗
        </a>
      ),
    ],
  ];

  return (
    <section className="compare">
      <button type="button" onClick={close}>
        <ArrowLeft size={16} />
        返回俱乐部报价
      </button>
      <h2>对比 {items.length} 条俱乐部报价</h2>
      <p>{summary}</p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>项目</th>
              {items.map((x, i) => (
                <th key={x.id}>方案 {"ABC"[i]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, getter]) => (
              <tr key={label} className={label === "公开报价" ? "priceRow" : undefined}>
                <th>{label}</th>
                {items.map((x) => (
                  <td key={x.id}>{getter(x)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ManualCalculator() {
  const [rows, setRows] = useState(() => [blank(), blank()]);
  const [minutes, setMinutes] = useState("30");
  const rates = rows.map((row) => hourly(row, minutes));
  const ready = rates.every((n) => n !== null);
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  const winner = rates.indexOf(low);
  const name = (i) => rows[i].name.trim() || `俱乐部 ${"ABC"[i]}`;
  return (
    <details className="manualCalc">
      <summary>
        <span>
          <Calculator size={16} /> 手动换算群聊/私下报价（按小时·按局·套餐）
        </span>
        <ChevronDown size={16} />
      </summary>
      <div className="manualBody">
        <p>
          拿到未公开的私聊报价时，填入这里统一折算每小时费用。数据仅在当前浏览器使用。
        </p>
        {rows.some((r) => r.unit === "round") && (
          <label>
            预计每局时长（分钟）
            <input
              type="number"
              min="1"
              max="1440"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
        )}
        {rows.map((row, i) => {
          const bind = (k) => ({
            value: row[k],
            onChange: (e) =>
              setRows(
                rows.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)),
              ),
          });
          return (
            <fieldset key={i}>
              <div className="line">
                <input
                  className="name"
                  aria-label={`俱乐部 ${i + 1} 名称`}
                  placeholder={`俱乐部 ${"ABC"[i]}`}
                  maxLength={24}
                  {...bind("name")}
                />
                {rows.length > 2 && (
                  <button
                    type="button"
                    aria-label="移除此报价"
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              <div className="line">
                <input
                  type="number"
                  inputMode="decimal"
                  aria-label={`报价 ${i + 1}`}
                  placeholder="总报价 ¥"
                  {...bind("amount")}
                />
                <select aria-label={`计费方式 ${i + 1}`} {...bind("unit")}>
                  <option value="hour">每小时</option>
                  <option value="round">每局</option>
                  <option value="pack">时长套餐</option>
                </select>
              </div>
              {row.unit === "pack" && (
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="套餐总时长（小时）"
                  {...bind("count")}
                />
              )}
              <output>
                {rates[i] === null
                  ? "待填写有效报价"
                  : `约 ¥${rates[i].toFixed(2)} / 小时`}
              </output>
            </fieldset>
          );
        })}
        {rows.length < 3 && (
          <button
            type="button"
            className="more"
            onClick={() => setRows([...rows, blank()])}
          >
            <Plus size={17} />
            添加第三家
          </button>
        )}
        {ready && (
          <strong className="notice" aria-live="polite">
            {(high - low).toFixed(2) === "0.00"
              ? "折算后时价相同"
              : `${name(winner)} 折算时价最低，比最高报价每小时少 ¥${(high - low).toFixed(2)}`}
          </strong>
        )}
      </div>
    </details>
  );
}

export default function Club({ active = true }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("all");
  const [region, setRegion] = useState("all");
  const [device, setDevice] = useState("all");
  const [sort, setSort] = useState("cost");
  const [keyword, setKeyword] = useState("");
  const [limitCount, setLimitCount] = useState(12);
  const [selected, setSelected] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const loadedRef = useRef(false);
  const posRef = useRef(0);

  async function loadClubs(refresh = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const qs = new URLSearchParams({ discover: "1" });
      if (refresh) qs.set("refresh", "1");
      const res = await fetch(`/api/clubs?${qs.toString()}`, {
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      if (!json.offers?.length) {
        setError("暂未采集到有效俱乐部报价，请稍后点击重新采集。");
      }
    } catch {
      setError("暂时无法连接采集接口，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (active && !loadedRef.current) {
      loadedRef.current = true;
      loadClubs(false);
    }
  }, [active]);

  const offers = data?.offers || [];
  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const list = offers.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (region !== "all" && item.region !== region) return false;
      if (device !== "all") {
        if (item.device !== device && item.device !== "端游/手游") return false;
      }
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

    const out = [...list];
    out.sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      if (sort === "guarantee_desc")
        return (b.guarantee_wan || -1) - (a.guarantee_wan || -1) || a.price - b.price;
      if (sort === "newest")
        return String(b.published_at || "").localeCompare(String(a.published_at || ""));
      // Default: lowest cost per 1000W guarantee first, then hourly/other by price
      const aHas = a.cost_per_1000w != null;
      const bHas = b.cost_per_1000w != null;
      if (aHas && bHas) return a.cost_per_1000w - b.cost_per_1000w;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return a.price - b.price;
    });
    return out;
  }, [offers, category, region, device, sort, keyword]);

  const chosen = selected
    .map((id) => offers.find((x) => x.id === id))
    .filter(Boolean);

  function switchCompare(open) {
    if (open) posRef.current = window.scrollY;
    setCompareOpen(open);
    requestAnimationFrame(() => window.scrollTo(0, open ? 0 : posRef.current));
  }

  if (compareOpen) {
    return <ClubCompare items={chosen} close={() => switchCompare(false)} />;
  }

  const okSources = (data?.sources || []).filter((s) => s.ok).length;

  return (
    <section className="clubBoard">
      <div className="clubHead">
        <div className="clubTitleRow">
          <h2>全网俱乐部报价</h2>
          <button
            type="button"
            className="refreshBtn"
            disabled={busy}
            onClick={() => loadClubs(true)}
          >
            <RefreshCw size={14} className={busy ? "spin" : ""} />
            {busy ? "采集中" : "重新采集"}
          </button>
        </div>
        <p aria-live="polite">
          {busy && !data
            ? "正在自动采集公开俱乐部与搜索报价…"
            : data
              ? `已采集 ${data.club_count} 家俱乐部 · ${data.offer_count} 条报价 · ${okSources} 个有效来源${data.cached ? "（缓存）" : ""} · ${fmtShortDate(data.fetched_at)}`
              : "自动抓取公开网页、媒体报道与动态中的俱乐部价目表"}
        </p>
      </div>

      {data?.sources?.length > 0 && (
        <details className="srcAudit">
          <summary>
            <span>
              <Globe size={15} /> 查看采集来源（{data.sources.length} 个站点/结果）
            </span>
            <ChevronDown size={15} />
          </summary>
          <div className="srcList">
            {data.sources.map((s) => (
              <div key={s.id} className={s.ok ? "srcRow ok" : "srcRow fail"}>
                <div>
                  <strong>{s.club}</strong>
                  <span>
                    {s.label}
                    {s.published_at ? ` · ${s.published_at}` : ""}
                  </span>
                </div>
                <div className="srcMeta">
                  <span>{s.ok ? `${s.count} 条` : s.reason || "失败"}</span>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    原页 ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="risk">
        <ShieldAlert size={18} />
        <span>
          护航/陪玩属于第三方服务，存在账号与售后风险；报价自动采集自公开页面，非实时接单库存。下单前确认考核、赔付及退款规则，勿提供账号密码。
        </span>
      </div>

      {error && (
        <p role="alert" className="clubAlert">
          {error}
        </p>
      )}

      {busy && !data && (
        <div className="clubSkeleton" aria-hidden="true">
          <div />
          <div />
          <div />
        </div>
      )}

      {offers.length > 0 && (
        <>
          <div className="catChips" role="tablist" aria-label="服务类型">
            {CATEGORIES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                onClick={() => {
                  setCategory(key);
                  setLimitCount(12);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="clubControls">
            <select
              aria-label="区服筛选"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setLimitCount(12);
              }}
            >
              <option value="all">全部区服</option>
              <option value="国服">国服</option>
              <option value="国际服">国际服</option>
            </select>
            <select
              aria-label="设备筛选"
              value={device}
              onChange={(e) => {
                setDevice(e.target.value);
                setLimitCount(12);
              }}
            >
              <option value="all">全部设备</option>
              <option value="手游">手游</option>
              <option value="端游">端游</option>
            </select>
            <select
              aria-label="排序方式"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="cost">千万保底成本↑</option>
              <option value="price_asc">价格从低到高</option>
              <option value="price_desc">价格从高到低</option>
              <option value="guarantee_desc">保底从高到低</option>
              <option value="newest">最新发布优先</option>
            </select>
          </div>

          <input
            type="search"
            aria-label="搜索俱乐部或服务"
            placeholder="搜俱乐部、地图或项目，如 十元、卓趣、航天、双护"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setLimitCount(12);
            }}
          />

          <p className="resultMeta" aria-live="polite">
            匹配 {filtered.length} 条报价 · 当前显示{" "}
            {Math.min(filtered.length, limitCount)} 条 · 可选 2–3 条对比
          </p>

          <div className="grid">
            {filtered.slice(0, limitCount).map((item) => {
              const activePick = selected.includes(item.id);
              const pickIdx = selected.indexOf(item.id);
              return (
                <article key={item.id} className="clubCard">
                  <div className="line">
                    <strong>{fmtPrice(item)}</strong>
                    <span
                      className={
                        item.cost_per_1000w != null
                          ? "unitBadge mint"
                          : "unitBadge"
                      }
                    >
                      {item.cost_per_1000w != null
                        ? `≈ ${fmtPer1000w(item.cost_per_1000w)}`
                        : item.price_note ||
                          (item.billing_unit === "hour"
                            ? "按时长计费"
                            : CAT_LABELS[item.category] || "公开报价")}
                    </span>
                  </div>

                  <div className="clubMeta">
                    <span className="clubName">{item.club}</span>
                    {item.source_kind === "search_snippet" && (
                      <span className="tag dim">搜索摘要</span>
                    )}
                    <span className="tag">{item.region}</span>
                    {item.device !== "未注明" && (
                      <span className="tag">{item.device}</span>
                    )}
                    {item.difficulty !== "未注明" &&
                      item.difficulty !== "不限" && (
                        <span className="tag">{item.difficulty}</span>
                      )}
                  </div>

                  <h3>{item.title}</h3>

                  <div className="clubFacts">
                    {item.guarantee_label && (
                      <span className="fact strong">保 {item.guarantee_label}</span>
                    )}
                    {item.team_size && <span className="fact">{item.team_size}</span>}
                    {item.compensation && (
                      <span className="fact">{item.compensation}</span>
                    )}
                    {item.limit && <span className="fact warn">{item.limit}</span>}
                  </div>

                  {item.rules_summary && (
                    <p className="rulesNote">{item.rules_summary}</p>
                  )}

                  <footer>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      title={item.source_label}
                    >
                      {item.source_kind === "search_snippet"
                        ? "搜索来源"
                        : item.published_at || "公开来源"}
                      <ArrowUpRight size={15} />
                    </a>
                    <button
                      type="button"
                      disabled={!activePick && selected.length >= 3}
                      aria-pressed={activePick}
                      onClick={() =>
                        setSelected(
                          activePick
                            ? selected.filter((i) => i !== item.id)
                            : [...selected, item.id],
                        )
                      }
                    >
                      {activePick ? (
                        <>
                          <Check size={15} />
                          已选 {"ABC"[pickIdx]}
                        </>
                      ) : (
                        "加入对比"
                      )}
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <p className="emptyHint">
              当前筛选条件下没有报价，可以切换「全部」或清空关键词。
            </p>
          )}

          {filtered.length > limitCount && (
            <button
              type="button"
              className="more"
              onClick={() => setLimitCount((n) => n + 12)}
            >
              展开更多报价（剩余 {filtered.length - limitCount} 条）
              <ChevronDown size={16} />
            </button>
          )}
        </>
      )}

      <ManualCalculator />

      {chosen.length > 0 && (
        <div className="dock">
          <button type="button" onClick={() => setSelected([])}>
            清空
          </button>
          <button
            type="button"
            className="primary"
            disabled={chosen.length < 2}
            onClick={() => switchCompare(true)}
          >
            <Layers size={18} />
            {chosen.length === 1 ? "再选一条对比" : `对比 ${chosen.length} 条报价`}
          </button>
        </div>
      )}
    </section>
  );
}
