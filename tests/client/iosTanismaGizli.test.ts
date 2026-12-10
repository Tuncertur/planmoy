// 10.12: 18+ tanışma profili iOS uygulamasında kapalı; web ve Android'de açık.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { datingProfileAvailable, isIosApp } from "../../src/lib/platformFeatures.ts";

const ios = { isNativePlatform: () => true, getPlatform: () => "ios" };
const android = { isNativePlatform: () => true, getPlatform: () => "android" };
const web = { isNativePlatform: () => false, getPlatform: () => "web" };

test("iOS uygulamasında tanışma profili kapalı", () => {
  assert.equal(isIosApp(ios), true);
  assert.equal(datingProfileAvailable(ios), false);
});
test("web ve Android'de açık", () => {
  assert.equal(datingProfileAvailable(android), true);
  assert.equal(datingProfileAvailable(web), true);
});
test("platform tespit edilemezse kapalı (fail-closed)", () => {
  assert.equal(datingProfileAvailable(null), false);
  assert.equal(datingProfileAvailable({}), false);
  assert.equal(datingProfileAvailable({ getPlatform: () => { throw new Error("x"); } }), false);
  assert.equal(datingProfileAvailable({ getPlatform: () => "bilinmeyen" }), false);
  assert.equal(isIosApp({ getPlatform: () => { throw new Error("x"); } }), true);
});
test("varsayılan kaynak pakete gömülü @capacitor/core (web'de 'web' döner)", async () => {
  const src = readFileSync("src/lib/platformFeatures.ts", "utf8");
  assert.match(src, /import \{ Capacitor \} from "@capacitor\/core";/);
  const { Capacitor } = await import("@capacitor/core");
  assert.equal(Capacitor.getPlatform(), "web");
  assert.equal(datingProfileAvailable(), true);
});
test("menü öğesi, görünüm ve /profile/:token rotası kapıya bağlı", () => {
  const d = readFileSync("src/screens/Dashboard.tsx", "utf8");
  const a = readFileSync("src/App.tsx", "utf8");
  assert.match(d, /\.\.\.\(datingProfileAvailable\(\) \? \[\{ id: "profile-share"/);
  assert.doesNotMatch(d, /^\s*\{ id: "profile-share", icon/m);
  assert.match(d, /view === "profile-share" && datingProfileAvailable\(\) &&/);
  assert.match(a, /\{datingProfileAvailable\(\) && <Route path="\/profile\/:token"/);
});
