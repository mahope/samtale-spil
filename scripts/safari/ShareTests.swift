import XCTest

/// "Del som billede" in the real Safari with the real share sheet (#103). run.sh serves the website and
/// checks the files on disk afterwards.
final class ShareTests: XCTestCase {
    private let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    private let env = ProcessInfo.processInfo.environment

    override func setUp() {
        continueAfterFailure = false
    }

    override func tearDown() {
        guard let run = testRun, run.totalFailureCount > 0 else { return }
        shot("failed-\(name.filter(\.isLetter))")
        print(safari.debugDescription)
    }

    private func shot(_ name: String) {
        let folder = URL(fileURLWithPath: env["SHOTS"]!)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appendingPathComponent("\(name).png"))
    }

    /// Safari's own texts follow the language of the simulator, which is the Mac's
    private func labelled(_ danish: String, _ english: String) -> NSPredicate {
        NSPredicate(format: "label IN %@", [danish, english])
    }

    /// Opens a card and its share dialog, and returns the button for the image once the image is drawn
    private func openDialog(at base: String, imageButton: String) -> XCUIElement {
        XCUIDevice.shared.system.open(URL(string: "\(base)/spil/venner/?question=ven-4")!)
        XCTAssert(safari.wait(for: .runningForeground, timeout: 60))
        // aria-haspopup: iOS does not report it as a button
        let share = safari.webViews.descendants(matching: .any)["Del spørgsmål"].firstMatch
        XCTAssert(share.waitForExistence(timeout: 30), "the card's share button")
        share.tap()
        let image = safari.webViews.buttons[imageButton]
        XCTAssert(image.waitForExistence(timeout: 20), "the button \(imageButton)")
        let enabled = expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: image)
        wait(for: [enabled], timeout: 20)
        return image
    }

    func testSharesTheImage() {
        let image = openDialog(at: env["SECURE_URL"]!, imageButton: "Del som billede")
        shot("1-dialog")
        image.tap()

        // Only offered when the sheet has an image, not a link
        let save = safari.cells.matching(labelled("Gem billede", "Save Image")).firstMatch
        XCTAssert(save.waitForExistence(timeout: 15), "Save Image in the share sheet")
        shot("2-share-sheet")

        // A tap outside the sheet closes it
        safari.otherElements["PopoverDismissRegion"].firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap()
        XCTAssert(save.waitForNonExistence(timeout: 15), "the share sheet closes")
        XCTAssert(image.exists && image.isEnabled, "the dialog stays open after a cancelled share")
        shot("3-cancelled")

        image.tap()
        XCTAssert(save.waitForExistence(timeout: 15), "the share sheet opens again")
        save.tap()
        XCTAssert(image.waitForNonExistence(timeout: 20), "the dialog closes after sharing")
        sleep(3)
        shot("4-shared")
    }

    func testDownloadsWithoutHttps() {
        let image = openDialog(at: env["PLAIN_URL"]!, imageButton: "Hent som billede")
        shot("5-download-dialog")
        image.tap()
        let download = safari.buttons.matching(labelled("Hent", "Download")).firstMatch
        XCTAssert(download.waitForExistence(timeout: 20), "Safari asks before it downloads")
        shot("6-download-prompt")
        download.tap()
        XCTAssert(image.waitForNonExistence(timeout: 20), "the dialog closes after the download")
        sleep(3)
        shot("7-downloaded")
    }
}
