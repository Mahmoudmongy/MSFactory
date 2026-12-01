// Scope the remaining UI preference key by the verified authenticated profile.
// Operational factory data is loaded from Supabase; no legacy local workspace,
// sync queue, cloud copy or backup is migrated into the current application.
let activeUserId = null;
let wrapped = false;
let nativeGet, nativeSet, nativeRemove;

const isAccountScopedKey = (key) => key === "mgr6pref";

function mappedKey(key) {
  const value = String(key);
  return isAccountScopedKey(value) && activeUserId
    ? value + "::" + activeUserId
    : value;
}

export function scopeFactoryStorage(profile, storage = globalThis.localStorage) {
  if (!profile || profile.id == null || !String(profile.id).trim()) {
    throw new Error("A verified authenticated profile is required before loading factory data.");
  }
  if (!storage) throw new Error("Local storage is unavailable.");

  const id = String(profile.id).trim();
  const proto = Object.getPrototypeOf(storage);
  if (!wrapped) {
    nativeGet = proto.getItem;
    nativeSet = proto.setItem;
    nativeRemove = proto.removeItem;
    wrapped = true;
  }

  // Remove obsolete local-first workspace and queue remnants once. They are
  // no longer read or uploaded; Supabase is the sole operational data source.
  const cleanupFlag = "msfactory-legacy-workspace-cleaned-v2";
  if (nativeGet.call(storage, cleanupFlag) !== "1") {
    const staleKeys = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key === "mgr6-cloud-effect-tombstones" ||
          key === "factory-branding" ||
          key === "mgr6" ||
          key.startsWith("mgr6::") ||
          key === "mgr6-sync-pending" ||
          key === "mgr6-legacy-owner" ||
          key === "mgr6-legacy-unassigned" ||
          key.startsWith("mgr6-cloud-") ||
          key.startsWith("mgr6-backup-")) {
        staleKeys.push(key);
      }
    }
    for (const key of staleKeys) nativeRemove.call(storage, key);
    nativeSet.call(storage, cleanupFlag, "1");
  }

  activeUserId = id;
  if (!proto.__msFactoryAccountScope) {
    Object.defineProperty(proto, "__msFactoryAccountScope", { value: true, configurable: false });
    proto.getItem = function(key) { return nativeGet.call(this, mappedKey(key)); };
    proto.setItem = function(key, value) { return nativeSet.call(this, mappedKey(key), value); };
    proto.removeItem = function(key) { return nativeRemove.call(this, mappedKey(key)); };
  }
  return { userId: id };
}

export function getActiveFactoryStorageUser() {
  return activeUserId;
}
