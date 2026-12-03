import Foundation
import Observation

// The seams the design proposal names. Each has one job, so the speech engine or the storage can be
// swapped without touching the screens.

/// Records with AVAudioRecorder and the audio background mode, so it keeps going with the screen locked.
protocol CallRecorder: AnyObject {
    var elapsed: TimeInterval { get }
    var level: Float { get }
    func start() throws
    func pause()
    func resume()
    func mark(_ label: String)
    /// Stops and returns the audio file plus the marks, lined up with the audio's own time.
    func stop() async throws -> (URL, [Marker])
}

/// Speech to text on the phone. No audio leaves the device.
protocol Transcriber {
    func transcribe(_ audio: URL, model: String, progress: @escaping (Double) -> Void) async throws -> [Segment]
}

/// A port of lib/extract.ts, checked against the same test cases as the web app.
protocol Extractor {
    func timeline(for call: Call) -> [TimelineEvent]
}

/// Calls and audio, stored with iOS data protection so they're encrypted while the phone is locked.
protocol CallStore: Sendable {
    func load() async throws -> [Call]
    func save(_ call: Call) async throws
    func delete(id: String) async throws
    /// The same JSON backup format as the web app.
    func exportBackup(includeAudio: Bool) async throws -> URL
}

/// Placeholder until storage is built. Keeps the screens buildable and previewable.
struct PlaceholderCallStore: CallStore {
    func load() async throws -> [Call] { [] }
    func save(_ call: Call) async throws {}
    func delete(id: String) async throws {}
    func exportBackup(includeAudio: Bool) async throws -> URL { URL(fileURLWithPath: NSTemporaryDirectory()) }
}

@Observable
final class CallLibrary {
    let store: CallStore
    var calls: [Call] = []
    var quickMarks = ["Patient contact", "CPR started", "AED shock", "Medication given", "Patient moved", "Care transferred"]

    init(store: CallStore) { self.store = store }
}
