import SwiftUI

struct Feeds: View {
    let data: Workspace
    @EnvironmentObject private var shop: Shop
    @State private var mill = ""
    @State private var material = ""

    var body: some View {
        let settings = data.feedSettings.filter { $0.mill == mill }
        let numbers = Set(data.feedSettings.map(\.mill)).sorted { $0.localizedStandardCompare($1) == .orderedAscending }
        NavigationStack {
            Form {
                Section {
                    Picker("Mill number", selection: $mill) {
                        Text("Select").tag("")
                        ForEach(numbers, id: \.self) { Text($0).tag($0) }
                    }.onChange(of: mill) { _, _ in material = "" }
                    Picker("Material", selection: $material) {
                        Text("Select").tag("")
                        ForEach(settings.map(\.material).sorted(), id: \.self) { Text($0).tag($0) }
                    }.disabled(settings.isEmpty)
                }
                Label("A mentor must be present to cut.", systemImage: "exclamationmark.triangle.fill")
                    .font(.subheadline.bold()).foregroundStyle(.orange)
                if shop.issue != nil {
                    Text("Refresh before using cutting settings.")
                } else if let row = settings.first(where: { $0.material == material }) {
                    Section("Cutting settings") {
                        rate("Spindle", row.rpm, " RPM")
                        rate("Feed", row.feed, " in/min")
                        rate("Plunge", row.plungeRate, " in/min")
                        rate("Depth of cut", row.depth, " in")
                        rate("Stepover", row.stepoverPercent, "%")
                        rate("Tab thickness", row.tabThickness, " in")
                        LabeledContent("Coolant mist", value: row.coolantMist.map { $0 ? "On" : "Off" } ?? "Not specified")
                        if let notes = row.notes, !notes.isEmpty { Text(notes) }
                    }
                } else if !material.isEmpty { Text("Select an available mill and material.") }
            }.navigationTitle("Feeds & Speeds").refreshable { await shop.refresh() }
        }
    }

    private func rate(_ label: String, _ value: Double?, _ unit: String) -> some View {
        LabeledContent(label, value: value.map { String($0).replacingOccurrences(of: "\\.0$", with: "", options: .regularExpression) + unit } ?? "Not specified")
            .monospacedDigit()
    }
}

struct Inventory: View {
    let data: Workspace
    @EnvironmentObject private var shop: Shop
    @State private var tools = true
    @State private var alerts = false
    @State private var query = ""

    var body: some View {
        NavigationStack {
            List {
                Picker("Inventory", selection: $tools) {
                    Text("Mills").tag(true)
                    Text("Material stock").tag(false)
                }.pickerStyle(.segmented)
                Toggle("Low or out of stock", isOn: $alerts)
                if tools {
                    ForEach(data.mills.filter { matches($0.number + " " + ($0.name ?? ""), $0.alert) }) { mill in
                        DisclosureGroup {
                            Photo(source: mill.toolImage)
                            if let d = mill.diameter { LabeledContent("Diameter", value: d + " in") }
                            if let f = mill.flutes { LabeledContent("Flutes", value: String(f)) }
                            if let type = mill.type, !type.isEmpty { Text(type) }
                            if let notes = mill.notes, !notes.isEmpty { Text(notes) }
                        } label: {
                            stock("#" + mill.number, mill.name ?? "", mill.quantity, mill.alert)
                        }
                    }
                } else {
                    ForEach(data.rawMaterials.filter { matches($0.material, $0.alert) }) { sheet in
                        DisclosureGroup {
                            StockShape(sheet: sheet).frame(height: 150).padding()
                            Text("Blue shows remaining stock. Sizes describe the original sheet.")
                                .font(.footnote).foregroundStyle(.secondary)
                            if let notes = sheet.notes, !notes.isEmpty { Text(notes) }
                        } label: {
                            stock(sheet.material, [sheet.length, sheet.width, sheet.thickness].compactMap { $0 }.joined(separator: " × ") + " in", sheet.quantity, sheet.alert)
                        }
                    }
                }
            }
            .navigationTitle("Inventory")
            .searchable(text: $query)
            .refreshable { await shop.refresh() }
        }
    }

    private func matches(_ name: String, _ alert: Bool) -> Bool {
        (!alerts || alert) && (query.isEmpty || name.localizedCaseInsensitiveContains(query))
    }

    private func stock(_ title: String, _ subtitle: String, _ count: Int?, _ alert: Bool) -> some View {
        HStack {
            VStack(alignment: .leading) {
                Text(title).font(.headline)
                Text(subtitle).font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            if alert { Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange).accessibilityLabel("Inventory alert") }
            Text(count.map { String($0) } ?? "—").monospacedDigit()
        }
    }
}

struct StockShape: View {
    let sheet: Sheet
    var body: some View {
        Canvas { context, size in
            guard let l = Double(sheet.length), let w = Double(sheet.width), l > 0, w > 0 else { return }
            let scale = min(size.width / l, size.height / w)
            let rect = CGRect(x: (size.width - l * scale)/2, y: (size.height - w * scale)/2, width: l * scale, height: w * scale)
            var path = Path(rect)
            for polygon in sheet.cutouts ?? [] {
                path.addLines(polygon.compactMap { p -> CGPoint? in
                    guard p.count == 2 else { return nil }
                    return CGPoint(x: rect.minX + p[0] * scale, y: rect.maxY - p[1] * scale)
                })
                path.closeSubpath()
            }
            context.fill(path, with: .color(.blue), style: FillStyle(eoFill: true))
        }
    }
}
