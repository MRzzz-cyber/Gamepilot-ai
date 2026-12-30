import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Check,
  Headphones,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sparkles,
  UserRound,
  Zap,
} from "lucide-react";
import { CatHeroMascot, CatLogo } from "./CatMascot";
import Landing from "./Landing";
import Daily from "./Daily.jsx";
import Club from "./Club";
import { quote } from "./pricing";
import "./player.css";

const money = (n) => (n == null ? "—" : "¥" + n.toLocaleString("zh-CN"));
async function request(path, body) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw Error("请求失败");
  return response.json();
}
function evidence(x) {
  return x.unavailable
    ? "报价失效"
    : x.source +
        "标价" +
        (x.time
          ? " · " +
            new Date(x.time).toLocaleString("zh-CN", {
              month: "numeric",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : " · 非实时");
}
function Comparison({ items, close }) {
  const keys = [...new Set(items.flatMap((x) => x.fields.map(([k]) => k)))];
  const prices = items.map((x) => x.price);
  return (
    <section className="compare">
      <button onClick={close}>
        <ArrowLeft size={16} />
        返回报价
      </button>
      <h2>对比 {items.length} 个账号</h2>
      {prices.every((p) => p != null) && (
        <p>
          最高与最低挂牌价相差{" "}
          <b>{money(Math.max(...prices) - Math.min(...prices))}</b>
          ，未计附加费用。
        </p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>项目</th>
              {items.map((x, i) => (
                <th key={x.id}>账号 {"ABC"[i]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["标价", (x) => money(x.price)],
              ["报价依据", (x) => x.warning || evidence(x)],
              ["平台", (x) => x.platform],
              ...keys.map((k) => [
                k,
                (x) => x.fields.find(([f]) => f === k)?.[1] ?? "未知",
              ]),
              [
                "来源",
                (x) => (
                  <a target="_blank" rel="noreferrer" href={x.url}>
                    原页 ↗
                  </a>
                ),
              ],
            ].map(([name, value]) => (
              <tr key={name}>
                <th>{name}</th>
                {items.map((x) => (
                  <td key={x.id}>{value(x)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.map((x, i) => (
        <p key={x.id}>
          {"ABC"[i]} · {x.title}
        </p>
      ))}
    </section>
  );
}
function Market({ autoTrigger = null }) {
  const [budget, setBudget] = useState("1000");
  const [limit, setLimit] = useState(null);
  const [items, setItems] = useState([]),
    [details, setDetails] = useState({});
  const [page, setPage] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [order, setOrder] = useState("default"),
    [filter, setFilter] = useState(""),
    [count, setCount] = useState(12);
  const [selected, setSelected] = useState([]),
    [compare, setCompare] = useState(false);
  const epoch = useRef(0),
    position = useRef(0);
  const resultStart = useRef(null),
    jump = useRef(false);
  useEffect(() => {
    if (!busy && jump.current) {
      jump.current = false;
      resultStart.current?.scrollIntoView({ block: "start" });
    }
  }, [busy]);
  const quotes = items.map((x) => quote(x, details[x.url]?.data, limit));
  const chosen = selected
    .map((id) => quotes.find((x) => x.id === id))
    .filter(Boolean);
  const results = quotes.filter((x) =>
    [x.title, x.platform, ...x.fields.map((f) => f.join(""))]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  // Keep a checked card in place even when its price or availability changes.
  if (order !== "default") {
    const listed = new Map(items.map((x) => [x.id, x.price]));
    const direction = order === "low" ? 1 : -1;
    results.sort((a, b) => direction * (listed.get(a.id) - listed.get(b.id)));
  }
  async function search(more = false, overrideBudget = null) {
    const max = more ? limit : Number(overrideBudget ?? budget);
    if (busy || !max) return;
    if (!more && overrideBudget != null) setBudget(String(max));
    setBusy(true);
    setError("");
    if (!more) {
      epoch.current++;
      setLimit(max);
      setItems([]);
      setDetails({});
      setSelected([]);
      setPage(null);
      setFilter("");
      setCount(12);
    }
    try {
      const data = await request("search", {
        query: `三角洲${max}元以内的账号`,
        filters: { max_price: max },
        ...(more ? { page: page.next_page, cursor: page.next_cursor } : {}),
      });
      const incoming = data.items.filter(
        (x) =>
          ["三角洲", "三角洲行动"].includes(x.game) &&
          x.price > 0 &&
          x.price <= max,
      );
      setItems((prev) => [
        ...new Map([...prev, ...incoming].map((x) => [x.id, x])).values(),
      ]);
      jump.current = !more && incoming.length > 0;
      setPage(data.listing_page);
      if (more) setCount((n) => n + 12);
      if (!incoming.length && !data.listing_page?.next_page && !more)
        setError("暂未取得预算内的可靠报价。可以调整预算或稍后重试。");
    } catch {
      setError("暂时无法读取来源，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }
  async function verify(x) {
    const id = epoch.current;
    const update = (state) => {
      if (id === epoch.current)
        setDetails((prev) => ({
          ...prev,
          [x.url]: { ...prev[x.url], ...state },
        }));
    };
    update({ pending: true, error: false });
    try {
      const data = await request("verify-lead", {
        game: x.game,
        url: x.url,
        max_price: limit,
      });
      update({ pending: false, data });
      if (id === epoch.current && quote(x, data, limit).unavailable)
        setSelected((ids) => ids.filter((i) => i !== x.id));
    } catch {
      update({ pending: false, error: true });
    }
  }
  useEffect(() => {
    if (!autoTrigger?.seq) return;
    setCompare(false);
    search(false, autoTrigger.budget);
  }, [autoTrigger?.seq]);

  function randomPk() {
    const pool = results.filter((x) => !x.unavailable);
    if (pool.length < 2) return;
    const picked = [];
    const seen = new Set();
    while (picked.length < 2 && seen.size < pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      if (seen.has(i)) continue;
      seen.add(i);
      picked.push(pool[i].id);
    }
    if (picked.length === 2) {
      setSelected(picked);
      switchView(true);
    }
  }

  function switchView(open) {
    if (open) position.current = window.scrollY;
    setCompare(open);
    requestAnimationFrame(() =>
      window.scrollTo(0, open ? 0 : position.current),
    );
  }
  if (compare)
    return <Comparison items={chosen} close={() => switchView(false)} />;
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <label htmlFor="budget">
          最高预算 <small>人民币</small>
        </label>
        <div className="amount">
          ¥
          <input
            id="budget"
            required
            type="number"
            min="10"
            max="999999"
            inputMode="numeric"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
        <div className="presets">
          {[300, 500, 1000, 2000].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={+budget === n}
              onClick={() => setBudget(String(n))}
            >
              {money(n)}
            </button>
          ))}
        </div>
        <button className="primary" disabled={busy}>
          <Search size={19} />
          {busy ? "正在读取报价…" : "查找账号报价"}
        </button>
      </form>
      <div className="risk">
        <ShieldAlert size={19} />
        <span>
          腾讯游戏协议限制账号转让，存在封禁和找回风险。这里只展示公开标价，库存和费用未确认。{" "}
          <a
            href="https://game.qq.com/contract.shtml"
            target="_blank"
            rel="noreferrer"
          >
            查看协议 ↗
          </a>
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      {items.length > 0 && (
        <section ref={resultStart} className="results">
          <div className="line">
            <h2>
              {Number(budget) === limit ? `预算 ${money(limit)}` : `上次搜索：${money(limit)}`}
            </h2>
            <div className="resultBarActions">
              {results.length >= 2 && (
                <button type="button" className="pkBtn" onClick={randomPk}>
                  <Shuffle size={13} /> 随机 PK
                </button>
              )}
              <select
                aria-label="排序"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
              >
                <option value="default">来源顺序</option>
                <option value="low">原标价从低到高</option>
                <option value="high">原标价从高到低</option>
              </select>
            </div>
          </div>
          <input
            type="search"
            aria-label="筛选报价"
            placeholder="搜已加载的报价，如 QQ、外观名称"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setCount(12);
            }}
          />
          <p aria-live="polite">
            已加载 {items.length} 条 · 当前显示{" "}
            {Math.min(results.length, count)} 条 · 可选 2–3 个对比
          </p>
          <div className="grid">
            {results.slice(0, count).map((x) => {
              const state = details[x.url],
                active = selected.includes(x.id);
              return (
                <article key={x.id}>
                  <div className="line">
                    <strong>{money(x.price)}</strong>
                    <small>
                      {x.platform} · {evidence(x)}
                    </small>
                  </div>
                  <details>
                    <summary>
                      {x.title}
                      <ChevronDown size={16} />
                    </summary>
                    <p>{x.description || x.title}</p>
                  </details>
                  <dl>
                    {x.fields.map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {(x.warning || state?.error) && (
                    <p role="status">
                      {state?.error ? "核价失败，请稍后重试" : x.warning}
                    </p>
                  )}
                  <footer>
                    <a href={x.url} target="_blank" rel="noreferrer">
                      来源
                      <ArrowUpRight size={15} />
                    </a>
                    <button disabled={state?.pending} onClick={() => verify(x)}>
                      {state?.pending
                        ? "核对中"
                        : state
                          ? "重新核价"
                          : "核对价格"}
                    </button>
                    <button
                      disabled={
                        x.unavailable || (!active && selected.length >= 3)
                      }
                      aria-pressed={active}
                      onClick={() =>
                        setSelected(
                          active
                            ? selected.filter((i) => i !== x.id)
                            : [...selected, x.id],
                        )
                      }
                    >
                      {active ? (
                        <>
                          <Check size={15} />
                          已选 {"ABC"[selected.indexOf(x.id)]}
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
        </section>
      )}
      {(results.length > count || page?.next_page) && (
        <button
          className="more"
          disabled={busy}
          onClick={() =>
            results.length > count ? setCount(count + 12) : search(true)
          }
        >
          {busy ? "加载中…" : "加载更多报价"}
          <ChevronDown size={16} />
        </button>
      )}
      {chosen.length > 0 && (
        <div className="dock">
          <button onClick={() => setSelected([])}>清空</button>
          <button
            className="primary"
            disabled={
              chosen.length < 2 || chosen.some((x) => details[x.url]?.pending)
            }
            onClick={() => switchView(true)}
          >
            <Layers size={18} />
            {chosen.length === 1
              ? "再选一个对比"
              : `对比 ${chosen.length} 个账号`}
          </button>
        </div>
      )}
    </>
  );
}
function initialView() {
  if (location.hash === "#daily") return "daily";
  if (location.hash === "#club") return "club";
  if (location.hash === "#market") return "market";
  return "home";
}
function Player() {
  const [view, setView] = useState(initialView);
  const club = view === "club";
  const [preset, setPreset] = useState(null);
  const [marketTrigger, setMarketTrigger] = useState(null);
  const [stats, setStats] = useState(null);
  const panelRef = useRef(null);

  const handleStats = useCallback((next) => setStats(next), []);

  useEffect(() => {
    const onHash = () => { setView(initialView()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function goHome() {
    setView("home");
    history.replaceState(null, "", "#home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpClub(category, sort = "price_asc") {
    setView("club");
    history.replaceState(null, "", "#club");
    if (category) setPreset({ category, sort, seq: Date.now() });
    requestAnimationFrame(() =>
      window.scrollTo({ top: 0, behavior: "smooth" }),
    );
  }

  function jumpMarket(budget = 1000) {
    setView("market");
    history.replaceState(null, "", "#market");
    if (budget) setMarketTrigger({ budget, seq: Date.now() });
    requestAnimationFrame(() =>
      window.scrollTo({ top: 0, behavior: "smooth" }),
    );
  }

  return (
    <main>
      <header>
        <button type="button" className="brandLogo brandBtn" onClick={goHome}>
          <CatLogo size={36} />
          <span className="brandWordmark">
            比价猫
            <small className="brandTag">
              {view === "home" ? "BETA" : "三角洲"}
            </small>
          </span>
        </button>
        <div className="headLinks">
          {view !== "home" && (
            <button type="button" className="switchPill" onClick={goHome}>
              首页
            </button>
          )}
          {view === 'home' && <a href="#daily" className="switchPill">比价日报</a>}
          <a href="?dev" className="switchPill">
            其他游戏 <ArrowUpRight size={14} />
          </a>
        </div>
      </header>

      {view === "home" && (
        <Landing
          stats={stats}
          onEnterDelta={() => jumpClub("escort", "price_asc")}
          onEnterMarket={() => jumpMarket(1000)}
        />
      )}

      {view === 'daily' && <Daily feed={stats?.feed} />}
      <div hidden={view === "home" || view === 'daily'}>
        <section className="bentoHero animeHero compactHero" aria-label="快速切换比价">
          <div className="bentoGrid">
            <button
              type="button"
              className="bentoCard bentoPrimary"
              onClick={() => jumpClub("escort", "cost")}
            >
              <span className="bentoIcon">
                <ShieldCheck size={19} />
              </span>
              <strong>护航保底谁最省</strong>
              <span>
                {stats?.minEscort != null
                  ? `直连 ${money(stats.minEscort)} 起 · 按千万成本排`
                  : "折合每千万保底成本排行"}
              </span>
              <ArrowUpRight size={16} className="bentoArrow" />
            </button>

            <button
              type="button"
              className="bentoCard bentoMint"
              onClick={() => jumpClub("experience", "price_asc")}
            >
              <span className="bentoIcon">
                <Zap size={18} />
              </span>
              <strong>体验单试水</strong>
              <span>
                {stats?.minExp != null
                  ? `${money(stats.minExp)} 起先打一单`
                  : "低门槛尝鲜比价"}
              </span>
            </button>

            <button
              type="button"
              className="bentoCard bentoSky"
              onClick={() => jumpClub("companion", "price_asc")}
            >
              <span className="bentoIcon">
                <Headphones size={18} />
              </span>
              <strong>时长陪玩</strong>
              <span>
                {stats?.minComp != null
                  ? `${money(stats.minComp)}/h 起横比`
                  : "按小时价格直比"}
              </span>
            </button>

            <button
              type="button"
              className="bentoCard bentoWide"
              onClick={() => jumpMarket(1000)}
            >
              <span className="bentoIcon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>1000 元能买啥账号？</strong>
                <span>一键拉取公开挂牌价 · 支持核价与随机 PK</span>
              </div>
              <ArrowUpRight size={16} className="bentoArrow" />
            </button>
          </div>
        </section>

        <div className="panel" ref={panelRef}>
          <nav>
            {[
              ["账号行情", "market", UserRound],
              ["陪玩比价", "club", Headphones],
            ].map(([label, target, Icon]) => (
              <button
                key={label}
                aria-pressed={view === target}
                onClick={() => {
                  setView(target);
                  history.replaceState(null, "", `#${target}`);
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <div hidden={view !== "market"}>
            <Market autoTrigger={marketTrigger} />
          </div>
          <div hidden={view !== "club"}>
            <Club active={club} preset={preset} onStats={handleStats} />
          </div>
        </div>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Player />);
