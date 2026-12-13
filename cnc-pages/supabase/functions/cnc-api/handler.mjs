// Shared data/auth rules are generated from the canonical offline backend.
// Compare parsed JSON without serializing large unchanged attachment strings.
function sameValue(left,right) {
  if(left===right)return true;
  if(!left||!right||typeof left!=='object'||typeof right!=='object'||Array.isArray(left)!==Array.isArray(right))return false;
  const keys=Object.keys(left);
  return keys.length===Object.keys(right).length&&keys.every(key=>Object.hasOwn(right,key)&&sameValue(left[key],right[key]));
}

function statePatch(before,after) {
  const previous=before||{};
  const set=Object.create(null),splices=Object.create(null);
  for(const [key,value] of Object.entries(after)){
    const old=previous[key];
    if(Array.isArray(old)&&Array.isArray(value)){
      let start=0,oldEnd=old.length,newEnd=value.length;
      while(start<oldEnd&&start<newEnd&&sameValue(old[start],value[start]))start++;
      while(oldEnd>start&&newEnd>start&&sameValue(old[oldEnd-1],value[newEnd-1])){oldEnd--;newEnd--;}
      if(oldEnd!==start||newEnd!==start)splices[key]={start,remove:oldEnd-start,items:value.slice(start,newEnd)};
    }else if(!sameValue(old,value))set[key]=value;
  }
  return {p_set:set,p_remove:Object.keys(previous).filter(key=>!Object.hasOwn(after,key)),p_splices:splices};
}

async function workspaceResponse(database,name,revision) {
  const [mills,materials,dashboard,rawMaterials,notes,cuts,drawings]=await Promise.all(['getMills','getMaterials','getDashboard','getRawMaterials','getNotes','getCuts','getCutDrawings'].map(action=>database.call(action)));
  const value={mills,materials,dashboard,rawMaterials,notes,cuts,drawings};
  if(name==='getWorkspaceSnapshot'){
    const [options,feedSettings]=await Promise.all([database.call('getOptions'),database.call('getFeedSettings')]);
    // Reuse photos already in the public workspace. A null override suppresses a different setting's mill photo.
    const toolImages=new Map(mills.map(mill=>[mill.number,mill.toolImage||null]));
    const materialImages=new Map(materials.map(material=>[material.name,material.materialImage||null]));
    for(const row of feedSettings){
      if(row.toolImage===(toolImages.get(row.mill)||null))delete row.toolImage;
      if(row.materialImage===(materialImages.get(row.material)||null))delete row.materialImage;
    }
    Object.assign(value,{options,feedSettings});
    return {revision,data:value};
  }
  return value;
}

const publicWorkspaceReads=new Set([
  'getWorkspaceSnapshot','getWorkspaceData','getMills','getMaterials','getRawMaterials','getDashboard',
  'getNotes','getCuts','getCutDrawings','getOptions','getSettings'
]);

