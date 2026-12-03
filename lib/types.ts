// Types for the full app. The first version (the idea page) keeps its own copy in mvp/lib.

export type Speaker = "Crew" | "Patient" | "Bystander" | "Dispatch" | "Other"

// One piece of the transcript, with its offset from the start of the recording in seconds.
export type Segment = { start: number; end: number; text: string; speaker?: Speaker }

export type Vitals = {
  hr?: number
  sbp?: number
  dbp?: number
  rr?: number
  spo2?: number
  bgl?: number
  gcs?: number
  pain?: number
  temp?: number
}

export type EventKind = "milestone" | "vitals" | "care" | "patient" | "quote" | "marker"

export type PatientField = "age" | "sex" | "complaint" | "mental status" | "allergies" | "medications" | "history"

export type TimelineEvent = {
  id: string
  at: number // seconds from the start of the recording
  kind: EventKind
  label: string
  detail?: string
  source?: string // the transcript text it came from
  vitals?: Vitals
  field?: PatientField
  value?: string
  manual?: boolean // added or changed by hand
  voice?: boolean // came from an "Emzi, mark ..." voice command
  speaker?: Speaker
}

export const DISPOSITIONS = ["", "Treated and released", "Transported", "Refused care (AMA)", "Care transferred to ALS", "No patient found", "Cancelled"] as const
export type Disposition = (typeof DISPOSITIONS)[number]

export type ReportFields = {
  incidentNumber: string
  unit: string
  crew: string
  location: string
  disposition: Disposition
  destination: string
  format: "CHART" | "SOAP"
}

export type Call = {
  id: string
  title: string
  startedAt: number // wall-clock time the recording started
  duration: number
  segments: Segment[]
  markers: { at: number; label: string }[]
  removed: string[] // ids of found events the user threw out
  manual: TimelineEvent[] // events added by hand
  edits: Record<string, { at?: number; label?: string; detail?: string }> // changes to found events, by id
  patient: Partial<Record<PatientField, string>> // typed over what was heard
  report: ReportFields
  narrative?: string // the write-up, once edited by hand
  status: "draft" | "done"
  hasAudio: boolean
  sample?: boolean
  model?: string
  createdAt: number
  updatedAt: number
}

export type ModelId = "tiny" | "base" | "small"

export type Settings = {
  agency: string
  unit: string
  crew: string
  model: ModelId
  clock24: boolean
  quickMarks: string[]
}
