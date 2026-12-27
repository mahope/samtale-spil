import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Native crashes never pass cleanEvent, so patches/@sentry%2Fcapacitor cleans them in Java and Swift.
 * Neither can run here, so the installed, patched source is held to the exact text of the cleaners.
 * It fails if an upgrade drops the patch or any line of it. A line that is changed on purpose is
 * changed here too, after reading what the native SDK puts in the field.
 */
const PACKAGE = "node_modules/@sentry/capacitor/";
const java = readFileSync(`${PACKAGE}android/src/main/java/io/sentry/capacitor/SentryCapacitor.java`, "utf8");
const swift = readFileSync(`${PACKAGE}ios/Sources/SentryCapacitorPlugin/SentryCapacitorPlugin.swift`, "utf8");

describe("the native cleaner on Android", () => {
  it("cleans every event, and sends only the error type if that fails", () => {
    expect(java).toContain(`
                options.setBeforeSend(
                    (event, hint) -> {
                        setEventOriginTag(event);
                        addPackages(event, options.getSdkVersion());

                        try {
                            scrub(event);
                            return event;
                        } catch (Throwable error) {
                            return onlyType(event);
                        }
                    }
                );
`);
    expect(java).toContain(`
    private static SentryEvent onlyType(SentryEvent event) {
        SentryEvent kept = new SentryEvent();
        List<SentryException> types = new ArrayList<>();
        List<SentryException> exceptions = event.getExceptions();
        if (exceptions != null) {
            for (SentryException exception : exceptions) {
                SentryException type = new SentryException();
                type.setType(exception.getType());
                types.add(type);
            }
        }
        kept.setExceptions(types);
        return kept;
    }
`);
  });

  it("removes everything but the allowed fields", () => {
    expect(java).toContain(`
    private static void scrub(SentryEvent event) {
        event.setUser(null);
        event.setServerName(null);
        event.setRequest(null);
        event.setExtras(null);
        event.setMessage(null);
        event.setBreadcrumbs(null);
        event.setLogger(null);
        event.setTransaction(null);
        event.setFingerprints(null);
        event.setModules(null);
        event.setUnknown(null);

        Map<String, String> tags = new HashMap<>();
        for (String key : new String[] { "event.origin", "event.environment" }) {
            String value = event.getTag(key);
            if (value != null) {
                tags.put(key, value);
            }
        }
        event.setTags(tags);

        Contexts contexts = event.getContexts();
        App app = contexts.getApp();
        Device device = contexts.getDevice();
        OperatingSystem os = contexts.getOperatingSystem();
        contexts.clear();
        if (app != null) {
            App kept = new App();
            kept.setAppIdentifier(app.getAppIdentifier());
            kept.setAppName(app.getAppName());
            kept.setAppVersion(app.getAppVersion());
            kept.setAppBuild(app.getAppBuild());
            contexts.setApp(kept);
        }
        if (device != null) {
            Device kept = new Device();
            kept.setModel(device.getModel());
            kept.setModelId(device.getModelId());
            kept.setFamily(device.getFamily());
            kept.setBrand(device.getBrand());
            kept.setManufacturer(device.getManufacturer());
            kept.setArchs(device.getArchs());
            kept.setSimulator(device.isSimulator());
            contexts.setDevice(kept);
        }
        if (os != null) {
            OperatingSystem kept = new OperatingSystem();
            kept.setName(os.getName());
            kept.setVersion(os.getVersion());
            kept.setBuild(os.getBuild());
            contexts.setOperatingSystem(kept);
        }

        List<SentryException> exceptions = event.getExceptions();
        if (exceptions != null) {
            for (SentryException exception : exceptions) {
                exception.setValue(null);
                Mechanism mechanism = exception.getMechanism();
                if (mechanism != null) {
                    mechanism.setDescription(null);
                    mechanism.setData(null);
                }
                scrub(exception.getStacktrace());
            }
        }

        List<SentryThread> threads = event.getThreads();
        if (threads != null) {
            for (SentryThread thread : threads) {
                scrub(thread.getStacktrace());
            }
        }

        DebugMeta debugMeta = event.getDebugMeta();
        List<DebugImage> images = debugMeta == null ? null : debugMeta.getImages();
        if (images != null) {
            for (DebugImage image : images) {
                image.setCodeFile(fileName(image.getCodeFile()));
                image.setDebugFile(fileName(image.getDebugFile()));
            }
        }
    }
`);
  });

  it("keeps only file names in a stack", () => {
    expect(java).toContain(`
    private static void scrub(SentryStackTrace stack) {
        if (stack == null) {
            return;
        }
        stack.setRegisters(null);
        List<SentryStackFrame> frames = stack.getFrames();
        if (frames != null) {
            for (SentryStackFrame frame : frames) {
                frame.setPackage(fileName(frame.getPackage()));
                frame.setFilename(fileName(frame.getFilename()));
                frame.setAbsPath(fileName(frame.getAbsPath()));
                frame.setVars(null);
            }
        }
    }
`);
    expect(java).toContain(`
    private static String fileName(String path) {
        return path == null ? null : path.substring(path.lastIndexOf('/') + 1);
    }
`);
  });

  it("obeys sendClientReports", () => {
    expect(java).toContain(`
                if (capOptions.has("sendClientReports")) {
                    options.setSendClientReports(capOptions.getBool("sendClientReports"));
                }
`);
  });
});

