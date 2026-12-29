import UIKit
import UniformTypeIdentifiers

/// KAAVAL Quick Shield — iOS Share Extension Architecture
///
/// Respects Apple Share Extension sandbox & memory limits:
/// - Reads ONLY the explicitly shared text, URL, or single QR image.
/// - Never sends content to external servers without user confirmation.
/// - Hands off safely via custom URL scheme (`kaaval://check?shared=1&...`).
///
/// Note: Web apps alone cannot register an iOS Share Extension. This file must
/// be embedded in a native iOS app target signed with Xcode & Apple Developer.
final class ShareViewController: UIViewController {

    private let maxTextLength = 5000

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        extractSharedItem()
    }

    private func extractSharedItem() {
        guard let item = extensionContext?.inputItems.first as? NSExtensionItem,
              let provider = item.attachments?.first else {
            finishExtension()
            return
        }

        if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { [weak self] data, _ in
                if let url = data as? URL {
                    self?.handoff(queryKey: "url", value: String(url.absoluteString.prefix(2048)))
                } else {
                    self?.finishExtension()
                }
            }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { [weak self] data, _ in
                if let text = data as? String {
                    self?.handoff(queryKey: "text", value: String(text.prefix(self?.maxTextLength ?? 5000)))
                } else {
                    self?.finishExtension()
                }
            }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
            // In a full native target: decode QR locally using Vision (VNDetectBarcodesRequest)
            // inside the extension memory cap, never auto-uploading raw images.
            self.finishExtension()
        } else {
            finishExtension()
        }
    }

    private func handoff(queryKey: String, value: String) {
        var components = URLComponents()
        components.scheme = "kaaval"
        components.host = "check"
        components.queryItems = [
            URLQueryItem(name: "shared", value: "1"),
            URLQueryItem(name: queryKey, value: value)
        ]

        guard let targetURL = components.url else {
            finishExtension()
            return
        }

        DispatchQueue.main.async {
            var responder: UIResponder? = self
            while let current = responder {
                if let app = current as? UIApplication {
                    app.open(targetURL, options: [:], completionHandler: nil)
                    break
                }
                responder = current.next
            }
            self.finishExtension()
        }
    }

    private func finishExtension() {
        DispatchQueue.main.async {
            self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
        }
    }
}
