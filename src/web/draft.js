/**
 * Autosaved drafts - the label on screen, kept across reloads and crashes
 *
 * IndexedDB rather than localStorage: labels embed their images, and the
 * ~5 MB localStorage allowance is shared with the designs people saved on
 * purpose. An autosave must never be the reason a deliberate save fails.
 *
 * Each tab owns one draft, found through an id in sessionStorage. A reload
 * keeps that id, so two tabs open on different labels do not overwrite each
 * other. A tab with no id is a new visit, and picks up the most recent draft
 * that has anything on it.
 */

const DB_NAME = 'phomymo';
const STORE = 'drafts';
const TAB_KEY = 'phomymo_draft_tab';

// Enough for a few tabs plus recent visits, without keeping old images forever
const MAX_DRAFTS = 5;

let dbPromise = null;
let memoryTabId = null;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Reopen on the next call rather than failing forever if the browser
      // closes the connection or another version of the app upgrades it
      db.onversionchange = () => { db.close(); dbPromise = null; };
      db.onclose = () => { dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => { dbPromise = null; reject(request.error); };
  });
  return dbPromise;
}

/** This tab's draft id, or null on a new visit */
function getTabId() {
  try {
    return sessionStorage.getItem(TAB_KEY) || memoryTabId;
  } catch {
    return memoryTabId;
  }
}

/** This tab's draft id, creating one if this is a new visit */
function claimTabId() {
  const existing = getTabId();
  if (existing) return existing;

  memoryTabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  try {
    sessionStorage.setItem(TAB_KEY, memoryTabId);
  } catch { /* storage blocked: the in-memory id lasts as long as the page */ }
  return memoryTabId;
}

function allDrafts(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Store this tab's draft
 * @param {string} json - The serialized label
 * @param {boolean} hasContent - Whether a new visit should be offered it
 * @returns {Promise<void>} Resolves once it is durably stored
 */
export async function saveDraft(json, hasContent) {
  const db = await openDb();
  const id = claimTabId();

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.put({ id, json, hasContent, updatedAt: Date.now() });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
    // The page may be on its way out; do not wait for the event loop to
    // notice there is nothing left to do in this transaction
    tx.commit?.();
  });
}

/**
 * Find the draft to restore, and drop the ones too old to matter
 * @returns {Promise<string|null>} The serialized label
 */
export async function loadDraft() {
  const db = await openDb();
  const drafts = (await allDrafts(db)).sort((a, b) => b.updatedAt - a.updatedAt);

  const id = getTabId();
  const draft = id
    ? drafts.find(d => d.id === id)
    : drafts.find(d => d.hasContent);

  const stale = drafts.slice(MAX_DRAFTS).filter(d => d !== draft);
  if (stale.length > 0) {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
    stale.forEach(d => store.delete(d.id));
  }

  return draft?.json ?? null;
}
