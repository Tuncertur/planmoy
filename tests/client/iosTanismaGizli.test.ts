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
test("web ve Android'de açık; Capacitor yoksa web sayılır", () => {
  assert.equal(datingProfileAvailable(android), true);
  assert.equal(datingProfileAvailable(web), true);
  assert.equal(datingProfileAvailable(null as never), true);
  assert.equal(isIosApp({ isNativePlatform: () => { throw new Error("x"); } }), false);
});
test("menü öğesi, görünüm ve /profile/:token rotası kapıya bağlı", () => {
  const d = readFileSync("src/screens/Dashboard.tsx", "utf8");
  const a = readFileSync("src/App.tsx", "utf8");
  assert.match(d, /\.\.\.\(datingProfileAvailable\(\) \? \[\{ id: "profile-share"/);
  assert.doesNotMatch(d, /^\s*\{ id: "profile-share", icon/m);
  assert.match(d, /view === "profile-share" && datingProfileAvailable\(\) &&/);
  assert.match(a, /\{datingProfileAvailable\(\) && <Route path="\/profile\/:token"/);
});
