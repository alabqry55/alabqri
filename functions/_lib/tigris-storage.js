import { AwsClient } from "aws4fetch";

const ENDPOINT_HOST = "t3.storage.dev";
const validBucket = value => /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(String(value || ""));
const validKey = value => /^books\/[A-Za-z0-9_/-]{1,220}$/.test(String(value || ""));

function configuration(env) {
  const accessKeyId = String(env.TIGRIS_ACCESS_KEY_ID || "");
  const secretAccessKey = String(env.TIGRIS_SECRET_ACCESS_KEY || "");
  const bucket = String(env.TIGRIS_BUCKET || "");
  if (!accessKeyId || !secretAccessKey || !validBucket(bucket)) {
    throw new Error("TIGRIS_STORAGE_NOT_CONFIGURED");
  }
  return { accessKeyId, secretAccessKey, bucket };
}

function objectUrl(bucket, key) {
  const encodedKey = key.split("/").map(segment => encodeURIComponent(segment)).join("/");
  return `https://${bucket}.${ENDPOINT_HOST}/${encodedKey}`;
}

function clientFor(env) {
  const config = configuration(env);
  return {
    config,
    client: new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      service: "s3",
      region: "auto",
      retries: 1
    })
  };
}

export function isTigrisConfigured(env) {
  try { configuration(env); return true; } catch { return false; }
}

export async function putTigrisObject(env, key, bytes, metadata = {}) {
  if (!validKey(key)) throw new Error("TIGRIS_INVALID_OBJECT_KEY");
  const { config, client } = clientFor(env);
  const response = await client.fetch(objectUrl(config.bucket, key), {
    method: "PUT",
    headers: {
      "Content-Type": String(metadata.contentType || "application/octet-stream"),
      "Cache-Control": String(metadata.cacheControl || "private, no-store")
    },
    body: bytes
  });
  if (!response.ok) throw new Error("TIGRIS_PUT_FAILED_" + response.status);
  return { etag: response.headers.get("etag") || null };
}

export async function getTigrisObject(env, key) {
  if (!validKey(key)) throw new Error("TIGRIS_INVALID_OBJECT_KEY");
  const { config, client } = clientFor(env);
  const response = await client.fetch(objectUrl(config.bucket, key), { method: "GET" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("TIGRIS_GET_FAILED_" + response.status);
  return {
    body: response.body,
    size: Number(response.headers.get("content-length") || 0),
    httpEtag: response.headers.get("etag")
  };
}

export async function deleteTigrisObject(env, key) {
  if (!validKey(key)) throw new Error("TIGRIS_INVALID_OBJECT_KEY");
  const { config, client } = clientFor(env);
  const response = await client.fetch(objectUrl(config.bucket, key), { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error("TIGRIS_DELETE_FAILED_" + response.status);
  }
  return true;
}
