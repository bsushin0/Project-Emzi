"use client"

import { DEFAULT_SETTINGS, upgradeCall } from "./defaults"
import type { Call, Settings } from "./types"

// Calls and settings are kept in this browser's localStorage. Recordings go in IndexedDB.
// Nothing is sent to a server.
const CALLS = "emzi-app-v1:calls"
const SETTINGS = "emzi-app-v1:settings"

export function readCalls(): Call[] {
  try {
    const raw = localStorage.getItem(CALLS)
    if (!raw) return []
    return (JSON.parse(raw) as Call[]).map(upgradeCall)
  } catch {
    return []
  }
}

export function writeCalls(calls: Call[]): boolean {
  try {
    localStorage.setItem(CALLS, JSON.stringify(calls))
    return true
  } catch {
    return false
  }
}

export function readSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS)
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function writeSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(s))
  } catch {}
}

const DB = "emzi-app-audio"
const STORE = "recordings"

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export const saveAudio = (id: string, blob: Blob) =>
  run("readwrite", (s) => s.put(blob, id))
    .then(() => true)
    .catch(() => false)
export const loadAudio = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined)
export const deleteAudio = (id: string) => run("readwrite", (s) => s.delete(id)).catch(() => undefined)
export const clearAudio = () => run("readwrite", (s) => s.clear()).catch(() => undefined)

export async function storageUse(): Promise<{ used: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.()
    if (!e || e.usage === undefined || e.quota === undefined) return null
    return { used: e.usage, quota: e.quota }
  } catch {
    return null
  }
}

export function download(name: string, data: string | Blob, type = "text/plain") {
  const url = URL.createObjectURL(typeof data === "string" ? new Blob([data], { type }) : data)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })

export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : n < 1024 ** 3 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(1)} GB`)
