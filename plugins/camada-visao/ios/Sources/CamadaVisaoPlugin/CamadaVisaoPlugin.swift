import Foundation
import UIKit
import Vision
import Capacitor

/// Recebe uma foto em base64 e devolve as linhas de texto encontradas.
/// A foto não sai do iPhone: quem lê é o Vision, da própria Apple.
@objc(CamadaVisaoPlugin)
public class CamadaVisaoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CamadaVisaoPlugin"
    public let jsName = "CamadaVisao"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "lerTexto", returnType: CAPPluginReturnPromise)
    ]

    @objc func lerTexto(_ call: CAPPluginCall) {
        guard let base64 = call.getString("base64"),
              let dados = Data(base64Encoded: base64),
              let imagem = UIImage(data: dados)?.cgImage else {
            call.reject("Não consegui abrir a foto")
            return
        }

        DispatchQueue.global(qos: .userInitiated).async {
            let pedido = VNRecognizeTextRequest()
            pedido.recognitionLevel = .accurate
            pedido.usesLanguageCorrection = false
            pedido.recognitionLanguages = ["pt-BR", "en-US"]

            do {
                try VNImageRequestHandler(cgImage: imagem, options: [:]).perform([pedido])
                let linhas = (pedido.results ?? []).compactMap { $0.topCandidates(1).first?.string }
                call.resolve(["linhas": linhas])
            } catch {
                call.reject("Não consegui ler o texto: \(error.localizedDescription)")
            }
        }
    }
}
