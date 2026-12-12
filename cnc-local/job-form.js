let jobSize=null,jobSizePromise=Promise.resolve(),jobSizeError='',jobSizeRevision=0,wsJobSizingName='';
function jobRefreshSizing(){
 const select=el('jobSizingDrawing'),selected=select.value,files=[...wsDrawingIds.map(id=>({key:'id:'+id,...wsDrawingFiles.find(f=>f.id===id)})),...wsNewDrawingFiles.map((f,i)=>({...f,key:'new:'+i}))].filter(f=>/\.(dwg|dxf|svg)$/i.test(f.name||''));
 select.replaceChildren();if(!files.length)select.append(new Option('No CAD drawing selected',''));for(const f of files)select.append(new Option(f.name,f.key));if(files.some(f=>f.key===selected))select.value=selected;else if(wsJobSizingName&&files.some(f=>f.name===wsJobSizingName))select.value=files.find(f=>f.name===wsJobSizingName).key;
 select.required=files.length>0;jobSizePromise=jobCalculateSize();
}
let jobSizeGuides=false;
function jobShowSize(){
 if(!jobSize)return;
 const {length,width}=jobSize,factor=el('jobDrawingUnits').value==='mm'?1/25.4:1;
 const L=Math.ceil(Number((length*factor).toPrecision(12))),W=Math.ceil(Number((width*factor).toPrecision(12)));
 el('cutLength').value=String(L);el('cutWidth').value=String(W);
 el('jobDrawingSize').textContent='Required size: '+L+' × '+W+' inch (rounded up from '+(length*factor).toFixed(4)+' × '+(width*factor).toFixed(4)+' inch).'+(jobSizeGuides?' Construction guides ignored.':'');
}
async function jobCalculateSize(){
 const revision=++jobSizeRevision;jobSize=null;jobSizeError='';const key=el('jobSizingDrawing').value;
 if(!key){el('jobDrawingSize').textContent=el('cutLength').value&&el('cutWidth').value?'Existing size: '+el('cutLength').value+' × '+el('cutWidth').value+' inch. Attach CAD to recalculate.':'Attach DWG/DXF/SVG to calculate length and width.';return;}
 el('jobDrawingSize').textContent='Reading CAD dimensions…';
 try{
  let file=key.startsWith('id:')?await rpc('getCutDrawing',key.slice(3)):wsNewDrawingFiles[Number(key.slice(4))];if(revision!==jobSizeRevision)return;if(!file)throw Error('Select an attached drawing.');
  const bytes=wsDrawingBytes(file.data),ext=file.name.split('.').pop().toLowerCase(),text=ext==='dwg'?await betaDwgToDxf(new File([bytes],file.name)):new TextDecoder().decode(bytes),rings=betaParse(text,ext==='dwg'?'dxf':ext),points=rings.flat();
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),length=Math.max(...xs)-Math.min(...xs),width=Math.max(...ys)-Math.min(...ys);if(!Number.isFinite(length)||!Number.isFinite(width)||length<=0||width<=0)throw Error('The drawing needs a nonzero length and width.');
  if(revision!==jobSizeRevision)return;
  jobSize={length,width,reference:key};jobSizeGuides=!!rings.ignoredConstruction;jobShowSize();
 }catch(error){if(revision!==jobSizeRevision)return;jobSizeError=error.message;el('jobDrawingSize').textContent='Cannot size this drawing: '+error.message;}
}
async function jobEnsureSize(){await jobSizePromise;if(jobSizeError)throw Error(jobSizeError);}
el('jobSizingDrawing').addEventListener('change',()=>{jobSizePromise=jobCalculateSize();});el('jobDrawingUnits').addEventListener('change',jobShowSize);

el('viewDrawingExample').addEventListener('click',()=>{
 const dialog=el('drawingExampleDialog'),image=dialog.querySelector('img');
 if(image.dataset.src&&!image.naturalWidth)image.src=image.dataset.src;
 dialog.showModal();
});
el('closeDrawingExample').addEventListener('click',()=>el('drawingExampleDialog').close());

let jobPartImage='';
function jobShowPartImage(){const image=el('jobPartImagePreview');image.hidden=!jobPartImage;el('removeJobPartImage').hidden=!jobPartImage;if(jobPartImage)image.src=jobPartImage;else image.removeAttribute('src');}
function jobAppendPartImage(parent,job){if(!job.partImage)return;const image=wsNode('img');image.className='job-part-image';image.src=job.partImage;image.alt='Part photo · '+job.title;image.loading='lazy';parent.append(image);}
el('jobPartImageUpload').addEventListener('change',async()=>{
 const file=el('jobPartImageUpload').files[0];if(!file||adminBusy)return;const original=wsCutOriginal;
 setBusy(true);el('cutFields').disabled=true;el('jobPartImageStatus').textContent='Preparing part photo…';
 try{const data=await prepareImage(file);if(wsCutOriginal!==original||el('cutEditor').hidden)return;jobPartImage=data;jobShowPartImage();el('jobPartImageStatus').textContent='Part photo ready. Save the job to keep it.';}catch(error){el('jobPartImageStatus').textContent=message(error);}finally{el('jobPartImageUpload').value='';el('cutFields').disabled=false;setBusy(false);}
});
el('removeJobPartImage').addEventListener('click',()=>{if(adminBusy)return;jobPartImage='';jobShowPartImage();el('jobPartImageStatus').textContent='Part photo removed. Upload a replacement before saving.';});

