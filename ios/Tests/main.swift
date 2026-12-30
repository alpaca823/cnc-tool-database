import Foundation

let fixture = """
{"ok":true,"value":{"revision":7,"data":{
"cuts":[{"id":"job","version":"v1","priority":"normal","title":"Bracket","quantity":2,"revisionNumber":1,"completed":false,"inProcess":true}],
"mills":[{"number":"1","stockStatus":"out"}],
"rawMaterials":[{"id":"s","material":"Test","length":"10","width":"8","quantity":1,"reorderLevel":1,"cutouts":[[[0,0],[1,0],[1,1]]]}],
"feedSettings":[{"mill":"1","material":"Test","rpm":1000,"feed":10,"depth":0.1,"stepoverPercent":25}],
"notes":[]}}}
"""
let value = try JSONDecoder().decode(Reply<Snapshot>.self, from: Data(fixture.utf8)).value!
let shop = value.data!
let job = shop.cuts[0]
precondition(job.stage == .active && shop.rawMaterials[0].alert && shop.mills[0].alert)
precondition(shop.feedSettings[0].stepoverPercent == 25)
precondition(API.snapshot(value.revision)["args"] as? [Int] == [7])
for (action, status) in [(Transition.start,"in-process"), (.queue,"queued"), (.finish,"done"), (.reopen,"")] {
    let payload = action.payload(for: job)
    precondition(JSONSerialization.isValidJSONObject(payload))
    let args = payload["args"] as! [Any]
    precondition(args[0] as? [String:String] == ["id":"job","version":"v1"])
    precondition(payload["name"] as? String == (status.isEmpty ? "reportReopenCut" : "reportSetJobStatus"))
    precondition(status.isEmpty ? args.count == 1 : args[1] as? String == status)
}
print("Snapshot, alerts and four job requests passed.")

if CommandLine.arguments.contains("--check-public-read") {
    // Never log server content or call a write action from this check.
    do {
        let first: Snapshot = try await API.send(API.snapshot(nil))
        guard first.data != nil else { fatalError("No workspace") }
        let second: Snapshot = try await API.send(API.snapshot(first.revision))
        precondition(second.unchanged == true ? second.revision == first.revision : second.data != nil)
        print("Public workspace decoded and revision revalidated.")
    } catch {
        fatalError("Could not read or decode the public snapshot.")
    }
}
