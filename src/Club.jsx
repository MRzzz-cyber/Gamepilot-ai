import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { hourly } from "./pricing";

const blank = () => ({ amount: "", unit: "hour", count: "", name: "" });
export default function Club() {
  const [rows, setRows] = useState(() => [blank(), blank()]);
  const [minutes, setMinutes] = useState("30");
  const rates = rows.map((row) => hourly(row, minutes));
  const ready = rates.every((n) => n !== null);
  const low = Math.min(...rates),
    high = Math.max(...rates);
  const winner = rates.indexOf(low);
  const name = (i) => rows[i].name.trim() || `俱乐部 ${"ABC"[i]}`;
  return (
    <section className="club">
      <h2>陪玩报价换算</h2>
      <p>
        填入同模式、同人数的整队报价，统一折算成每小时费用。数据仅在当前页面使用。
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
        <button className="more" onClick={() => setRows([...rows, blank()])}>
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
      <p>
        按局换算受实际时长影响。下单前确认起订时长、加时费和退款条件，勿提供账号密码。
      </p>
    </section>
  );
}
