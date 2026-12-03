// One piece of the transcript, with its offset from the start of the recording in seconds.
export type Segment = { start: number; end: number; text: string }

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
}

export type PatientField = "age" | "sex" | "complaint" | "mental status" | "allergies" | "medications" | "history"

export type Session = {
  id: string
  title: string
  startedAt: number // wall-clock time the recording started
  duration: number
  segments: Segment[]
  markers: { at: number; label: string }[]
  removed: string[] // event ids the user threw out
  hasAudio: boolean
  sample?: boolean
}
