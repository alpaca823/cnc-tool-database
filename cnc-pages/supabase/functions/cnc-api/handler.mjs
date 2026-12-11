// Shared data/auth rules are generated from the canonical offline backend.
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
      if(name==='getWorkspaceSnapshot') {
        if(args.length>1||(args.length===1&&(!Number.isSafeInteger(args[0])||args[0]<0)))throw new Error('Invalid workspace revision.');
        if(args.length){
          const [current]=await rest('cnc_state?id=eq.main&select=revision');
          if(current?.revision===args[0])return reply({ok:true,value:{revision:current.revision,unchanged:true}});
        }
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
      if(name==='downloadCutDrawing') {
        const [jobId,drawingId,startJob=true]=args;
        if(args.length<2||args.length>3||[jobId,drawingId].some(id=>typeof id!=='string'||!id||id.length>100)||typeof startJob!=='boolean')throw new Error('Select a valid job drawing.');
        const file=await database.call('downloadCutDrawing',jobId,drawingId,startJob);
        if(startJob){
          const next=changed?JSON.parse(storage):null,job=next?.cuts.find(row=>row.id===jobId),report=next?.reports[0];
          await rest('rpc/cnc_download_and_start_job',{method:'POST',body:JSON.stringify({p_job_id:jobId,p_drawing_id:drawingId,p_expected_version:report?.plan.before[0].version||null,p_job:job||null,p_report:report||null})});
        }else await rest('rpc/cnc_track_drawing_download',{method:'POST',body:JSON.stringify({p_job_id:jobId,p_drawing_id:drawingId})});
        return reply({ok:true,value:file});
      } else if(name==='adminListDrawingDownloads') {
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
        const [mills,materials,dashboard,rawMaterials,notes,cuts,drawings]=await Promise.all(['getMills','getMaterials','getDashboard','getRawMaterials','getNotes','getCuts','getCutDrawings'].map(action=>database.call(action)));
        value={mills,materials,dashboard,rawMaterials,notes,cuts,drawings};
        if(name==='getWorkspaceSnapshot'){
          value.options=await database.call('getOptions');
          value={revision:saved.revision+(changed?1:0),data:value};
        }
      } else value=await database.call(name,...args);
      if(changed){
        const updated=await rest('cnc_state?id=eq.main&revision=eq.'+saved.revision+'&select=id',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({revision:saved.revision+1,data:JSON.parse(storage)})});
        if(!updated?.length)return reply({ok:false,retryable:true,error:'Another editor saved a change. Refresh and try again.'});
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
