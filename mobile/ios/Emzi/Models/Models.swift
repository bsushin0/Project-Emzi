import Foundation

// Mirrors lib/types.ts in the web app, so a call moves between phone and desktop as the same JSON backup.

enum Speaker: String, Codable, CaseIterable { case Crew, Patient, Bystander, Dispatch, Other }

struct Segment: Codable, Hashable { var start: Double; var end: Double; var text: String; var speaker: Speaker? }

struct Vitals: Codable, Hashable {
    var hr: Int?, sbp: Int?, dbp: Int?, rr: Int?, spo2: Int?, bgl: Int?, gcs: Int?, pain: Int?
    var temp: Double?
}

enum EventKind: String, Codable { case milestone, vitals, care, patient, quote, marker }

struct TimelineEvent: Codable, Identifiable, Hashable {
    var id: String
    var at: Double
    var kind: EventKind
    var label: String
    var detail: String?
    var source: String?
    var vitals: Vitals?
    var manual: Bool?
    var voice: Bool?
    var speaker: Speaker?
}

struct Marker: Codable, Hashable { var at: Double; var label: String }

struct ReportFields: Codable, Hashable {
    var incidentNumber = "", unit = "", crew = "", location = "", disposition = "", destination = ""
    var format = "CHART"
}

struct Call: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var startedAt: Double
    var duration: Double
    var segments: [Segment] = []
    var markers: [Marker] = []
    var removed: [String] = []
    var manual: [TimelineEvent] = []
    var patient: [String: String] = [:]
    var report = ReportFields()
    var narrative: String?
    var status = "draft"
    var hasAudio = false
    var createdAt: Double
    var updatedAt: Double
}
