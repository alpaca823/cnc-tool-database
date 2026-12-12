const{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const{fixture}=require('./shared-fixture.cjs');
(async()=>{const root=path.resolve(__dirname,'../..'),backend=await fixture(),browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const mode of ['local','shared']){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{const req=route.request(),url=req.url();if(url==='http://localhost:31484/')return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,mode==='local'?'cnc-local/CNC-Tool-Database.html':'cnc-pages/public/index.html'),'utf8')});if(url==='http://localhost:31484/config.js')return route.fulfill({contentType:'text/javascript',body:'window.CNC_CONFIG={supabaseUrl:"https://project.supabase.co",publicKey:"public-test"}'});if(url==='https://project.supabase.co/functions/v1/cnc-api'){if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type,apikey'}});const{name,args}=req.postDataJSON();requests.push(name);return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(await backend.call(name,...args))});}return route.abort();});






  await page.goto('http://localhost:31484/');await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);await page.locator('.nav-button[data-page=feeds]').click();assert.equal(await page.locator('#mentorNotice').isVisible(),true);assert.equal(await page.locator('#cuttingDetails').isVisible(),false);
  await page.locator('#toggleView').click();await page.locator('#password').fill('Feds201');await page.locator('#loginForm button').click();await page.locator('#workspace').waitFor({state:'visible'});await page.waitForFunction(()=>!document.getElementById('settingFields').disabled);
  await page.evaluate(async()=>{await rpc('adminSaveMaterial',token,{name:'Aluminum'},null);await rpc('adminSaveMill',token,{number:'001',name:'Quarter inch end mill'},null);await rpc('adminSaveMill',token,{number:'002',name:'Small mill'},null);await fetchSettings(token);});
  assert.equal(await page.locator('#editMill').evaluate(n=>n.tagName),'SELECT');assert.equal(await page.locator('#millSuggestions').count(),0);assert.equal(await page.locator('#newSettingMillGroup').count(),0);assert.match(await page.locator('#editMill option[value="001"]').textContent(),/Quarter inch end mill/);
  await page.locator('#editMill').selectOption('001');await page.locator('#editMaterial').selectOption('Aluminum');for(const [id,value] of Object.entries({editRpm:'12000',editFeed:'30',editDepth:'.1',editPlungeRate:'8'}))await page.locator('#'+id).fill(value);await page.locator('#editCoolantMist').check();await page.locator('#saveSetting').click();await page.waitForFunction(()=>!document.getElementById('settingFields').disabled&&document.getElementById('adminStatus').textContent.includes('Setting saved'));
  assert.equal((await page.evaluate(()=>rpc('getSettings','001','Aluminum'))).rpm,12000);await page.locator('#mill').selectOption('001');await page.locator('#material').selectOption('Aluminum');const requestCount=requests.length;
  await page.locator('#show').click();await page.locator('#result').waitFor({state:'visible'});assert.equal(await page.getByText('Use with the tool, operation, machine, and setup specified by your shop. Confirm settings before cutting.',{exact:true}).count(),0);assert.equal(await page.locator('#mentorNotice').isVisible(),true);
  if(mode==='shared'){
   assert.ok(!requests.slice(requestCount).includes('getSettings'),'Lookup uses the public workspace snapshot');
   const {token}=await backend.ok('adminLogin','admin','Feds201');
   const setting=(await backend.ok('adminListSettings',token)).find(row=>row.mill==='001');
   await backend.ok('adminSaveSetting',token,{...setting,rpm:14000},setting);
   const before=requests.length;
   await page.clock.setFixedTime(new Date(Date.now()+7000));
   await page.locator('#show').click();
   await page.waitForFunction(()=>el('rpm').textContent.includes('14,000'));
   assert.deepEqual(requests.slice(before),['getWorkspaceSnapshot']);
  }
  assert.equal(await page.locator('#toggleNewSettingMill').count(),0);await page.locator('.nav-button[data-page=mills]').click();await page.locator('#addMill').click();await page.locator('#millNumber').fill('003');await page.locator('#saveMill').click();await page.waitForFunction(()=>!document.getElementById('millFields').disabled&&document.getElementById('adminStatus').textContent.includes('Mill saved'));await page.locator('.nav-button[data-page=feeds]').click();await page.locator('#editMill').selectOption('003');await page.locator('#editMaterial').selectOption('Aluminum');for(const [id,value] of Object.entries({editRpm:'11000',editFeed:'25',editDepth:'.08'}))await page.locator('#'+id).fill(value);await page.locator('#saveSetting').click();await page.waitForFunction(()=>!document.getElementById('settingFields').disabled&&document.getElementById('adminStatus').textContent.includes('Setting saved'));assert.equal(await page.locator('#editMill option[value="003"]').count(),1);
  await page.locator('#settingList .setting').filter({hasText:'Mill 003 · Aluminum'}).getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await page.locator('#editMill').inputValue(),'003');await page.locator('#editRpm').fill('13000');await page.locator('#saveSetting').click();await page.waitForFunction(()=>!document.getElementById('settingFields').disabled&&document.getElementById('adminStatus').textContent.includes('Setting saved'));assert.equal((await page.evaluate(()=>rpc('getSettings','003','Aluminum'))).rpm,13000);
  await page.locator('#editMill').selectOption('002');await page.evaluate(()=>refreshWorkspaceData());assert.equal(await page.locator('#editMill').inputValue(),'002');await page.locator('#cancelEdit').click();assert.equal(await page.locator('#editMill').isEnabled(),true);assert.equal(await page.locator('#editMill').inputValue(),'');
  const rejected=await page.evaluate(()=>rpc('adminSaveSetting',token,{mill:'NOT-IN-LIBRARY',material:'Aluminum',rpm:'1000',feed:'10',depth:'.1',units:'inch'},null).then(()=>false,e=>e.message));assert.match(rejected,/Mills tab/);assert.equal((await page.evaluate(()=>rpc('getMills'))).some(m=>m.number==='NOT-IN-LIBRARY'),false);
  for(const theme of ['light','dark']){await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.setViewportSize({width:1440,height:1000});}
  await page.evaluate(()=>endSession(''));assert.equal(await page.locator('#cuttingDetails').isVisible(),false);assert.equal(await page.locator('#mentorNotice').isVisible(),true);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: local/shared native admin mill dropdown, Mills-only creation, existing mill settings, unknown-mill rejection, edit/cancel/refresh, mobile themes, removed result notice and retained mentor requirement');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
