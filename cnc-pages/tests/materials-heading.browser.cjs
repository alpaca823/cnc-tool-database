const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {fixture} = require('./shared-fixture.cjs');

async function verify(browser, edition) {
  const backend = await fixture();
  const context = await browser.newContext({viewport:{width:1440,height:800}});
  const page = await context.newPage();
  const origin = 'http://localhost:31508';
  const api = 'https://project.supabase.co/functions/v1/cnc-api';
  const root = path.resolve(__dirname,'../..');
  const html = fs.readFileSync(path.join(root,edition==='local'
    ? 'cnc-local/CNC-Tool-Database.html' : 'cnc-pages/public/index.html'));
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    await context.route('**/*',async route=>{
      const request = route.request();
      if(request.url()===origin+'/')return route.fulfill({contentType:'text/html',body:html});
      if(request.url()===origin+'/config.js')return route.fulfill({contentType:'text/javascript',
        body:'window.CNC_CONFIG={supabaseUrl:"https://project.supabase.co",publicKey:"fixture"}'});
      if(request.url()!==api)return route.abort();
      const headers = {'access-control-allow-origin':origin,'access-control-allow-headers':'content-type,apikey'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      const {name,args} = request.postDataJSON();
      return route.fulfill({headers,json:await backend.call(name,...args)});
    });
    await page.goto(origin+'/');
    await page.waitForFunction(()=>!document.getElementById('loginFields').disabled);
    await page.evaluate(async ()=>{
      const admin = await rpc('adminLogin','admin','Feds201');
      for(const material of ['Aluminum','Lexan']){
        await rpc('adminSaveMaterial',admin.token,{name:material},null);
        for(let i=0;i<7;i++){
          await rpc('adminSaveRawMaterial',admin.token,{material,length:12+i,width:10,quantity:2},null);
        }
      }
      for(let i=0;i<20;i++)await rpc('reportSaveCut',{title:'Completed fixture '+i,quantity:1,completed:true},null,{});
      await rpc('adminLogout',admin.token);
      await refreshWorkspaceData();
    });
    await page.locator('.nav-button[data-page=cuts]').click();
    await page.locator('#cutFilter').selectOption({label:'Done'});
    assert.equal(await page.locator('#cutList article').count(),20);
    await page.evaluate(()=>window.scrollTo({top:innerHeight*3,behavior:'instant'}));
    assert.ok(await page.evaluate(()=>scrollY>=innerHeight*2),'Done queue must be scrolled several screens');

    await page.locator('.nav-button[data-page=materials]').click();
    const measure = ()=>page.evaluate(()=>{
      const header = document.querySelector('.app-topbar').getBoundingClientRect();
      const heading = document.getElementById('pageTitle').getBoundingClientRect();
      return {scroll:scrollY,headerBottom:header.bottom,titleTop:heading.top,titleBottom:heading.bottom};
    });
    const onArrival = await measure();
    const lexan = page.locator('#publicMaterialList button[data-material="Lexan"]');
    await lexan.click();
    await page.getByRole('heading',{name:'Lexan',exact:true}).last().waitFor();
    assert.equal(await page.locator('#materialDetailTitle').textContent(),'Lexan');
    const afterSelection = await measure();
    for(const [step,geometry] of [['entering Materials',onArrival],['selecting Lexan',afterSelection]]){
      assert.ok(geometry.titleTop>=geometry.headerBottom,
        edition+' after '+step+' '+JSON.stringify(geometry));
      assert.equal(geometry.scroll,0,edition+' should start Materials at the top');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+edition+' desktop Done queue → deep scroll → Materials → Lexan');
  }finally{await context.close();}
}

(async ()=>{
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage']});
  try{for(const edition of ['local','shared'])await verify(browser,edition);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
