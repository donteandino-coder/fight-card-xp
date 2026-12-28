// Fight Card XP for iPhone. The app carries its own pages, so it opens with no internet.
import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds)
    w.rootViewController = CardController()
    w.makeKeyAndVisible()
    window = w
    return true
  }
}

let ringYellow = UIColor(red: 0xF3 / 255, green: 0xC3 / 255, blue: 0x2F / 255, alpha: 1)

// Hands the app its own files. Nothing here comes from the internet.
final class Files: NSObject, WKURLSchemeHandler {
  static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "png": "image/png", "woff": "font/woff", "mp3": "audio/mpeg", "webmanifest": "application/manifest+json", "txt": "text/plain"]
  func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
    guard let url = task.request.url, let root = Bundle.main.resourceURL?.appendingPathComponent("www") else { return }
    let name = url.lastPathComponent.isEmpty || url.path == "/" ? "index.html" : url.lastPathComponent
    guard var data = try? Data(contentsOf: root.appendingPathComponent(name)) else {
      task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!); task.didFinish(); return
    }
    if name == "index.html", let s = String(data: data, encoding: .utf8) {
      data = Data(s.replacingOccurrences(of: "'self'", with: "'self' fightcard:").utf8)
    }
    let type = Files.types[(name as NSString).pathExtension] ?? "application/octet-stream"
    var head = ["Content-Type": type.hasPrefix("text") ? type + "; charset=utf-8" : type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache"]
    var code = 200
    // Sound files get asked for in pieces.
    if let r = task.request.value(forHTTPHeaderField: "Range"), r.hasPrefix("bytes=") {
      let p = r.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false).map { Int($0) }
      let a = min(p.first.flatMap { $0 } ?? 0, max(0, data.count - 1)), b = min((p.count > 1 ? p[1] : nil) ?? data.count - 1, data.count - 1)
      if a <= b { head["Content-Range"] = "bytes \(a)-\(b)/\(data.count)"; data = data.subdata(in: a..<(b + 1)); code = 206 }
    }
    head["Content-Length"] = String(data.count)
    task.didReceive(HTTPURLResponse(url: url, statusCode: code, httpVersion: "HTTP/1.1", headerFields: head)!)
    task.didReceive(data)
    task.didFinish()
  }
  func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}

final class CardController: UIViewController, WKNavigationDelegate, WKUIDelegate {
  private var web: WKWebView!
  private var phone: Phone!
  override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = ringYellow
    let c = WKWebViewConfiguration()
    c.setURLSchemeHandler(Files(), forURLScheme: "fightcard")
    c.allowsInlineMediaPlayback = true
    c.mediaTypesRequiringUserActionForPlayback = []
    phone = Phone(host: self)
    c.userContentController.addScriptMessageHandler(phone, contentWorld: .page, name: "phone")
    let js = (try? String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8)) ?? ""
    c.userContentController.addUserScript(WKUserScript(source: "window.__saved = \(phone.savedForPage());\n" + js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: .zero, configuration: c)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.isOpaque = false
    web.backgroundColor = ringYellow
    web.scrollView.backgroundColor = ringYellow
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.allowsLinkPreview = false
    if #available(iOS 16.4, *) { web.isInspectable = false }
    web.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(web)
    NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: view.topAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor), web.leadingAnchor.constraint(equalTo: view.leadingAnchor), web.trailingAnchor.constraint(equalTo: view.trailingAnchor)])
    phone.web = web
    web.load(URLRequest(url: URL(string: "fightcard://app/index.html")!))
  }

  func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
    #if DEBUG
    if CommandLine.arguments.contains("--selftest"), let u = Bundle.main.url(forResource: "selftest", withExtension: "js"), let js = try? String(contentsOf: u, encoding: .utf8) {
      v.callAsyncJavaScript(js, arguments: ["go": CommandLine.arguments.last ?? ""], in: nil, in: .page) { r in
        let out: String
        switch r { case .success(let x): out = "\(x ?? "nothing")"; case .failure(let e): out = "BROKE \(e)" }
        let d = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        try? out.write(to: d.appendingPathComponent("selftest.txt"), atomically: true, encoding: .utf8)
      }
    }
    #endif
  }
  // If iOS shuts the page down to save memory, bring it right back.
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { v.reload() }

  // Only our own pages open inside. A map link goes to Maps.
  func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let u = a.request.url else { decisionHandler(.cancel); return }
    if u.scheme == "fightcard" || u.scheme == "about" { decisionHandler(.allow); return }
    if u.scheme == "https", a.navigationType == .linkActivated { UIApplication.shared.open(u) }
    decisionHandler(.cancel)
  }
  func webView(_ v: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url, u.scheme == "https" { UIApplication.shared.open(u) }
    return nil
  }
}
