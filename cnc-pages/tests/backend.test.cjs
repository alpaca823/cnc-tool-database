const {partPhoto}=require('./job-inputs.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./shared-fixture.cjs');
test('shared server persists data and sessions across fresh requests, with protected writes and portable backups',async()=>{
 const f=await fixture();assert.equal((await f.ok('getWorkspaceData')).mills.length,0);
 const denied=await f.call('adminSaveMaterial','forged',{name:'Bad'},null);assert.equal(denied.ok,false);
 const {token}=await f.ok('adminLogin','AdMiN','fEdS201');
 await f.ok('adminSaveMaterial',token,{name:'Aluminum'},null);
 await f.ok('adminSaveMill',token,{number:'001',quantity:5,diameter:'.25'},null);
 await f.ok('adminSaveSetting',token,{mill:'001',material:'Aluminum',rpm:'12000',feed:'40',depth:'.125',units:'inch',plungeRate:'8',coolantMist:true},null);
 await f.ok('adminSaveRawMaterial',token,{material:'Aluminum',length:'96',width:'48',quantity:3},null);
 const shared=await f.ok('getWorkspaceData');assert.equal(shared.mills[0].number,'001');assert.equal(shared.mills[0].quantity,5);assert.equal(shared.rawMaterials[0].quantity,3);
 const backup=await f.ok('adminExportBackup',token);assert.equal('auth' in backup,false);assert.equal(backup.settings[0].coolantMist,true);
 await f.ok('adminAddPassword',token,'Mentor','mentor-shared-123');
 const mentor=await f.ok('adminLogin','admin','mentor-shared-123');assert.equal((await f.ok('adminListPasswords',mentor.token)).length,2);
 await f.ok('adminLogout',mentor.token);assert.equal((await f.call('adminListSettings',mentor.token)).ok,false);
});
test('database compare-and-swap conflicts never overwrite a committed snapshot',async()=>{
 const f=await fixture();const {token}=await f.ok('adminLogin','AdMiN','fEdS201');const before=structuredClone(f.getState());
 f.conflict();const result=await f.call('adminSaveMaterial',token,{name:'Must not commit'},null);
 assert.equal(result.ok,false);assert.equal(result.retryable,true);assert.deepEqual(f.getState(),before);assert.deepEqual(await f.ok('getMaterials'),[]);
});
test('origins and action allowlist fail closed; public responses exclude credential records',async()=>{
 const f=await fixture();const response=await f.handler()(new Request('https://project.supabase.co/functions/v1/cnc-api',{method:'POST',headers:{origin:'https://other.example'},body:'{}'}));assert.equal(response.status,403);
 for(const name of ['__proto__','constructor','storageRead'])assert.equal((await f.call(name)).ok,false);
 const value=await f.ok('getWorkspaceData');assert.equal(JSON.stringify(value).includes('auth'),false);assert.equal('auth' in f.getState().data,true);
});

test('purchase links persist through inventory changes and backups; unsafe links reject atomically',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','ADMIN','feds201');
 const url='https://supplier.example/end-mill?size=0.25&flutes=2';
 await f.ok('adminSaveMill',token,{number:'BUY-001',purchaseUrl:url,quantity:1,reorderLevel:2},null);
 let mill=(await f.ok('getMills'))[0];assert.equal(mill.purchaseUrl,url);
 await f.ok('adminSetInventory',token,mill.number,0,2,'Drawer',mill.version);
 assert.equal((await f.ok('getMills'))[0].purchaseUrl,url);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.mills[0].purchaseUrl,url);
 for(const invalid of ['javascript:alert(1)','data:text/html,bad','https://user:pass@host.example/',{},'https://','https://supplier.example/'+ 'x'.repeat(2048)]){
  const before=structuredClone(f.getState());const result=await f.call('adminSaveMill',token,{number:'Invalid',purchaseUrl:invalid},null);assert.equal(result.ok,false);assert.deepEqual(f.getState(),before);
 }
 await f.ok('adminImportBackup',token,backup);mill=(await f.ok('getMills'))[0];assert.equal(mill.purchaseUrl,url);
 await f.ok('adminSaveMill',token,{...mill,purchaseUrl:''},{number:mill.number,version:mill.version});assert.equal((await f.ok('getMills'))[0].purchaseUrl,undefined);
});

test('notes protect edits, reject stale writes, export safely, and accept older backups',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 assert.deepEqual(await f.ok('getNotes'),[]);
 assert.equal((await f.call('adminSaveNote','bad',{title:'No',body:'Blocked'},null)).ok,false);
 await f.ok('adminSaveNote',token,{title:'Setup',body:'First line\n<script>literal text</script>'},null);
 const original=(await f.ok('getNotes'))[0];
 assert.equal((await f.ok('getWorkspaceData')).notes[0].id,original.id);
 await f.ok('adminSaveNote',token,{title:'Setup updated',body:'Fresh'},original);
 const before=JSON.stringify(f.getState());
 assert.equal((await f.call('adminSaveNote',token,{title:'Stale',body:'Lost'},original)).ok,false);
 assert.equal((await f.call('adminDeleteNote',token,original)).ok,false);
 assert.equal((await f.call('adminSaveNote',token,{title:'',body:'Bad'},null)).ok,false);
 assert.equal((await f.call('adminSaveNote',token,{title:'Bad',body:'x'.repeat(10001)},null)).ok,false);
 assert.equal(JSON.stringify(f.getState()),before);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.notes[0].body,'Fresh');assert.equal('version' in backup.notes[0],false);assert.equal('auth' in backup,false);
 const invalid=structuredClone(backup);invalid.notes.push(invalid.notes[0]);assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.equal(JSON.stringify(f.getState()),before);
 await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getNotes'))[0].body,'Fresh');
 const current=(await f.ok('getNotes'))[0];await f.ok('adminDeleteNote',token,current);assert.deepEqual(await f.ok('getNotes'),[]);
 delete backup.notes;await f.ok('adminImportBackup',token,backup);assert.deepEqual(await f.ok('getNotes'),[]);
});

test('pins and cut plans persist, protect stale edits, and keep inventory independent',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 await f.ok('adminSaveNote',token,{title:'Pinned note',body:'Reminder'},null);const old=(await f.ok('getNotes'))[0];assert.equal(old.pinned,false);
 assert.equal((await f.call('adminSetNotePinned','bad',old,true)).ok,false);
 await f.ok('adminSetNotePinned',token,old,true);const pinned=(await f.ok('getNotes'))[0];assert.equal(pinned.pinned,true);
 assert.equal((await f.call('adminSetNotePinned',token,old,false)).ok,false);
 await f.ok('adminSaveNote',token,{title:'Edited pin',body:'Preserved pin'},pinned);assert.equal((await f.ok('getNotes'))[0].pinned,true);
 await f.ok('adminSaveCut',token,{title:'Panel',material:'Plywood',quantity:'2',length:'24',width:'12',thickness:'.5',notes:'Keep grain direction'},null);
 const cut=(await f.ok('getCuts'))[0];assert.equal(cut.quantity,2);assert.equal(cut.completed,false);
 const inventory=JSON.stringify((await f.ok('getWorkspaceData')).rawMaterials);
 assert.equal((await f.call('adminSetCutCompleted','bad',cut,true)).ok,false);await f.ok('adminSetCutCompleted',token,cut,true);
 assert.equal((await f.call('adminDeleteCut',token,cut)).ok,false);const completed=(await f.ok('getCuts'))[0];assert.equal(completed.completed,true);
 await f.ok('adminSaveCut',token,{title:'Updated panel',quantity:3},completed);assert.equal((await f.ok('getCuts'))[0].completed,true);
 assert.equal(JSON.stringify((await f.ok('getWorkspaceData')).rawMaterials),inventory);
 const before=JSON.stringify(f.getState());for(const bad of [{title:'Bad',quantity:0},{title:'Bad',quantity:1.5},{title:'Bad',quantity:1,length:-1},{title:'Bad',quantity:1,completed:'yes'}])assert.equal((await f.call('adminSaveCut',token,bad,null)).ok,false);
 assert.equal((await f.call('adminSetNotePinned',token,(await f.ok('getNotes'))[0],'true')).ok,false);assert.equal(JSON.stringify(f.getState()),before);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.notes[0].pinned,true);assert.equal(backup.cuts[0].completed,true);assert.equal('version' in backup.cuts[0],false);assert.equal('auth' in backup,false);
 const invalid=structuredClone(backup);invalid.cuts.push(invalid.cuts[0]);assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.equal(JSON.stringify(f.getState()),before);
 await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getCuts'))[0].completed,true);assert.equal((await f.ok('getNotes'))[0].pinned,true);
 const latest=(await f.ok('getCuts'))[0];await f.ok('adminSetCutCompleted',token,latest,false);await f.ok('adminDeleteCut',token,(await f.ok('getCuts'))[0]);assert.deepEqual(await f.ok('getCuts'),[]);
 delete backup.cuts;delete backup.notes[0].pinned;await f.ok('adminImportBackup',token,backup);assert.deepEqual(await f.ok('getCuts'),[]);assert.equal((await f.ok('getNotes'))[0].pinned,false);
});

test('recording a sheet cut atomically decrements stock and creates a smaller remainder',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Plywood'},null);
 await f.ok('adminSaveRawMaterial',token,{material:'Plywood',length:96,width:48,thickness:'.5',quantity:2,location:'Rack',notes:'Batch'},null);
 const original=(await f.ok('getRawMaterials'))[0],before=JSON.stringify(f.getState());
 assert.equal((await f.call('adminCutRawMaterial','bad',original,null)).ok,false);
 for(const remainder of [{length:96,width:48},{length:100,width:40},{length:0,width:12},{length:60,width:60},{}])assert.equal((await f.call('adminCutRawMaterial',token,original,remainder)).ok,false);
 assert.equal(JSON.stringify(f.getState()),before);
 await f.ok('adminCutRawMaterial',token,original,{length:36,width:48});let rows=await f.ok('getRawMaterials');assert.equal(rows.length,2);
 const source=rows.find(x=>x.id===original.id),left=rows.find(x=>x.id!==original.id);assert.equal(source.quantity,1);assert.equal(left.quantity,1);assert.equal(left.length,'36');assert.equal(left.thickness,'.5');assert.equal(left.location,'Rack');assert.equal(left.notes,'Batch');assert.notEqual(source.version,original.version);
 const after=JSON.stringify(f.getState());assert.equal((await f.call('adminCutRawMaterial',token,original,null)).ok,false);assert.equal(JSON.stringify(f.getState()),after);
 await f.ok('adminCutRawMaterial',token,source,null);rows=await f.ok('getRawMaterials');assert.equal(rows.find(x=>x.id===source.id).quantity,0);
 const zero=rows.find(x=>x.id===source.id);assert.equal((await f.call('adminCutRawMaterial',token,zero,null)).ok,false);
 await f.ok('adminCutRawMaterial',token,rows.find(x=>x.id===left.id),{length:40,width:30});rows=await f.ok('getRawMaterials');assert.equal(rows.length,3,'A rotated leftover can fit');
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getRawMaterials')).reduce((n,x)=>n+x.quantity,0),1);
});

