import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  Database,
  Gamepad2,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CatHeroMascot } from "./CatMascot";

const HOT_GAMES = [
  {
    name: "三角洲行动",
    tag: "主推 · 陪玩/账号",
    desc: "护航保底折算千万成本、体验单、时长陪玩与账号挂牌价",
    hot: true,
    tone: "sun",
    action: "delta",
  },
  {
    name: "王者荣耀",
    tag: "账号比价",
    desc: "按预算、区服与二次实名筛选公开挂牌",
    tone: "coral",
    query: "1000元以内王者荣耀账号",
  },
  {
    name: "原神",
    tag: "账号比价",
    desc: "快速横向比较五星角色与预算区间",
    tone: "sky",
    query: "2000元以内原神账号",
  },
  {
    name: "冒险岛",
    tag: "账号比价",
    desc: "汇总公开目录报价，对比职业与战力",
    tone: "mint",
    query: "1500元以内冒险岛账号",
  },
  {
    name: "地下城与勇士",
    tag: "账号比价",
    desc: "支持端游与手游区分检索公开报价",
    tone: "sun",
    query: "800元以内地下城与勇士账号",
  },
  {
    name: "和平精英",
    tag: "账号比价",
    desc: "输入预算一键发现多平台挂牌线索",
    tone: "mint",
    query: "1000元以内和平精英账号",
  },
  {
    name: "英雄联盟",
    tag: "账号比价",
    desc: "按预算筛选皮肤、段位与区服信息",
    tone: "sky",
    query: "800元以内英雄联盟账号",
  },
  {
    name: "永劫无间",
    tag: "账号比价",
    desc: "汇总外观、武器与公开参考报价",
    tone: "coral",
    query: "1000元以内永劫无间账号",
  },
  {
    name: "逆水寒",
    tag: "账号比价",
    desc: "输入关键词直达多平台公开商品线索",
    tone: "sun",
    query: "1000元以内逆水寒账号",
  },
];

const STEPS = [
  {
    num: "01",
    icon: Database,
    title: "多源自动采集",
    desc: "定期抓取公开俱乐部官网、商品列表与平台线索，绝不填入虚假价格或假库存。",
    tone: "sun",
  },
  {
    num: "02",
    icon: Scale,
    title: "同口径折算 PK",
    desc: "护航自动折算「每千万保底」，陪玩折算「每小时」，选 2–3 个或随机 PK 一眼看差价。",
    tone: "mint",
  },
  {
    num: "03",
    icon: ShieldCheck,
    title: "来源透明可直连",
    desc: "官网直达与资讯参考严格分开，附带公开联系方式与下单前必问 3 句话。",
    tone: "coral",
  },
];

const REFUSALS = [
  "绝不收钱改排序（低价与低单价始终靠前）",
  "绝不编造虚假俱乐部、销量或行情数字",
  "绝不收集游戏账号密码、身份证或验证码",
  "绝不托管交易资金或参与私下代收款",
];

export default function Landing({ stats, onEnterDelta, onEnterMarket }) {
  return (
    <div className="lpWrap">
      {/* Hero Introduction Card */}
      <section className="lpHero" aria-label="比价猫介绍">
        <div className="lpHeroMain">
          <div className="lpCopy">
            <span className="livePulse">
              <span className="pulseDot" />
              {stats
                ? `已接入 ${stats.clubCount} 家俱乐部 · ${stats.actionableCount} 条直连报价`
                : "独立 · 公开来源 · 零假数据"}
            </span>
            <h1>
              买号找陪玩之前，
              <br />
              <span className="hlText">先跟本喵比一比！</span>
            </h1>
            <p className="heroDesc">
              比价猫是面向游戏玩家的二次元独立比价工具。自动整理多平台账号挂牌价与陪玩俱乐部公开价目，统一折算单位成本，帮你一眼看懂贵不贵。
            </p>
            <div className="lpCtas">
              <button
                type="button"
                className="primary lpPrimaryBtn"
                onClick={onEnterDelta}
              >
                立即开始比价 <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="lpGhostBtn"
                onClick={onEnterMarket}
              >
                三角洲账号行情 <ArrowUpRight size={15} />
              </button>
              <a className="lpGhostBtn" href="?dev">
                多游戏比价 <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
          <div className="mascotWrap">
            <CatHeroMascot />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="lpSection" aria-labelledby="lp-how">
        <div className="lpSecHead">
          <h2 id="lp-how">
            <Sparkles size={20} /> 比价猫怎么帮你省钱？
          </h2>
          <span>3 步看清真实行情</span>
        </div>
        <div className="lpSteps">
          {STEPS.map(({ num, icon: Icon, title, desc, tone }) => (
            <div key={num} className={`lpStep tone-${tone}`}>
              <div className="lpStepTop">
                <span className="lpStepNum">{num}</span>
                <span className="lpStepIcon">
                  <Icon size={18} />
                </span>
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Games Grid */}
      <section className="lpSection" aria-labelledby="lp-games">
        <div className="lpSecHead">
          <h2 id="lp-games">
            <Gamepad2 size={20} /> 囊括热门游戏
          </h2>
          <span>点任意游戏直接开比</span>
        </div>
        <div className="lpGames">
          {HOT_GAMES.map((g) => {
            const inner = (
              <>
                <div className="lpGameTop">
                  <strong>{g.name}</strong>
                  <span className={g.hot ? "lpGameTag hot" : "lpGameTag"}>
                    {g.hot ? "HOT" : g.tag}
                  </span>
                </div>
                <p>{g.desc}</p>
                <span className="lpGameGo">
                  进入比价 <ArrowUpRight size={14} />
                </span>
              </>
            );
            return g.action === "delta" ? (
              <button
                key={g.name}
                type="button"
                className={`lpGameCard tone-${g.tone} isHot`}
                onClick={onEnterDelta}
              >
                {inner}
              </button>
            ) : (
              <a
                key={g.name}
                className={`lpGameCard tone-${g.tone}`}
                href={`?dev&q=${encodeURIComponent(g.query)}`}
              >
                {inner}
              </a>
            );
          })}
        </div>
      </section>

      {/* Neutrality / What we refuse to do */}
      <section className="lpSection" aria-labelledby="lp-rules">
        <div className="lpSecHead">
          <h2 id="lp-rules">
            <Ban size={20} /> 我们拒绝做的 4 件事
          </h2>
          <span>保持独立与中立</span>
        </div>
        <div className="lpRefusals">
          {REFUSALS.map((text) => (
            <div key={text} className="lpRefusalItem">
              <span className="lpRefusalDot" aria-hidden="true">
                ×
              </span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="lpBottomCta">
        <div>
          <h3>准备好查价了吗？</h3>
          <p>不用注册登录，点开直接比陪玩、比账号、查真实来源。</p>
        </div>
        <button
          type="button"
          className="primary lpPrimaryBtn"
          onClick={onEnterDelta}
        >
          进入三角洲比价 <ArrowRight size={18} />
        </button>
      </section>
    </div>
  );
}