describe("the native cleaner on iPhone", () => {
  it("cleans every event", () => {
    expect(swift).toContain(`
            options.beforeSend = { [weak self] event in
                self?.setEventOriginTag(event: event)
                SentryCapacitorPlugin.scrub(event: event)
                return event
            }
`);
  });

  it("removes everything but the allowed fields", () => {
    expect(swift).toContain(`
    private static let keptTags: Set<String> = ["event.origin", "event.environment"]
    private static let keptContext: [String: Set<String>] = [
        "app": ["app_identifier", "app_name", "app_version", "app_build"],
        "device": ["model", "model_id", "family", "brand", "manufacturer", "arch", "simulator"],
        "os": ["name", "version", "build"]
    ]
`);
    expect(swift).toContain(`
    private static func scrub(event: Event) {
        event.user = nil
        event.serverName = nil
        event.request = nil
        event.extra = nil
        event.message = nil
        event.breadcrumbs = nil
        event.logger = nil
        event.transaction = nil
        event.fingerprint = nil
        event.modules = nil
        event.tags = event.tags?.filter { keptTags.contains($0.key) }

        var context: [String: [String: Any]] = [:]
        for (name, keys) in keptContext {
            if let values = event.context?[name] {
                context[name] = values.filter { keys.contains($0.key) }
            }
        }
        event.context = context

        event.exceptions?.forEach { exception in
            exception.value = nil
            exception.mechanism?.desc = nil
            exception.mechanism?.data = nil
            scrub(stack: exception.stacktrace)
        }
        event.threads?.forEach { scrub(stack: $0.stacktrace) }
        scrub(stack: event.stacktrace)
        event.debugMeta?.forEach { $0.codeFile = fileName($0.codeFile) }
    }
`);
  });

  it("keeps only file names in a stack", () => {
    expect(swift).toContain(`
    private static func scrub(stack: SentryStacktrace?) {
        stack?.registers = [:]
        stack?.frames.forEach { frame in
            frame.package = fileName(frame.package)
            frame.fileName = fileName(frame.fileName)
            frame.vars = nil
        }
    }
`);
    expect(swift).toContain(`
    private static func fileName(_ path: String?) -> String? {
        path?.components(separatedBy: "/").last
    }
`);
  });

  it("does not touch the app's native requests, and obeys sendClientReports", () => {
    expect(swift).toContain(`
        options.enableSwizzling = false
        options.enableNetworkBreadcrumbs = false
        options.enableNetworkTracking = false
`);
    expect(swift).toContain(`
        if let sendClientReports = dict["sendClientReports"] as? Bool {
            options.sendClientReports = sendClientReports
        }
`);
  });
});
