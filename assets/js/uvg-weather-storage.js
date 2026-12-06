import { SAVE_KEY } from "./uvg-weather-timeline.js";

const STORE = "weather";

export function openWeatherStorage() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SAVE_KEY, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Another tab has blocked access to the weather save."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

export function readWeatherSave(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(SAVE_KEY);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
}

export function replaceWeatherSave(db, expected, raw) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const request = store.get(SAVE_KEY);
    let conflicted = false;
    request.onsuccess = () => {
      if ((request.result ?? null) !== expected) {
        conflicted = true;
        return;
      }
      if (raw === null) store.delete(SAVE_KEY);
      else store.put(raw, SAVE_KEY);
    };
    transaction.oncomplete = () => resolve(!conflicted);
    transaction.onabort = () => reject(transaction.error);
  });
}
