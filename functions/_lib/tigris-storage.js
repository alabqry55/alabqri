const ENDPOINT_HOST = "t3.storage.dev";
const REGION = "auto";
const SERVICE = "s3";
const encoder = new TextEncoder();
const validBucket = value => /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(String(value || ""));
const validKey = value => /^books\/[A-Za-z0-9_/-]{1,220}$/.test(String(value || ""));

function configuration(env) {
  const accessKeyId = String(env.TIGRIS_ACCESS_KEY_ID || "");
  const secretAccessKey = String(env.TIGRIS_SECRET_ACCESS_KEY || "");
  const bucket = String(env.TIGRIS_BUCKET || "");
  if (!accessKeyId || !secretAccessKey || !validBucket(bucket)) throw new Error("TIGRIS_STORAGE_NOT_CONFIGURED");
  return { accessKeyId, secretAccessKey, bucket };
}
function objectUrl(bucket, key) {
  const encodedKey = key.split("/").map(segment => encodeURIComponent(segment)).join("/");
  return "https://" + bucket + "." + ENDPOINT_HOST + "/" + encodedKey;
}
async function sha256Hex(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value || 0);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function hmac(key, value) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, encoder.encode(value)));
}
async function signingKey(secret, dateStamp) {
  const dateKey = await hmac(encoder.encode("AWS4" + secret), dateStamp);
  const regionKey = await hmac(dateKey, REGION);
  const serviceKey = await hmac(regionKey, SERVICE);
  return hmac(serviceKey, "aws4_request");
}
async function signedHeaders(config, url, method, payloadHash) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const signedHeadersValue = "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = "host:" + url.host + "\n" +
    "x-amz-content-sha256:" + payloadHash + "\n" +
    "x-amz-date:" + amzDate + "\n";
  const canonicalRequest = [method, url.pathname, url.searchParams.toString(), canonicalHeaders, signedHeadersValue, payloadHash].join("\n");
  const scope = dateStamp + "/" + REGION + "/" + SERVICE + "/aws4_request";
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256Hex(encoder.encode(canonicalRequest))].join("\n");
  const key = await signingKey(config.secretAccessKey, dateStamp);
  const signature = [...await hmac(key, stringToSign)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: "AWS4-HMAC-SHA256 Credential=" + config.accessKeyId + "/" + scope +
      ", SignedHeaders=" + signedHeadersValue + ", Signature=" + signature
  };
}
async function tigrisFetch(env, key, method, body, extraHeaders = {}) {
  if (!validKey(key)) throw new Error("TIGRIS_INVALID_OBJECT_KEY");
  const config = configuration(env);
  const url = new URL(objectUrl(config.bucket, key));
  const payloadHash = await sha256Hex(body || new Uint8Array());
  const authHeaders = await signedHeaders(config, url, method, payloadHash);
  return fetch(url, { method, headers: { ...extraHeaders, ...authHeaders }, ...(body ? { body } : {}) });
}
export function isTigrisConfigured(env) {
  try { configuration(env); return true; } catch { return false; }
}
export async function putTigrisObject(env, key, bytes, metadata = {}) {
  const response = await tigrisFetch(env, key, "PUT", bytes, {
    "Content-Type": String(metadata.contentType || "application/octet-stream"),
    "Cache-Control": String(metadata.cacheControl || "private, no-store")
  });
  if (!response.ok) throw new Error("TIGRIS_PUT_FAILED_" + response.status);
  return { etag: response.headers.get("etag") || null };
}
export async function getTigrisObject(env, key) {
  const response = await tigrisFetch(env, key, "GET");
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("TIGRIS_GET_FAILED_" + response.status);
  return { body: response.body, size: Number(response.headers.get("content-length") || 0), httpEtag: response.headers.get("etag") };
}
export async function deleteTigrisObject(env, key) {
  const response = await tigrisFetch(env, key, "DELETE");
  if (!response.ok && response.status !== 404) throw new Error("TIGRIS_DELETE_FAILED_" + response.status);
  return true;
}
