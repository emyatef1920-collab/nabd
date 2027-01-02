import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN_ALLOWLIST_STORAGE_KEY, resolveAdminStatus } from "../../admin/admin-config.js";
import {
  ADMIN_ALLOWLIST_STORAGE_KEY as PUBLIC_ALLOWLIST_STORAGE_KEY,
  resolveAdminStatus as resolvePublicAdminStatus
} from "../../public/admin/admin-config.js";

test("authenticated profiles resolve without errors in source and deployed admin config", () => {
  const previousLocalStorage = globalThis.localStorage;
  const allowlist = JSON.stringify({ emails: ["admin@example.com"] });
  globalThis.localStorage = {
    getItem(key) {
      return key === ADMIN_ALLOWLIST_STORAGE_KEY || key === PUBLIC_ALLOWLIST_STORAGE_KEY
        ? allowlist
        : null;
    }
  };

  try {
    for (const resolve of [resolveAdminStatus, resolvePublicAdminStatus]) {
      assert.deepEqual(resolve({
        uid: "regular-user",
        email: "user@example.com",
        emailVerified: true
      }), { isAdmin: false, adminSource: "none" });
      assert.deepEqual(resolve({
        uid: "admin-user",
        email: " ADMIN@example.com ",
        emailVerified: true
      }), { isAdmin: true, adminSource: "email" });
      assert.deepEqual(resolve({
        uid: "unverified-admin",
        email: "admin@example.com",
        emailVerified: false
      }), { isAdmin: false, adminSource: "none" });
    }
  } finally {
    if (previousLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = previousLocalStorage;
    }
  }
});
