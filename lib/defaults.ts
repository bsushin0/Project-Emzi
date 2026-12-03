import type { Call, ReportFields, Settings } from "./types.ts"

export const DEFAULT_REPORT: ReportFields = {
  incidentNumber: "",
  unit: "",
  crew: "",
  location: "",
  disposition: "",
  destination: "",
  format: "CHART",
}

export const DEFAULT_QUICK_MARKS = ["Patient contact", "CPR started", "AED shock", "Medication given", "Patient moved", "Care transferred"]

export const DEFAULT_SETTINGS: Settings = {
  agency: "",
  unit: "",
  crew: "",
  model: "base",
  clock24: true,
  quickMarks: DEFAULT_QUICK_MARKS,
}

export const MODELS: Record<Settings["model"], { id: string; label: string; size: string }> = {
  tiny: { id: "Xenova/whisper-tiny.en", label: "Fast", size: "smallest download" },
  base: { id: "Xenova/whisper-base.en", label: "Balanced", size: "medium download" },
  small: { id: "Xenova/whisper-small.en", label: "Most accurate", size: "largest download, slowest" },
}

export function newCall(fields: Partial<Call> & Pick<Call, "id" | "title" | "startedAt">, settings: Settings): Call {
  const now = Date.now()
  return {
    duration: 0,
    segments: [],
    markers: [],
    removed: [],
    manual: [],
    edits: {},
    patient: {},
    report: { ...DEFAULT_REPORT, unit: settings.unit, crew: settings.crew },
    status: "draft",
    hasAudio: false,
    createdAt: now,
    updatedAt: now,
    ...fields,
  }
}

// Older saves may be missing fields added later. Fill them so the app never reads undefined.
export function upgradeCall(c: Partial<Call> & { id: string }): Call {
  return {
    title: "Untitled call",
    startedAt: Date.now(),
    duration: 0,
    segments: [],
    markers: [],
    removed: [],
    manual: [],
    edits: {},
    patient: {},
    status: "draft",
    hasAudio: false,
    createdAt: c.startedAt ?? Date.now(),
    updatedAt: c.startedAt ?? Date.now(),
    ...c,
    report: { ...DEFAULT_REPORT, ...(c.report ?? {}) },
  } as Call
}
