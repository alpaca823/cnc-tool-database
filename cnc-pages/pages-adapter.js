/* GitHub Pages transport. Shop data and password checks live in the shared API. */
(()=>{
 'use strict';
 const config=window.CNC_CONFIG||{},url=String(config.supabaseUrl||'').replace(/\/$/,''),key=config.publicKey||'';
 let queue=Promise.resolve(),cached=null,expires=0,pending=null,cacheGeneration=0,visitPromise=null,visitSession=null;
 const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&!!key;
 const ready=configured?Promise.resolve():Promise.reject(new Error('The shared inventory database has not been connected yet. The site owner needs to finish setup.'));
 ready.catch(()=>{});
 if(!configured){
  const note=document.createElement('aside');note.className='mentor-notice';
  const text=document.createElement('span');text.textContent='Prototype available. The shared database is not connected yet. ';
  const link=document.createElement('a');link.href='preview.html';link.textContent='Open browser-only prototype';note.append(text,link);
  document.querySelector('.app-main').prepend(note);
 }
 async function invoke(name,args,attempt=0){
  const response=await fetch(url+'/functions/v1/cnc-api',{method:'POST',headers:{'content-type':'application/json',apikey:key},body:JSON.stringify({name,args})});
  let result;try{result=await response.json();}catch(_){throw new Error('The inventory service could not respond. Please try again.');}
  if(!result?.ok){if(name!=='downloadCutDrawing'&&result?.retryable===true&&attempt<2){await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));return invoke(name,args,attempt+1);}throw new Error(result?.error||'The inventory service could not complete this request.');}
  return result.value;
 }
 const hashes={/* SHARED_ASSET_HASHES */};
 let decoder;
 async function asset(name){
   const hash=hashes[name];
   try{
     const response=await fetch(name+'?v='+encodeURIComponent(hash.slice(0,16)),{integrity:'sha256-'+hash});
     if(response.ok)return response;
   }catch(_){}
   throw Error('Could not load '+name+'. Check your connection and refresh the website.');
 }
 function enqueue(name,args){const next=queue.then(()=>invoke(name,args));queue=next.catch(()=>{});return next;}
 window.cncLocal=Object.freeze({
  kind:'shared',ready,
  countVisit(){
   if(!visitPromise)visitPromise=ready.then(()=>{
    if(!visitSession){try{visitSession=sessionStorage.getItem('cnc-visit-session-v1');}catch(_){}
     if(!/^[0-9a-f]{32}$/.test(visitSession||'')){visitSession=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');try{sessionStorage.setItem('cnc-visit-session-v1',visitSession);}catch(_){}}
    }
    return invoke('trackVisit',[visitSession]);
   }).catch(error=>{visitPromise=null;throw error;});
   return visitPromise;
  },
  visitorStats(){return ready.then(()=>invoke('getVisitorStats',[]));},
  async call(name,...args){
   await ready;
   if(name==='getCutDrawing'){await queue;return invoke(name,args);}
   const value=await enqueue(name,args);
   if((name==='downloadCutDrawing'&&args[2]!==false)||name.startsWith('report')||name==='submitFeedback'||name.startsWith('admin')&&!['adminLogin','adminLogout','adminListSettings','adminListMaterials','adminListAccounts','adminListPasswords','adminListReports','adminListFeedback','adminListDrawingDownloads','adminGetSettingsPanel','adminGetWorkspacePanels','adminExportBackup','adminPortableData'].includes(name)){
    cached=null;expires=0;cacheGeneration++;
   }
   return value;
  },
  async lookupFeedSettings(mill,material){
   await queue;
   const data=await this.workspaceData();
   if(!Array.isArray(data.feedSettings))return this.call('getSettings',mill,material);
   const row=data.feedSettings.find(item=>item.mill===mill&&item.material===material);
   if(!row)throw Error('No settings found. Refresh the list and try again.');
   return {...row,
    toolImage:row.toolImage===undefined?data.mills.find(item=>item.number===mill)?.toolImage:row.toolImage,
    materialImage:row.materialImage===undefined?data.materials.find(item=>item.name===material)?.materialImage:row.materialImage};
  },
  workspaceData(){
   if(cached&&Date.now()<expires)return Promise.resolve(cached.data);
   const generation=cacheGeneration;
   if(pending?.generation===generation)return pending.promise;
   const entry={generation,promise:null};
   // Wait for writes already queued. A workspace read never blocks a later write.
   entry.promise=ready.then(()=>queue).then(async()=>{
    const previous=cached;
    const snapshot=await invoke('getWorkspaceSnapshot',previous?[previous.revision]:[]);
    if(generation!==cacheGeneration)return this.workspaceData();
    cached=snapshot.unchanged?previous:snapshot;
    expires=Date.now()+5000;
    return cached.data;
   }).finally(()=>{if(pending===entry)pending=null;});
   pending=entry;
   return entry.promise;
  },
  offlineTemplate(){return asset('offline.html').then(response=>response.text());},
  dwgRuntime(){
    if(!decoder)decoder=asset('dwg-runtime.json').then(response=>response.json()).catch(error=>{decoder=null;throw error;});
    return decoder;
  }
 });
})();
