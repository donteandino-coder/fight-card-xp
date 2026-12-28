// The parts only a real app can do: where the phone is, listening, alerts on a locked phone, sharing a file, a second copy of the card.
import UIKit
import WebKit
import CoreLocation
import Speech
import AVFoundation
import UserNotifications

final class Phone: NSObject, WKScriptMessageHandlerWithReply, CLLocationManagerDelegate, UNUserNotificationCenterDelegate {
  weak var web: WKWebView?
  private weak var host: UIViewController?
  typealias Reply = (Any?, String?) -> Void

  init(host: UIViewController) {
    self.host = host
    super.init()
    UNUserNotificationCenter.current().delegate = self
    try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
  }

  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping Reply) {
    guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "fightcard", let b = m.body as? [String: Any], let what = b["do"] as? String else { reply(nil, "no"); return }
    switch what {
    case "where": locate(reply)
    case "listen": listen(b["lang"] as? String ?? "en-US", b["hints"] as? [String] ?? [], reply)
    case "hush": hush(cancel: b["cancel"] as? Bool ?? false); reply(true, nil)
    case "ring": ring(b, reply)
    case "unring": UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: b["ids"] as? [String] ?? []); reply(true, nil)
    case "rings": UNUserNotificationCenter.current().getPendingNotificationRequests { L in DispatchQueue.main.async { reply(L.map { $0.identifier }.sorted(), nil) } }
    case "awake": UIApplication.shared.isIdleTimerDisabled = b["on"] as? Bool ?? false; reply(true, nil)
    case "copy": UIPasteboard.general.string = b["text"] as? String ?? ""; reply(true, nil)
    case "share": share(b["name"] as? String ?? "fight-card.json", b["text"] as? String ?? "", reply)
    case "keep": keep(b["all"] as? [String: String] ?? [:]); reply(true, nil)
    default: reply(nil, "unknown")
    }
  }
  private func tell(_ name: String, _ v: [String: Any]) {
    guard let d = try? JSONSerialization.data(withJSONObject: v), let s = String(data: d, encoding: .utf8) else { return }
    DispatchQueue.main.async { self.web?.evaluateJavaScript("window.NATIVE && NATIVE.heard('\(name)', \(s))") }
  }

  // MARK: a second copy of the card, outside the web storage
  private var file: URL {
    let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
    return d.appendingPathComponent("card.json")
  }
  private func keep(_ all: [String: String]) {
    guard all["fightcard.v1"] != nil, let d = try? JSONSerialization.data(withJSONObject: all) else { return }
    try? d.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }
  func savedForPage() -> String {
    guard let d = try? Data(contentsOf: file), (try? JSONSerialization.jsonObject(with: d)) is [String: String], let s = String(data: d, encoding: .utf8) else { return "null" }
    return s.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
  }

  // MARK: where is he
  private lazy var loc: CLLocationManager = { let l = CLLocationManager(); l.delegate = self; l.desiredAccuracy = kCLLocationAccuracyBest; return l }()
  private var waiting: [Reply] = [], best: CLLocation?, clock: Timer?
  private func locate(_ reply: @escaping Reply) {
    waiting.append(reply)
    if waiting.count > 1 { return }
    best = nil
    switch loc.authorizationStatus {
    case .notDetermined: loc.requestWhenInUseAuthorization()
    case .denied, .restricted: answer(["code": 1])
    default: look()
    }
  }
  // Take the best reading in a few seconds, and stop early once it is good.
  private func look() {
    if loc.accuracyAuthorization == .reducedAccuracy { answer(["code": 4]); return }
    loc.startUpdatingLocation()
    clock?.invalidate()
    clock = Timer.scheduledTimer(withTimeInterval: 8, repeats: false) { [weak self] _ in self?.done(late: true) }
  }
  private func done(late: Bool) {
    if let b = best { answer(["lat": b.coordinate.latitude, "lng": b.coordinate.longitude, "acc": b.horizontalAccuracy]) } else if late { answer(["code": 3]) }
  }
  private func answer(_ v: [String: Any]) { loc.stopUpdatingLocation(); clock?.invalidate(); clock = nil; let L = waiting; waiting = []; L.forEach { $0(v, nil) } }
  func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
    guard !waiting.isEmpty else { return }
    switch m.authorizationStatus { case .notDetermined: break; case .denied, .restricted: answer(["code": 1]); default: look() }
  }
  func locationManager(_ m: CLLocationManager, didUpdateLocations L: [CLLocation]) {
    guard !waiting.isEmpty else { return }
    for l in L where l.horizontalAccuracy >= 0 && -l.timestamp.timeIntervalSinceNow < 30 && l.horizontalAccuracy < (best?.horizontalAccuracy ?? .infinity) { best = l }
    if let b = best, b.horizontalAccuracy <= 40 { done(late: false) }
  }
  func locationManager(_ m: CLLocationManager, didFailWithError e: Error) { if (e as? CLError)?.code == .denied { answer(["code": 1]) } }

  // MARK: listening
  private var engine: AVAudioEngine?, ask: SFSpeechAudioBufferRecognitionRequest?, task: SFSpeechRecognitionTask?, turn = 0
  private func listen(_ lang: String, _ hints: [String], _ reply: @escaping Reply) {
    hush(cancel: true)
    SFSpeechRecognizer.requestAuthorization { s in
      AVAudioSession.sharedInstance().requestRecordPermission { ok in
        DispatchQueue.main.async {
          guard s == .authorized, ok else { reply(["error": "not-allowed"], nil); return }
          reply(self.begin(lang, hints), nil)
        }
      }
    }
  }
  private func begin(_ lang: String, _ hints: [String]) -> [String: Any] {
    guard let r = SFSpeechRecognizer(locale: Locale(identifier: lang)), r.isAvailable else { return ["error": "network"] }
    turn += 1; let me = turn
    do {
      let s = AVAudioSession.sharedInstance()
      try s.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetoothHFP])
      try s.setActive(true, options: .notifyOthersOnDeactivation)
      let e = AVAudioEngine(), q = SFSpeechAudioBufferRecognitionRequest()
      q.shouldReportPartialResults = true
      q.contextualStrings = hints
      let f = e.inputNode.outputFormat(forBus: 0)
      guard f.sampleRate > 0, f.channelCount > 0 else { back(); return ["error": "audio-capture"] }
      e.inputNode.installTap(onBus: 0, bufferSize: 1024, format: f) { b, _ in q.append(b) }
      e.prepare()
      try e.start()
      engine = e; ask = q
      task = r.recognitionTask(with: q) { [weak self] res, err in
        DispatchQueue.main.async {
          guard let self, self.turn == me else { return }
          if let res { self.tell("words", ["all": res.transcriptions.prefix(5).map { $0.formattedString }, "final": res.isFinal]) }
          if err != nil || res?.isFinal == true { self.hush(cancel: true); self.tell("quiet", ["error": err == nil ? "" : "no-speech"]) }
        }
      }
      return ["ok": true]
    } catch { hush(cancel: true); return ["error": "audio-capture"] }
  }
  private func hush(cancel: Bool) {
    guard engine != nil || task != nil else { return }
    engine?.inputNode.removeTap(onBus: 0); engine?.stop(); engine = nil
    ask?.endAudio(); ask = nil
    if cancel { turn += 1; task?.cancel(); task = nil }
    back()
  }
  private func back() { let s = AVAudioSession.sharedInstance(); try? s.setActive(false, options: .notifyOthersOnDeactivation); try? s.setCategory(.playback, options: [.mixWithOthers]) }

  // MARK: alerts, even with the phone locked
  private func ring(_ b: [String: Any], _ reply: @escaping Reply) {
    let c = UNUserNotificationCenter.current()
    var want: UNAuthorizationOptions = [.alert, .sound, .badge]
    #if DEBUG
    if CommandLine.arguments.contains("--selftest") { want.insert(.provisional) } // no pop-up on the pretend phone
    #endif
    c.requestAuthorization(options: want) { ok, _ in
      guard ok else { DispatchQueue.main.async { reply(false, nil) }; return }
      let n = UNMutableNotificationContent()
      n.title = b["title"] as? String ?? "Fight Card"; n.body = b["body"] as? String ?? ""; n.sound = .default
      if b["now"] as? Bool == true { n.interruptionLevel = .timeSensitive }
      let id = b["id"] as? String ?? UUID().uuidString, when: UNNotificationTrigger
      if let s = b["in"] as? Double { when = UNTimeIntervalNotificationTrigger(timeInterval: max(1, s), repeats: false) }
      else { var d = DateComponents(); d.weekday = b["day"] as? Int; d.hour = b["hour"] as? Int; d.minute = b["min"] as? Int; when = UNCalendarNotificationTrigger(dateMatching: d, repeats: true) }
      c.removePendingNotificationRequests(withIdentifiers: [id])
      c.add(UNNotificationRequest(identifier: id, content: n, trigger: when)) { e in DispatchQueue.main.async { reply(e == nil, nil) } }
    }
  }
  func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler h: @escaping (UNNotificationPresentationOptions) -> Void) { h([.banner, .sound]) }

  // MARK: sharing the backup
  private func share(_ name: String, _ text: String, _ reply: @escaping Reply) {
    let safe = name.replacingOccurrences(of: "/", with: "-"), u = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
    guard (try? text.write(to: u, atomically: true, encoding: .utf8)) != nil, let host else { reply(false, nil); return }
    let s = UIActivityViewController(activityItems: [u], applicationActivities: nil)
    s.completionWithItemsHandler = { _, ok, _, _ in reply(ok, nil) }
    host.present(s, animated: true)
  }
}
