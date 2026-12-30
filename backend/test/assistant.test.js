const test = require("node:test");
const assert = require("node:assert/strict");
const Product = require("../src/models/productModel");
const Review = require("../src/models/reviewModel");
const assistant = require("../src/controllers/assistant");

async function run(body) {
  const res = {
    code: 200,
    status(code) { this.code = code; return this; },
    json(value) { this.value = value; }
  };
  await assistant({ip:"127.0.0.1",body},res);
  return res;
}

test("chat validates input and returns a safe status when disabled",async t => {
  const key = process.env.GROQ_API_KEY;
  t.after(() => { if (key) process.env.GROQ_API_KEY = key; });
  delete process.env.GROQ_API_KEY;
  assert.equal((await run({message:"Hi",history:[null]})).code,400);
  assert.equal((await run({message:"Hi"})).code,503);
});

test("Groq chat forwards conversation, limits picks and handles upstream errors",async t => {
  const key = process.env.GROQ_API_KEY;
  t.after(() => { if (key) process.env.GROQ_API_KEY = key; else delete process.env.GROQ_API_KEY; });
  process.env.GROQ_API_KEY = "test-only";
  t.mock.method(Product,"find",filter => {
    assert.deepEqual(filter,{stock:{$gt:0}});
    return {sort:()=>({limit:async()=>[{_id:"a",title:"Chair",price:90}]})};
  });
  t.mock.method(Review,"aggregate",async()=>[]);
  const history = [{text:"Furniture",reply:"Would a chair work?"}];
  const mock = t.mock.method(global,"fetch",async(url,options) => {
    assert.equal(url,"https://api.groq.com/openai/v1/chat/completions");
    const payload = JSON.parse(options.body);
    const context = JSON.parse(payload.messages[1].content);
    assert.deepEqual(context.history,history);
    assert.equal(context.catalog[0].price,90);
    const content = JSON.stringify({reply:"Try this chair.",picks:[0,0,-1,42,"0"]});
    return {ok:true,json:async()=>({choices:[{message:{content}}]})};
  });
  const body = {message:"Under 100",history};
  assert.deepEqual((await run(body)).value,{reply:"Try this chair.",ids:["a"]});
  mock.mock.mockImplementation(async()=>({ok:false}));
  assert.equal((await run(body)).code,502);
});