// Job workflow: selection remembers the version the user selected for safe bulk updates.
const jobSelections=new Map();let jobVisibleActive=[];
function jobRenderWorkflowControls(cuts){
 jobVisibleActive=cuts.filter(job=>!job.completed);
 for(const id of jobSelections.keys())if(!wsCuts.some(job=>job.id===id&&!job.completed))jobSelections.delete(id);
 el('jobSelectionCount').textContent=jobSelections.size+' selected';
 el('startSelectedJobs').disabled=adminBusy||!jobSelections.size;
 el('completeSelectedJobs').disabled=adminBusy||!jobSelections.size;
 el('selectVisibleJobs').disabled=adminBusy||!jobVisibleActive.length;
}
function jobAppendSelection(card,item){
 if(item.completed)return;const label=wsNode('label',null,'job-select-label'),input=wsNode('input');input.type='checkbox';input.checked=jobSelections.has(item.id);input.setAttribute('aria-label','Select job '+item.title);input.disabled=adminBusy;
 input.addEventListener('change',()=>{if(input.checked)jobSelections.set(item.id,{id:item.id,version:item.version});else jobSelections.delete(item.id);jobRenderWorkflowControls(jobVisibleActive);});label.append(input,document.createTextNode('Select job'));card.prepend(label);
}
el('selectVisibleJobs').addEventListener('click',()=>{if(adminBusy)return;const all=jobVisibleActive.every(job=>jobSelections.has(job.id));for(const job of jobVisibleActive){if(all)jobSelections.delete(job.id);else jobSelections.set(job.id,{id:job.id,version:job.version});}wsRenderCuts();});
async function jobChangeSelectedStatus(complete){
 if(adminBusy||!jobSelections.size)return;
 if(complete&&!window.confirm('Mark '+jobSelections.size+' selected jobs done without changing stock?'))return;
 setBusy(true);
 el('jobWorkflowStatus').textContent=complete?'Completing selected jobs…':'Starting selected jobs…';
 try{
  await rpc(complete?'reportCompleteJobs':'reportStartJobs',[...jobSelections.values()]);
  jobSelections.clear();
  await refreshWorkspaceData();
  el('jobWorkflowStatus').textContent=complete?'Selected jobs marked done. Stock unchanged.':'Selected jobs marked In process.';
 }catch(error){el('jobWorkflowStatus').textContent=message(error);}
 finally{setBusy(false);jobRenderWorkflowControls(jobVisibleActive);}
}
el('startSelectedJobs').addEventListener('click',()=>jobChangeSelectedStatus(false));
el('completeSelectedJobs').addEventListener('click',()=>jobChangeSelectedStatus(true));
function jobTimesheetCSV(jobs){
 // Prefix spreadsheet formulas in user-entered text; timestamps stay unambiguous UTC ISO values.
 const cell=value=>'"'+String(value??'').replace(/^[=+@\-\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';
 const rows=[['Job','Revision','Quantity','Material','Status','Submitted (UTC)','Completed (UTC)','Elapsed hours (submitted to complete)']];
 for(const job of jobs){const elapsed=job.createdAt&&job.completedAt?(Date.parse(job.completedAt)-Date.parse(job.createdAt))/3600000:null;rows.push([job.title,job.revisionNumber??1,job.quantity,job.material,job.completed?'Done':job.inProcess?'In process':'In queue',job.createdAt||'',job.completedAt||'',elapsed!==null&&elapsed>=0?elapsed.toFixed(2):'']);}
 return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
el('exportJobTimesheet').addEventListener('click',()=>{saveDownload(jobTimesheetCSV(wsCuts),'text/csv;charset=utf-8','cnc-job-timesheet-'+new Date().toISOString().slice(0,10)+'.csv');});

function jobSetMobileLayout(value){
 const mode=value==='classic'?'classic':'comfortable';document.documentElement.dataset.mobileLayout=mode;
 try{localStorage.setItem('cnc-mobile-layout',mode);}catch(_){}
 document.querySelectorAll('[data-mobile-layout-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mobileLayoutChoice===mode)));
 el('mobileLayoutStatus').textContent=(mode==='classic'?'Classic':'Comfortable')+' mobile layout selected for this browser.';
}
let savedMobileLayout='comfortable';try{savedMobileLayout=localStorage.getItem('cnc-mobile-layout')||'comfortable';}catch(_){}
jobSetMobileLayout(savedMobileLayout);
document.querySelectorAll('[data-mobile-layout-choice]').forEach(button=>button.addEventListener('click',()=>jobSetMobileLayout(button.dataset.mobileLayoutChoice)));

function jobRenderStageHeaders(){
 const stages=[['queued','In queue',wsCuts.filter(job=>!job.completed&&!job.inProcess).length],['in-process','In process',wsCuts.filter(job=>!job.completed&&job.inProcess).length],['completed','Done',wsCuts.filter(job=>job.completed).length]];
 for(const id of ['queueStageHeader','dashboardStageHeader']){const host=el(id);if(!host)continue;host.replaceChildren();for(const [value,label,count]of stages){const button=wsButton('',()=>{wsGo('cuts');el('cutFilter').value=value;wsRenderCuts();});button.append(wsNode('strong',String(count)),wsNode('span',label));button.setAttribute('aria-label',label+': '+count+' jobs');button.setAttribute('aria-pressed',String(wsPage==='cuts'&&el('cutFilter').value===value));host.append(button);}}
}
