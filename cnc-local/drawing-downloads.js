// These private totals live only on the shared server, never in workspace/backup data.
let drawingDownloadStats=null,drawingDownloadError='';
function renderDrawingDownloads(){
 const panel=el('drawingDownloadTracking'),list=el('drawingDownloadGroups');list.replaceChildren();
 panel.hidden=!token||localDatabase().kind!=='shared';if(panel.hidden){el('drawingDownloadStatus').textContent='';return;}
 el('drawingDownloadStatus').textContent=drawingDownloadError;
 const jobs=wsCuts.filter(job=>job.drawingIds?.length);
 if(!jobs.length){list.append(wsNode('p','No job drawings to track.','empty-state'));return;}
 const totals=new Map((drawingDownloadStats||[]).map(row=>[JSON.stringify([row.job_id,row.drawing_id]),row]));
 for(const job of jobs){const group=wsNode('article',null,'shop-note');group.dataset.downloadJobId=job.id;group.append(wsNode('h3',job.title+' · Revision '+(job.revisionNumber??1)));
  for(const id of job.drawingIds){const file=wsDrawingFiles.find(row=>row.id===id);if(!file)continue;const row=wsNode('div',null,'drawing-download-row'),value=totals.get(JSON.stringify([job.id,id]));row.dataset.drawingId=id;
   const count=drawingDownloadStats===null?'Unavailable':String(value?.download_count??0),last=drawingDownloadStats===null?'Unavailable':value?.last_download_at?new Date(value.last_download_at).toLocaleString():'Never';
   row.append(wsNode('strong',file.name),wsNode('p','Downloads: '+count+' · Last download: '+last,'hint'));group.append(row);
  }list.append(group);
 }
}
async function refreshDrawingDownloads(){
 const session=token;if(!session||localDatabase().kind!=='shared')return;
 el('refreshDrawingDownloads').disabled=true;el('drawingDownloadStatus').textContent='Loading download activity…';
 try{const rows=await rpc('adminListDrawingDownloads',session);if(token!==session)return;drawingDownloadStats=rows;drawingDownloadError='';renderDrawingDownloads();}
 catch(error){if(token===session){drawingDownloadStats=null;drawingDownloadError=message(error);renderDrawingDownloads();}}
 finally{el('refreshDrawingDownloads').disabled=false;}
}
el('refreshDrawingDownloads').addEventListener('click',refreshDrawingDownloads);
