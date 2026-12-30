import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ensureClubSnapshots,
  saveClubFeedback,
  saveClubSubmission,
  validateClubFeedback,
  validateClubSubmission,
} from "../worker/db.js";

test("validateClubSubmission enforces name, contact, and valid URL", () => {
  assert.equal(validateClubSubmission({ club_name: "A", contact_channel: "vx123" }).ok, false);
  assert.equal(validateClubSubmission({ club_name: "星辰电竞" }).ok, false);
  assert.equal(
    validateClubSubmission({
      club_name: "星辰电竞",
      contact_channel: "WX: star888",
      source_url: "ftp://bad.example.com",
    }).ok,
    false,
  );
  const ok = validateClubSubmission({
    club_name: "星辰电竞",
    service_types: ["护航保底", "跑刀单"],
    contact_channel: "WX: star888",
    source_url: "https://example.com/price",
    note: "炸单+20W",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.service_types, "护航保底,跑刀单");
});

test("saveClubSubmission and saveClubFeedback degrade honestly when D1 is unbound", async () => {
  const sub = await saveClubSubmission({}, {
    club_name: "星辰电竞",
    contact_channel: "WX: star888",
  });
  assert.equal(sub.ok, true);
  assert.equal(sub.saved, false);
  assert.equal(sub.reason, "db_not_configured");
  assert.match(sub.message, /复制/);

  assert.equal(validateClubFeedback({ offer_id: "o1", club: "c1", kind: "invalid" }).ok, false);
  const fb = await saveClubFeedback({}, { offer_id: "o1", club: "c1", kind: "price_up" });
  assert.equal(fb.ok, true);
  assert.equal(fb.saved, false);
  assert.equal(fb.reason, "db_not_configured");
});

test("ensureClubSnapshots appends history only on new or changed prices when D1 is bound", async () => {
  const queries = [];
  const mockDB = {
    prepare(sql) {
      return {
        sql,
        args: [],
        bind(...args) {
          this.args = args;
          return this;
        },
        async all() {
          if (sql.includes("SELECT id, price_cents")) {
            return { results: [{ id: "same-1", price_cents: 8800 }] };
          }
          if (sql.includes("FROM club_price_history")) {
            return {
              results: [{ offer_id: "same-1", min_7d: 8800, max_7d: 9800, pts: 3 }],
            };
          }
          if (sql.includes("FROM club_feedback")) {
            return { results: [{ offer_id: "same-1", kind: "verified_good", cnt: 2 }] };
          }
          return { results: [] };
        },
      };
    },
    async batch(stmts) {
      queries.push(...stmts);
      return [];
    },
  };

  const res = await ensureClubSnapshots(
    { DB: mockDB },
    [
      { id: "same-1", club: "卓趣互娱", title: "A", category: "escort", price: 88, source_url: "https://a" },
      { id: "new-2", club: "棠舟电竞", title: "B", category: "escort", price: 268, source_url: "https://b" },
    ],
  );
  assert.equal(res.saved, true);
  assert.equal(res.inserted_history, 1);
  assert.equal(res.offers[0].history_7d.is_lowest_7d, true);
  assert.equal(res.offers[0].feedback_counts.verified_good, 2);
  assert.ok(queries.length === 3);
});