export function createHandler(env,{createDatabase,fetchImpl=fetch,cryptoImpl=crypto,now=()=>Date.now()}={}) {
  const actions=new Set(['reportStartJobs','getWorkspaceSnapshot','adminGetSettingsPanel','adminGetWorkspacePanels','reportSetJobStatus','reportCompleteJobs','downloadCutDrawing','adminListDrawingDownloads','submitFeedback','adminListFeedback','adminDeleteFeedback','adminCompleteJob','reportCompletedStockJob','reportSaveJob','reportCompletedShapeCut','reportShapeCut','adminRecordShapeCut','getCutDrawings','getCutDrawing','reportSaveCut','reportSetCutPriority','reportReopenCut','reportDeleteCut','reportMoveCut','trackVisit','getVisitorStats','reportMaterialCut','reportBrokenMill','reportCompletedCut','adminListReports','adminUndoReport','adminSetCutPriority','adminMoveCut','getCuts','adminSaveCut','adminSetCutCompleted','adminDeleteCut','adminSetNotePinned','adminCutRawMaterial','getNotes','adminSaveNote','adminDeleteNote','getWorkspaceData','getMills','getMaterials','getRawMaterials','getDashboard','getOptions','getSettings','adminLogin','adminLogout','adminListSettings','adminListMaterials','adminListAccounts','adminListPasswords','adminAddAccount','adminUpdateAccount','adminDeleteAccount','adminAddPassword','adminUpdatePassword','adminDeletePassword','adminChangePassword','adminSaveMill','adminDeleteMill','adminSetInventory','adminSaveMaterial','adminDeleteMaterial','adminSaveRawMaterial','adminDeleteRawMaterial','adminSaveSetting','adminDeleteSetting','adminExportBackup','adminPortableData','adminImportBackup']);
  return async request=>{
    const origin=request.headers.get('origin')||'';
    const allowed=new Set(String(env.origins||'').split(',').map(s=>s.trim()).filter(Boolean));
    const cors={'content-type':'application/json','cache-control':'no-store','vary':'Origin','access-control-allow-headers':'content-type,apikey','access-control-allow-methods':'POST,OPTIONS'};
    if(allowed.has(origin))cors['access-control-allow-origin']=origin;
    const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:cors});
    if(origin&&!allowed.has(origin))return reply({ok:false,error:'This website is not allowed to use this database.'},403);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'access-control-max-age':'600'}});
    if(request.method!=='POST')return reply({ok:false,error:'Use POST for database requests.'},405);
    if(!env.url||!env.serviceKey)return reply({ok:false,error:'The shared database service is not configured.'},503);
    try {
      if(Number(request.headers.get('content-length')||0)>32*1024*1024)throw new Error('This request is too large.');
      const body=await request.text();if(body.length>32*1024*1024)throw new Error('This request is too large.');
      let input;try{input=JSON.parse(body);}catch(_){throw new Error('Invalid database request.');}
      const {name,args}=input||{};
      if(!actions.has(name)||!Array.isArray(args)||args.length>10)throw new Error('Unknown or invalid database action.');
      const rest=async(path,options={})=>{
        const result=await fetchImpl(env.url.replace(/\/$/,'')+'/rest/v1/'+path,{...options,headers:{apikey:env.serviceKey,Authorization:'Bearer '+env.serviceKey,'content-type':'application/json',...options.headers}});
        if(!result.ok)throw new Error('The database service could not complete the request. Please try again.');
        const text=await result.text();return text?JSON.parse(text):null;
      };
      // Visitor totals use separate tables and never acquire the inventory revision.
      if(name==='getVisitorStats') {
        if(args.length!==0)throw new Error('Invalid visitor stats request.');
        return reply({ok:true,value:await rest('rpc/cnc_get_visitor_stats',{method:'POST',body:'{}'})});
      }
      if(name==='trackVisit') {
        if(args.length!==1||typeof args[0]!=='string'||!/^[0-9a-f]{32}$/.test(args[0]))throw new Error('Invalid visit session.');
        const hash=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(args[0]))),b=>b.toString(16).padStart(2,'0')).join('');
        return reply({ok:true,value:await rest('rpc/cnc_track_visit',{method:'POST',body:JSON.stringify({p_session_hash:hash})})});
      }
      if(name==='reportSetJobStatus'||name==='reportReopenCut') {
        const reopen=name==='reportReopenCut', [original, requestedStatus]=args;
        const status=reopen?'queued':requestedStatus;
        if(!['queued','in-process','done'].includes(status))throw new Error('Choose Queued, In process or Done.');
        if(typeof original?.id!=='string'||!original.id||original.id.length>100||typeof original.version!=='string'||!original.version||original.version.length>200)throw new Error('Select an existing cut first.');
        const value=await rest('rpc/cnc_set_job_status',{method:'POST',body:JSON.stringify({p_job_id:original.id,p_expected_version:original.version,p_status:status,p_reopen:reopen})});
        if(value?.error)throw new Error(value.error);
        return reply({ok:true,value});
      }
      if(publicWorkspaceReads.has(name)){
        if(name==='getWorkspaceSnapshot'&&(args.length>1||args.length===1&&(!Number.isSafeInteger(args[0])||args[0]<0)))throw new Error('Invalid workspace revision.');
        const view=await rest('rpc/cnc_read_workspace',{method:'POST',body:JSON.stringify({
          p_known_revision:name==='getWorkspaceSnapshot'?args[0]??null:null
        })});
        if(view?.unchanged)return reply({ok:true,value:view});
        if(view?.data){
          const storage=JSON.stringify(view.data);
          const database=createDatabase({crypto:cryptoImpl,sessions:new Map(),workspaceOnly:true,read:()=>storage,
            write:()=>{throw Error('The public workspace projection is read-only.');}});
          const value=name==='getWorkspaceSnapshot'||name==='getWorkspaceData'
            ? await workspaceResponse(database,name,view.revision) : await database.call(name,...args);
          return reply({ok:true,value});
        }
        // Empty or legacy installations still use the existing initializer/migration.
      }
      if(name==='getCutDrawing') {
        if(args.length!==1||typeof args[0]!=='string'||!args[0]||args[0].length>100)throw new Error('Select a valid job drawing.');
        const file=await rest('rpc/cnc_get_attached_drawing',{method:'POST',body:JSON.stringify({p_drawing_id:args[0]})});
        if(!file)throw new Error('This drawing is not attached to a current cut.');
        return reply({ok:true,value:file});
      }
      if(name==='downloadCutDrawing') {
        const [jobId,drawingId,startJob=true]=args;
        if(args.length<2||args.length>3||[jobId,drawingId].some(id=>typeof id!=='string'||!id||id.length>100)||typeof startJob!=='boolean')throw new Error('Select a valid job drawing.');
        const selected=await rest('rpc/cnc_get_job_drawing',{method:'POST',body:JSON.stringify({p_job_id:jobId,p_drawing_id:drawingId})});
        if(!selected?.file)throw Error('Drawing is not attached to this job.');
        await rest('rpc/cnc_confirm_job_download',{method:'POST',body:JSON.stringify({
          p_job_id:jobId,p_drawing_id:drawingId,p_expected_version:selected.version,p_start:startJob
        })});
        return reply({ok:true,value:selected.file});
      }
      const rows=await rest('cnc_state?id=eq.main&select=revision,data');
      if(!rows?.length)throw new Error('Run the supplied schema.sql in Supabase before opening the app.');
      const saved=rows[0],sessions=new Map();
      const token=typeof args[0]==='string'&&/^[a-f0-9]{48}$/.test(args[0])?args[0]:null;
      const digest=async text=>Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
      const tokenHash=token?await digest(token):null;
      if(tokenHash){
        const result=await rest('cnc_sessions?token_hash=eq.'+tokenHash+'&select=data,expires_at');
        if(result?.[0]&&Date.parse(result[0].expires_at)>now())sessions.set(token,result[0].data);
      }
      let storage=saved.data==null?null:JSON.stringify(saved.data),changed=false;
      const database=createDatabase({crypto:cryptoImpl,sessions,read:()=>storage,write:value=>{storage=value;changed=true;}});
      await database.ready;
      let value;
      if(name==='adminListDrawingDownloads') {
        if(args.length!==1)throw new Error('Invalid drawing download stats request.');
        await database.call('adminListDrawingDownloads',...args); // custom admin authorization
        const cuts=await database.call('getCuts'),keys=new Set(cuts.flatMap(job=>job.drawingIds.map(id=>JSON.stringify([job.id,id]))));
        const rows=await rest('rpc/cnc_get_drawing_downloads',{method:'POST',body:'{}'});
        return reply({ok:true,value:rows.filter(row=>keys.has(JSON.stringify([row.job_id,row.drawing_id])))});
      } else if(name==='adminGetSettingsPanel') {
        const [settings,materials,passwords,accounts]=await Promise.all(['adminListSettings','adminListMaterials','adminListPasswords','adminListAccounts'].map(action=>database.call(action,...args)));
        value={settings,materials,passwords,accounts};
      } else if(name==='adminGetWorkspacePanels') {
        const [reports,feedback]=await Promise.all(['adminListReports','adminListFeedback'].map(action=>database.call(action,...args)));
        const cuts=await database.call('getCuts');
        const keys=new Set(cuts.flatMap(job=>job.drawingIds.map(id=>JSON.stringify([job.id,id]))));
        let downloads;
        try{downloads=(await rest('rpc/cnc_get_drawing_downloads',{method:'POST',body:'{}'})).filter(row=>keys.has(JSON.stringify([row.job_id,row.drawing_id])));}
        catch(error){downloads={error:error.message};}
        value={reports,feedback,downloads};
      } else if(name==='getWorkspaceData'||name==='getWorkspaceSnapshot') {
        value=await workspaceResponse(database,name,saved.revision+(changed?1:0));
      } else value=await database.call(name,...args);
      if(changed){
        const patch=statePatch(saved.data,JSON.parse(storage));
        const updated=await rest('rpc/cnc_apply_state_patch',{method:'POST',body:JSON.stringify({p_expected_revision:saved.revision,...patch})});
        if(updated!==true)return reply({ok:false,retryable:true,error:'Another editor saved a change. Refresh and try again.'});
      }
      if(name==='adminLogin'){
        const session=sessions.get(value.token);
        await rest('cnc_sessions',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({token_hash:await digest(value.token),data:session,expires_at:new Date(session.expiresAt).toISOString()})});
      }
      if(tokenHash&&!sessions.has(token))await rest('cnc_sessions?token_hash=eq.'+tokenHash,{method:'DELETE'});
      return reply({ok:true,value});
    } catch(error){return reply({ok:false,error:error?.message||'The database request failed.'});}
  };
}
