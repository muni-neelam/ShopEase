import test from "node:test";
import assert from "node:assert/strict";
import { indexCatalog } from "../src/pages/Products/discovery.js";

const item = { _id: "1", title: "Rose perfume", price: 150, category: "fragrances", stock: 2 };
const other = { ...item, _id: "2", title: "Ocean perfume", price: 100 };
const close = { ...item, _id: "3", title: "Rose mist", description: "Rose perfume" };
const catalog = indexCatalog([other, item, close]);

test("search ranks relevant results and handles empty or unknown terms", () => {
  assert.equal(catalog.search("ROSE perfume")[0], item);
  assert.deepEqual(catalog.search(""), [other, item, close]);
  assert.deepEqual(catalog.search("laptop"), []);
});

test("budget constraints distinguish exclusive and inclusive limits", () => {
  assert.deepEqual(catalog.search("perfume under ₹150"), [other]);
  assert.equal(catalog.search("up to 150").length, 3);
  assert.deepEqual(catalog.search("below 100"), []);
});

test("similarity excludes current, unavailable and unrelated products", () => {
  const products = [other, item, close, { ...item, _id: "4", stock: 0 },
    { ...item, _id: "5", category: "books" }];
  assert.deepEqual(indexCatalog(products).similar(item), [close, other]);
});
