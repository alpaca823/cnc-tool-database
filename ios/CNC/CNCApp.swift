import SwiftUI

@MainActor
final class Shop: ObservableObject {
    @Published var data: Workspace?
    @Published var busy = false
    @Published var issue: String?
    private var revision: Int?

    func refresh() async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        do { try await read() }
        catch { issue = "Refresh failed. " + error.localizedDescription }
    }

    private func read() async throws {
        let result: Snapshot = try await API.send(API.snapshot(revision))
        if let current = result.data {
            data = current
            revision = result.revision
        } else if result.unchanged != true || revision != result.revision || data == nil {
            throw ShopError(message: "Missing shop data.")
        }
        issue = nil
    }

    func update(_ job: Job, _ action: Transition) async -> Bool {
        guard !busy, issue == nil else { return false }
        busy = true
        defer { busy = false }
        do {
            let receipt: Receipt = try await API.send(action.payload(for: job))
            guard receipt.id == job.id else { throw ShopError(message: "Unexpected job response.") }
        } catch {
            issue = "Check the job before retrying. " + error.localizedDescription
            return false
        }
        do { try await read() }
        catch { issue = "Change saved. Refresh to see current data." }
        return true
    }
}

@main
struct CNCApp: App {
    @StateObject private var shop = Shop()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Group {
                if let data = shop.data {
                    TabView {
                        Queue(data: data).tabItem { Label("Jobs", systemImage: "checklist") }
                        Feeds(data: data).tabItem { Label("Feeds", systemImage: "gauge.with.dots.needle.50percent") }
                        Inventory(data: data).tabItem { Label("Inventory", systemImage: "shippingbox") }
                        NavigationStack {
                            List {
                                Section("Shop notes") {
                                    if data.notes.isEmpty { Text("No notes yet").foregroundStyle(.secondary) }
                                    ForEach(data.notes.sorted { $0.pinned && !$1.pinned }) { note in
                                        VStack(alignment: .leading, spacing: 6) {
                                            if note.pinned { Label("Pinned", systemImage: "pin.fill").font(.caption).foregroundStyle(.blue) }
                                            Text(note.title).font(.headline)
                                            Text(note.body)
                                        }
                                    }
                                }
                                Section("CNC Database") {
                                    Link("Open full website", destination: URL(string: "https://alpaca823.github.io/cnc-tool-database/")!)
                                    Text("Use the website for job creation, drawings, stock cuts and admin tools.")
                                        .foregroundStyle(.secondary)
                                }
                            }.navigationTitle("Notes")
                        }.tabItem { Label("Notes", systemImage: "note.text") }
                    }
                } else if shop.issue == nil {
                    ProgressView("Loading CNC Database…")
                } else {
                    ContentUnavailableView("Shop unavailable", systemImage: "wifi.exclamationmark")
                }
            }
            .environmentObject(shop)
            .safeAreaInset(edge: .top, spacing: 0) {
                if let issue = shop.issue {
                    HStack {
                        Text(issue).font(.footnote)
                        Spacer()
                        Button("Refresh") { Task { await shop.refresh() } }.disabled(shop.busy)
                    }.padding().background(.orange.opacity(0.2))
                } else if shop.busy && shop.data != nil {
                    ProgressView().progressViewStyle(.linear)
                }
            }
            .task { await shop.refresh() }
            .onChange(of: phase) { previous, next in
                if next == .active { Task { await shop.refresh() } }
            }
        }
    }
}

struct Photo: View {
    let source: String?
    var body: some View {
        if let source, let encoded = source.split(separator: ",").last,
           let bytes = Data(base64Encoded: String(encoded)), let image = UIImage(data: bytes) {
            Image(uiImage: image).resizable().scaledToFit().frame(maxHeight: 210)
                .frame(maxWidth: .infinity).accessibilityHidden(true)
        }
    }
}

struct Queue: View {
    let data: Workspace
    @EnvironmentObject private var shop: Shop
    @State private var stage = Stage.queued
    @State private var query = ""

    var body: some View {
        NavigationStack {
            List {
                Picker("Status", selection: $stage) {
                    ForEach(Stage.allCases, id: \.self) { value in
                        Text("\(value.rawValue) \(data.cuts.filter { $0.stage == value }.count)").tag(value)
                    }
                }.pickerStyle(.segmented).listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                let jobs = data.cuts.filter {
                    $0.stage == stage && (query.isEmpty || ($0.title + " " + ($0.material ?? "")).localizedCaseInsensitiveContains(query))
                }
                if jobs.isEmpty { Text("No matching jobs").foregroundStyle(.secondary) }
                ForEach(jobs) { job in
                    NavigationLink {
                        JobDetail(id: job.id)
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 5) {
                                Text(job.title).font(.headline)
                                Text("\(job.material ?? "") · Rev \(job.revisionNumber)").font(.subheadline).foregroundStyle(.secondary)
                                if job.priority != "normal" { Text(job.priority.capitalized).font(.caption.bold()).foregroundStyle(.orange) }
                            }
                            Spacer()
                            Text("×\(job.quantity)").monospacedDigit().bold().foregroundStyle(.blue)
                        }.padding(.vertical, 5)
                    }
                }
            }
            .navigationTitle("Job Queue")
            .searchable(text: $query, prompt: "Job or material")
            .refreshable { await shop.refresh() }
        }
    }
}

struct JobDetail: View {
    let id: String
    @EnvironmentObject private var shop: Shop
    @Environment(\.dismiss) private var dismiss
    @State private var pending: Transition?
    @State private var original: Job?

    var body: some View {
        if let job = shop.data?.cuts.first(where: { $0.id == id }) {
            List {
                Section(job.stage.rawValue) {
                    Photo(source: job.partImage)
                    LabeledContent("Quantity", value: String(job.quantity))
                    LabeledContent("Revision", value: String(job.revisionNumber))
                    LabeledContent("Material", value: job.material ?? "—")
                    if let l = job.length, let w = job.width { LabeledContent("Size", value: "\(l) × \(w) in") }
                    if let t = job.thickness { LabeledContent("Thickness", value: t + " in") }
                    if let name = job.approvedBy, !name.isEmpty { LabeledContent("Approved by", value: name) }
                    if let notes = job.notes, !notes.isEmpty { Text(notes) }
                }
                Section("Update job") {
                    ForEach(actions(job)) { action in
                        Button(action.rawValue) { original = job; pending = action }
                    }
                }.disabled(shop.busy || shop.issue != nil)
            }
            .navigationTitle(job.title)
            .refreshable { await shop.refresh() }
            .alert(pending?.rawValue ?? "", isPresented: Binding(get: { pending != nil }, set: { if !$0 { pending = nil } }), presenting: pending) { action in
                Button(action.rawValue) {
                    guard let original else { return }
                    Task { if await shop.update(original, action) { dismiss() } }
                }
                Button("Cancel", role: .cancel) {}
            } message: { _ in
                Text("Update “\(original?.title ?? "")” for everyone? This leaves material stock unchanged.")
            }
        } else { Text("Job no longer available.") }
    }

    private func actions(_ job: Job) -> [Transition] {
        job.completed ? [.reopen] : [job.inProcess ? .queue : .start, .finish]
    }
}
