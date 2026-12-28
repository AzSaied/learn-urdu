import UIKit
import WebKit

/// Shows the lessons, which are the pages in the app's own `site` folder. Nothing is loaded from the internet.
final class LessonsViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let progress = ProgressFile()
    private(set) var web: WKWebView!

    /// The clock and battery are white over the blue heading and dark over the pale lesson pages.
    private var darkHeading = true { didSet { setNeedsStatusBarAppearanceUpdate() } }
    override var preferredStatusBarStyle: UIStatusBarStyle { darkHeading ? .lightContent : .darkContent }

    override func loadView() {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(SiteFiles(), forURLScheme: SiteFiles.scheme)
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.allowsInlineMediaPlayback = true
        setup.userContentController.add(WeakHandler(self), name: "save")
        setup.userContentController.add(WeakHandler(self), name: "heading")
        web = WKWebView(frame: .zero, configuration: setup)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Launch")
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        open()
    }

    /// The page reads its saved progress as it starts, so it is handed over before any of the page's scripts run.
    private func open() {
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        let saved = progress.text.flatMap { try? JSONEncoder().encode($0) }.map { String(decoding: $0, as: UTF8.self) } ?? "null"
        scripts.addUserScript(WKUserScript(source: """
            window.Phone = { load: () => \(saved), save: text => window.webkit.messageHandlers.save.postMessage(text) };
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        scripts.addUserScript(WKUserScript(source: """
            {
              let was;
              const tell = () => { const dark = !!document.querySelector('.top'); if (dark !== was) window.webkit.messageHandlers.heading.postMessage(was = dark); };
              new MutationObserver(tell).observe(document.getElementById('app'), { childList: true, subtree: true });
              tell();
            }
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web.load(URLRequest(url: SiteFiles.home))
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "save": if let text = message.body as? String { progress.text = text }
        case "heading": if let dark = message.body as? Bool { darkHeading = dark }
        default: break
        }
    }

    /// iOS can close the page to free memory while the app is in the background.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { open() }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.scheme == SiteFiles.scheme ? .allow : .cancel
    }

    /// The phone still asks the learner about the microphone itself. This only stops a second question from the page.
    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        type == .microphone ? .grant : .deny
    }
}

/// The content controller keeps its handler for good, so it is given one that does not keep the screen alive.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
