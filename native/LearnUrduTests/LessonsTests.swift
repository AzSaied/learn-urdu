import WebKit
import XCTest
@testable import LearnUrdu

/// Runs inside the app on a real or simulated iPhone and uses the page the way a learner does.
@MainActor
final class LessonsTests: XCTestCase {
    private var web: WKWebView!

    override func setUp() async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        web = try XCTUnwrap(scene.windows.first?.rootViewController as? LessonsViewController).web
        for _ in 0..<100 where try await run("return !!document.querySelector('.levels, main h1') && typeof Speech === 'object'") as? Bool != true {
            try await Task.sleep(for: .milliseconds(200))
        }
    }

    @discardableResult
    private func run(_ js: String) async throws -> Any? {
        try await web.callAsyncJavaScript(js, arguments: [:], in: nil, contentWorld: .page)
    }

    private func say(_ urdu: String, _ roman: String) async throws -> String? {
        try await run("Speech.note({ urdu: '\(urdu)', roman: '\(roman)' }); const r = await Speech.say('\(urdu)'); return r.ok ? 'ok' : r.error") as? String
    }

    func testOpensStraightToLessons() async throws {
        let seen = try await run("return [!!document.querySelector('#install'), Speech.inApp, isSecureContext, innerWidth > 300, document.querySelectorAll('[data-level]').length > 100].join()") as? String
        XCTAssertEqual(seen, "false,true,true,true,true")
    }

    func testRecordedWordPlays() async throws {
        let r = try await say("پانی", "paani")
        XCTAssertEqual(r, "ok")
    }

    func testPracticeVoiceSpeaks() async throws {
        let r = try await say("کیا آپ دفتر میں کام کر رہے ہیں؟", "kya aap daftar mein kaam kar rahe hain?")
        XCTAssertEqual(r, "ok")
    }

    func testEveryRecordingIsInside() async throws {
        let r = try await run("""
            const all = await (await fetch(VOICE_FILES.index)).json(), bad = [], need = new Set();
            const walk = o => { if (!o || typeof o !== 'object') return; if (typeof o.urdu === 'string' && !o.urdu.includes('\\n')) need.add(o.urdu); Object.values(o).forEach(walk); };
            walk(CONTENT);
            const c = new OfflineAudioContext(1, 1, 24000), q = Object.entries(all);
            const one = async () => { while (q.length) { const [k, [, , size]] = q.pop(), [u, r] = k.split('|');
                try { if (r) Speech.note({ urdu: u, roman: r }); const x = await c.decodeAudioData(await (await Speech.recorded(u)).arrayBuffer()); if (Math.abs(x.duration - size / 4000) > .15) bad.push(k + ' ' + x.duration + ' ' + size / 4000); } catch (e) { bad.push(k + ' ' + e); } } };
            await one();
            return JSON.stringify({ clips: Object.keys(all).length > 5000, bad: bad.length, missing: [...need].filter(t => !all[t]).length, eg: bad.slice(0, 5) });
            """) as? String
        let x = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(XCTUnwrap(r).utf8)) as? [String: Any])
        XCTAssertEqual(x["clips"] as? Bool, true, r!)
        XCTAssertEqual(x["bad"] as? Int, 0, r!)
        XCTAssertEqual(x["missing"] as? Int, 0, r!)
    }

    func testRecordAndPlayBack() async throws {
        let r = try await run("""
            if (!Speech.canListen()) return 'no microphone support';
            setTimeout(() => Speech.finish(), 2500);
            const a = await Speech.record(); if (!a.ok) return 'record ' + a.error;
            const b = await Speech.playMine(); return b.ok ? 'ok' : 'play ' + b.error;
            """) as? String
        if r == "record busy" { throw XCTSkip("This machine has no microphone to simulate.") }
        XCTAssertEqual(r, "ok")
    }

    func testProgressIsKeptByThePhone() async throws {
        try await run("Progress.keep()")
        try await Task.sleep(for: .milliseconds(500))
        let page = try await run("return localStorage.getItem('urdu.v2')") as? String
        XCTAssertNotNil(page)
        XCTAssertEqual(ProgressFile().text, page)
    }

    func testClockCanBeReadOnEveryPage() async throws {
        let screen = try XCTUnwrap(web.window?.rootViewController)
        XCTAssertEqual(screen.preferredStatusBarStyle, .lightContent)
        try await run("document.querySelector('[data-level=\"1\"]').click()")
        try await Task.sleep(for: .milliseconds(500))
        XCTAssertEqual(screen.preferredStatusBarStyle, .darkContent)
        try await run("document.querySelector('[data-quit]').click()")
    }

    /// Leaves pictures of the main screens in the app's temporary folder, for a person to look at.
    func testPictures() async throws {
        let window = try XCTUnwrap(web.window)
        func picture(_ name: String) async throws {
            try await Task.sleep(for: .milliseconds(700))
            let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
            try image.jpegData(compressionQuality: 0.6)?.write(to: .temporaryDirectory.appending(path: "shot-\(name).jpg"))
        }
        func tap(_ selector: String) async throws { try await run("document.querySelector('\(selector)').click()") }
        try await picture("vocabulary")
        try await tap("[data-tab=grammar]")
        try await picture("grammar")
        try await tap("[data-tab=me]")
        try await tap("[data-soundpage]")
        try await picture("sound")
        try await tap("[data-tab=vocab]")
        try await tap("[data-level=\"1\"]")
        try await picture("word")
        try await tap("[data-quit]")
    }
}