test('cut priorities and planned order survive updates and backups with stale-move protection',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 for(const title of ['First','Second','Third'])await f.ok('adminSaveCut',token,{title,quantity:1},null);
 let cuts=await f.ok('getCuts');assert.deepEqual(cuts.map(c=>c.title),['First','Second','Third']);assert.ok(cuts.every(c=>c.priority==='normal'));
 const original=cuts[1];assert.equal((await f.call('adminSetCutPriority','bad',original,'urgent')).ok,false);await f.ok('adminSetCutPriority',token,original,'urgent');
 assert.equal((await f.call('adminSetCutPriority',token,original,'low')).ok,false);
 cuts=await f.ok('getCuts');await f.ok('adminSaveCut',token,{title:'Second',quantity:2},cuts[1]);cuts=await f.ok('getCuts');assert.equal(cuts[1].priority,'urgent','Older clients preserve an existing priority');
 const before=JSON.stringify(f.getState());assert.equal((await f.call('adminMoveCut','bad',cuts[1],cuts[0])).ok,false);assert.equal((await f.call('adminSetCutPriority',token,cuts[1],'critical')).ok,false);assert.equal((await f.call('adminMoveCut',token,cuts[0],cuts[2])).ok,false);assert.equal(JSON.stringify(f.getState()),before);
 const oldFirst=cuts[0],oldSecond=cuts[1];await f.ok('adminMoveCut',token,oldSecond,oldFirst);cuts=await f.ok('getCuts');assert.deepEqual(cuts.map(c=>c.title),['Second','First','Third']);
 assert.equal((await f.call('adminMoveCut',token,oldSecond,oldFirst)).ok,false,'A repeated request cannot reverse the move');
 await f.ok('adminSetCutCompleted',token,cuts[1],true);cuts=await f.ok('getCuts');assert.equal((await f.call('adminMoveCut',token,cuts[1],cuts[2])).ok,false,'Completed jobs cannot be reordered');
 await f.ok('adminMoveCut',token,cuts[2],cuts[0]);cuts=await f.ok('getCuts');assert.deepEqual(cuts.filter(c=>!c.completed).map(c=>c.title),['Third','Second'],'Completed entries do not block adjacent pending moves');
 const backup=await f.ok('adminExportBackup',token);const order=backup.cuts.map(c=>c.id);await f.ok('adminImportBackup',token,backup);cuts=await f.ok('getCuts');assert.deepEqual(cuts.map(c=>c.id),order);assert.equal(cuts.find(c=>c.title==='Second').priority,'urgent');
 const invalid=structuredClone(backup);invalid.cuts[0].priority='critical';const saved=JSON.stringify(f.getState());assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 backup.cuts.forEach(c=>delete c.priority);await f.ok('adminImportBackup',token,backup);assert.ok((await f.ok('getCuts')).every(c=>c.priority==='normal'));assert.deepEqual((await f.ok('getCuts')).map(c=>c.id),order);
});

test('public broken-mill reports can be undone once, newest first, including after backup import',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMill',token,{number:'BREAK',name:'End mill',quantity:2},null);
 const first=(await f.ok('getMills'))[0];await f.ok('reportBrokenMill',{number:first.number,version:first.version},{reporter:'Student',details:'Chipped flute'});
 assert.equal((await f.ok('getMills'))[0].quantity,1);assert.equal((await f.call('reportBrokenMill',first,{})).ok,false);
 let current=(await f.ok('getMills'))[0];await f.ok('reportBrokenMill',{number:current.number,version:current.version},{});assert.equal((await f.ok('getMills'))[0].quantity,0);
 current=(await f.ok('getMills'))[0];assert.equal((await f.call('reportBrokenMill',current,{})).ok,false);
 assert.equal((await f.call('adminListReports','bad')).ok,false);let reports=await f.ok('adminListReports',token);assert.equal(reports.length,2);assert.equal(reports[1].reporter,'Student');
 assert.equal((await f.call('adminUndoReport','bad',reports[0])).ok,false);assert.equal((await f.call('adminUndoReport',token,reports[1])).ok,false,'Newer report must be undone first');
 const backup=await f.ok('adminExportBackup',token);assert.equal('auth' in backup,false);await f.ok('adminImportBackup',token,backup);reports=await f.ok('adminListReports',token);
 const newest=reports[0];await f.ok('adminUndoReport',token,newest);assert.equal((await f.ok('getMills'))[0].quantity,1);assert.equal((await f.call('adminUndoReport',token,newest)).ok,false);
 reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports.find(r=>!r.undone));assert.equal((await f.ok('getMills'))[0].quantity,2);
 assert.ok((await f.ok('adminListReports',token)).every(r=>r.undone));assert.equal('reports' in await f.ok('getWorkspaceData'),false,'Undo snapshots are admin-only');
});

test('material report chains undo leftovers safely and preserve later edits',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Sheet'},null);await f.ok('adminSaveRawMaterial',token,{material:'Sheet',length:96,width:48,quantity:2,thickness:'.5'},null);
 const full=(await f.ok('getRawMaterials'))[0];const before=JSON.stringify(f.getState());assert.equal((await f.call('reportMaterialCut',full,{length:200,width:200},{})).ok,false);assert.equal(JSON.stringify(f.getState()),before);
 await f.ok('reportMaterialCut',full,{length:48,width:24},{reporter:'Operator'});let rows=await f.ok('getRawMaterials');const leftover=rows.find(x=>x.id!==full.id);await f.ok('reportMaterialCut',leftover,{length:12,width:12},{});
 let reports=await f.ok('adminListReports',token);assert.equal((await f.call('adminUndoReport',token,reports[1])).ok,false,'A used leftover blocks its parent undo');
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports.find(r=>!r.undone));rows=await f.ok('getRawMaterials');assert.equal(rows.length,1);assert.equal(rows[0].quantity,2);
 await f.ok('reportMaterialCut',rows[0],null,{});const report=(await f.ok('adminListReports',token))[0];const latest=(await f.ok('getRawMaterials'))[0];await f.ok('adminSaveRawMaterial',token,{...latest,quantity:5},latest);const saved=JSON.stringify(f.getState());assert.equal((await f.call('adminUndoReport',token,report)).ok,false);assert.equal(JSON.stringify(f.getState()),saved,'Undo cannot overwrite an admin edit');
});

test('admin completion bypass is protected, reversible, and independent of material stock',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveCut',token,{title:'Job',quantity:1},null);const cut=(await f.ok('getCuts'))[0];const inventory=JSON.stringify((await f.ok('getWorkspaceData')).rawMaterials);
 assert.equal((await f.call('reportCompletedCut',cut,{})).ok,false);await f.ok('adminCompleteJob',token,cut,null);assert.equal((await f.ok('getCuts'))[0].completed,true);assert.equal((await f.call('reportCompletedCut',cut,{})).ok,false);assert.equal((await f.call('adminSaveCut','bad',{title:'Hacked',quantity:1},null)).ok,false);
 const portable=await f.ok('adminPortableData',token);await f.ok('adminImportBackup',token,portable);const report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);assert.equal((await f.ok('getCuts'))[0].completed,false);assert.equal(JSON.stringify((await f.ok('getWorkspaceData')).rawMaterials),inventory);
 const backup=await f.ok('adminExportBackup',token);backup.reports[0].source.quantityBefore=-1; // cut reports do not carry a quantity, so unknown fields are dropped safely.
 delete backup.reports;delete backup.reportVersions;await f.ok('adminImportBackup',token,backup);assert.deepEqual(await f.ok('adminListReports',token),[]);
});

test('visitor totals are anonymous, deduplicated, independent of inventory, and public',async()=>{
 const f=await fixture(),before=JSON.stringify(f.getState());assert.deepEqual(await f.ok('getVisitorStats'),{today:0,total:0,timezone:'America/New_York'});
 const token='a'.repeat(32);await Promise.all(Array.from({length:5},()=>f.ok('trackVisit',token)));assert.equal((await f.ok('getVisitorStats')).total,1);assert.equal(JSON.stringify(f.getState()),before,'Counting never initializes or writes inventory');
 await f.ok('trackVisit','b'.repeat(32));const stats=await f.ok('getVisitorStats');assert.equal(stats.total,2);assert.deepEqual(Object.keys(stats).sort(),['timezone','today','total']);
 for(const args of [[],['bad'],['x'.repeat(32)],['a'.repeat(32),'extra']])assert.equal((await f.call('trackVisit',...args)).ok,false);
 assert.equal((await f.call('getVisitorStats','extra')).ok,false);
 const response=await f.handler()(new Request('https://project.supabase.co/functions/v1/cnc-api',{method:'POST',headers:{origin:'https://wrong.example','content-type':'application/json'},body:JSON.stringify({name:'trackVisit',args:['c'.repeat(32)]})}));assert.equal(response.status,403);assert.equal((await f.ok('getVisitorStats')).total,2);
 const {token:admin}=await f.ok('adminLogin','admin','Feds201'),backup=await f.ok('adminExportBackup',admin);assert.equal('visits' in backup,false);await f.ok('adminImportBackup',admin,backup);assert.equal((await f.ok('getVisitorStats')).total,2,'Inventory restore leaves visitor totals alone');
});

