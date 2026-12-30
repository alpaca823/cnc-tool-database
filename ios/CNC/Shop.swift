import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

enum Stage: String, CaseIterable {
    case queued = "In queue", active = "In process", done = "Done"
}

struct Job: Decodable, Identifiable {
    let id, version, title, priority: String
    let material, notes, length, width, thickness, partImage, approvedBy: String?
    let quantity, revisionNumber: Int
    let completed, inProcess: Bool
    var stage: Stage { completed ? .done : inProcess ? .active : .queued }
}

struct Mill: Decodable, Identifiable {
    let number, stockStatus: String
    let name, diameter, notes, toolImage, type: String?
    let quantity, reorderLevel, flutes: Int?
    var id: String { number }
    var alert: Bool { ["low", "out"].contains(stockStatus) }
}

struct Sheet: Decodable, Identifiable {
    let id, material, length, width: String
    let thickness, notes: String?
    let quantity: Int
    let reorderLevel: Int?
    let cutouts: [[[Double]]]?
    var alert: Bool { quantity <= (reorderLevel ?? 0) }
}

struct Setting: Decodable {
    let mill, material: String
    let rpm, feed, depth: Double
    let tabThickness, plungeRate, stepoverPercent: Double?
    let coolantMist: Bool?
    let notes: String?
}

struct Note: Decodable, Identifiable {
    let id, title, body: String
    let pinned: Bool
}

struct Workspace: Decodable {
    let cuts: [Job]
    let mills: [Mill]
    let rawMaterials: [Sheet]
    let feedSettings: [Setting]
    let notes: [Note]
}

struct Snapshot: Decodable {
    let revision: Int
    let data: Workspace?
    let unchanged: Bool?
}

struct Receipt: Decodable {
    let id, version: String
    let completed, inProcess: Bool
}

enum Transition: String, Identifiable {
    case start = "Start job", queue = "Return to queue", finish = "Mark done", reopen = "Reopen job"
    var id: String { rawValue }

    func payload(for job: Job) -> [String: Any] {
        let original = ["id": job.id, "version": job.version]
        if self == .reopen { return ["name": "reportReopenCut", "args": [original]] }
        let status = self == .finish ? "done" : self == .start ? "in-process" : "queued"
        return ["name": "reportSetJobStatus", "args": [original, status] as [Any]]
    }
}

struct Reply<T: Decodable>: Decodable {
    let ok: Bool
    let value: T?
    let error: String?
}

struct ShopError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

enum API {
    static func snapshot(_ revision: Int?) -> [String: Any] {
        ["name": "getWorkspaceSnapshot", "args": revision.map { [$0] } ?? []]
    }

    static func send<T: Decodable>(_ payload: [String: Any]) async throws -> T {
        var request = URLRequest(url: Connection.endpoint, timeoutInterval: 25)
        request.httpMethod = "POST"
        request.setValue(Connection.publicKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        let (bytes, response) = try await URLSession.shared.data(for: request)
        let reply = try JSONDecoder().decode(Reply<T>.self, from: bytes)
        guard (response as? HTTPURLResponse)?.statusCode == 200, reply.ok, let value = reply.value else {
            throw ShopError(message: reply.error ?? "Could not contact the shop. Refresh and try again.")
        }
        return value
    }
}
