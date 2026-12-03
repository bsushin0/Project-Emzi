import SwiftUI

// Screen stubs from the design proposal. Layout only; no data wiring yet.

/// 1. Calls: start recording up top, the list of calls under it.
struct CallsView: View {
    @Environment(CallLibrary.self) private var library
    @State private var recording = false

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Button("Start recording a call") { recording = true }
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                Section("Your calls") {
                    if library.calls.isEmpty { Text("No calls yet. Calls stay on this phone.").foregroundStyle(.secondary) }
                    ForEach(library.calls) { call in
                        NavigationLink(call.title) { TimelineView(events: []) }
                    }
                }
            }
            .navigationTitle("Emzi")
            .fullScreenCover(isPresented: $recording) { RecordingView { recording = false } }
        }
    }
}

/// 2. Recording: big timer, level meter, quick marks, pause and stop. Works with gloves on.
struct RecordingView: View {
    var onStop: () -> Void
    @Environment(CallLibrary.self) private var library
    @State private var paused = false

    var body: some View {
        VStack(spacing: 20) {
            Text(paused ? "Paused" : "Recording").font(.headline)
            Text("0:00").font(.system(size: 64, weight: .semibold, design: .rounded)).monospacedDigit()
            Text("Say \u{201C}Emzi, mark\u{201D} and what happened to drop a mark hands-free.").font(.footnote).foregroundStyle(.secondary)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 140))], spacing: 10) {
                ForEach(library.quickMarks, id: \.self) { m in Button(m) {}.buttonStyle(.bordered).controlSize(.large) }
            }
            Spacer()
            HStack {
                Button(paused ? "Resume" : "Pause") { paused.toggle() }.buttonStyle(.bordered).controlSize(.large)
                Button("Stop and build the timeline", action: onStop).buttonStyle(.borderedProminent).tint(.red).controlSize(.large)
            }
        }
        .padding()
    }
}

/// 3. Call: timeline first, then patient and vitals, transcript, and the report.
struct TimelineView: View {
    let events: [TimelineEvent]

    var body: some View {
        List(events) { e in
            VStack(alignment: .leading) {
                Text(e.kind.rawValue.uppercased()).font(.caption2).foregroundStyle(.secondary)
                Text(e.label).font(.body.bold())
                if let d = e.detail { Text(d).font(.subheadline) }
            }
        }
        .navigationTitle("Timeline")
    }
}