test('public cut planning logs every action and admin undo restores the complete plan after export',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 await f.ok('reportSaveCut',{title:'First',quantity:2},null,{reporter:'Student'});await f.ok('reportSaveCut',{title:'Second',quantity:1},null,{});
 let cuts=await f.ok('getCuts');await f.ok('reportSetCutPriority',cuts[0],'urgent');cuts=await f.ok('getCuts');await f.ok('reportSaveCut',{...cuts[0],title:'Edited first'},cuts[0],{});
 cuts=await f.ok('getCuts');await f.ok('reportMoveCut',cuts[1],cuts[0]);cuts=await f.ok('getCuts');assert.deepEqual(cuts.map(c=>c.title),['Second','Edited first']);await f.ok('reportDeleteCut',cuts[0],{});
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.reports.filter(r=>r.kind==='plan').length,6);assert.equal('auth' in backup,false);await f.ok('adminImportBackup',token,backup);
 for(let i=0;i<6;i++){const report=(await f.ok('adminListReports',token)).find(r=>!r.undone);assert.equal((await f.call('adminUndoReport','bad',report)).ok,false);await f.ok('adminUndoReport',token,report);const plan=await f.ok('getCuts');if(i===0)assert.deepEqual(plan.map(c=>c.title),['Second','Edited first']);if(i===1)assert.deepEqual(plan.map(c=>c.title),['Edited first','Second']);if(i===2)assert.equal(plan[0].title,'First');if(i===3)assert.equal(plan[0].priority,'normal');}
 assert.deepEqual(await f.ok('getCuts'),[]);assert.ok((await f.ok('adminListReports',token)).every(r=>r.undone));assert.deepEqual(await f.ok('getMills'),[]);
});

test('public plan updates reject stale/invalid changes and undo respects dependent deletions',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('reportSaveCut',{title:'A',quantity:1},null,{});await f.ok('reportSaveCut',{title:'B',quantity:1},null,{});await f.ok('reportSaveCut',{title:'C',quantity:1},null,{});
 let cuts=await f.ok('getCuts');const stale=cuts[0];await f.ok('reportSetCutPriority',stale,'high');const saved=JSON.stringify(f.getState());
 for(const [name,args]of [['reportSaveCut',[{title:'Bad',quantity:0},null,{}]],['reportSaveCut',[{title:'Stale',quantity:1},stale,{}]],['reportSetCutPriority',[stale,'urgent']],['reportMoveCut',[stale,cuts[2]]]])assert.equal((await f.call(name,...args)).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 cuts=await f.ok('getCuts');await f.ok('reportDeleteCut',cuts[1],{});let reports=await f.ok('adminListReports',token);const createA=reports.find(r=>r.kind==='plan'&&r.plan.action==='create'&&r.plan.after[0].title==='A');assert.equal((await f.call('adminUndoReport',token,createA)).ok,false,'Cannot remove a deletion anchor');
 cuts=await f.ok('getCuts');await f.ok('reportSaveCut',{...cuts[0],title:'A changed'},cuts[0],{});reports=await f.ok('adminListReports',token);const deletion=reports.find(r=>r.kind==='plan'&&r.plan.action==='delete');assert.equal((await f.call('adminUndoReport',token,deletion)).ok,false,'A changed anchor blocks restoring an old position');
 await f.ok('adminUndoReport',token,reports[0]);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports.find(r=>r.kind==='plan'&&r.plan.action==='delete'));assert.deepEqual((await f.ok('getCuts')).map(c=>c.title),['A','B','C']);
 const edited=(await f.ok('getCuts'))[0];await f.ok('adminCompleteJob',token,edited,null);cuts=await f.ok('getCuts');await f.ok('reportReopenCut',cuts[0]);assert.equal((await f.ok('getCuts'))[0].completed,false);
 reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);assert.equal((await f.ok('getCuts'))[0].completed,true);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports.find(r=>!r.undone&&r.kind==='cut'));assert.equal((await f.ok('getCuts'))[0].completed,false);
 assert.equal((await f.call('adminSaveMill','bad',{number:'FORGED'},null)).ok,false);assert.equal((await f.call('adminSaveMaterial','bad',{name:'FORGED'},null)).ok,false);assert.equal((await f.call('adminSaveNote','bad',{title:'FORGED',body:'No'},null)).ok,false);
});

test('cut drawings load on demand, deduplicate, survive backups, and support admin undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201'),drawing={name:'part.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nDrawing fixture').toString('base64')};
 await f.ok('reportSaveCut',{title:'Drawing job',quantity:1,newDrawings:[drawing]},null,{});let cut=(await f.ok('getCuts'))[0];assert.equal(cut.drawingIds.length,1);const id=cut.drawingIds[0];
 const workspace=await f.ok('getWorkspaceData');assert.equal(workspace.drawings[0].name,'part.pdf');assert.equal('data' in workspace.drawings[0],false);assert.equal('newDrawings' in cut,false);assert.equal((await f.ok('getCutDrawing',id)).data,drawing.data);
 let reports=await f.ok('adminListReports',token);assert.equal(JSON.stringify(reports).includes(drawing.data),false,'Undo history references IDs instead of repeating file bytes');
 await f.ok('reportSaveCut',{title:'Edited drawing job',quantity:2},cut,{});cut=(await f.ok('getCuts'))[0];assert.deepEqual(cut.drawingIds,[id],'Older clients preserve drawings');
 await f.ok('reportSaveCut',{...cut,newDrawings:[drawing]},cut,{});assert.equal(f.getState().data.cutDrawings.length,1,'An identical upload is stored once');cut=(await f.ok('getCuts'))[0];
 await f.ok('reportSaveCut',{...cut,drawingIds:[]},cut,{});assert.equal((await f.call('getCutDrawing',id)).ok,false,'Removed drawings are not publicly served from history');reports=await f.ok('adminListReports',token);assert.equal((await f.call('adminUndoReport','bad',reports[0])).ok,false);await f.ok('adminUndoReport',token,reports[0]);assert.equal((await f.ok('getCutDrawing',id)).data,drawing.data);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.cutDrawings.length,1);assert.equal('auth' in backup,false);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getCutDrawing',id)).data,drawing.data);
 cut=(await f.ok('getCuts'))[0];await f.ok('reportDeleteCut',cut,{});assert.equal((await f.call('getCutDrawing',id)).ok,false);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);assert.equal((await f.ok('getCutDrawing',id)).name,'part.pdf');
 const invalid=structuredClone(backup);invalid.cutDrawings=[];const saved=JSON.stringify(f.getState());assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 const old={format:'cnc-local-backup',schemaVersion:1,settings:[]};await f.ok('adminImportBackup',token,old);assert.deepEqual(await f.ok('getCutDrawings'),[]);
});

test('invalid and oversized drawing uploads reject atomically',async()=>{
 const f=await fixture();await f.ok('getCuts');const saved=JSON.stringify(f.getState());
 const pdf={name:'part.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nFixture').toString('base64')};
 const bad=[{...pdf,name:'script.html',type:'text/html'},{...pdf,name:'../part.pdf'},{...pdf,type:'image/png'},{...pdf,data:'javascript:alert(1)'},{...pdf,data:'AA='},{...pdf,data:'JVBERi0A'+'A'.repeat(6990508)}];
 for(const drawing of bad){assert.equal((await f.call('reportSaveCut',{title:'Bad',quantity:1,newDrawings:[drawing]},null,{})).ok,false);assert.equal(JSON.stringify(f.getState()),saved);}
 assert.equal((await f.call('reportSaveCut',{title:'Bad',quantity:1,drawingIds:['missing']},null,{})).ok,false);assert.equal((await f.call('reportSaveCut',{title:'Bad',quantity:1,drawingIds:false},null,{})).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 assert.equal((await f.call('reportSaveCut',{title:'Bad',quantity:1,newDrawings:[0,1,2,3].map(i=>({...pdf,name:i+'.pdf'}))},null,{})).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 const large=Buffer.alloc(1800000,65);large.write('%PDF-1.4');assert.equal((await f.call('reportSaveCut',{title:'Large',quantity:1,newDrawings:[0,1,2].map(i=>({...pdf,name:i+'.pdf',data:large.toString('base64')}))},null,{})).ok,false);assert.equal(JSON.stringify(f.getState()),saved);
 assert.equal((await f.call('reportSaveCut',{title:'Bad',quantity:1,newDrawings:[pdf,pdf,pdf,pdf]},null,{})).ok,true,'Identical content may deduplicate to one file');
});

test('DWG drawings retain bytes through edits, backup import and undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201'),drawing={name:'plate.DWG',type:'image/vnd.dwg',data:Buffer.from('AC1032\x00\x01DWG fixture').toString('base64')};
 await f.ok('reportSaveCut',{title:'DWG job',quantity:1,newDrawings:[drawing]},null,{});let cut=(await f.ok('getCuts'))[0];const id=cut.drawingIds[0];assert.equal((await f.ok('getCutDrawing',id)).type,'image/vnd.dwg');assert.equal((await f.ok('getCutDrawing',id)).data,drawing.data);
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);cut=(await f.ok('getCuts'))[0];await f.ok('reportSaveCut',{...cut,drawingIds:[]},cut,{});assert.equal((await f.call('getCutDrawing',id)).ok,false);const report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);assert.equal((await f.ok('getCutDrawing',id)).data,drawing.data);
});

test('beta shape cuts require admin, validate geometry, preserve stock, backup and conflict-safe undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 await f.ok('adminSaveMaterial',token,{name:'Beta plywood'},null);
 await f.ok('adminSaveRawMaterial',token,{material:'Beta plywood',length:24,width:12,quantity:3},null);
 let source=(await f.ok('getRawMaterials'))[0],outline=[[2,2],[6,2],[6,5],[2,5]];
 const before=structuredClone(f.getState());
 for(const [auth,p] of [['forged',outline],[token,[[-1,0],[2,0],[2,2]]],[token,[[0,0],[24,0],[24,12],[0,12]]],[token,[[1,1],[6,6],[1,6],[6,1]]],[token,[[1,1],[Infinity,2],[3,4]]]]){
  assert.equal((await f.call('adminRecordShapeCut',auth,source,p)).ok,false);assert.deepEqual(f.getState(),before);
 }
 const id=await f.ok('adminRecordShapeCut',token,source,outline);let rows=await f.ok('getRawMaterials'),remnant=rows.find(r=>r.id===id);assert.equal(rows.find(r=>r.id===source.id).quantity,2);assert.deepEqual(remnant.cutouts,[outline]);assert.equal(remnant.quantity,1);
 assert.equal((await f.call('adminRecordShapeCut',token,source,outline)).ok,false);
 assert.equal((await f.call('adminRecordShapeCut',token,remnant,[[3,3],[7,3],[7,7],[3,7]])).ok,false);
 assert.equal((await f.call('reportMaterialCut',remnant,{length:2,width:2},{})).ok,false);
 assert.equal((await f.call('adminSaveRawMaterial',token,{...remnant,length:25},remnant)).ok,false);
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);rows=await f.ok('getRawMaterials');remnant=rows.find(r=>r.id===id);assert.deepEqual(remnant.cutouts,[outline]);
 let report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);assert.equal((await f.ok('getRawMaterials')).length,1);assert.equal((await f.ok('getRawMaterials'))[0].quantity,3);
 source=(await f.ok('getRawMaterials'))[0];const id2=await f.ok('adminRecordShapeCut',token,source,outline);remnant=(await f.ok('getRawMaterials')).find(r=>r.id===id2);report=(await f.ok('adminListReports',token))[0];
 const {cutouts,...edit}=remnant;await f.ok('adminSaveRawMaterial',token,{...edit,notes:'Later edit'},remnant);assert.deepEqual((await f.ok('getRawMaterials')).find(r=>r.id===id2).cutouts,[outline]);assert.equal((await f.call('adminUndoReport',token,report)).ok,false);
 remnant=(await f.ok('getRawMaterials')).find(r=>r.id===id2);const id3=await f.ok('adminRecordShapeCut',token,remnant,[[10,2],[12,2],[12,4],[10,4]]);assert.equal((await f.ok('getRawMaterials')).find(r=>r.id===id3).cutouts.length,2);
 const final=(await f.ok('getRawMaterials')).find(r=>r.id===id3);await f.ok('reportMaterialCut',final,null,{});assert.equal((await f.ok('getRawMaterials')).find(r=>r.id===id3).quantity,0);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);assert.equal((await f.ok('getRawMaterials')).find(r=>r.id===id3).quantity,1);
});

