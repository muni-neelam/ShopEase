import test from "node:test";
import assert from "node:assert/strict";
import { answer, collections, recommend } from "../src/pages/Products/shopping.js";

const products = ["Cedar","Rose","Lily","Jasmine","Sofa","Chair"].map((title,i) => ({
  _id: String(i), title, category:i < 4 ? "fragrances" : "furniture",
  price:[120,90,150,10,25,60][i], stock:i === 3 ? 0 : 1, rating:i === 0 ? 5 : 4
}));

test("homepage uses real signals and filters unavailable or purchased suggestions", () => {
  assert.deepEqual(collections(products,[],[],[],[]),[]);
  const groups = collections(products,["2","0"],[{status:"Delivered",items:[{product:"4"}]}],["1"],["3","4","5"]);
  const byName = Object.fromEntries(groups.map(([title,items])=>[title,items.map(p=>p._id)]));
  assert.deepEqual(byName["Recently viewed"],["2","0"]);
  assert.deepEqual(byName["Frequently bought together"],["5"]);
  assert.ok(byName["Inspired by your wishlist"].includes("0"));
  assert.ok(!byName["Recommended for you"].includes("4"));
});

test("assistant preserves budget and category across refinements", () => {
  const start = answer(products,"Can you recommend perfumes?");
  const budget = answer(products,"under ₹150",start.state);
  const cheap = answer(products,"Cheapest first",budget.state);
  assert.deepEqual(cheap.hits.map(p => p.title),["Rose","Cedar"]);
  assert.equal(answer(products,"Top rated",cheap.state).hits[0].title,"Cedar");
  assert.equal(answer(products,"up to ₹150",budget.state).hits.length,3);
  assert.equal(answer(products,"show me a couch",cheap.state).hits[0].title,"Sofa");
  assert.equal(answer(products,"under ₹10",budget.state).hits.length,0);
});

test("purchase and view signals exclude seen, bought and unavailable items", () => {
  const orders = [{status:"Delivered",items:[{product:products[4]}]},
    {status:"Cancelled",items:[{product:"1"}]}];
  const picks = recommend(products,["0"],orders);
  assert.deepEqual(picks.map(p => p.title),["Chair","Rose","Lily"]);
  assert.deepEqual(recommend(products,[],orders.slice(1)),[]);
});
