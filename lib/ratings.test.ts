import assert from "node:assert/strict";
import { test } from "node:test";

import { averageStars, missingParts, publicName, ratingSchema, type RatingInput } from "./ratings.ts";

const ID = "3f0e8a52-6c1d-4b7e-9a34-0d5c2b1e7f68";
const ok: RatingInput = {
  sales_id: ID, sales_stars: 5, sales_comment: "", master_id: ID, master_stars: 4, master_comment: "", place_stars: 3, place_comment: "",
};

test("bắt buộc chọn người và chấm sao, góp ý để trống được", () => {
  assert.deepEqual(missingParts(ok), {});
  assert.deepEqual(missingParts({ ...ok, sales_id: "", sales_stars: 0, master_stars: 0, place_stars: 0 }), { sales: "person", master: "stars", place: "stars" });
  assert.equal(ratingSchema.safeParse(ok).success, true);
});

test("server từ chối dữ liệu sai", () => {
  for (const bad of [{ sales_id: "" }, { master_id: "x" }, { place_stars: 0 }, { sales_stars: 6 }, { master_stars: 2.5 }, { place_comment: "a".repeat(501) }])
    assert.equal(ratingSchema.safeParse({ ...ok, ...bad }).success, false, JSON.stringify(bad).slice(0, 40));
});

test("điểm trung bình", () => {
  assert.equal(averageStars([], "sales"), null);
  assert.equal(averageStars([ok, { ...ok, sales_stars: 2 }], "sales"), 3.5);
});

test("tên hiện cho khách bỏ đuôi KTV", () => {
  assert.equal(publicName("Lan KTV"), "Lan");
  assert.equal(publicName("Angel"), "Angel");
});