test('grouped beta outlines consume one sheet, reject overlap atomically, and undo together',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Group'},null);await f.ok('adminSaveRawMaterial',token,{material:'Group',length:20,width:10,quantity:2},null);const source=(await f.ok('getRawMaterials'))[0],rings=[[[1,1],[3,1],[3,3],[1,3]],[[6,1],[8,1],[8,3],[6,3]]];
 const before=structuredClone(f.getState());assert.equal((await f.call('adminRecordShapeCut',token,source,[rings[0],rings[0]])).ok,false);assert.deepEqual(f.getState(),before);const id=await f.ok('adminRecordShapeCut',token,source,rings);let rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===source.id).quantity,1);assert.deepEqual(rows.find(r=>r.id===id).cutouts,rings);const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);rows=await f.ok('getRawMaterials');assert.equal(rows.length,1);assert.equal(rows[0].quantity,2);
});

test('complex beta footprints persist above the old vertex cap and retain safe undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Complex'},null);await f.ok('adminSaveRawMaterial',token,{material:'Complex',length:30,width:30,quantity:2},null);const source=(await f.ok('getRawMaterials'))[0],ring=Array.from({length:5000},(_,i)=>[10+5*Math.cos(i*2*Math.PI/5000),10+5*Math.sin(i*2*Math.PI/5000)]);
 assert.equal((await f.call('adminRecordShapeCut','forged',source,ring)).ok,false);const id=await f.ok('adminRecordShapeCut',token,source,ring);assert.equal((await f.ok('getRawMaterials')).find(r=>r.id===id).cutouts[0].length,5000);const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);assert.equal((await f.ok('getRawMaterials'))[0].quantity,2);
});

test('cutting settings require a registered mill and never create one implicitly',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Existing material'},null);const record={mill:'NEW',material:'Existing material',rpm:'10000',feed:'20',depth:'.1',units:'inch'};
 let before=structuredClone(f.getState());assert.equal((await f.call('adminSaveSetting',token,record,null)).ok,false);assert.deepEqual(f.getState(),before);assert.equal((await f.ok('getMills')).length,0);
 await f.ok('adminSaveMill',token,{number:'NEW'},null);await f.ok('adminSaveSetting',token,record,null);const setting=(await f.ok('adminListSettings',token))[0];before=structuredClone(f.getState());const result=await f.call('adminSaveSetting',token,{...record,mill:'UNKNOWN'},{key:setting.key,version:setting.version});assert.equal(result.ok,false);assert.match(result.error,/Mills tab/);assert.deepEqual(f.getState(),before);
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getMills'))[0].number,'NEW');assert.equal((await f.ok('adminListSettings',token))[0].mill,'NEW');
});

test('public drawing cuts are logged, atomic, backed up and undoable only by admins without overwriting edits',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Public stock'},null);await f.ok('adminSaveRawMaterial',token,{material:'Public stock',length:24,width:12,quantity:2},null);let source=(await f.ok('getRawMaterials'))[0];const ring=[[2,2],[6,2],[6,5],[2,5]],before=structuredClone(f.getState());
 assert.equal((await f.call('reportShapeCut',source,[[-1,0],[1,0],[1,1]],{})).ok,false);assert.deepEqual(f.getState(),before);
 const id=await f.ok('reportShapeCut',source,ring,{reporter:'Visitor'});let rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===source.id).quantity,1);assert.deepEqual(rows.find(r=>r.id===id).cutouts,[ring]);assert.equal((await f.call('reportShapeCut',source,ring,{})).ok,false);assert.equal((await f.call('adminListReports','forged')).ok,false);let report=(await f.ok('adminListReports',token))[0];assert.equal(report.kind,'material');assert.equal(report.reporter,'Visitor');assert.equal((await f.call('adminUndoReport','forged',report)).ok,false);
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);assert.equal((await f.ok('getRawMaterials')).length,1);assert.equal((await f.ok('getRawMaterials'))[0].quantity,2);
 source=(await f.ok('getRawMaterials'))[0];const next=await f.ok('reportShapeCut',source,ring,{});const remnant=(await f.ok('getRawMaterials')).find(r=>r.id===next);report=(await f.ok('adminListReports',token))[0];await f.ok('adminSaveRawMaterial',token,{...remnant,notes:'A later edit'},remnant);assert.equal((await f.call('adminUndoReport',token,report)).ok,false);
});

test('drawing-backed job completion saves stock and completion atomically with audit and safe admin undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Completion stock'},null);await f.ok('adminSaveRawMaterial',token,{material:'Completion stock',length:24,width:12,quantity:3},null);const svg='<svg><rect width="4" height="3"/></svg>';await f.ok('reportSaveCut',{title:'Completion job',quantity:2,newDrawings:[{name:'job.svg',type:'image/svg+xml',data:Buffer.from(svg).toString('base64'),size:svg.length}]},null,{});
 let job=(await f.ok('getCuts'))[0],stock=(await f.ok('getRawMaterials'))[0],ring=[[2,2],[6,2],[6,5],[2,5]],drawing=job.drawingIds[0],before=structuredClone(f.getState());
 for(const args of [[job,stock,ring,'missing',{}],[job,{...stock,version:'stale'},ring,drawing,{}],[{...job,version:'stale'},stock,ring,drawing,{}],[job,stock,[[-1,0],[2,0],[2,2]],drawing,{}]]){assert.equal((await f.call('reportCompletedShapeCut',...args)).ok,false);assert.deepEqual(f.getState(),before);}
 f.conflict();assert.equal((await f.call('reportCompletedShapeCut',job,stock,ring,drawing,{})).retryable,true);assert.deepEqual(f.getState(),before);
 const priorRevision=f.getState().revision,id=await f.ok('reportCompletedShapeCut',job,stock,ring,drawing,{reporter:'Operator'});assert.equal(f.getState().revision,priorRevision+1);assert.equal((await f.ok('getCuts'))[0].completed,true);let rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===stock.id).quantity,2);assert.deepEqual(rows.find(r=>r.id===id).cutouts,[ring]);let reports=await f.ok('adminListReports',token);assert.equal(reports[0].kind,'cut');assert.equal(reports[1].kind,'material');assert.match(reports[0].details,/job.svg/);assert.match(reports[1].details,/Completion stock/);assert.equal((await f.call('adminUndoReport','forged',reports[0])).ok,false);assert.equal((await f.call('reportCompletedShapeCut',job,stock,ring,drawing,{})).ok,false);
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[1]);assert.equal((await f.ok('getCuts'))[0].completed,false);assert.equal((await f.ok('getRawMaterials'))[0].quantity,3);assert.equal((await f.ok('getRawMaterials')).length,1);
 job=(await f.ok('getCuts'))[0];stock=(await f.ok('getRawMaterials'))[0];await f.ok('reportCompletedShapeCut',job,stock,ring,drawing,{});const completion=(await f.ok('adminListReports',token))[0],later=(await f.ok('getCuts'))[0];await f.ok('reportSaveCut',{...later,title:'Later job edit'},{id:later.id,version:later.version},{});const edited=structuredClone(f.getState());assert.equal((await f.call('adminUndoReport',token,completion)).ok,false);assert.deepEqual(f.getState(),edited);
});

test('CAD jobs enforce form requirements, compute whole inch sizes and preserve metadata through backup and undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Aluminum'},null);
 const svg={name:'plate.svg',type:'image/svg+xml',data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="2.2" height="3.1"/></svg>').toString('base64')};
 const record={partImage:partPhoto,title:'CAD part',quantity:2,material:'Aluminum',thickness:'.5',editedBy:'Designer',approvedBy:'Mentor',drawingUnits:'inch',newDrawings:[svg],cadSize:{reference:'new:0',length:2.2,width:3.1}};
 for(const patch of [{partImage:undefined},{partImage:''},{material:''},{material:'Unknown'},{thickness:'1/2'},{thickness:'0'},{thickness:'NaN'},{editedBy:''},{approvedBy:''},{cadSize:null},{cadSize:{reference:'new:1',length:2,width:3}},{cadSize:{reference:'new:0',length:Infinity,width:3}},{drawingUnits:'feet'}]){
  const before=structuredClone(f.getState());assert.equal((await f.call('reportSaveJob',{...record,...patch},null,{})).ok,false);assert.deepEqual(f.getState(),before);
 }
 await f.ok('reportSaveJob',record,null,{});let job=(await f.ok('getCuts'))[0];assert.equal(job.length,'3');assert.equal(job.width,'4');assert.equal(job.editedBy,'Designer');assert.equal(job.approvedBy,'Mentor');assert.equal(job.sizingDrawingName,'plate.svg');
 await f.ok('reportSaveJob',{...job,editedBy:'Editor',drawingUnits:'mm',cadSize:{reference:'id:'+job.drawingIds[0],length:50.8,width:25.4}},job,{});job=(await f.ok('getCuts'))[0];assert.equal(job.length,'2');assert.equal(job.width,'1');
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getCuts'))[0].approvedBy,'Mentor');
 await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);job=(await f.ok('getCuts'))[0];assert.equal(job.editedBy,'Designer');assert.equal(job.length,'3');
 await f.ok('reportSaveCut',{title:'Older client edit',quantity:2,material:job.material,thickness:job.thickness},job,{});assert.equal((await f.ok('getCuts'))[0].approvedBy,'Mentor');
 await f.ok('reportSaveJob',{partImage:partPhoto,title:'No CAD',quantity:1,material:'Other',thickness:'0.25',editedBy:'Person',approvedBy:'Mentor',length:'999',width:'999'},null,{});const noCad=(await f.ok('getCuts')).find(j=>j.title==='No CAD');assert.equal(noCad.length,undefined);assert.equal(noCad.width,undefined);
});

