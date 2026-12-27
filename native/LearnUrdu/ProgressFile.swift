import Foundation

/// The learner's progress, kept as the text the page gives us. It is included in the phone's normal backup.
final class ProgressFile {
    private let file: URL

    init(folder: URL = .applicationSupportDirectory) {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        file = folder.appending(path: "progress.json")
    }

    var text: String? {
        get { try? String(contentsOf: file, encoding: .utf8) }
        set { try? newValue?.write(to: file, atomically: true, encoding: .utf8) }
    }
}
