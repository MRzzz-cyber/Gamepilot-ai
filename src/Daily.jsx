import React, { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, ArrowUpRight } from "lucide-react";
import { CatHeroMascot } from "./CatMascot";
import { reports, caption } from "./daily";
import "./daily.css";

function paint(canvas, report, focus, cat) {
  const ctx = canvas.getContext("2d");
  const ink = "#1b1d24",
    sun = "#ffd447",
    paper = "#fff8f0";
  function box(x, y, w, h, color, outline = false) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, outline ? 32 : 16);
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  function text(
    str,
    x,
    y,
    size,
    weight = 800,
    color = ink,
    width = 930,
    align = "left",
  ) {
    ctx.font = `${weight} ${size}px "Microsoft Yahei", "PingFang SC", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x, y, width);
  }
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.fillStyle = "#ead9c6";
  for (let x = 12; x < 1080; x += 30)
    for (let y = 12; y < 1440; y += 30) ctx.fillRect(x, y, 4, 4);
  box(54, 48, 972, 94, sun, true);
  text("比价猫  /  三角洲行动比价日报", 90, 111, 41);
  text(report.stamp.slice(0, 10), 988, 110, 36, 800, ink, 300, "right");
  text(`${report.labels.join(" vs ")}，同档比价`, 62, 249, 60, 900, ink, 655);
  text(`保底 ${focus.w} 万`, 66, 337, 52);
  box(60, 371, 488, 108, "#ffcfda");
  text(`标价差 ¥${focus.diff}`, 78, 450, 70, 900, ink, 450);
  ctx.drawImage(cat, 721, 153, 320, 308);
  text(`${report.club}  /  ${report.scope}`, 65, 557, 38, 700);
  box(65, 609, 966, 572, ink);
  box(55, 599, 966, 572, "white", true);
  const columns = [102, 542, 755, 965];
  function line(values, y, size, color = ink) {
    values.forEach((v, i) =>
      text(
        v,
        columns[i],
        y,
        size,
        800,
        color,
        i ? 190 : 250,
        i ? "right" : "left",
      ),
    );
  }
  line(["保底（万）", ...report.labels, "价差"], 672, 34, "#4e5362");
  const rowHeight = 460 / report.rows.length;
  report.rows.forEach((row, i) => {
    const y = 692 + rowHeight * i;
    box(
      77,
      y,
      922,
      rowHeight - 6,
      row === focus ? "#baf3df" : i % 2 ? "#fff6e8" : "#fff",
    );
    line(
      [row.w, `¥${row.a}`, `¥${row.b}`, `¥${row.diff}`],
      y + rowHeight / 2 + 13,
      43,
    );
  });
  text(
    `单店公开价目表  ${report.published}    ·    北京时间 ${report.stamp} 采集`,
    62,
    1252,
    29,
    700,
  );
  text(
    "只比较同保底固定报价，未计指定地图、加急等额外费用。",
    62,
    1313,
    31,
    500,
  );
  text("保底为商家描述，实际结算请核对原页。价格仅供参考。", 62, 1366, 31, 500);
}

export default function Daily({ feed }) {
  const groups = useMemo(() => reports(feed), [feed]);
  const [index, choose] = useState(0),
    [target, setTarget] = useState(null),
    [channel, setChannel] = useState("玩家群");
  const [image, setImage] = useState(""),
    [notice, tell] = useState(""),
    [late, setLate] = useState(false);
  const art = useRef(null),
    copy = useRef(null);
  const report = groups[index] || groups[0];
  const focus = report?.rows.find((x) => x.w === target) || report?.rows[1];
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 26000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!report) return;
    let active = true;
    setImage("");
    tell("");
    const cat = new Image();
    cat.onload = () => {
      if (!active) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1440;
        paint(canvas, report, focus, cat);
        setImage(canvas.toDataURL("image/png"));
      } catch {
        tell("图片绘制失败，仍可复制文案。");
      }
    };
    cat.onerror = () => active && tell("图片载入失败，请刷新页面。");
    const svg = art.current.querySelector("svg").cloneNode(true);
    svg.setAttribute("width", "330");
    svg.setAttribute("height", "300");
    cat.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    return () => {
      active = false;
    };
  }, [report, focus]);
  if (!report)
    return (
      <section className="lpHero">
        <h2>三角洲比价日报</h2>
        <p role="status">
          {feed
            ? "没有找到至少两档条件一致的固定报价，本次不生成日报。"
            : late
              ? "报价加载超时，请刷新后再试。"
              : "正在配对同商家、同保底的公开报价…"}
        </p>
        <a href="#club">查看陪玩报价 ↗</a>
      </section>
    );
  const post = caption(report, focus, channel);
  async function clipboard() {
    try {
      await navigator.clipboard.writeText(post);
      tell("已复制" + channel + "文案");
    } catch {
      copy.current.focus();
      copy.current.select();
      tell("已选中文案，请手动复制。");
    }
  }
  return (
    <section className="daily">
      <div hidden ref={art}>
        <CatHeroMascot />
      </div>
      <div className="editor">
        <h1>三角洲比价日报</h1>
        <p>选一组报价，再挑出今天想聊的那一档。</p>
        <label>
          对比主题
          <select
            value={index}
            onChange={(e) => {
              choose(Number(e.target.value));
              setTarget(null);
            }}
          >
            {groups.map((g, i) => (
              <option key={i} value={i}>
                {g.scope.replaceAll(' · ', '/')}｜{g.labels.join('比')}
              </option>
            ))}
          </select>
        </label>
        <label>
          重点保底档位
          <select
            value={focus.w}
            onChange={(e) => setTarget(Number(e.target.value))}
          >
            {report.rows.map((x) => (
              <option key={x.w} value={x.w}>
                {x.w} 万 · 差 ¥{x.diff}
              </option>
            ))}
          </select>
        </label>
        <div className="channels">
          {["玩家群", "小红书", "社区长帖", "短视频"].map((c) => (
            <button
              key={c}
              aria-pressed={channel === c}
              onClick={() => {
                setChannel(c);
                tell("");
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <textarea
          ref={copy}
          aria-label="日报文案"
          value={post}
          readOnly
          rows={8}
        />
        <div className="exportRow">
          <button className="primary" onClick={clipboard}>
            <Copy size={16} />
            复制文案
          </button>
          {image && (
            <a
              className="lpGhostBtn"
              download={`比价猫-${report.stamp.slice(0, 10)}-${report.scope}-${focus.w}万.png`}
              href={image}
            >
              <Download size={16} />
              下载海报
            </a>
          )}
        </div>
        <output aria-live="polite">{notice}</output>
        <p>
          北京时间 {report.stamp} 采集 ·{" "}
          {report.club} <a href={report.url} target="_blank" rel="noreferrer">
            核对商家原页 <ArrowUpRight size={14} />
          </a>
        </p>
        <p>
          价目日期 {report.published}
          。仅展示同店同区服的固定标价，排除起步价、区间价和限购单。无同档报价时跳过，最多展示五档。报价可能已变动。
        </p>
        <a href="#club">查看陪玩报价 →</a>
      </div>
      <div className="poster">
        {image && (
          <img
            src={image}
            alt={`${report.scope}，保底 ${focus.w} 万标价相差 ${focus.diff} 元`}
          />
        )}
        <p>1080 × 1440 PNG · 手机上也可以长按保存</p>
      </div>
    </section>
  );
}