test('completion restricts drawings to the job, protects admin bypass and atomically consumes whole stock without a drawing',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Sheet'},null);await f.ok('adminSaveRawMaterial',token,{material:'Sheet',length:24,width:12,quantity:2},null);
 const svg={name:'other.svg',type:'image/svg+xml',data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="2" height="3"/></svg>').toString('base64')};await f.ok('reportSaveCut',{title:'Other job',quantity:1,newDrawings:[svg]},null,{});await f.ok('reportSaveCut',{title:'No drawing',quantity:1},null,{});
 let jobs=await f.ok('getCuts'),job=jobs.find(j=>j.title==='No drawing'),other=jobs.find(j=>j.title==='Other job'),stock=(await f.ok('getRawMaterials'))[0],before=structuredClone(f.getState());
 assert.equal((await f.call('reportCompletedCut',job,{})).ok,false);assert.equal((await f.call('adminCompleteJob','forged',job,null)).ok,false);assert.equal((await f.call('reportCompletedShapeCut',job,stock,[[[0,0],[2,0],[2,3],[0,3]]],other.drawingIds[0],{})).ok,false);assert.equal((await f.call('reportCompletedStockJob',job,stock,other.drawingIds[0],{})).ok,false);assert.equal((await f.call('reportCompletedStockJob',job,{id:'missing'},null,{})).ok,false);assert.deepEqual(f.getState(),before);
 f.conflict();assert.equal((await f.call('reportCompletedStockJob',job,stock,null,{reporter:'Operator'})).ok,false);assert.deepEqual(f.getState(),before);await f.ok('reportCompletedStockJob',job,stock,null,{reporter:'Operator'});assert.equal((await f.ok('getCuts')).find(j=>j.id===job.id).completed,true);assert.equal((await f.ok('getRawMaterials'))[0].quantity,1);assert.equal((await f.call('reportCompletedStockJob',job,stock,null,{})).ok,false);
 let reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports.find(r=>!r.undone&&r.kind==='material'));assert.equal((await f.ok('getRawMaterials'))[0].quantity,2);
 job=(await f.ok('getCuts')).find(j=>j.id===job.id);await f.ok('adminCompleteJob',token,job,null);assert.equal((await f.ok('getRawMaterials'))[0].quantity,2);
});

test('job revisions default for legacy jobs, validate atomically, and survive edit, backup and undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 await f.ok('reportSaveCut',{title:'Legacy job',quantity:1},null,{});let job=(await f.ok('getCuts'))[0];assert.equal(job.revisionNumber,1);
 for(const revisionNumber of ['',0,-1,1.5,'A',1000001]){const before=structuredClone(f.getState());assert.equal((await f.call('reportSaveCut',{...job,revisionNumber},job,{})).ok,false);assert.deepEqual(f.getState(),before);}
 await f.ok('reportSaveJob',{...job,partImage:partPhoto,material:'Other',thickness:'.5',editedBy:'Operator',approvedBy:'Mentor',revisionNumber:'3'},job,{});job=(await f.ok('getCuts'))[0];assert.equal(job.revisionNumber,3);
 await f.ok('reportSetCutPriority',job,'urgent');job=(await f.ok('getCuts'))[0];assert.equal(job.revisionNumber,3);
 await f.ok('reportSaveCut',{...job,revisionNumber:4},job,{});let backup=await f.ok('adminExportBackup',token);assert.equal(backup.cuts[0].revisionNumber,4);await f.ok('adminImportBackup',token,backup);
 await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);job=(await f.ok('getCuts'))[0];assert.equal(job.revisionNumber,3);
 await f.ok('reportSaveCut',{title:'Older client edit',quantity:1},job,{});assert.equal((await f.ok('getCuts'))[0].revisionNumber,3);
 backup=await f.ok('adminExportBackup',token);delete backup.cuts[0].revisionNumber;await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getCuts'))[0].revisionNumber,1);
});

test('feedback is public to submit, private to admins, safe in backups and excluded from portable snapshots',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');assert.deepEqual(await f.ok('adminListFeedback',token),[]);
 for(const record of [{},{message:''},{message:'   '},{message:3},{message:'x'.repeat(2001)},{message:'Valid',name:'x'.repeat(81)},{message:'Valid',name:null}]){const before=structuredClone(f.getState());assert.equal((await f.call('submitFeedback',record)).ok,false);assert.deepEqual(f.getState(),before);}
 assert.equal(await f.ok('submitFeedback',{name:' Student ',message:'<script>literal feedback</script>'}),true);await f.ok('submitFeedback',{message:'Anonymous suggestion'});
 let rows=await f.ok('adminListFeedback',token);assert.equal(rows.length,2);assert.equal(rows[0].name,'');assert.equal(rows[1].name,'Student');assert.equal(rows[1].message,'<script>literal feedback</script>');assert.ok(Number.isFinite(Date.parse(rows[0].createdAt)));
 for(const args of [[],['forged']])assert.equal((await f.call('adminListFeedback',...args)).ok,false);
 assert.equal((await f.call('adminDeleteFeedback','forged',rows[0].id)).ok,false);
 const publicData=await f.ok('getWorkspaceData');assert.equal('feedback' in publicData,false);assert.equal(JSON.stringify(publicData).includes('literal feedback'),false);
 const portable=await f.ok('adminPortableData',token);assert.equal('feedback' in portable,false);assert.equal(JSON.stringify(portable).includes('literal feedback'),false);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.feedback.length,2);await f.ok('adminDeleteFeedback',token,rows[0].id);assert.equal((await f.ok('adminListFeedback',token)).length,1);assert.equal((await f.call('adminDeleteFeedback',token,rows[0].id)).ok,false);
 await f.ok('adminImportBackup',token,backup);rows=await f.ok('adminListFeedback',token);assert.equal(rows.length,2);
 const old=structuredClone(backup);delete old.feedback;await f.ok('adminImportBackup',token,old);assert.equal((await f.ok('adminListFeedback',token)).length,2);
 const before=structuredClone(f.getState()),invalid=structuredClone(backup);invalid.feedback[0].message='';assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.deepEqual(f.getState(),before);
 f.conflict();assert.equal((await f.call('submitFeedback',{message:'Conflict must not save'})).ok,false);assert.deepEqual(f.getState(),before);
 const full={...backup,feedback:Array.from({length:1000},(_,i)=>({id:'feedback-'+i,createdAt:'2026-12-01T00:00:00.000Z',name:'',message:'Stored message'}))};await f.ok('adminImportBackup',token,full);const filled=structuredClone(f.getState());assert.equal((await f.call('submitFeedback',{message:'Over capacity'})).ok,false);assert.deepEqual(f.getState(),filled);await f.ok('adminDeleteFeedback',token,'feedback-0');await f.ok('submitFeedback',{message:'Space available'});assert.equal((await f.ok('adminListFeedback',token)).length,1000);
});

test('part photos validate, remain separate from drawings and survive backups, older edits and undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201'),partImage='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7l8AAAAASUVORK5CYII=';
 const record={title:'Photo part',quantity:1,material:'Other',thickness:'.5',editedBy:'Student',approvedBy:'Mentor',partImage};await f.ok('reportSaveJob',record,null,{});let job=(await f.ok('getCuts'))[0];assert.equal(job.partImage,partImage);assert.deepEqual(job.drawingIds,[]);assert.equal(job.length,undefined);
 for(const invalid of ['https://example.com/part.png','data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',{},'x'.repeat(250001),'data:image/png;base64,YmFk']){const before=structuredClone(f.getState());assert.equal((await f.call('reportSaveJob',{...record,partImage:invalid},job,{})).ok,false);assert.deepEqual(f.getState(),before);}
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.cuts[0].partImage,partImage);assert.equal((await f.ok('adminPortableData',token)).cuts[0].partImage,partImage);await f.ok('adminImportBackup',token,backup);job=(await f.ok('getCuts'))[0];
 await f.ok('reportSaveCut',{title:'Older client edit',quantity:1},job,{});job=(await f.ok('getCuts'))[0];assert.equal(job.partImage,partImage);
 await f.ok('reportSaveCut',{...job,partImage:''},job,{});assert.equal('partImage' in (await f.ok('getCuts'))[0],false);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);assert.equal((await f.ok('getCuts'))[0].partImage,partImage);
 const old=await f.ok('adminExportBackup',token);delete old.cuts[0].partImage;await f.ok('adminImportBackup',token,old);assert.equal('partImage' in (await f.ok('getCuts'))[0],false);
});

