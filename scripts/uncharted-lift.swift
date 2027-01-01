// Lifts the people of /uncharted off the painted ground behind them, on a Mac with Vision.
//   swiftc -O scripts/uncharted-lift.swift -o lift && ./lift <folder for the masks> person.png...
// Writes <id>-mask.png, white where the person is. `uncharted-ship-desks.ts` makes the cut-outs from it.
import CoreImage
import Foundation
import Vision

let context = CIContext()
let given = CommandLine.arguments.dropFirst()
guard let folder = given.first else { fatalError("Name the folder for the masks first.") }
for path in given.dropFirst() {
  let url = URL(fileURLWithPath: path)
  guard let image = CIImage(contentsOf: url) else { fatalError("No picture: " + path) }
  let handler = VNImageRequestHandler(ciImage: image)
  let request = VNGenerateForegroundInstanceMaskRequest()
  try handler.perform([request])
  guard let found = request.results?.first else { fatalError("Nobody found in " + path) }
  let mask = CIImage(cvPixelBuffer: try found.generateScaledMaskForImage(forInstances: found.allInstances, from: handler))
  let name = url.deletingPathExtension().lastPathComponent + "-mask.png"
  try context.writePNGRepresentation(
    of: mask, to: URL(fileURLWithPath: folder).appendingPathComponent(name),
    format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
  print(name)
}
