import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { isValidUid } from "../panel-plugins/qoder-accounts.mjs";

const projectDir = path.resolve(import.meta.dirname, "..");
const read = (rel) => fs.readFileSync(path.join(projectDir, rel), "utf8");

test("scripts/mimo.mjs uses node (runNode) rather than PowerShell for doctor.mjs", () => {
  const src = read("scripts/mimo.mjs");
  assert.doesNotMatch(src, /runPowerShell\(paths\.doctor/);
  assert.match(src, /function runNode\(/);
  assert.match(src, /runNode\(paths\.doctor/);
});

test("bridge.mjs fixes static regressions (no chatBodyForUsage, no recursion, sub-key allows, Trae detection)", () => {
  const src = read("bridge.mjs");
  assert.equal(src.includes("chatBodyForUsage"), false, "undeclared chatBodyForUsage must be removed");
  assert.match(src, /function isMimoUpstream\(\)\s*\{\s*const route = currentRoute\(\);\s*return route \? route\.kind === "mimo" : UPSTREAM_KIND === "mimo";/);
  assert.match(src, /apiKeyStore\.allows\(/);
  assert.match(src, /function isTraeUpstream\(upstream\)/);
  assert.match(src, /capabilities\?\.enrichModels === "trae"/);
  assert.match(src, /if \(!RAW_CHAT && !routing\.enabled\) normalizeModel\(chatBody\);/);
});

test("panel.mjs enforces loopback Host + cross-origin checks and does not expose plaintext keys in /api/config", () => {
  const src = read("panel.mjs");
  assert.match(src, /PANEL_ALLOWED_HOSTS/);
  assert.match(src, /forbidden host header; panel only accepts loopback requests/);
  assert.match(src, /sec-fetch-site/);
  assert.match(src, /forbidden cross-origin request/);
  const configBlock = src.slice(src.indexOf('url.pathname === "/api/config"'), src.indexOf('url.pathname === "/api/switch"'));
  assert.doesNotMatch(configBlock, /\bapiKey\s*:\s*key\b/, "GET /api/config must not leak plaintext apiKey");
  assert.doesNotMatch(configBlock, /\n\s*gatewayApiKey\s*,/, "GET /api/config must not leak plaintext gatewayApiKey");
  assert.match(configBlock, /apiKeyMasked/);
  assert.match(configBlock, /gatewayApiKeySet/);
});

test("qoder-bridge.mjs enforces loopback Host header", () => {
  const src = read("qoder-bridge.mjs");
  assert.match(src, /QODER_ALLOWED_HOSTS/);
  assert.match(src, /forbidden host header/);
});

test("panel plugins reject path-traversal UIDs", () => {
  for (const bad of ["", "   ", "../evil", "..\\evil", "a/b", "a\\b", "..", "user..id"]) {
    assert.equal(isValidUid(bad), false, `expected invalid uid: ${JSON.stringify(bad)}`);
  }
  for (const good of ["123456", "user_01", "acct-abc.1"]) {
    assert.equal(isValidUid(good), true, `expected valid uid: ${JSON.stringify(good)}`);
  }

  const wbSrc = read("panel-plugins/workbuddy-credits.mjs");
  assert.match(wbSrc, /function isValidUid\(uid\)/);
  assert.match(wbSrc, /if \(!isValidUid\(uid\)\) throw new Error\("无效 uid"\)/);
});