test('download requests count by job/drawing only on success; private stats never enter snapshots or inventory',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');const drawing={name:'part.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nDownload test').toString('base64')};
 await f.ok('reportSaveCut',{title:'A',quantity:1,newDrawings:[drawing]},null,{});await f.ok('reportSaveCut',{title:'B',quantity:1,newDrawings:[drawing,{...drawing,name:'B only.pdf'}]},null,{});const jobs=await f.ok('getCuts'),id=jobs[0].drawingIds[0];assert.equal(jobs[1].drawingIds[0],id);
 const state=structuredClone(f.getState());assert.deepEqual(await f.ok('adminListDrawingDownloads',token),[]);
 await f.ok('getCutDrawing',id);await f.ok('getCutDrawings');await f.ok('getWorkspaceData');assert.deepEqual(f.getDownloadStats(),[]);
 for(const args of [[jobs[0].id,'missing'],[jobs[0].id,jobs[1].drawingIds[1]],['missing',id],[jobs[0].id],[null,id],[jobs[0].id,id,'extra']])assert.equal((await f.call('downloadCutDrawing',...args)).ok,false);
 assert.deepEqual(f.getDownloadStats(),[]);f.failDownload();assert.equal((await f.call('downloadCutDrawing',jobs[0].id,id)).ok,false);assert.deepEqual(f.getDownloadStats(),[]);assert.deepEqual(f.getState(),state,'Failed requests must not start jobs');
 await f.ok('downloadCutDrawing',jobs[1].id,id,false);assert.deepEqual(f.getState(),state,'Download only keeps the job and revision unchanged');
 const file=await f.ok('downloadCutDrawing',jobs[0].id,id);assert.deepEqual(file,await f.ok('getCutDrawing',id));assert.equal('download_count' in file,false);
 await Promise.all(Array.from({length:12},()=>f.ok('downloadCutDrawing',jobs[0].id,id)));await f.ok('downloadCutDrawing',jobs[1].id,id);const rows=await f.ok('adminListDrawingDownloads',token);assert.equal(rows.find(r=>r.job_id===jobs[0].id).download_count,13);assert.equal(rows.find(r=>r.job_id===jobs[1].id).download_count,2);assert.ok(rows.every(r=>Number.isFinite(Date.parse(r.last_download_at))));assert.deepEqual(Object.keys(rows[0]).sort(),['download_count','drawing_id','job_id','last_download_at']);
 assert.equal(f.getState().revision,state.revision+2,'Only the first download for each queued job changes the inventory revision');assert.ok((await f.ok('getCuts')).every(job=>job.inProcess));
 for(const args of [[],['forged'],[token,'extra']])assert.equal((await f.call('adminListDrawingDownloads',...args)).ok,false);
 const workspace=await f.ok('getWorkspaceData'),backup=await f.ok('adminExportBackup',token),portable=await f.ok('adminPortableData',token);for(const value of [workspace,backup,portable])assert.equal(JSON.stringify(value).includes('download_count'),false);
 await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('adminListDrawingDownloads',token)).find(r=>r.job_id===jobs[0].id).download_count,13);
 await f.ok('adminLogout',token);assert.equal((await f.call('adminListDrawingDownloads',token)).ok,false);
});

test('material thresholds validate, preserve legacy edits/backups and stay with source entries rather than new remnants',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Sheet'},null);const record={material:'Sheet',length:96,width:48,quantity:3,reorderLevel:'2'};
 assert.equal((await f.call('adminSaveRawMaterial','forged',record,null)).ok,false);await f.ok('adminSaveRawMaterial',token,record,null);let source=(await f.ok('getRawMaterials'))[0];assert.equal(source.reorderLevel,2);
 for(const reorderLevel of [-1,1.5,'1/2','NaN',true,{}]){const before=structuredClone(f.getState());assert.equal((await f.call('adminSaveRawMaterial',token,{...source,reorderLevel},source)).ok,false);assert.deepEqual(f.getState(),before);}
 const oldEdit={...source,notes:'Older client'};delete oldEdit.reorderLevel;await f.ok('adminSaveRawMaterial',token,oldEdit,source);source=(await f.ok('getRawMaterials'))[0];assert.equal(source.reorderLevel,2);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.rawMaterials[0].reorderLevel,2);assert.equal((await f.ok('adminPortableData',token)).rawMaterials[0].reorderLevel,2);await f.ok('adminImportBackup',token,backup);source=(await f.ok('getRawMaterials'))[0];
 await f.ok('reportMaterialCut',source,{length:12,width:12},{});let rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===source.id).reorderLevel,2);assert.equal(rows.find(r=>r.id!==source.id).reorderLevel,undefined);await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);source=(await f.ok('getRawMaterials'))[0];assert.equal(source.quantity,3);assert.equal(source.reorderLevel,2);
 await f.ok('reportShapeCut',source,[[[1,1],[4,1],[4,4],[1,4]]],{});rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id!==source.id).reorderLevel,undefined);source=rows.find(r=>r.id===source.id);
 await f.ok('adminSaveRawMaterial',token,{...source,reorderLevel:0},source);source=(await f.ok('getRawMaterials')).find(r=>r.id===source.id);assert.equal(source.reorderLevel,0);await f.ok('adminSaveRawMaterial',token,{...source,reorderLevel:''},source);assert.equal((await f.ok('getRawMaterials')).find(r=>r.id===source.id).reorderLevel,undefined);
 const legacy=await f.ok('adminExportBackup',token);legacy.rawMaterials.forEach(r=>delete r.reorderLevel);await f.ok('adminImportBackup',token,legacy);assert.ok((await f.ok('getRawMaterials')).every(r=>r.reorderLevel===undefined));
});

test('percentage stepover validates 0–100 bounds, stays unitless and survives backups and older clients',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Aluminum'},null);await f.ok('adminSaveMill',token,{number:'S1',diameter:'.25'},null);
 const record={mill:'S1',material:'Aluminum',rpm:10000,feed:40,depth:'.1',units:'inch'};await f.ok('adminSaveSetting',token,record,null);let saved=(await f.ok('adminListSettings',token))[0];assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,undefined);
 for(const stepoverPercent of [0,-1,101,'1/2','40%','Infinity',[],{}]){const before=structuredClone(f.getState());assert.equal((await f.call('adminSaveSetting',token,{...record,stepoverPercent},saved)).ok,false);assert.deepEqual(f.getState(),before);}
 await f.ok('adminSaveSetting',token,{...record,stepoverPercent:'40'},saved);saved=(await f.ok('adminListSettings',token))[0];let value=await f.ok('getSettings','S1','Aluminum');assert.equal(value.stepoverPercent,40);assert.equal(value.stepover,undefined);
 const backup=await f.ok('adminExportBackup',token);assert.equal(backup.settings[0].stepoverPercent,'40');assert.equal((await f.ok('adminPortableData',token)).settings[0].stepoverPercent,'40');await f.ok('adminImportBackup',token,backup);saved=(await f.ok('adminListSettings',token))[0];
 await f.ok('adminSaveSetting',token,{...record,stepover:'.1'},saved);value=await f.ok('getSettings','S1','Aluminum');assert.equal(value.stepoverPercent,40);assert.equal((await f.ok('adminExportBackup',token)).settings[0].stepover,undefined);
 saved=(await f.ok('adminListSettings',token))[0];await f.ok('adminSaveSetting',token,{...record,stepoverPercent:''},saved);assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,undefined);
 saved=(await f.ok('adminListSettings',token))[0];await f.ok('adminSaveSetting',token,{...record,stepoverPercent:100,units:'mm'},saved);assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,100);
});

test('legacy distances convert only with a known diameter, never relabel, and remain preserved until replaced',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Aluminum'},null);
 for(const mill of [{number:'S1',diameter:'.25'},{number:'S2'},{number:'S3',diameter:'.25'}])await f.ok('adminSaveMill',token,mill,null);
 const record={material:'Aluminum',rpm:10000,feed:40,depth:'.1',units:'inch'};
 for(const [mill,stepover]of [['S1','.025'],['S2','.025'],['S3','.5']])await f.ok('adminSaveSetting',token,{...record,mill,stepover},null);
 assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,10);assert.equal((await f.ok('getSettings','S1','Aluminum')).stepover,undefined);assert.equal((await f.ok('getSettings','S2','Aluminum')).stepoverPercent,undefined);assert.equal((await f.ok('getSettings','S3','Aluminum')).stepoverPercent,undefined);
 let backup=await f.ok('adminExportBackup',token);assert.equal(backup.settings.find(s=>s.mill==='S1').stepover,'.025');let old=(await f.ok('adminListSettings',token)).find(s=>s.mill==='S2');await f.ok('adminSaveSetting',token,{...record,mill:'S2',stepoverPercent:''},old);assert.equal((await f.ok('adminExportBackup',token)).settings.find(s=>s.mill==='S2').stepover,'.025');
 old=(await f.ok('adminListSettings',token)).find(s=>s.mill==='S2');await f.ok('adminSaveSetting',token,{...record,mill:'S2',stepoverPercent:25},old);backup=await f.ok('adminExportBackup',token);assert.equal(backup.settings.find(s=>s.mill==='S2').stepover,undefined);assert.equal((await f.ok('getSettings','S2','Aluminum')).stepoverPercent,25);
 backup.settings.find(s=>s.mill==='S1').stepover='2.54';backup.settings.find(s=>s.mill==='S1').units='mm';backup.settings.find(s=>s.mill==='S2').units='mm';await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,40);assert.equal((await f.ok('getSettings','S2','Aluminum')).stepoverPercent,25);
 backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getSettings','S1','Aluminum')).stepoverPercent,40);
});

test('job creation dates are immutable, portable and recovered only from real create reports',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201'),start=Date.now();await f.ok('reportSaveCut',{title:'Dated',quantity:1,createdAt:'1900-01-01T00:00:00.000Z'},null,{});let job=(await f.ok('getCuts'))[0],date=job.createdAt;assert.ok(Date.parse(date)>=start&&Date.parse(date)<=Date.now());
 await f.ok('reportSaveCut',{...job,title:'Edited',createdAt:'2099-01-01T00:00:00.000Z'},job,{});job=(await f.ok('getCuts'))[0];assert.equal(job.createdAt,date);await f.ok('reportSetCutPriority',job,'high');job=(await f.ok('getCuts'))[0];assert.equal(job.createdAt,date);
 let backup=await f.ok('adminExportBackup',token);assert.equal(backup.cuts[0].createdAt,date);assert.equal((await f.ok('adminPortableData',token)).cuts[0].createdAt,date);await f.ok('adminImportBackup',token,backup);assert.equal((await f.ok('getCuts'))[0].createdAt,date);
 for(const bad of ['bad-date',123,'2026-02-31T00:00:00.000Z']){const before=structuredClone(f.getState()),invalid=structuredClone(backup);invalid.cuts[0].createdAt=bad;assert.equal((await f.call('adminImportBackup',token,invalid)).ok,false);assert.deepEqual(f.getState(),before);}
 for(const report of backup.reports)if(report.kind==='plan'){for(const row of [...report.plan.before,...report.plan.after])delete row.createdAt;if(report.plan.action==='create')report.time='2024-01-02T03:04:05.000Z';}delete backup.cuts[0].createdAt;await f.ok('adminImportBackup',token,backup);job=(await f.ok('getCuts'))[0];assert.equal(job.createdAt,'2024-01-02T03:04:05.000Z');
 await f.ok('reportDeleteCut',job,{});await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);assert.equal((await f.ok('getCuts'))[0].createdAt,'2024-01-02T03:04:05.000Z');
 backup=await f.ok('adminExportBackup',token);delete backup.cuts[0].createdAt;delete backup.reports;delete backup.reportVersions;await f.ok('adminImportBackup',token,backup);job=(await f.ok('getCuts'))[0];assert.equal(job.createdAt,undefined);await f.ok('reportSaveCut',{...job,title:'Legacy edited',createdAt:new Date().toISOString()},job,{});assert.equal((await f.ok('getCuts'))[0].createdAt,undefined);
 await f.ok('adminSaveCut',token,{title:'Admin-created',quantity:1},null);assert.ok((await f.ok('getCuts')).find(j=>j.title==='Admin-created').createdAt);
});

