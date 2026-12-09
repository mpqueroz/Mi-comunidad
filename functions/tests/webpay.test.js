"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {createWebpayClient, verifyAuthorization, validCheckoutUrl} = require("../webpay");
const config = {environment:"integration", commerceCode:"597055555532",
  apiKey:"fake-for-unit-tests", returnUrl:"https://example.org/webpay-return"};
const order = {buyOrder:"mc-123",sessionId:"session-123",amount:800000};
const authorized = {status:"AUTHORIZED",response_code:0,buy_order:order.buyOrder,
  session_id:order.sessionId,amount:order.amount,authorization_code:"123456"};
test("accepts only matching authorized payment", () => {
  assert.equal(verifyAuthorization(authorized,order),true);
  for (const patch of [{status:"FAILED"},{status:"NULLIFIED"},{response_code:-1},
    {response_code:"0"},{amount:1},{amount:"800000"},{buy_order:"other"},
    {session_id:"other"},{authorization_code:""}]) {
    assert.equal(verifyAuthorization({...authorized,...patch},order),false);
  }
  assert.equal(verifyAuthorization(null,order),false);
});
test("restricts redirect to exact environment and Webpay path", () => {
  const valid = "https://webpay3gint.transbank.cl/webpayserver/initTransaction";
  assert.equal(validCheckoutUrl(valid,"integration"),true);
  assert.equal(validCheckoutUrl(valid,"production"),false);
  for (const bad of ["http://webpay3gint.transbank.cl/webpayserver/initTransaction",
    "https://webpay3gint.transbank.cl.evil.org/webpayserver/initTransaction",
    "https://webpay3gint.transbank.cl/other",valid+"?x=1",valid+"#foo",
    valid.replace("https://","https://evil@")]) {
    assert.equal(validCheckoutUrl(bad,"integration"),false);
  }
});
test("create, commit and status use server API and correct verbs", async () => {
  const calls=[];
  const client=createWebpayClient(config,async (url,opts)=>{
    calls.push({url,opts});
    return {ok:true,json:async()=>opts.method==="POST"?
      {token:"test-token",url:"https://webpay3gint.transbank.cl/webpayserver/initTransaction"}:authorized};
  });
  const checkout=await client.create(order);
  assert.equal(checkout.token,"test-token");
  assert.equal(verifyAuthorization(await client.commit(checkout.token),order),true);
  await client.status(checkout.token);
  assert.deepEqual(calls.map(c=>c.opts.method),["POST","PUT","GET"]);
  assert.equal(calls[0].url,"https://webpay3gint.transbank.cl/rswebpaytransaction/api/webpay/v1.2/transactions");
  assert.deepEqual(JSON.parse(calls[0].opts.body),{buy_order:order.buyOrder,
    session_id:order.sessionId,amount:800000,return_url:config.returnUrl});
  assert.equal(calls[0].opts.headers["Tbk-Api-Key-Id"],config.commerceCode);
  assert.equal(calls[0].opts.headers["Tbk-Api-Key-Secret"],config.apiKey);
  assert.equal(calls[1].url,calls[0].url+"/test-token");
  assert.equal(calls[0].opts.redirect,"error");
  await assert.rejects(client.commit("../malicious"),/Token/);
  await assert.rejects(client.create({...order,amount:0}),/Orden/);
  assert.equal(calls.length,3);
});
test("invalid config and unknown creation outcomes fail closed",async()=>{
  assert.throws(()=>createWebpayClient({...config,environment:"unknown"}),/Configuración/);
  assert.throws(()=>createWebpayClient({...config,returnUrl:"http://example.org"}),/URL/);
  let count=0;
  const client=createWebpayClient(config,async()=>{count++;throw new Error("timeout");});
  await assert.rejects(client.create(order),/timeout/);
  assert.equal(count,1);
  const wrong=createWebpayClient(config,async()=>({ok:true,json:async()=>({token:"t",url:"https://evil.org"})}));
  await assert.rejects(wrong.create(order),/Respuesta/);
});
