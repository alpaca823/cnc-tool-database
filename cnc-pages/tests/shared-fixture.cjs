const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const load=()=>Promise.all([import('../supabase/functions/cnc-api/engine.mjs'),import('../supabase/functions/cnc-api/handler.mjs')]);
async function fixture(){
 const [{createDatabase},{createHandler}]=await load();let state={revision:0,data:null};const sessions=new Map(),visits=new Set(),downloads=new Map();let conflict=false,downloadFailure=false,downloadHook=null,lastPatch=null,readSizes=[];
 const fetchImpl=async(url,options={})=>{
  const u=new URL(url),method=options.method||'GET';
  const measured=(name,value)=>{
   const body=JSON.stringify(value);readSizes.push({name,bytes:Buffer.byteLength(body)});
   return new Response(body,{headers:{'content-type':'application/json'}});
  };
  if(u.pathname.endsWith('/rpc/cnc_read_workspace')){
   const {p_known_revision}=JSON.parse(options.body);
   if(state.revision===p_known_revision)return measured('workspace',{revision:state.revision,unchanged:true});
   if(!state.data||!['materials','mills','rawMaterials'].every(key=>key in state.data)||
      state.data.settings.some(setting=>setting.units.trim().toLowerCase()==='mm')){
    return measured('workspace',{revision:state.revision,data:null});
   }
   const data={};
   for(const key of ['format','schemaVersion','revision','settings','mills','materials','rawMaterials','notes','cuts']){
    data[key]=structuredClone(state.data[key]);
   }
   data.cutDrawings=state.data.cutDrawings.map(({data,...file})=>file);
   data.reports=structuredClone(state.data.reports.filter(report=>report.kind==='material'||report.plan?.action==='create'));
   for(const report of data.reports){
    if(report.kind==='material')delete report.source.cutoutsBefore;
    else if(report.plan.after[0])delete report.plan.after[0].partImage;
   }
   return measured('workspace',{revision:state.revision,data});
  }
  if(u.pathname.endsWith('/rpc/cnc_get_job_drawing')){
   const {p_job_id,p_drawing_id}=JSON.parse(options.body);
   const job=state.data?.cuts.find(row=>row.id===p_job_id);
   const file=job?.drawingIds.includes(p_drawing_id)&&state.data.cutDrawings.find(row=>row.id===p_drawing_id);
   return measured('selected drawing',file?{version:job.version,file}:null);
  }
  if(u.pathname.endsWith('/rpc/cnc_apply_state_patch')){
   const patch=JSON.parse(options.body);lastPatch=options.body;
   if(conflict){conflict=false;return Response.json(false);}
   if(patch.p_expected_revision!==state.revision)return Response.json(false);
   const data=structuredClone(state.data||{});
   for(const key of patch.p_remove)delete data[key];
   Object.assign(data,patch.p_set);
   for(const [key,change] of Object.entries(patch.p_splices))data[key].splice(change.start,change.remove,...change.items);
   state={revision:state.revision+1,data};
   return Response.json(true);
  }
  if(u.pathname.endsWith('/rpc/cnc_get_attached_drawing')){
   const {p_drawing_id}=JSON.parse(options.body);
   const attached=state.data?.cuts.some(job=>job.drawingIds.includes(p_drawing_id));
   return Response.json(attached?state.data.cutDrawings.find(file=>file.id===p_drawing_id)||null:null);
  }
  if(u.pathname.endsWith('/rpc/cnc_set_job_status')){
   const {p_job_id,p_expected_version,p_status,p_reopen}=JSON.parse(options.body);
   let raw=JSON.stringify(state.data),changed=false;
   const database=createDatabase({crypto:webcrypto,sessions:new Map(),read:()=>raw,write:value=>{raw=value;changed=true;}});
   try{
    const original={id:p_job_id,version:p_expected_version};
    const updated=p_reopen?await database.call('reportReopenCut',original):await database.call('reportSetJobStatus',original,p_status);
    if(changed)state={revision:state.revision+1,data:JSON.parse(raw)};
    return Response.json(updated);
   }catch(error){return Response.json({error:error.message});}
  }
  if(u.pathname.endsWith('/rpc/cnc_confirm_job_download')){
   if(downloadHook){const hook=downloadHook;downloadHook=null;await hook();}
   if(downloadFailure){downloadFailure=false;return Response.json({error:'Counter unavailable'},{status:503});}
   const {p_job_id,p_drawing_id,p_expected_version,p_start}=JSON.parse(options.body);
   const job=state.data?.cuts.find(row=>row.id===p_job_id);
   if(!job?.drawingIds.includes(p_drawing_id)||!state.data.cutDrawings.some(row=>row.id===p_drawing_id)){
    return Response.json({error:'Not attached'},{status:400});
   }
   if(p_start&&!job.completed&&!job.inProcess){
    if(job.version!==p_expected_version)return Response.json({error:'Job changed'},{status:409});
    let raw=JSON.stringify(state.data),changed=false;
    const database=createDatabase({crypto:webcrypto,sessions:new Map(),read:()=>raw,write:value=>{raw=value;changed=true;}});
    try{await database.call('downloadCutDrawing',p_job_id,p_drawing_id,true);}
    catch(error){return Response.json({error:error.message},{status:400});}
    if(changed)state={revision:state.revision+1,data:JSON.parse(raw)};
   }
   const key=JSON.stringify([p_job_id,p_drawing_id]),old=downloads.get(key);
   downloads.set(key,{job_id:p_job_id,drawing_id:p_drawing_id,download_count:(old?.download_count||0)+1,last_download_at:new Date().toISOString()});
   return new Response('null');
  }
  if(u.pathname.endsWith('/rpc/cnc_get_drawing_downloads'))return Response.json([...downloads.values()]);
  if(u.pathname.endsWith('/rpc/cnc_track_visit')){visits.add(JSON.parse(options.body).p_session_hash);return Response.json({today:visits.size,total:visits.size,timezone:'America/New_York'});}
  if(u.pathname.endsWith('/rpc/cnc_get_visitor_stats'))return Response.json({today:visits.size,total:visits.size,timezone:'America/New_York'});
  if(u.pathname.endsWith('/cnc_state')){
   if(method==='GET')return measured('full state',[state]);

  }
  if(u.pathname.endsWith('/cnc_sessions')){
   const key=u.searchParams.get('token_hash')?.slice(3);
   if(method==='GET')return Response.json(sessions.has(key)?[sessions.get(key)]:[]);
   if(method==='POST'){const data=JSON.parse(options.body);sessions.set(data.token_hash,data);return new Response(null,{status:201});}
   if(method==='DELETE'){sessions.delete(key);return new Response(null,{status:204});}
  }
  throw new Error('Unexpected backend request '+url);
 };
 const env={url:'https://project.supabase.co',serviceKey:'server-key-test',origins:'https://alpaca823.github.io'};
 const handler=()=>createHandler(env,{createDatabase,fetchImpl,cryptoImpl:webcrypto});
 const call=async(name,...args)=>{const response=await handler()(new Request('https://project.supabase.co/functions/v1/cnc-api',{method:'POST',headers:{origin:env.origins,'content-type':'application/json'},body:JSON.stringify({name,args})}));return response.json();};
 const ok=async(name,...args)=>{const r=await call(name,...args);assert.equal(r.ok,true,r.error);return r.value;};
 return {call,ok,handler,env,readSizes:()=>readSizes.splice(0),getState:()=>state,getLastPatch:()=>lastPatch,conflict:()=>{conflict=true;},getDownloadStats:()=>structuredClone([...downloads.values()]),failDownload:()=>{downloadFailure=true;},beforeDownload:hook=>{downloadHook=hook;}};
}

module.exports={fixture};
