package com.sushinbandha.emzi.model

import kotlinx.serialization.Serializable

// Mirrors lib/types.ts in the web app, so a call moves between phone and desktop as the same JSON backup.

@Serializable
enum class Speaker { Crew, Patient, Bystander, Dispatch, Other }

@Serializable
data class Segment(val start: Double, val end: Double, val text: String, val speaker: Speaker? = null)

@Serializable
data class Vitals(
    val hr: Int? = null, val sbp: Int? = null, val dbp: Int? = null, val rr: Int? = null,
    val spo2: Int? = null, val bgl: Int? = null, val gcs: Int? = null, val pain: Int? = null, val temp: Double? = null,
)

@Serializable
enum class EventKind { milestone, vitals, care, patient, quote, marker }

@Serializable
data class TimelineEvent(
    val id: String,
    val at: Double,
    val kind: EventKind,
    val label: String,
    val detail: String? = null,
    val source: String? = null,
    val vitals: Vitals? = null,
    val manual: Boolean = false,
    val voice: Boolean = false,
    val speaker: Speaker? = null,
)

@Serializable
data class Marker(val at: Double, val label: String)

@Serializable
data class ReportFields(
    val incidentNumber: String = "",
    val unit: String = "",
    val crew: String = "",
    val location: String = "",
    val disposition: String = "",
    val destination: String = "",
    val format: String = "CHART",
)

@Serializable
data class Call(
    val id: String,
    val title: String,
    val startedAt: Long,
    val duration: Double,
    val segments: List<Segment> = emptyList(),
    val markers: List<Marker> = emptyList(),
    val removed: List<String> = emptyList(),
    val manual: List<TimelineEvent> = emptyList(),
    val patient: Map<String, String> = emptyMap(),
    val report: ReportFields = ReportFields(),
    val narrative: String? = null,
    val status: String = "draft",
    val hasAudio: Boolean = false,
    val createdAt: Long,
    val updatedAt: Long,
)
