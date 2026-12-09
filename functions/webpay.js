"use strict";
// Webpay Plus REST (pago normal), adaptador de servidor. No exporta Cloud Functions
// ni activa cobros. La conciliación y la licencia se integrarán por separado.
const HOSTS = Object.freeze({
  integration: "webpay3gint.transbank.cl",
  production: "webpay3g.transbank.cl",
});
const PATH = "/rswebpaytransaction/api/webpay/v1.2/transactions";
const tokenValid = token => typeof token === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(token);
function validCheckoutUrl(value, environment) {
  try {
    const url = new URL(value);
    return Boolean(HOSTS[environment]) && url.protocol === "https:" &&
      url.hostname === HOSTS[environment] && !url.port && !url.username &&
      !url.password && !url.search && !url.hash &&
      url.pathname === "/webpayserver/initTransaction";
  } catch { return false; }
}
function validateOrder(order) {
  if (!order || typeof order.buyOrder !== "string" ||
      !/^[a-zA-Z0-9_-]{1,26}$/.test(order.buyOrder) ||
      typeof order.sessionId !== "string" || !/^[a-zA-Z0-9_-]{1,61}$/.test(order.sessionId) ||
      !Number.isSafeInteger(order.amount) || order.amount <= 0) {
    throw new TypeError("Orden Webpay inválida");
  }
}
function verifyAuthorization(result, order) {
  try { validateOrder(order); } catch { return false; }
  return Boolean(result && result.status === "AUTHORIZED" &&
    result.response_code === 0 && result.buy_order === order.buyOrder &&
    result.session_id === order.sessionId && result.amount === order.amount &&
    typeof result.authorization_code === "string" && result.authorization_code.trim());
}
function createWebpayClient(config, request = globalThis.fetch) {
  const {environment, commerceCode, apiKey, returnUrl} = config || {};
  if (!Object.hasOwn(HOSTS, environment) || typeof commerceCode !== "string" ||
      !/^\d{12}$/.test(commerceCode) || typeof apiKey !== "string" || !apiKey.trim()) {
    throw new TypeError("Configuración Webpay incompleta");
  }
  const callback = new URL(returnUrl);
  if (callback.protocol !== "https:" || callback.username || callback.password ||
      callback.port || callback.hash || callback.href.length > 256) {
    throw new TypeError("URL de retorno Webpay inválida");
  }
  const origin = "https://" + HOSTS[environment];
  async function call(method, suffix = "", body) {
    const response = await request(origin + PATH + suffix, {
      method, redirect: "error",
      headers: {"Tbk-Api-Key-Id":commerceCode, "Tbk-Api-Key-Secret":apiKey,
        "Content-Type":"application/json", "Accept":"application/json"},
      ...(body === undefined ? {} : {body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      const error = new Error("Webpay respondió " + response.status);
      error.httpStatus = response.status;
      throw error;
    }
    return response.json();
  }
  function suffix(token) {
    if (!tokenValid(token)) throw new TypeError("Token Webpay inválido");
    return "/" + encodeURIComponent(token);
  }
  return Object.freeze({
    async create(order) {
      validateOrder(order);
      // Si falla o expira esta petición, no repetirla automáticamente.
      const result = await call("POST", "", {buy_order:order.buyOrder,
        session_id:order.sessionId, amount:order.amount, return_url:callback.href});
      if (!tokenValid(result?.token) || !validCheckoutUrl(result.url, environment)) {
        throw new Error("Respuesta de inicio Webpay inválida");
      }
      return {token:result.token, url:result.url};
    },
    async commit(token) { return call("PUT", suffix(token)); },
    async status(token) { return call("GET", suffix(token)); },
  });
}
module.exports = {createWebpayClient, verifyAuthorization, validCheckoutUrl, tokenValid};
