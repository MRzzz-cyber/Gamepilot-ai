import test from "node:test";
import assert from "node:assert/strict";
import { quote, hourly } from "../src/pricing.js";

const listing = {
  price: 450,
  delta_attributes: { melee_count: 0 },
  price_audit: { source: "源站商品列表（非实时）" },
};
test("confirmed price supersedes list price even outside budget", () => {
  const x = quote(listing, { game_match: true, price: 570 }, 500);
  assert.equal(x.price, 570);
  assert.equal(x.source, "详情页");
  assert.match(x.warning, /超出/);
  assert.deepEqual(x.fields, [["近战外观", 0]]);
});
test("sold, mismatched and stale offers cannot be compared", () => {
  for (const detail of [
    { status: "sold" },
    { status: "stale" },
    { detail_game: "其他", game_match: false },
  ]) {
    assert.equal(quote(listing, detail, 500).price, null);
  }
  assert.equal(
    quote(listing, { game_match: false, price: 10 }, 500).price,
    450,
  );
});
test("normalize club pricing units and reject incomplete inputs", () => {
  assert.equal(hourly({ amount: "20", unit: "round" }, 30), 40);
  assert.equal(hourly({ amount: "100", count: "2.5", unit: "pack" }), 40);
  assert.equal(hourly({ amount: "40", unit: "hour" }), 40);
  assert.equal(hourly({ amount: 20, unit: "round" }, 0), null);
  assert.equal(hourly({ amount: 20, unit: "pack" }), null);
  assert.equal(hourly({ amount: -2, unit: "hour" }), null);
});
