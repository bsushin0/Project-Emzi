import SwiftUI

@main
struct EmziApp: App {
    @State private var library = CallLibrary(store: PlaceholderCallStore())

    var body: some Scene {
        WindowGroup {
            CallsView().environment(library)
        }
    }
}