test('separate admin accounts isolate usernames, preserve existing logins and revoke changed credentials across requests',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','ADMIN','feds201');
 for(const name of ['adminListAccounts','adminAddAccount','adminUpdateAccount','adminDeleteAccount'])assert.equal((await f.call(name,'forged','Mentor','Password123')).ok,false);
 await f.ok('adminAddPassword',token,'Legacy mentor','Legacy-pass123');
 await f.ok('adminAddAccount',token,' Mentor.One ','Account-pass123');
 await f.ok('adminAddAccount',token,'Mentor.Two','Account-pass123'); // Passwords belong to a username, not a global password pool.
 let accounts=await f.ok('adminListAccounts',token),first=accounts.find(row=>row.username==='Mentor.One'),second=accounts.find(row=>row.username==='Mentor.Two');
 assert.deepEqual(Object.keys(first).sort(),['id','isDefault','username']);
 const denied=[['admin','Account-pass123'],['Mentor.One','Legacy-pass123'],['Unknown','Account-pass123'],['Mentor.One','Wrong-pass123']];
 for(const args of denied)assert.equal((await f.call('adminLogin',...args)).ok,false);
 for(const [username,password]of [['ADMIN','Legacy-pass123'],['admin','FEDS201'],[' mEnToR.oNe ','aCCOUNT-PASS123']])await f.ok('adminListSettings',(await f.ok('adminLogin',username,password)).token);
 const before=structuredClone(f.getState());
 for(const username of ['ADMIN','mentor.ONE','',' '.repeat(3),'x'.repeat(81)])assert.equal((await f.call('adminAddAccount',token,username,'Valid-pass123')).ok,false);
 for(const password of ['short','x'.repeat(129),'fEdS201'])assert.equal((await f.call('adminAddAccount',token,'Invalid',password)).ok,false);
 assert.equal((await f.call('adminUpdateAccount',token,first.id,'MENTOR.TWO','')).ok,false);
 assert.equal((await f.call('adminDeleteAccount',token,'default-admin')).ok,false);
 assert.equal((await f.call('adminUpdateAccount',token,'default-admin','Changed','Changed-pass123')).ok,false);
 assert.deepEqual(f.getState(),before);
 for(const data of [await f.ok('getWorkspaceData'),await f.ok('adminExportBackup',token),await f.ok('adminPortableData',token)]){
  const text=JSON.stringify(data);for(const privateValue of ['Mentor.One','Account-pass123',f.getState().data.auth.accounts[0].hash])assert.equal(text.includes(privateValue),false);
 }
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,{...backup,auth:{accounts:[]}});assert.equal((await f.ok('adminListAccounts',token)).length,3);
 let signedIn=await f.ok('adminLogin','mentor.one','account-pass123');const other=await f.ok('adminLogin','mentor.two','account-pass123');
 await f.ok('adminUpdateAccount',token,first.id,'Mentor.Renamed','');
 assert.equal((await f.call('adminListSettings',signedIn.token)).ok,false);assert.equal((await f.call('adminLogin','Mentor.One','Account-pass123')).ok,false);
 signedIn=await f.ok('adminLogin','mentor.renamed','account-pass123');await f.ok('adminUpdateAccount',token,first.id,'Mentor.Renamed','Reset-pass123');
 assert.equal((await f.call('adminListSettings',signedIn.token)).ok,false);assert.equal((await f.call('adminLogin','Mentor.Renamed','Account-pass123')).ok,false);
 signedIn=await f.ok('adminLogin','MENTOR.RENAMED','RESET-PASS123');await f.ok('adminChangePassword',signedIn.token,'reset-PASS123','Self-pass123');
 assert.equal((await f.call('adminListSettings',signedIn.token)).ok,false);signedIn=await f.ok('adminLogin','Mentor.Renamed','self-PASS123');
 await f.ok('adminDeleteAccount',token,first.id);assert.equal((await f.call('adminListSettings',signedIn.token)).ok,false);assert.equal((await f.call('adminLogin','Mentor.Renamed','Self-pass123')).ok,false);
 await f.ok('adminListSettings',other.token);await f.ok('adminListSettings',token);
 f.conflict();const snapshot=structuredClone(f.getState()),result=await f.call('adminAddAccount',token,'Conflict','Conflict-pass123');assert.equal(result.retryable,true);assert.deepEqual(f.getState(),snapshot);
});

test('public job workflow and atomic bulk completion preserve dates, stock, backup and conflict-safe admin undo',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 for(const title of ['Workflow A','Workflow B'])await f.ok('reportSaveCut',{title,quantity:1},null,{});
 let jobs=await f.ok('getCuts');const created=jobs[0].createdAt;await f.ok('reportSetJobStatus',jobs[0],'in-process');jobs=await f.ok('getCuts');assert.equal(jobs[0].inProcess,true);assert.equal(jobs[0].createdAt,created);
 const stock=await f.ok('getRawMaterials'),before=structuredClone(f.getState());
 assert.equal((await f.call('reportCompleteJobs',[jobs[0],{...jobs[1],version:'stale'}])).ok,false);assert.deepEqual(f.getState(),before);
 assert.equal((await f.call('reportCompleteJobs',[jobs[0],jobs[0]])).ok,false);assert.deepEqual(f.getState(),before);
 await f.ok('reportCompleteJobs',jobs);jobs=await f.ok('getCuts');assert.ok(jobs.every(j=>j.completed&&!j.inProcess&&Number.isFinite(Date.parse(j.completedAt))));assert.equal(jobs[0].completedAt,jobs[1].completedAt);assert.deepEqual(await f.ok('getRawMaterials'),stock);
 const completed=jobs[0].completedAt;await f.ok('reportSetCutPriority',jobs[0],'high');jobs=await f.ok('getCuts');assert.equal(jobs[0].completedAt,completed);
 let reports=await f.ok('adminListReports',token),completion=reports.find(r=>r.label==='Completed job · Workflow A');assert.equal((await f.call('adminUndoReport',token,completion)).ok,false);
 const b=reports.find(r=>r.label==='Completed job · Workflow B');await f.ok('adminUndoReport',token,b);jobs=await f.ok('getCuts');assert.equal(jobs[1].completed,false);assert.equal(jobs[1].completedAt,undefined);
 await f.ok('reportReopenCut',jobs[0]);jobs=await f.ok('getCuts');assert.equal(jobs[0].completedAt,undefined);await f.ok('reportSetJobStatus',jobs[0],'in-process');
 const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);jobs=await f.ok('getCuts');assert.equal(jobs[0].createdAt,created);assert.equal(jobs[0].inProcess,true);
 await f.ok('reportCompleteJobs',[jobs[0]]);const latest=(await f.ok('getCuts'))[0];assert.ok(latest.completedAt);assert.equal((await f.call('reportSetJobStatus',latest,'invalid')).ok,false);
});

test('stock completion timestamps and undo restore the prior in-process stage',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('reportSaveCut',{title:'Started stock cut',quantity:1},null,{});let job=(await f.ok('getCuts'))[0];await f.ok('reportSetJobStatus',job,'in-process');
 await f.ok('adminSaveMaterial',token,{name:'Other'},null);await f.ok('adminSaveRawMaterial',token,{material:'Other',length:10,width:10,quantity:2},null);
 job=(await f.ok('getCuts'))[0];await f.ok('reportCompletedStockJob',job,(await f.ok('getRawMaterials'))[0],null,{});assert.ok((await f.ok('getCuts'))[0].completedAt);
 await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);job=(await f.ok('getCuts'))[0];assert.equal(job.inProcess,true);assert.equal(job.completedAt,undefined);
});

test('repeated single-remnant cuts update the same piece, hide obsolete cut sources and undo geometry safely',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');await f.ok('adminSaveMaterial',token,{name:'Remnant'},null);await f.ok('adminSaveRawMaterial',token,{material:'Remnant',length:10,width:10,quantity:1},null);const source=(await f.ok('getRawMaterials'))[0];
 await f.ok('reportShapeCut',source,[[0,0],[2,0],[2,2],[0,2]],{});let rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===source.id).archivedCutSource,true);const remnant=rows.find(r=>r.cutouts?.length),count=rows.length;
 await f.ok('reportShapeCut',remnant,[[3,0],[5,0],[5,2],[3,2]],{});rows=await f.ok('getRawMaterials');assert.equal(rows.length,count);assert.equal(rows.find(r=>r.id===remnant.id).cutouts.length,2);assert.equal(rows.find(r=>r.id===remnant.id).quantity,1);
 let report=(await f.ok('adminListReports',token))[0];assert.equal(report.leftover,undefined);const backup=await f.ok('adminExportBackup',token);await f.ok('adminImportBackup',token,backup);report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);rows=await f.ok('getRawMaterials');assert.equal(rows.find(r=>r.id===remnant.id).cutouts.length,1);
 await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token)).find(r=>!r.undone&&r.kind==='material'));rows=await f.ok('getRawMaterials');assert.equal(rows.length,1);assert.equal(rows[0].quantity,1);assert.equal(rows[0].archivedCutSource,undefined);
});

test('download auto-start is undoable, leaves done jobs done and rejects a stale job without counting',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201'),drawing={name:'start.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nStart').toString('base64')};
 await f.ok('reportSaveCut',{title:'Download start',quantity:1,newDrawings:[drawing]},null,{});let job=(await f.ok('getCuts'))[0],id=job.drawingIds[0];
 await f.ok('getCutDrawing',id);assert.equal((await f.ok('getCuts'))[0].inProcess,false);
 f.beforeDownload(async()=>{await f.ok('reportSetCutPriority',job,'urgent');});assert.equal((await f.call('downloadCutDrawing',job.id,id)).ok,false);assert.equal(f.getDownloadStats().length,0);job=(await f.ok('getCuts'))[0];assert.equal(job.inProcess,false);assert.equal(job.priority,'urgent');
 await f.ok('downloadCutDrawing',job.id,id);let current=(await f.ok('getCuts'))[0];assert.equal(current.inProcess,true);assert.equal(current.createdAt,job.createdAt);assert.equal(current.completedAt,undefined);
 let reports=await f.ok('adminListReports',token);await f.ok('adminUndoReport',token,reports[0]);assert.equal((await f.ok('getCuts'))[0].inProcess,false);assert.equal(f.getDownloadStats()[0].download_count,1);
 job=(await f.ok('getCuts'))[0];await f.ok('reportCompleteJobs',[job]);current=(await f.ok('getCuts'))[0];const state=structuredClone(f.getState());await f.ok('downloadCutDrawing',job.id,id);assert.deepEqual(f.getState(),state);assert.equal((await f.ok('getCuts'))[0].completedAt,current.completedAt);
});

