/* Persistent storage layer: IndexedDB, with localStorage / memory fallbacks. */
(function () {
  const NM = (window.NM = window.NM || {});
  const STORES = ['accounts', 'trades', 'rules', 'ruleLogs', 'meta'];
  let idb = null;
  let mode = 'indexeddb';
  const mem = {};

  const lsGet = (s) => { try { return JSON.parse(localStorage.getItem('nm:' + s) || '{}'); } catch (e) { return {}; } };
  const lsSet = (s, o) => localStorage.setItem('nm:' + s, JSON.stringify(o));
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const store = (s, rw) => idb.transaction(s, rw ? 'readwrite' : 'readonly').objectStore(s);

  async function init() {
    try {
      if (!window.indexedDB) throw new Error('IndexedDB unavailable');
      idb = await new Promise((res, rej) => {
        const r = indexedDB.open('nish-markets', 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          STORES.forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('blocked'));
      });
      mode = 'indexeddb';
    } catch (e) {
      try { localStorage.setItem('nm:t', '1'); localStorage.removeItem('nm:t'); mode = 'localstorage'; }
      catch (e2) { mode = 'memory'; }
    }
    try { if (navigator.storage && navigator.storage.persist) NM.persisted = await navigator.storage.persist(); } catch (e) { /* ignore */ }
    return mode;
  }

  async function all(s) {
    if (mode === 'indexeddb') return req(store(s).getAll());
    if (mode === 'localstorage') return Object.values(lsGet(s));
    return Object.values(mem[s] || {});
  }
  async function put(s, o) { return putMany(s, [o]); }
  async function putMany(s, arr) {
    if (!arr.length) return;
    if (mode === 'indexeddb') {
      return new Promise((res, rej) => {
        const t = idb.transaction(s, 'readwrite');
        const st = t.objectStore(s);
        arr.forEach((o) => st.put(o));
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('Transaction aborted'));
      });
    }
    if (mode === 'localstorage') { const o = lsGet(s); arr.forEach((x) => { o[x.id] = x; }); lsSet(s, o); return; }
    mem[s] = mem[s] || {}; arr.forEach((x) => { mem[s][x.id] = x; });
  }
  async function del(s, id) { return delMany(s, [id]); }
  async function delMany(s, ids) {
    if (!ids.length) return;
    if (mode === 'indexeddb') {
      return new Promise((res, rej) => {
        const t = idb.transaction(s, 'readwrite');
        const st = t.objectStore(s);
        ids.forEach((i) => st.delete(i));
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
      });
    }
    if (mode === 'localstorage') { const o = lsGet(s); ids.forEach((i) => delete o[i]); lsSet(s, o); return; }
    ids.forEach((i) => { if (mem[s]) delete mem[s][i]; });
  }
  async function clear(s) {
    if (mode === 'indexeddb') return req(store(s, true).clear());
    if (mode === 'localstorage') return lsSet(s, {});
    mem[s] = {};
  }

  NM.DB = { init, all, put, putMany, del, delMany, clear, STORES, get mode() { return mode; } };
})();
