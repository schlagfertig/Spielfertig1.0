import UIKit
import WebKit
import Capacitor

@objc(NativePrintPlugin)
public class NativePrintPlugin: CAPPlugin, CAPBridgedPlugin, UIPrintInteractionControllerDelegate {
    public let identifier = "NativePrintPlugin"
    public let jsName = "NativePrint"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "printHtml", returnType: CAPPluginReturnPromise)
    ]

    private static let a4Paper = CGRect(x: 0, y: 0, width: 595.2, height: 841.8)
    private static let a4Margins = UIEdgeInsets(top: 22.68, left: 34.02, bottom: 22.68, right: 34.02)
    private static let loadTimeout: TimeInterval = 20
    private static let printPresentTimeout: TimeInterval = 1.5

    private var htmlLoader: PrintHTMLLoader?
    private var printWebView: WKWebView?
    private var loadTimeoutWork: DispatchWorkItem?
    private var printWatchdogWork: DispatchWorkItem?
    private var activeCall: CAPPluginCall?
    private var pdfURL: URL?
    private var didPresentPrintSheet = false
    private var ignorePrintCompletion = false

    @objc func printHtml(_ call: CAPPluginCall) {
        let html = (call.getString("html") ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !html.isEmpty else {
            call.reject("html must be a non-empty string")
            return
        }
        let jobName = resolvedJobName(call.getString("jobName"))

        DispatchQueue.main.async { [weak self] in
            self?.startPrint(html: html, jobName: jobName, call: call)
        }
    }

    // iPhone presents the print sheet modally. A parent view controller that is
    // not a UINavigationController makes present() succeed while the sheet never
    // appears and the completion handler never runs.
    public func printInteractionControllerDidPresentPrinterOptions(
        _ printInteractionController: UIPrintInteractionController
    ) {
        didPresentPrintSheet = true
        cancelPrintWatchdog()
    }

    private func startPrint(html: String, jobName: String, call: CAPPluginCall) {
        cleanupRenderer()
        activeCall = call

        guard let host = bridge?.viewController else {
            finishReject("Print host view is unavailable")
            return
        }

        let webView = WKWebView(frame: Self.a4Paper, configuration: WKWebViewConfiguration())
        webView.isOpaque = true
        webView.backgroundColor = .white
        webView.scrollView.backgroundColor = .white
        webView.alpha = 0
        webView.isUserInteractionEnabled = false
        host.view.addSubview(webView)
        printWebView = webView

        let loader = PrintHTMLLoader()
        htmlLoader = loader
        webView.navigationDelegate = loader

        loader.onFinish = { [weak self] in
            self?.handleLoadFinished(jobName: jobName)
        }
        loader.onFail = { [weak self] message in
            self?.finishReject(message)
        }

        let timeout = DispatchWorkItem { [weak self] in
            self?.finishReject("Print HTML load timed out")
        }
        loadTimeoutWork = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.loadTimeout, execute: timeout)

        webView.loadHTMLString(html, baseURL: nil)
    }

    private func handleLoadFinished(jobName: String) {
        guard let webView = printWebView else {
            finishReject("Print renderer is unavailable")
            return
        }

        waitForImages(in: webView) { [weak self] in
            guard let self = self else { return }
            DispatchQueue.main.async {
                guard self.activeCall != nil, self.printWebView === webView else { return }
                self.loadTimeoutWork?.cancel()
                self.loadTimeoutWork = nil
                do {
                    let url = try self.renderPDF(from: webView, jobName: jobName)
                    self.pdfURL = url
                    self.cleanupRenderer()
                    self.presentPrintOrShare(pdfURL: url, jobName: jobName)
                } catch {
                    self.finishReject(error.localizedDescription)
                }
            }
        }
    }

    private func waitForImages(in webView: WKWebView, completion: @escaping () -> Void) {
        let script = """
        return await Promise.all(Array.from(document.images).map((img) => {
          if (img.complete) return true;
          return new Promise((resolve) => {
            img.onload = () => resolve(true);
            img.onerror = () => resolve(true);
          });
        }));
        """
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { _ in
            completion()
        }
    }

    private func renderPDF(from webView: WKWebView, jobName: String) throws -> URL {
        let renderer = A4PrintPageRenderer(paperRect: Self.a4Paper, margins: Self.a4Margins)
        renderer.addPrintFormatter(webView.viewPrintFormatter(), startingAtPageAt: 0)
        renderer.prepare(forDrawingPages: NSRange(location: 0, length: max(renderer.numberOfPages, 1)))

        let pageCount = renderer.numberOfPages
        guard pageCount > 0 else {
            throw PrintError.message("PDF has no pages")
        }

        let pdfRenderer = UIGraphicsPDFRenderer(bounds: Self.a4Paper)
        let data = pdfRenderer.pdfData { context in
            for page in 0..<pageCount {
                context.beginPage()
                renderer.drawPage(at: page, in: Self.a4Paper)
            }
        }
        guard !data.isEmpty else {
            throw PrintError.message("PDF data is empty")
        }

        let url = pdfFileURL(jobName: jobName)
        try data.write(to: url, options: .atomic)
        return url
    }

    private func presentPrintOrShare(pdfURL: URL, jobName: String) {
        guard activeCall != nil else { return }

        if UIPrintInteractionController.isPrintingAvailable {
            let printInfo = UIPrintInfo(dictionary: nil)
            printInfo.outputType = .general
            printInfo.jobName = jobName
            printInfo.orientation = .portrait

            let controller = UIPrintInteractionController.shared
            controller.printInfo = printInfo
            controller.printingItem = pdfURL
            controller.delegate = self

            let completion: UIPrintInteractionController.CompletionHandler = { [weak self] _, completed, error in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.cancelPrintWatchdog()
                    if self.ignorePrintCompletion { return }
                    if let error = error {
                        self.finishReject(error.localizedDescription)
                        return
                    }
                    if completed {
                        self.finishResolve(["completed": true, "cancelled": false])
                        return
                    }
                    self.finishResolve(["completed": false, "cancelled": true])
                }
            }

            let presented: Bool
            if UIDevice.current.userInterfaceIdiom == .pad {
                cancelPrintWatchdog()
                guard let hostView = topViewController()?.view ?? bridge?.viewController?.view else {
                    presentShareSheet(pdfURL: pdfURL)
                    return
                }
                let anchor = CGRect(
                    x: hostView.bounds.midX,
                    y: hostView.bounds.midY,
                    width: 1,
                    height: 1
                )
                presented = controller.present(from: anchor, in: hostView, animated: true, completionHandler: completion)
            } else {
                didPresentPrintSheet = false
                ignorePrintCompletion = false
                schedulePrintWatchdog(controller: controller, pdfURL: pdfURL)
                presented = controller.present(animated: true, completionHandler: completion)
            }

            if presented {
                return
            }
            cancelPrintWatchdog()
        }

        presentShareSheet(pdfURL: pdfURL)
    }

    private func schedulePrintWatchdog(controller: UIPrintInteractionController, pdfURL: URL) {
        cancelPrintWatchdog()
        let work = DispatchWorkItem { [weak self] in
            guard let self = self else { return }
            self.printWatchdogWork = nil
            // Check the host, not topViewController(): that helper walks into a
            // presented sheet, whose own presentedViewController is always nil.
            let hostPresented = self.bridge?.viewController?.presentedViewController
            guard self.activeCall != nil, !self.didPresentPrintSheet, hostPresented == nil else {
                return
            }
            self.ignorePrintCompletion = true
            controller.dismiss(animated: false)
            controller.delegate = nil
            self.presentShareSheet(pdfURL: pdfURL)
        }
        printWatchdogWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.printPresentTimeout, execute: work)
    }

    private func cancelPrintWatchdog() {
        printWatchdogWork?.cancel()
        printWatchdogWork = nil
    }

    private func presentShareSheet(pdfURL: URL) {
        guard let presenter = topViewController() else {
            finishReject("Could not present the print sheet")
            return
        }

        let activity = UIActivityViewController(activityItems: [pdfURL], applicationActivities: nil)
        if let popover = activity.popoverPresentationController {
            let hostView = presenter.view ?? bridge?.viewController?.view
            popover.sourceView = hostView
            if let hostView = hostView {
                popover.sourceRect = CGRect(
                    x: hostView.bounds.midX,
                    y: hostView.bounds.midY,
                    width: 1,
                    height: 1
                )
            }
            popover.permittedArrowDirections = []
        }
        activity.completionWithItemsHandler = { [weak self] _, completed, _, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let error = error {
                    self.finishReject(error.localizedDescription)
                    return
                }
                if completed {
                    self.finishResolve(["completed": true, "cancelled": false])
                    return
                }
                self.finishResolve(["completed": false, "cancelled": true])
            }
        }

        if presenter.presentedViewController != nil && presenter.presentedViewController !== activity {
            finishReject("Could not present the print sheet")
            return
        }

        presenter.present(activity, animated: true, completion: nil)
    }

    private func topViewController() -> UIViewController? {
        var current = bridge?.viewController
        while let presented = current?.presentedViewController {
            current = presented
        }
        return current
    }

    private func resolvedJobName(_ raw: String?) -> String {
        let trimmed = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? "Schlagfertig Live" : trimmed
    }

    private func pdfFileURL(jobName: String) -> URL {
        let invalid = CharacterSet(charactersIn: "/\\:?%*|\"<>")
            .union(.newlines)
            .union(.controlCharacters)
        var base = jobName.components(separatedBy: invalid).joined(separator: "-")
        base = base.trimmingCharacters(in: .whitespacesAndNewlines)
        if base.isEmpty { base = "Schlagfertig Live" }
        if base.count > 80 { base = String(base.prefix(80)) }
        return FileManager.default.temporaryDirectory.appendingPathComponent(base + ".pdf")
    }

    private func finishResolve(_ payload: [String: Any]) {
        cancelPrintWatchdog()
        let call = activeCall
        activeCall = nil
        ignorePrintCompletion = false
        cleanupRenderer()
        call?.resolve(payload)
    }

    private func finishReject(_ message: String) {
        cancelPrintWatchdog()
        let call = activeCall
        activeCall = nil
        ignorePrintCompletion = false
        cleanupRenderer()
        call?.reject(message)
    }

    private func cleanupRenderer() {
        cancelPrintWatchdog()
        loadTimeoutWork?.cancel()
        loadTimeoutWork = nil
        printWebView?.navigationDelegate = nil
        printWebView?.stopLoading()
        printWebView?.removeFromSuperview()
        printWebView = nil
        htmlLoader = nil
    }
}

private enum PrintError: LocalizedError {
    case message(String)

    var errorDescription: String? {
        switch self {
        case .message(let text):
            return text
        }
    }
}

private final class A4PrintPageRenderer: UIPrintPageRenderer {
    private let storedPaperRect: CGRect
    private let storedPrintableRect: CGRect

    init(paperRect: CGRect, margins: UIEdgeInsets) {
        storedPaperRect = paperRect
        storedPrintableRect = CGRect(
            x: margins.left,
            y: margins.top,
            width: paperRect.width - margins.left - margins.right,
            height: paperRect.height - margins.top - margins.bottom
        )
        super.init()
    }

    override var paperRect: CGRect { storedPaperRect }
    override var printableRect: CGRect { storedPrintableRect }
}

private final class PrintHTMLLoader: NSObject, WKNavigationDelegate {
    var onFinish: (() -> Void)?
    var onFail: ((String) -> Void)?
    private var settled = false

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        settleFinish()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        settleFail(error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        settleFail(error.localizedDescription)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        settleFail("Print renderer terminated")
    }

    private func settleFinish() {
        guard !settled else { return }
        settled = true
        onFinish?()
    }

    private func settleFail(_ message: String) {
        guard !settled else { return }
        settled = true
        onFail?(message)
    }
}