test('public revision revalidation and grouped admin reads preserve freshness and privacy',async()=>{
 const f=await fixture();
 const first=await f.ok('getWorkspaceSnapshot');
 assert.ok(Array.isArray(first.data.options));
 assert.deepEqual(await f.ok('getWorkspaceSnapshot',first.revision),{revision:first.revision,unchanged:true});
 const {token}=await f.ok('adminLogin','admin','Feds201');
 for(const action of ['adminGetSettingsPanel','adminGetWorkspacePanels'])assert.equal((await f.call(action,'forged')).ok,false);
 await f.ok('adminSaveMaterial',token,{name:'Revision fixture'},null);
 const latest=await f.ok('getWorkspaceSnapshot',first.revision);
 assert.ok(latest.revision>first.revision);
 assert.equal(latest.data.materials[0].name,'Revision fixture');
 assert.equal('auth' in latest.data,false);
 assert.equal('feedback' in latest.data,false);
 await f.ok('submitFeedback',{message:'Private fixture'});
 const admin=await f.ok('adminGetWorkspacePanels',token);
 assert.equal(admin.feedback[0].message,'Private fixture');
 assert.deepEqual(admin.downloads,[]);
 const settings=await f.ok('adminGetSettingsPanel',token);
 assert.deepEqual(Object.keys(settings).sort(),['accounts','materials','passwords','settings']);
 assert.ok(settings.passwords.every(row=>!('hash' in row)&&!('salt' in row)));
});


test('bulk start is atomic, version-checked and undoable for jobs from older releases',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 for(const title of ['Batch A','Batch B'])await f.ok('reportSaveCut',{title,quantity:1},null,{});
 const originals=await f.ok('getCuts'),before=structuredClone(f.getState());
 assert.equal((await f.call('reportStartJobs',[originals[0],{...originals[1],version:'stale'}])).ok,false);
 assert.deepEqual(f.getState(),before);
 await f.ok('reportStartJobs',originals);
 const jobs=await f.ok('getCuts');
 assert.ok(jobs.every(job=>job.inProcess&&!job.completed&&!job.completedAt));
 assert.deepEqual(jobs.map(job=>job.createdAt),originals.map(job=>job.createdAt));
 assert.deepEqual(f.getState().data.rawMaterials,before.data.rawMaterials);
 const started=structuredClone(f.getState());await f.ok('reportStartJobs',jobs);assert.deepEqual(f.getState(),started);
 await f.ok('adminUndoReport',token,(await f.ok('adminListReports',token))[0]);
 assert.equal((await f.ok('getCuts')).filter(job=>job.inProcess).length,1);
});

test('small saves omit unchanged attachments while file reads keep attachment checks',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 const data=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(4*1024*1024,65)]).toString('base64');
 await f.ok('reportSaveCut',{title:'Attachment fixture',quantity:1,newDrawings:[{name:'large.pdf',type:'application/pdf',data}]},null,{});
 const job=(await f.ok('getCuts'))[0],id=job.drawingIds[0],before=structuredClone(f.getState().data);
 await f.ok('adminSaveNote',token,{title:'Small change',body:'Save just this note'},null);
 const patch=f.getLastPatch(),saved=f.getState().data;
 assert.ok(Buffer.byteLength(patch)<1024);
 assert.ok(Buffer.byteLength(JSON.stringify(before))>5*1024*1024);
 assert.deepEqual(saved.cutDrawings,before.cutDrawings);
 assert.deepEqual(saved.cuts,before.cuts);
 assert.deepEqual(saved.reports,before.reports);
 assert.equal((await f.ok('getCutDrawing',id)).data,data);
 assert.deepEqual(f.getDownloadStats(),[]);
 await f.ok('reportDeleteCut',job,{});
 assert.equal((await f.call('getCutDrawing',id)).ok,false);
 assert.ok(f.getState().data.cutDrawings.some(file=>file.id===id),'Undo still has the attachment');
 const report=(await f.ok('adminListReports',token))[0];await f.ok('adminUndoReport',token,report);
 assert.equal((await f.ok('getCutDrawing',id)).data,data);
 console.log(`4 MiB fixture: ${Buffer.byteLength(patch)} save bytes vs ${Buffer.byteLength(JSON.stringify(before))} stored JSON bytes`);
});

test('snapshot feeds project public values and reuse shared photos without substituting other settings photos',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7l8AAAAASUVORK5CYII=';
 await f.ok('adminSaveMaterial',token,{name:'A',materialImage:photo},null);
 await f.ok('adminSaveMaterial',token,{name:'B'},null);
 await f.ok('adminSaveMill',token,{number:'10',diameter:'.25'},null);
 const setting={mill:'10',rpm:3200,feed:12,depth:'.08',plungeRate:4,stepoverPercent:25,units:'inch',coolantMist:false,notes:'Approved'};
 await f.ok('adminSaveSetting',token,{...setting,material:'A',toolImage:photo},null);
 await f.ok('adminSaveSetting',token,{...setting,material:'B'},null);
 const first=await f.ok('getWorkspaceSnapshot');
 assert.equal(first.data.mills[0].toolImage,photo);
 const [a,b]=first.data.feedSettings;
 assert.deepEqual(a,{mill:'10',material:'A',rpm:3200,feed:12,depth:.08,plungeRate:4,stepoverPercent:25,coolantMist:false,notes:'Approved'});
 assert.equal(b.toolImage,null);
 assert.equal(b.materialImage,undefined);
 assert.equal('version' in b,false);
 const saved=(await f.ok('adminListSettings',token)).find(item=>item.material==='B');
 await f.ok('adminDeleteSetting',token,saved);
 const latest=await f.ok('getWorkspaceSnapshot',first.revision);
 assert.deepEqual(latest.data.feedSettings,[a]);
});

test('workspace and downloads omit unrelated drawing bytes from database reads',async()=>{
 const f=await fixture();
 const large=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(4*1024*1024-9,65)]);
 const small=Buffer.from('%PDF-1.4\nSelected drawing');
 const attachment=(name,bytes)=>({name,type:'application/pdf',data:bytes.toString('base64')});
 await f.ok('reportSaveCut',{title:'Large drawing',quantity:1,newDrawings:[attachment('unrelated.pdf',large)]},null,{});
 await f.ok('reportSaveCut',{title:'Small drawing',quantity:1,newDrawings:[attachment('selected.pdf',small)]},null,{});
 f.readSizes();
 const snapshot=await f.ok('getWorkspaceSnapshot');
 const workspaceReads=f.readSizes();
 assert.equal(workspaceReads.length,1);
 assert.equal(workspaceReads[0].name,'workspace');
 assert.ok(workspaceReads[0].bytes<16000);
 assert.equal(snapshot.data.drawings.length,2);
 assert.ok(snapshot.data.drawings.every(file=>!Object.hasOwn(file,'data')));
 assert.equal(Object.hasOwn(snapshot.data,'auth'),false);
 assert.deepEqual(await f.ok('getWorkspaceSnapshot',snapshot.revision),{revision:snapshot.revision,unchanged:true});
 assert.ok(f.readSizes().every(read=>read.name==='workspace'&&read.bytes<100));
 const [other,job]=snapshot.data.cuts;
 assert.equal((await f.call('downloadCutDrawing',other.id,job.drawingIds[0])).ok,false);
 assert.deepEqual(f.getDownloadStats(),[]);
 f.readSizes();
 const file=await f.ok('downloadCutDrawing',job.id,job.drawingIds[0],false);
 assert.deepEqual(Buffer.from(file.data,'base64'),small);
 const downloadReads=f.readSizes();
 assert.equal(downloadReads.length,1);
 assert.equal(downloadReads[0].name,'selected drawing');
 assert.ok(downloadReads[0].bytes<1024);
 assert.equal(f.getState().revision,snapshot.revision);
 assert.equal(f.getDownloadStats()[0].download_count,1);
 f.beforeDownload(async()=>{await f.ok('reportDeleteCut',job,{});});
 assert.equal((await f.call('downloadCutDrawing',job.id,job.drawingIds[0],false)).ok,false);
 assert.equal(f.getDownloadStats()[0].download_count,1);
 console.log('Isolated workspace read: '+workspaceReads[0].bytes+' bytes. One drawing read: '+downloadReads[0].bytes+' bytes.');
});

test('tab thickness is optional, converts metric backups and survives older-client edits',async()=>{
 const f=await fixture(),{token}=await f.ok('adminLogin','admin','Feds201');
 await f.ok('adminSaveMaterial',token,{name:'Aluminum'},null);
 await f.ok('adminSaveMill',token,{number:'T1'},null);
 const record={mill:'T1',material:'Aluminum',rpm:10000,feed:20,depth:'.125',units:'inch'};
 const saved=async()=>(await f.ok('adminListSettings',token))[0];
 const view=()=>f.ok('getSettings','T1','Aluminum');
 await f.ok('adminSaveSetting',token,record,null);
 assert.equal((await view()).tabThickness,undefined);
 await f.ok('adminSaveSetting',token,{...record,tabThickness:'.05'},await saved());
 assert.equal((await view()).tabThickness,.05);
 assert.equal((await f.ok('getWorkspaceSnapshot')).data.feedSettings[0].tabThickness,.05);
 for(const invalid of [0,-1,'1/8','0.05 inch',true,{}]){
  const before=structuredClone(f.getState());
  assert.match((await f.call('adminSaveSetting',token,{...record,tabThickness:invalid},await saved())).error,/Tab thickness must be a positive decimal/);
  assert.deepEqual(f.getState(),before);
 }
 await f.ok('adminSaveSetting',token,{...record,feed:30},await saved());
 assert.equal((await view()).tabThickness,.05);
 const backup=await f.ok('adminExportBackup',token);
 assert.equal(backup.settings[0].tabThickness,'.05');
 await f.ok('adminImportBackup',token,{...backup,settings:[{...backup.settings[0],tabThickness:'1.27',units:'mm'}]});
 assert.equal((await view()).tabThickness,.05);
 const original=await saved();
 await f.ok('adminSaveSetting',token,{...record,tabThickness:''},original);
 assert.equal((await view()).tabThickness,undefined);
});
