// Popup cancellation and protected admin completion are covered alongside report undo.
const{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const{fixture}=require('./shared-fixture.cjs');
(async()=>{const root=path.resolve(__dirname,'../..'),backend=await fixture(),browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const mode of ['local','shared']){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{const req=route.request(),url=req.url();if(url==='http://localhost:31477/')return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,mode==='local'?'cnc-local/CNC-Tool-Database.html':'cnc-pages/public/index.html'),'utf8')});if(url==='http://localhost:31477/config.js')return route.fulfill({contentType:'text/javascript',body:'window.CNC_CONFIG={supabaseUrl:"https://project.supabase.co",publicKey:"public-test"}'});if(url==='https://project.supabase.co/functions/v1/cnc-api'){if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type,apikey'}});const{name,args}=req.postDataJSON();return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(await backend.call(name,...args))});}return route.abort();});




  if(mode==='shared')await require('./static-assets.cjs')(context);
  await page.goto('http://localhost:31477/');await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);
  await page.evaluate(async()=>{const{token}=await cncLocal.call('adminLogin','admin','Feds201');await cncLocal.call('adminSaveMill',token,{number:'PUBLIC',name:'Student mill',quantity:2},null);await cncLocal.call('adminSaveMaterial',token,{name:'Sheet'},null);await cncLocal.call('adminSaveRawMaterial',token,{material:'Sheet',length:96,width:48,quantity:2},null);await cncLocal.call('adminSaveCut',token,{title:'Public job',quantity:1},null);});
  await page.reload();await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);page.on('dialog',d=>d.accept());
  await page.locator('.nav-button[data-page=inventory]').click();await page.locator('#inventoryListBody').getByRole('button',{name:'Report broken',exact:true}).click();await page.locator('#brokenReporter').fill('Student <literal>');await page.locator('#brokenDetails').fill('Chipped flute');await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#brokenMillDialog').evaluate(n=>n.scrollWidth<=n.clientWidth),'Report form fits mobile');await page.locator('#brokenMillForm button[type=submit]').click();await page.locator('#brokenMillDialog').waitFor({state:'hidden'});await page.setViewportSize({width:1440,height:1000});assert.equal(await page.evaluate(async()=>(await cncLocal.call('getMills'))[0].quantity),1);
  await page.locator('.nav-button[data-page=materials]').click();await page.locator('[data-material=Sheet]').click();await page.locator('#rawMaterialListBody').getByRole('button',{name:'Record cut',exact:true}).click();await page.locator('#remainderLength').fill('48');await page.locator('#remainderWidth').fill('24');await page.locator('#cutReporter').fill('Student');await page.locator('#sheetCutForm button[type=submit]').click();await page.locator('#sheetCutEditor').waitFor({state:'hidden'});assert.equal(await page.evaluate(async()=>(await cncLocal.call('getRawMaterials')).length),2);
  await page.locator('.nav-button[data-page=cuts]').click();await page.locator('#cutFilter').selectOption('pending');await page.locator('#cutList').getByRole('button',{name:'Mark done',exact:true}).click();await page.locator('#cutCompletionDialog').waitFor({state:'visible'});await page.locator('#cancelCutCompletion').click();await page.evaluate(async()=>{const job=wsCuts.find(item=>!item.completed);const admin=await rpc('adminLogin','admin','Feds201');await rpc('adminCompleteJob',admin.token,{id:job.id,version:job.version},null);await refreshWorkspaceData();});await page.locator('#cutList article').waitFor({state:'detached'});
  await page.locator('.nav-button[data-page=settings]').click();assert.equal(await page.locator('#reportHistory').isVisible(),false);assert.equal(await page.locator('#reportList article').count(),0);assert.equal(await page.locator('#addCut').isVisible(),false);
  await page.locator('#toggleView').click();await page.locator('#password').fill('Feds201');await page.locator('#loginForm button').click();await page.locator('#workspace').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelectorAll('#reportList article').length===3);assert.match(await page.locator('#reportList').textContent(),/Student <literal>/);assert.equal(await page.locator('#reportList img').count(),0);
  const history=page.locator('#reportHistory');
  const summary=history.locator('summary');
  assert.equal(await history.evaluate(details=>details.open),true);
  await summary.click();
  await page.waitForFunction(()=>localStorage.getItem('cnc-report-history-open-v1')==='false');
  assert.equal(await page.locator('#reportList').isVisible(),false);
  await page.reload();
  await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);
  await page.locator('.nav-button[data-page=settings]').click();
  assert.equal(await history.isVisible(),false);
  await page.locator('#toggleView').click();
  await page.locator('#password').fill('Feds201');
  await page.locator('#loginForm button').click();
  await summary.waitFor();
  assert.equal(await history.evaluate(details=>details.open),false);
  await summary.press('Enter');
  await page.waitForFunction(()=>localStorage.getItem('cnc-report-history-open-v1')==='true');
  await page.waitForFunction(()=>document.querySelectorAll('#reportList article').length===3);
  const download=page.waitForEvent('download');await page.locator('#downloadPortable').click();const saved=await download;const html=fs.readFileSync(await saved.path(),'utf8');const seed=JSON.parse(html.match(/<script id="cncEmbeddedData" type="application\/json">([\s\S]*?)<\/script>/)[1]);assert.equal(seed.reports.length,3);assert.equal('auth' in seed,false);assert.ok(seed.reportVersions);
  for(let i=0;i<3;i++){await page.locator('#reportList').getByRole('button',{name:'Undo',exact:true}).first().click();await page.waitForFunction(n=>document.querySelectorAll('#reportList button').length===n,2-i);}
  assert.equal(await page.evaluate(async()=>(await cncLocal.call('getMills'))[0].quantity),2);assert.equal(await page.evaluate(async()=>(await cncLocal.call('getRawMaterials')).length),1);assert.equal(await page.evaluate(async()=>(await cncLocal.call('getRawMaterials'))[0].quantity),2);assert.equal(await page.evaluate(async()=>(await cncLocal.call('getCuts'))[0].completed),false);
  const receiving=await browser.newContext(),copy=await receiving.newPage();await receiving.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));await copy.goto('http://localhost:31478/');await copy.waitForFunction(()=>!document.getElementById('loginFields').disabled);await copy.locator('#toggleView').click();await copy.locator('#password').fill('Feds201');await copy.locator('#loginForm button').click();await copy.locator('#workspace').waitFor({state:'visible'});await copy.locator('.nav-button[data-page=settings]').click();await copy.locator('#reportList article').first().waitFor();copy.on('dialog',d=>d.accept());
  for(let i=0;i<3;i++){await copy.locator('#reportList').getByRole('button',{name:'Undo',exact:true}).first().click();await copy.waitForFunction(n=>document.querySelectorAll('#reportList button').length===n,2-i);}
  assert.equal(await copy.evaluate(async()=>(await cncLocal.call('getMills'))[0].quantity),2);assert.equal(await copy.evaluate(async()=>(await cncLocal.call('getRawMaterials')).length),1);assert.equal(await copy.evaluate(async()=>(await cncLocal.call('getCuts'))[0].completed),false);await receiving.close();assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: visitors report broken mills, material cuts and completed jobs; admins toggle and restore history, then undo; exported offline copies retain working undo history');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
