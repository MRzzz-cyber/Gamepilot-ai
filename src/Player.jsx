import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  Check,
  ChevronsUp,
  Headphones,
  Layers,
  Search,
  ShieldAlert,
  UserRound,
  ArrowLeft,
  ChevronDown,
} from "lucide-react";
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
function Market() {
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
  async function search(more = false) {
    const max = more ? limit : Number(budget);
    if (busy || !max) return;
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
function Player() {
  const [club, setClub] = useState(location.hash === "#club");
  return (
    <main>
      <header>
        <span>
          <ChevronsUp size={26} strokeWidth={3.5} />
          GamePilot
        </span>
        <a href="?dev">
          其他游戏 <ArrowUpRight size={15} />
        </a>
      </header>
      <div className="hero">
        <h1>三角洲行动</h1>
        <div>账号与陪玩俱乐部比价</div>
      </div>
      <div className="panel">
        <nav>
          {["账号行情", "陪玩比价"].map((label, i) => (
            <button
              key={label}
              aria-pressed={club === !!i}
              onClick={() => {
                setClub(!!i);
                history.replaceState(null, "", i ? "#club" : "#market");
              }}
            >
              {i ? <Headphones size={19} /> : <UserRound size={19} />}
              {label}
            </button>
          ))}
        </nav>
        <div hidden={club}>
          <Market />
        </div>
        <div hidden={!club}>
          <Club active={club} />
        </div>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Player />);
