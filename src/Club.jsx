import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  Globe,
  Layers,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Shuffle,
  X,
} from "lucide-react";
import { hourly } from "./pricing";
import {
  CAT_LABELS,
  CATEGORIES,
  PRICE_BANDS,
  filterClubOffers,
  groupOffersByCategory,
  isActionableOffer,
  sortClubOffers,
} from "./clubFilter";

const blank = () => ({ amount: "", unit: "hour", count: "", name: "" });

function fmtNum(n) {
  return "¥" + Number(n).toLocaleString("zh-CN");
}

function fmtPrice(item) {
  const base = fmtNum(item.price);
  const range = item.price_max != null ? `–${fmtNum(item.price_max)}` : "";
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

const FEEDBACK_OPTIONS = [
  ["price_up", "价格已涨"],
  ["expired", "已失效"],
  ["hidden_fee", "有隐藏加价"],
  ["verified_good", "规则靠谱"],
];

const LOCAL_FB_KEY = "bijiamiao_club_feedback_v1";

function readLocalFeedback() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_FB_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function writeLocalFeedback(map) {
  try {
    localStorage.setItem(LOCAL_FB_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function buildAskScript(item) {
  const mode = item.difficulty && item.difficulty !== "未注明" ? item.difficulty : "对应";
  const target = item.guarantee_label ? `保 ${item.guarantee_label}` : item.title;
  return `你好，在比价猫看到你们的「${item.title}」（${fmtPrice(item)} · ${target}），下单前确认 3 个问题：1. ${mode}这一单派哪一档打手，有没有考核标准？2. 炸单怎么补保底、追缴怎么赔、哪些情况不补？3. 能不能全程录屏或看回放，${fmtPrice(item)} 是最终到手价吗？`;
}

function copyTextFallback(value) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(value);
  }
  return new Promise((resolve) => {
    const input = document.createElement("textarea");
    input.value = value;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    document.body.removeChild(input);
    resolve();
  });
}

function SubmitClubModal({ onClose }) {
  const [clubName, setClubName] = useState("");
  const [serviceTypes, setServiceTypes] = useState(["护航保底"]);
  const [sourceUrl, setSourceUrl] = useState("");
  const [contactChannel, setContactChannel] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggleType = (label) => {
    setServiceTypes((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
    );
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/clubs/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          club_name: clubName,
          service_types: serviceTypes.length ? serviceTypes : ["护航保底"],
          source_url: sourceUrl,
          contact_channel: contactChannel,
          note,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "提交失败，请检查填写内容");
      } else {
        setResult(json);
      }
    } catch {
      setError("网络请求失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function copySummary() {
    const sub = result?.submission;
    if (!sub) return;
    const text = `【比价猫 · 俱乐部报料】\n俱乐部：${sub.club_name}\n服务类型：${sub.service_types}\n公开联系方式：${sub.contact_channel}${sub.source_url ? `\n价目/官网：${sub.source_url}` : ""}${sub.note ? `\n补充说明：${sub.note}` : ""}`;
    await copyTextFallback(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="contactBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-club-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="contactSheet submitSheet">
        <div className="contactHead">
          <div>
            <small>免费收录 · 客观展示</small>
            <h3 id="submit-club-title">俱乐部入驻 / 玩家报料</h3>
            <p className="subIntro">
              提供官网链接或公开联系方式，核实后加入比价列表，不收取排名费用。
            </p>
          </div>
          <button
            type="button"
            className="contactClose"
            aria-label="关闭报料窗口"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {result ? (
          <div className="submitDone">
            <p>{result.message}</p>
            <div className="submitActions">
              <button type="button" className="primary" onClick={copySummary}>
                {copied ? (
                  <>
                    <Check size={16} /> 已复制报料文本
                  </>
                ) : (
                  <>
                    <Copy size={16} /> 复制标准报料文本
                  </>
                )}
              </button>
              <button type="button" className="refreshBtn" onClick={onClose}>
                返回列表
              </button>
            </div>
          </div>
        ) : (
          <form className="submitForm" onSubmit={handleSubmit}>
            <label>
              俱乐部名称 *
              <input
                required
                maxLength={48}
                placeholder="例如：XX 电竞俱乐部"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
              />
            </label>
            <div className="typePicker">
              <span>主营服务</span>
              <div className="typeChips">
                {["护航保底", "体验单", "跑刀单", "时长陪玩"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={serviceTypes.includes(t)}
                    onClick={() => toggleType(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <label>
              公开联系方式 *
              <input
                required
                maxLength={120}
                placeholder="微信号 / QQ / 官网客服链接"
                value={contactChannel}
                onChange={(e) => setContactChannel(e.target.value)}
              />
            </label>
            <label>
              官网或价目表链接（选填）
              <input
                type="url"
                maxLength={300}
                placeholder="https://..."
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
              />
            </label>
            <label>
              保底/炸单规则或备注（选填）
              <input
                maxLength={300}
                placeholder="例如：机密炸单+20W，全程录屏"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="submitError">
                {error}
              </p>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "提交中…" : "提交报料"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function ContactModal({ item, onClose }) {
  const [copiedKey, setCopiedKey] = useState("");
  const [fbState, setFbState] = useState(() => readLocalFeedback()[item?.id] || "");
  const [fbMsg, setFbMsg] = useState("");
  const contacts = Array.isArray(item?.contacts) ? item.contacts : [];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copyValue(key, value) {
    await copyTextFallback(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1800);
  }

  async function sendFeedback(kind) {
    setFbState(kind);
    const local = readLocalFeedback();
    local[item.id] = kind;
    writeLocalFeedback(local);
    try {
      const res = await fetch("/api/clubs/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offer_id: item.id, club: item.club, kind }),
      });
      const json = await res.json();
      setFbMsg(json.message || "已记录反馈");
    } catch {
      setFbMsg("已在当前浏览器记录反馈");
    }
  }

  return (
    <div
      className="contactBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="contactSheet">
        <div className="contactHead">
          <div>
            <small>{item.club}</small>
            <h3 id="contact-title">{item.title}</h3>
            <p className="contactPrice">
              {fmtPrice(item)}
              {item.guarantee_label ? ` · 保 ${item.guarantee_label}` : ""}
            </p>
          </div>
          <button
            type="button"
            className="contactClose"
            aria-label="关闭联系方式"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {contacts.length > 0 ? (
          <div className="contactList">
            {contacts.map((c, idx) => {
              const key = `${c.type}-${idx}`;
              const isCopied = copiedKey === key;
              return (
                <div key={key} className="contactRow">
                  <div className="contactVal">
                    <span className="contactType">{c.label}</span>
                    <strong>{c.value}</strong>
                  </div>
                  <div className="contactActions">
                    <button
                      type="button"
                      className={isCopied ? "copyBtn copied" : "copyBtn"}
                      onClick={() => copyValue(key, c.value)}
                    >
                      {isCopied ? (
                        <>
                          <Check size={14} /> 已复制
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> 复制
                        </>
                      )}
                    </button>
                    {c.url && (
                      <a
                        className="jumpBtn"
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        打开 <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
            <a
              className="sourceJump"
              href={contacts[0].source_url || item.source_url}
              target="_blank"
              rel="noreferrer"
            >
              查看来源联系方式原页 <ArrowUpRight size={14} />
            </a>
          </div>
        ) : (
          <div className="contactEmpty">
            <p>
              该来源未在正文中公开文字联系方式（可能位于原帖二维码图片、评论区或私信入口）。
            </p>
            <a
              className="primary contactPrimary"
              href={item.source_url}
              target="_blank"
              rel="noreferrer"
            >
              打开原页联系购买 <ArrowUpRight size={16} />
            </a>
          </div>
        )}

        <div className="askBox">
          <div className="askHead">
            <span>下单前必问 3 句话</span>
            <button
              type="button"
              className={copiedKey === "ask" ? "copyBtn copied" : "copyBtn"}
              onClick={() => copyValue("ask", buildAskScript(item))}
            >
              {copiedKey === "ask" ? (
                <>
                  <Check size={14} /> 已复制
                </>
              ) : (
                <>
                  <Copy size={14} /> 复制话术
                </>
              )}
            </button>
          </div>
          <p>{buildAskScript(item)}</p>
        </div>

        <div className="fbBox">
          <span>报价有误或踩坑？点一下反馈</span>
          <div className="fbChips">
            {FEEDBACK_OPTIONS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={fbState === key}
                onClick={() => sendFeedback(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {fbMsg && <small className="fbMsg">{fbMsg}</small>}
        </div>

        <div className="contactRisk">
          <ShieldAlert size={16} />
          <span>
            第三方公开信息 · 非平台担保。下单前请核实考核、炸单赔付及退款规则；切勿提供账号密码/验证码；未成年人禁止消费。
          </span>
        </div>
      </div>
    </div>
  );
}

function ClubCard({
  item,
  activePick,
  pickIdx,
  disableAdd,
  onToggle,
  onContact,
}) {
  const isOrderPage = item.source_role === "order_page";
  const actionable = isActionableOffer(item);
  const btnLabel = isOrderPage
    ? "去下单/联系"
    : actionable
      ? "联系购买"
      : "查看原文";
  return (
    <article className={actionable ? "clubCard" : "clubCard refCard"}>
      <div className="line">
        <strong>{fmtPrice(item)}</strong>
        <span
          className={
            item.cost_per_1000w != null ? "unitBadge mint" : "unitBadge"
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
        {isOrderPage ? (
          <span className="tag good">官网直达</span>
        ) : actionable ? (
          <span className="tag good">有联系方式</span>
        ) : (
          <span className="tag dim">资讯参考 · 无购买入口</span>
        )}
        <span className="tag">{item.region}</span>
        {item.device !== "未注明" && <span className="tag">{item.device}</span>}
        {item.difficulty !== "未注明" && item.difficulty !== "不限" && (
          <span className="tag">{item.difficulty}</span>
        )}
      </div>

      <h3>{item.title}</h3>

      <div className="clubFacts">
        {item.guarantee_label && (
          <span className="fact strong">保 {item.guarantee_label}</span>
        )}
        {item.history_7d?.is_lowest_7d && (
          <span className="fact strong">近7天最低</span>
        )}
        {item.order_count > 0 && (
          <span className="fact">已点单 {item.order_count.toLocaleString("zh-CN")}</span>
        )}
        {item.team_size && <span className="fact">{item.team_size}</span>}
        {item.compensation && <span className="fact">{item.compensation}</span>}
        {item.limit && <span className="fact warn">{item.limit}</span>}
      </div>

      {item.rules_summary && <p className="rulesNote">{item.rules_summary}</p>}

      <footer>
        <a
          href={item.source_url}
          target="_blank"
          rel="noreferrer"
          title={item.source_label}
        >
          {isOrderPage
            ? "商品页"
            : item.source_kind === "search_snippet"
              ? "搜索来源"
              : item.published_at || "公开来源"}
          <ArrowUpRight size={14} />
        </a>
        <div className="cardBtns">
          {actionable ? (
            <button
              type="button"
              className="contactBtn hasDirect"
              onClick={onContact}
            >
              <MessageCircle size={14} />
              {btnLabel}
            </button>
          ) : (
            <a
              className="contactBtn refLink"
              href={item.source_url}
              target="_blank"
              rel="noreferrer"
            >
              查看原文 <ArrowUpRight size={13} />
            </a>
          )}
          <button
            type="button"
            disabled={!activePick && disableAdd}
            aria-pressed={activePick}
            onClick={onToggle}
          >
            {activePick ? (
              <>
                <Check size={14} />
                已选 {"ABC"[pickIdx]}
              </>
            ) : (
              "对比"
            )}
          </button>
        </div>
      </footer>
    </article>
  );
}

function ClubCompare({ items, close, onContact }) {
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
    [
      "计费/保底",
      (x) =>
        x.billing_unit === "hour"
          ? "按小时"
          : x.guarantee_label
            ? `保 ${x.guarantee_label}`
            : "按单",
    ],
    ["折合/千万保底", (x) => fmtPer1000w(x.cost_per_1000w)],
    ["区服/设备", (x) => `${x.region} · ${x.device}`],
    [
      "难度/配置",
      (x) =>
        [x.difficulty !== "未注明" ? x.difficulty : null, x.team_size]
          .filter(Boolean)
          .join(" · ") || "未注明",
    ],
    ["炸单补偿", (x) => x.compensation || "未注明"],
    ["限购说明", (x) => x.limit || "不限/未注明"],
    ["规则要点", (x) => x.rules_summary || "以原页为准"],
    ["发布日期", (x) => x.published_at || "未注明"],
    [
      "联系方式",
      (x) =>
        isActionableOffer(x) ? (
          <button
            type="button"
            className="contactBtn hasDirect"
            onClick={() => onContact(x)}
          >
            <MessageCircle size={13} />
            {x.source_role === "order_page" ? "去下单/联系" : "查看/复制"}
          </button>
        ) : (
          <a
            className="contactBtn refLink"
            href={x.source_url}
            target="_blank"
            rel="noreferrer"
          >
            查看原文 ↗
          </a>
        ),
    ],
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
              <tr
                key={label}
                className={label === "公开报价" ? "priceRow" : undefined}
              >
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

export default function Club({ active = true, preset = null, onStats = null }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Default to same-type escort packages sorted low-to-high so prices never look chaotic.
  const [category, setCategory] = useState("escort");
  const [region, setRegion] = useState("all");
  const [device, setDevice] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [priceBand, setPriceBand] = useState("all");
  const [sort, setSort] = useState("price_asc");
  const [keyword, setKeyword] = useState("");
  const [limitCount, setLimitCount] = useState(12);
  const [selected, setSelected] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [contactItem, setContactItem] = useState(null);
  const [submitOpen, setSubmitOpen] = useState(false);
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
    if (!loadedRef.current) {
      loadedRef.current = true;
      loadClubs(false);
    }
  }, [active]);

  useEffect(() => {
    if (!preset?.category) return;
    setCategory(preset.category);
    setSort(preset.sort || "price_asc");
    setPriceBand("all");
    setLimitCount(12);
    setCompareOpen(false);
  }, [preset?.seq]);

  const offers = data?.offers || [];
  // Keep news/media reference quotes out of the main buyable list so clicking always leads to real contact/ordering.
  const actionableOffers = useMemo(() => offers.filter(isActionableOffer), [offers]);
  const referenceOffers = useMemo(() => offers.filter((x) => !isActionableOffer(x)), [offers]);

  useEffect(() => {
    if (!data || typeof onStats !== "function") return;
    const escorts = actionableOffers.filter((x) => x.category === "escort");
    const exps = actionableOffers.filter((x) => x.category === "experience");
    const comps = actionableOffers.filter((x) => x.category === "companion");
    onStats({
      feed: data,
      clubCount: data.club_count || 0,
      actionableCount: actionableOffers.length,
      minEscort: escorts.length ? Math.min(...escorts.map((x) => x.price)) : null,
      minExp: exps.length ? Math.min(...exps.map((x) => x.price)) : null,
      minComp: comps.length ? Math.min(...comps.map((x) => x.price)) : null,
    });
  }, [data, actionableOffers, onStats]);

  const categoryCounts = useMemo(() => {
    const map = { all: actionableOffers.length };
    for (const item of actionableOffers) {
      map[item.category] = (map[item.category] || 0) + 1;
    }
    return map;
  }, [actionableOffers]);

  const filtered = useMemo(
    () =>
      filterClubOffers(actionableOffers, {
        category,
        region,
        device,
        difficulty,
        priceBand,
        keyword,
      }),
    [actionableOffers, category, region, device, difficulty, priceBand, keyword],
  );

  const filteredRefs = useMemo(
    () =>
      filterClubOffers(referenceOffers, {
        category,
        region,
        device,
        difficulty,
        priceBand,
        keyword,
      }),
    [referenceOffers, category, region, device, difficulty, priceBand, keyword],
  );

  const sorted = useMemo(
    () => sortClubOffers(filtered, sort),
    [filtered, sort],
  );

  const grouped = useMemo(
    () => (category === "all" ? groupOffersByCategory(filtered, sort) : []),
    [category, filtered, sort],
  );

  const priceSummary = useMemo(() => {
    if (!filtered.length) return null;
    const prices = filtered.map((x) => x.price);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [filtered]);

  const chosen = selected
    .map((id) => offers.find((x) => x.id === id))
    .filter(Boolean);

  const hasExtraFilter =
    region !== "all" ||
    device !== "all" ||
    difficulty !== "all" ||
    priceBand !== "all" ||
    keyword.trim() !== "";

  function switchCategory(nextCat) {
    setCategory(nextCat);
    setLimitCount(12);
    if (nextCat === "companion" && (sort === "cost" || sort === "guarantee_desc")) {
      setSort("price_asc");
    }
  }

  function resetFilters() {
    setRegion("all");
    setDevice("all");
    setDifficulty("all");
    setPriceBand("all");
    setKeyword("");
    setSort("price_asc");
    setLimitCount(12);
  }

  function togglePick(id) {
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((i) => i !== id)
        : prev.length < 3
          ? [...prev, id]
          : prev,
    );
  }

  function quickRandomPk() {
    const pool = category === "all" ? actionableOffers : sorted;
    if (pool.length < 2) return;
    const picked = [];
    const indices = new Set();
    while (picked.length < 2 && indices.size < pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      if (indices.has(idx)) continue;
      indices.add(idx);
      picked.push(pool[idx].id);
    }
    if (picked.length === 2) {
      setSelected(picked);
      switchCompare(true);
    }
  }

  function switchCompare(open) {
    if (open) posRef.current = window.scrollY;
    setCompareOpen(open);
    requestAnimationFrame(() => window.scrollTo(0, open ? 0 : posRef.current));
  }

  if (compareOpen) {
    return (
      <>
        <ClubCompare
          items={chosen}
          close={() => switchCompare(false)}
          onContact={setContactItem}
        />
        {contactItem && (
          <ContactModal
            item={contactItem}
            onClose={() => setContactItem(null)}
          />
        )}
      </>
    );
  }

  const okSources = (data?.sources || []).filter((s) => s.ok).length;
  const isHourlyTab = category === "companion";

  return (
    <section className="clubBoard">
      <div className="clubHead">
        <div className="clubTitleRow">
          <h2>俱乐部报价</h2>
          <div className="headBtns">
            <button
              type="button"
              className="refreshBtn accentOutline"
              onClick={() => setSubmitOpen(true)}
            >
              <Plus size={14} /> 入驻/报料
            </button>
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
        </div>
        <p aria-live="polite">
          {busy && !data
            ? "正在自动采集公开俱乐部与搜索报价…"
            : data
              ? `可联系/下单 ${actionableOffers.length} 条 · 资讯参考 ${referenceOffers.length} 条 · ${okSources} 个有效来源${data.cached ? "（缓存）" : ""}`
              : "自动抓取公开网页、官网商品页与动态中的俱乐部报价"}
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
                onClick={() => switchCategory(key)}
              >
                {label}
                {categoryCounts[key] != null && (
                  <small className="chipCount">{categoryCounts[key]}</small>
                )}
              </button>
            ))}
          </div>

          <div className="priceChips" role="group" aria-label="价格区间">
            {PRICE_BANDS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={priceBand === key}
                onClick={() => {
                  setPriceBand(key);
                  setLimitCount(12);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="clubControls four">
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
              aria-label="难度筛选"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setLimitCount(12);
              }}
            >
              <option value="all">全部难度</option>
              <option value="机密">机密</option>
              <option value="绝密">绝密</option>
            </select>
            <select
              aria-label="排序方式"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="price_asc">价格低→高</option>
              <option value="price_desc">价格高→低</option>
              {!isHourlyTab && <option value="cost">千万成本低→高</option>}
              {!isHourlyTab && <option value="guarantee_desc">保底高→低</option>}
              <option value="newest">最新发布</option>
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

          <div className="resultBar" aria-live="polite">
            <span>
              {category === "all"
                ? `按服务类型分组 · 共 ${filtered.length} 条报价`
                : `${CAT_LABELS[category]} · 匹配 ${filtered.length} 条${
                    priceSummary
                      ? ` · ${fmtNum(priceSummary.min)}–${fmtNum(priceSummary.max)}${isHourlyTab ? "/h" : ""}`
                      : ""
                  }`}
            </span>
            <div className="resultBarActions">
              {sorted.length >= 2 && (
                <button type="button" className="pkBtn" onClick={quickRandomPk}>
                  <Shuffle size={13} /> 随机 PK
                </button>
              )}
              {hasExtraFilter && (
                <button type="button" className="resetLink" onClick={resetFilters}>
                  重置筛选
                </button>
              )}
            </div>
          </div>

          {category === "all" ? (
            grouped.map((group) => (
              <section key={group.key} className="catGroup">
                <div className="catGroupHead">
                  <h3>{group.label}</h3>
                  <span>
                    {group.items.length} 条 · {fmtNum(group.minPrice)}–
                    {fmtNum(group.maxPrice)}
                    {group.key === "companion" ? "/h" : ""}
                  </span>
                </div>
                <div className="grid">
                  {group.items.slice(0, 6).map((item) => (
                    <ClubCard
                      key={item.id}
                      item={item}
                      activePick={selected.includes(item.id)}
                      pickIdx={selected.indexOf(item.id)}
                      disableAdd={selected.length >= 3}
                      onToggle={() => togglePick(item.id)}
                      onContact={() => setContactItem(item)}
                    />
                  ))}
                </div>
                {group.items.length > 6 && (
                  <button
                    type="button"
                    className="groupMore"
                    onClick={() => switchCategory(group.key)}
                  >
                    查看全部 {group.items.length} 条{group.label} →
                  </button>
                )}
              </section>
            ))
          ) : (
            <>
              <div className="grid">
                {sorted.slice(0, limitCount).map((item) => (
                  <ClubCard
                    key={item.id}
                    item={item}
                    activePick={selected.includes(item.id)}
                    pickIdx={selected.indexOf(item.id)}
                    disableAdd={selected.length >= 3}
                    onToggle={() => togglePick(item.id)}
                    onContact={() => setContactItem(item)}
                  />
                ))}
              </div>
              {sorted.length > limitCount && (
                <button
                  type="button"
                  className="more"
                  onClick={() => setLimitCount((n) => n + 12)}
                >
                  展开更多报价（剩余 {sorted.length - limitCount} 条）
                  <ChevronDown size={16} />
                </button>
              )}
            </>
          )}

          {filtered.length === 0 && (
            <div className="emptyBox">
              <p className="emptyHint">
                当前筛选下暂无可直接联系/下单的报价，可放宽价格区间或查看下方资讯参考价。
              </p>
              {hasExtraFilter && (
                <button type="button" className="refreshBtn" onClick={resetFilters}>
                  清空筛选条件
                </button>
              )}
            </div>
          )}

          {filteredRefs.length > 0 && (
            <details className="refSection">
              <summary>
                <span>
                  仅资讯/报道参考价（无购买入口 · {filteredRefs.length} 条）
                </span>
                <ChevronDown size={16} />
              </summary>
              <p className="refIntro">
                以下价格摘自媒体报道或无文字联系方式的公开动态，仅作行情参考，点击按钮将跳转至原始报道/动态页面，并非直接下单页。
              </p>
              <div className="grid">
                {sortClubOffers(filteredRefs, sort).map((item) => (
                  <ClubCard
                    key={item.id}
                    item={item}
                    activePick={selected.includes(item.id)}
                    pickIdx={selected.indexOf(item.id)}
                    disableAdd={selected.length >= 3}
                    onToggle={() => togglePick(item.id)}
                    onContact={() => setContactItem(item)}
                  />
                ))}
              </div>
            </details>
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

      {contactItem && (
        <ContactModal
          item={contactItem}
          onClose={() => setContactItem(null)}
        />
      )}

      {submitOpen && (
        <SubmitClubModal onClose={() => setSubmitOpen(false)} />
      )}
    </section>
  );
}
