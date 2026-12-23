import UIKit
import Capacitor

@objc(NativePrintPlugin)
public class NativePrintPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativePrintPlugin"
    public let jsName = "NativePrint"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "printHtml", returnType: CAPPluginReturnPromise)
    ]

    @objc func printHtml(_ call: CAPPluginCall) {
        let html = (call.getString("html") ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !html.isEmpty else {
            call.reject("html must be a non-empty string")
            return
        }
        let jobName = call.getString("jobName")

        DispatchQueue.main.async { [weak self] in
            self?.presentPrint(html: html, jobName: jobName, call: call)
        }
    }

    private func presentPrint(html: String, jobName: String?, call: CAPPluginCall) {
        guard UIPrintInteractionController.isPrintingAvailable else {
            call.reject("Printing is not available")
            return
        }

        let printInfo = UIPrintInfo(dictionary: nil)
        printInfo.outputType = .general
        printInfo.jobName = (jobName?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? jobName!
            : "Schlagfertig Live"
        printInfo.orientation = .portrait

        let formatter = UIMarkupTextPrintFormatter(markupText: html)
        // Keep A4/Letter margins so setlist rows are not clipped at the edges.
        formatter.perPageContentInsets = UIEdgeInsets(top: 28, left: 36, bottom: 28, right: 36)

        let controller = UIPrintInteractionController.shared
        controller.printInfo = printInfo
        controller.printFormatter = formatter

        let completion: UIPrintInteractionController.CompletionHandler = { _, completed, error in
            if let error = error {
                call.reject(error.localizedDescription)
                return
            }
            if completed {
                call.resolve(["completed": true])
                return
            }
            call.resolve(["completed": false, "cancelled": true])
        }

        if UIDevice.current.userInterfaceIdiom == .pad {
            guard let hostView = bridge?.viewController?.view else {
                call.reject("Print host view is unavailable")
                return
            }
            let anchor = CGRect(
                x: hostView.bounds.midX,
                y: hostView.bounds.midY,
                width: 1,
                height: 1
            )
            let presented = controller.present(from: anchor, in: hostView, animated: true, completionHandler: completion)
            if !presented {
                call.reject("Could not present the print sheet")
            }
            return
        }

        let presented = controller.present(animated: true, completionHandler: completion)
        if !presented {
            call.reject("Could not present the print sheet")
        }
    }
}
