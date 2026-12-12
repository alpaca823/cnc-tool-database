const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {fixture}=require('./shared-fixture.cjs');
const {partPhoto}=require('./job-inputs.cjs');
const root=path.resolve(__dirname,'../..');
const legacy=[[1,1],[6,1],[1,6]];
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const mode of ['local','shared']){
   const backend=await fixture(),context=await browser.newContext({viewport:{width:1280,height:960},hasTouch:true,reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[],assets=[],calls=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',req=>{if(/\/(offline.html|dwg-runtime.json|drawing-example.png)\?/.test(req.url()))assets.push(req.url());});
   const html=fs.readFileSync(path.join(root,mode==='local'?'cnc-local/CNC-Tool-Database.html':'cnc-pages/public/index.html'));
   if(mode==='shared')assert.ok(html.length<500000,'Keep large optional files out of the first response');
   await context.route('**/*',async route=>{
    const req=route.request(),url=req.url();
    if(url==='http://localhost:31504/')return route.fulfill({contentType:'text/html',body:html});
    if(url==='http://localhost:31504/config.js')return route.fulfill({contentType:'text/javascript',body:'window.CNC_CONFIG={supabaseUrl:"https://project.supabase.co",publicKey:"public-test"}'});
    if(url==='https://project.supabase.co/functions/v1/cnc-api'){
     const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,apikey'};
     if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
     const {name,args}=req.postDataJSON();calls.push(name);
     return route.fulfill({contentType:'application/json',headers,body:JSON.stringify(await backend.call(name,...args))});
    }
    return route.abort();
   });
   if(mode==='shared')await require('./static-assets.cjs')(context);
   await page.goto('http://localhost:31504/');await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);
   const stockId=await page.evaluate(async({legacy,partPhoto})=>{
    const session=await rpc('adminLogin','admin','Feds201');
    await rpc('adminSaveMaterial',session.token,{name:'Aluminum'},null);
    await rpc('adminSaveRawMaterial',session.token,{material:'Aluminum',length:24,width:12,quantity:2},null);
    await rpc('adminLogout',session.token);
    const sheet=(await rpc('getRawMaterials'))[0],id=await rpc('reportShapeCut',{id:sheet.id,version:sheet.version},[legacy],{});
    const text='<svg><polygon points="0,0 3.5,0 0,1.5"/></svg>';
    await rpc('reportSaveJob',{title:'Bracket',material:'Aluminum',thickness:'0.25',partImage:partPhoto,editedBy:'Test',approvedBy:'Test',quantity:1,drawingUnits:'inch',cadSize:{length:3.5,width:1.5,reference:'new:0'},newDrawings:[{name:'bracket.svg',type:'image/svg+xml',data:btoa(text),size:text.length}]},null,{});
    await refreshWorkspaceData();return id;
   },{legacy,partPhoto});
   await page.locator('.nav-button[data-page=inventory]').click();
   await page.locator('#inventoryMaterialBody tr[data-stock-id="'+stockId+'"]').getByRole('button',{name:'Place rectangle'}).click();
   const fill=async(id,value)=>page.locator('#beta'+id).fill(String(value));
   const record=page.locator('#betaRecord');
   await fill('Width',2);await fill('Height',2);await fill('X',1);await fill('Y',1);
   assert.ok(await record.isDisabled(),'Cannot place over earlier cuts');
   await fill('X',4);await fill('Y',4);
   assert.ok(await record.isEnabled(),'Use available material inside old triangular cutout bounds');
   await fill('X',6);await fill('Y',1);assert.ok(await record.isDisabled(),'Cannot touch a prior cut');
   await fill('X',8);await fill('Y',4);
   await page.evaluate(()=>{window.pathChanges=0;new MutationObserver(()=>pathChanges++).observe(el('betaSheetPath'),{attributes:true});});
   const handle=page.locator('#betaRotateHandles [data-rotate-corner]').first();
   const rotationPoints=async degrees=>{
    await page.locator('#betaCanvas').scrollIntoViewIfNeeded();
    const [part,knob]=await Promise.all([page.locator('#betaPlaced').boundingBox(),handle.boundingBox()]);
    const cx=part.x+part.width/2,cy=part.y+part.height/2;
    const dx=knob.x+knob.width/2-cx,dy=knob.y+knob.height/2-cy;
    return Array.from({length:7},(_,i)=>{
     const angle=degrees*i/6*Math.PI/180;
     return {x:cx+dx*Math.cos(angle)+dy*Math.sin(angle),y:cy+dy*Math.cos(angle)-dx*Math.sin(angle)};
    });
   };
   await fill('Width',6);
   assert.equal(await page.locator('#betaRotateHandles [data-rotate-corner]').count(),4);
   const beforeRotation=await page.evaluate(()=>betaBounds(betaPlaced()[0]));
   const [start,...arc]=await rotationPoints(90);
   await page.mouse.move(start.x,start.y);
   await page.mouse.down();
   for(const p of arc)await page.mouse.move(p.x,p.y);
   await page.mouse.up();
   assert.ok(Math.abs(Number(await page.inputValue('#betaAngle'))-90)<2);
   assert.equal(await page.inputValue('#betaSlider'),'90');
   const afterRotation=await page.evaluate(()=>betaBounds(betaPlaced()[0]));
   for(const [left,right] of [['left','right'],['bottom','top']]){
    assert.ok(Math.abs(beforeRotation[left]+beforeRotation[right]-afterRotation[left]-afterRotation[right])<1e-7);
   }
   await page.locator('#betaReset').click();
   await fill('X',8);await fill('Y',4);
   await page.locator('#betaRight').click();
   assert.equal(await page.inputValue('#betaAngle'),'270');
   assert.deepEqual(await page.evaluate(()=>betaBounds(betaPlaced()[0])),{left:10,right:12,bottom:2,top:8,width:2,height:6});
   await page.locator('#betaLeft').click();assert.equal(await page.inputValue('#betaAngle'),'0');
   await fill('Slider',45);assert.equal(await page.inputValue('#betaAngle'),'45');
   await fill('Angle',37);assert.equal(await page.inputValue('#betaSlider'),'37');assert.ok(await record.isEnabled());
   assert.ok(await page.evaluate(()=>Math.abs(betaG().area(betaPlaced()[0])-12)<1e-8));
   await page.locator('#betaReset').click();assert.equal(await page.inputValue('#betaAngle'),'0');
   await fill('X',18);await fill('Y',10);await page.locator('#betaRight').click();
   assert.equal(await page.inputValue('#betaY'),'6');assert.ok(await record.isEnabled());
   assert.equal(await page.evaluate(()=>pathChanges),0);
   await fill('Width',0);assert.ok(await record.isDisabled());
   await fill('Width',3);await fill('Height',3);await fill('X',10);await fill('Y',4);
   for(const layout of ['comfortable','classic']){
    await page.evaluate(layout=>document.documentElement.dataset.mobileLayout=layout,layout);
    await page.setViewportSize({width:360,height:800});await page.locator('#betaLeft').tap();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok((await page.locator('#betaRight').boundingBox()).height>=44);
    if(process.env.CNC_PLACEMENT_SCREENSHOTS&&mode==='shared')await page.screenshot({path:'/tmp/rectangle-'+layout+'.png',fullPage:true});
   }
   await page.locator('#betaReset').tap();
   // A touch gesture must drag all the way, without the browser taking over to scroll.
   await page.locator('#betaCanvas').scrollIntoViewIfNeeded();
   const client=await context.newCDPSession(page),box=await page.locator('#betaPlaced').boundingBox();
   for(let i=0;i<=5;i++){
    await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[
     {x:box.x+box.width/2+i*10,y:box.y+box.height/2-i*4}
    ]});
   }
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.ok(Number(await page.inputValue('#betaX'))>13,'Moved the entire touch distance');
   const touchArc=await rotationPoints(-45);
   for(const [i,p] of touchArc.entries()){
    await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[p]});
   }
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await client.detach();
   assert.ok(Math.abs(Number(await page.inputValue('#betaAngle'))-315)<3,'Touch rotated the rectangle clockwise');
   await page.locator('#betaReset').tap();
   await fill('X',10);await fill('Y',4);
   await page.setViewportSize({width:1280,height:960});
   page.once('dialog',d=>d.accept());await record.click();
   await page.waitForFunction(()=>el('betaStatus').textContent.startsWith('Cut recorded'));
   const sheet=await page.evaluate(id=>wsRawMaterials.find(row=>row.id===id),stockId);
   assert.equal(sheet.cutouts.length,2);assert.deepEqual(sheet.cutouts[0],legacy);
   assert.equal(sheet.cutouts[1].length,4);assert.equal(await page.evaluate(()=>wsRawMaterials.length),2);
   await page.locator('.nav-button[data-page=cuts]').click();
   await page.locator('#cutList').getByRole('button',{name:'Mark done',exact:true}).click();
   await page.selectOption('#completionDrawing',{label:'bracket.svg'});await page.selectOption('#completionStock',stockId);
   await page.locator('#continueCutCompletion').click();
   assert.equal(await page.inputValue('#betaWidth'),'4');assert.equal(await page.inputValue('#betaHeight'),'2');
   assert.ok(await page.locator('#placementSizing').isHidden());
   await fill('X',16);await fill('Y',3);await page.locator('#betaRight').click();
   if(process.env.CNC_PLACEMENT_SCREENSHOTS&&mode==='shared')await page.screenshot({path:'/tmp/rectangle-job.png',fullPage:true});
   page.once('dialog',d=>d.accept());await record.click();
   await page.waitForFunction(()=>el('betaStatus').textContent.includes('job marked done'));
   assert.ok(await page.evaluate(()=>wsCuts[0].completed));
   assert.deepEqual(await page.evaluate(()=>betaBounds(betaSource().cutouts.at(-1))),{left:17,right:19,bottom:2,top:6,width:2,height:4});
   assert.ok(!calls.includes('getCutDrawing')&&!calls.includes('downloadCutDrawing'),'No attachment fetch or counted download');
   assert.deepEqual(assets,[],'Manual and saved-size placement require no optional assets');
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS: square and rotated rectangle placement, irregular remnants, touch controls, job size reuse and deferred assets in both editions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
