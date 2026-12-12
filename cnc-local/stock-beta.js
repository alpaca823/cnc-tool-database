// Public stock placement. CAD files supply dimensions only. Historical cutouts retain their exact paths.
let betaStockId='',betaSheet=null,betaDrag=null,betaLoadRevision=0,betaDimensions=null,betaLoading=false;
const betaG=()=>window.cncStockGeometry;
function initDrawingWorkspace(){
  if(!el('placementPage'))initDrawingPlacement();
}
function initDrawingPlacement(){
  const panel=wsNode('section');panel.id='placementPage';panel.className='workspace-view';panel.dataset.page='placement';panel.hidden=true;
  panel.innerHTML=`<section class="card">
    <div id="placementJobContext" class="mentor-notice" hidden></div>
    <label for="betaStock">Stock sheet or remnant</label><select id="betaStock"></select>
    <div id="placementSizing" class="placement-sizing">
      <label>Use a job drawing for size<select id="betaExistingDrawing"></select></label>
      <label>Or upload DWG, DXF or SVG (up to 5 MB)<input id="betaDrawing" type="file" accept=".dwg,.dxf,.svg"></label>
    </div>
    <label id="betaUnitsLabel" hidden>Drawing units<select id="betaUnits"><option value="1">Inches</option><option value="0.03937007874015748">Millimeters (converted to inches)</option></select></label>
    <p id="betaSizeNote" class="hint"></p>
    <div class="beta-controls">
      <label>Width (in)<input id="betaWidth" type="number" min="0.001" step="any" inputmode="decimal" placeholder="Width"></label>
      <label>Height (in)<input id="betaHeight" type="number" min="0.001" step="any" inputmode="decimal" placeholder="Height"></label>
      <label>X (in)<input id="betaX" type="number" step="any" inputmode="decimal" value="0"></label>
      <label>Y (in)<input id="betaY" type="number" step="any" inputmode="decimal" value="0"></label>
    </div>
    <div class="placement-turns" role="group" aria-label="Rotate rectangle">
      <button type="button" class="secondary" id="betaLeft" aria-label="Rotate left 90 degrees">↶ 90°</button>
      <label>Angle (°)<input id="betaAngle" type="number" step="any" value="0"></label>
      <button type="button" class="secondary" id="betaRight" aria-label="Rotate right 90 degrees">↷ 90°</button>
      <input id="betaSlider" type="range" aria-label="Rotation in degrees" min="0" max="360" step="1" value="0">
      <button type="button" class="secondary" id="betaReset">Reset angle</button>
    </div>
    <p class="hint">Drag a corner handle in a circle to rotate. Drag the middle to move, or enter X and Y from the sheet’s lower left. The whole rectangle will be removed.</p>
    <svg id="betaCanvas" class="beta-canvas" role="img" aria-label="Stock sheet and movable rectangle">
      <path id="betaSheetPath" fill="var(--stock-shape-fill)" fill-rule="evenodd" transform="scale(1,-1)"></path>
      <path id="betaPlaced" transform="scale(1,-1)" stroke-width="2" vector-effect="non-scaling-stroke"></path>
      <g id="betaRotateHandles" aria-hidden="true">
        ${Array.from({length:4},()=>`<g data-rotate-corner>
          <circle class="rotation-hit" r="15"></circle>
          <circle class="rotation-knob" r="9"></circle>
          <path class="rotation-arrow" d="M-4 1a4 4 0 1 0 1-4l-1 1m0-3v3h3"></path>
        </g>`).join('')}
      </g>
    </svg>
    <p id="betaSummary" class="hint"></p><p id="betaStatus" role="status" class="status"></p>
    <div class="actions"><button id="betaRecord" type="button" disabled>Record cut on one sheet</button><button id="betaClean" type="button" class="secondary" disabled>Download rectangle DXF</button></div>
    <p class="hint">Only admins can undo recorded cuts in Settings. The original drawing stays unchanged.</p>
  </section>`;
  document.querySelector('main').append(panel);
  el('betaStock').addEventListener('change',()=>{betaStockId=el('betaStock').value;betaRender();});
  el('betaDrawing').addEventListener('change',()=>{el('betaExistingDrawing').value='';betaLoad();});
  el('betaExistingDrawing').addEventListener('change',()=>{el('betaDrawing').value='';betaLoad();});
  for(const id of ['betaX','betaY','betaAngle','betaWidth','betaHeight'])el(id).addEventListener('input',betaRender);
  el('betaUnits').addEventListener('change',betaApplyDimensions);
  el('betaLeft').addEventListener('click',()=>betaRotate(90));
  el('betaRight').addEventListener('click',()=>betaRotate(-90));
  el('betaReset').addEventListener('click',()=>betaRotate(0));
  el('betaSlider').addEventListener('input',e=>betaRotate(0,e.target.valueAsNumber));
  el('betaRecord').addEventListener('click',betaRecord);
  el('betaClean').addEventListener('click',betaDownloadRectangle);
  const svg=el('betaCanvas');
  svg.addEventListener('pointerdown',e=>{
    const corner=e.target.closest('[data-rotate-corner]');
    if((!corner&&e.target.id!=='betaPlaced')||betaDrag||adminBusy||e.button!==0)return;
    const angle=el('betaAngle').valueAsNumber;
    const rect=betaRectangle(angle),p=betaPoint(e);
    const x=el('betaX').valueAsNumber,y=el('betaY').valueAsNumber;
    if(corner){
      const cx=x+rect.width/2,cy=y+rect.height/2;
      betaDrag={id:e.pointerId,cx,cy,angle,start:Math.atan2(p.y-cy,p.x-cx)};
    }else{
      betaDrag={id:e.pointerId,p,x,y,maxX:betaSheet.l-rect.width,maxY:betaSheet.w-rect.height};
    }
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove',e=>{
    if(betaDrag?.id!==e.pointerId)return;
    const p=betaPoint(e);
    if(betaDrag.cx!==undefined){
      const {cx,cy,angle,start}=betaDrag;
      const dx=p.x-cx,dy=p.y-cy;
      if(Math.hypot(dx,dy)*svg.getScreenCTM().a<4)return;
      const degrees=angle+(Math.atan2(dy,dx)-start)*180/Math.PI;
      const next=((Math.round(degrees*10)%3600+3600)%3600)/10;
      const rect=betaRectangle(next);
      el('betaAngle').value=next;
      el('betaX').value=cx-rect.width/2;
      el('betaY').value=cy-rect.height/2;
      betaRender();
      return;
    }
    el('betaX').value=Math.max(0,Math.min(betaDrag.maxX,(betaDrag.x+p.x-betaDrag.p.x).toFixed(3)));
    el('betaY').value=Math.max(0,Math.min(betaDrag.maxY,(betaDrag.y+p.y-betaDrag.p.y).toFixed(3)));
    betaRender();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(name,e=>{if(betaDrag?.id===e.pointerId)betaDrag=null;});
  new ResizeObserver(()=>{
    if(el('betaPlaced').hasAttribute('d'))betaRenderHandles(betaPlaced()[0]);
  }).observe(svg);
  betaResetSize();betaRefresh();
}
function betaOpenStock(id){
  betaStockId=id;betaResetSize();
  el('betaDrawing').value='';el('betaExistingDrawing').value='';
  wsGo('placement');wsRevealSection('placementPage');
}
function betaPoint(e){
  const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(el('betaCanvas').getScreenCTM().inverse());
  return {x:q.x,y:-q.y};
}
function betaSource(){return wsRawMaterials.find(row=>row.id===betaStockId&&row.quantity>0);}
function betaRefresh(){
  if(!el('placementPage'))return;
  const saved=el('betaExistingDrawing'),savedId=wsCompletionJob?.drawingId||saved.value;
  saved.replaceChildren(new Option('Enter dimensions manually',''));
  for(const file of wsDrawingFiles.filter(f=>/\.(dwg|svg|dxf)$/i.test(f.name)))saved.append(new Option(file.name,file.id));
  saved.value=savedId;
  const select=el('betaStock');select.replaceChildren();
  for(const row of wsRawMaterials.filter(r=>r.quantity>0)){
    select.append(new Option(row.material+' · '+row.length+' × '+row.width+' inch · '+row.quantity+' available'+(row.cutouts?.length?' · shaped remnant':''),row.id));
  }
  if(betaSource())select.value=betaStockId;
  else if(wsCompletionJob)select.selectedIndex=-1;
  else betaStockId=select.value;
  betaRender();
}
function betaBounds(points){
  let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity;
  for(const [x,y] of points){left=Math.min(left,x);bottom=Math.min(bottom,y);right=Math.max(right,x);top=Math.max(top,y);}
  return {left,bottom,right,top,width:right-left,height:top-bottom};
}
function betaRectangle(angle){
  const width=el('betaWidth').valueAsNumber,height=el('betaHeight').valueAsNumber;
  if(!(width>=.001&&height>=.001))throw Error('Enter width and height of at least 0.001 inch.');
  if(!Number.isFinite(angle))throw Error('Enter an angle.');
  const radians=(angle%360)*Math.PI/180;
  // Exact quarter turns allow a flush fit along any sheet edge.
  const c=angle%90===0?Math.round(Math.cos(radians)):Math.cos(radians);
  const s=angle%90===0?Math.round(Math.sin(radians)):Math.sin(radians);
  const points=[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>[x*c-y*s,x*s+y*c]);
  return {points,...betaBounds(points)};
}
function betaPlaced(){
  const rect=betaRectangle(el('betaAngle').valueAsNumber),x=el('betaX').valueAsNumber,y=el('betaY').valueAsNumber;
  if(![x,y].every(Number.isFinite))throw Error('Enter X and Y positions.');
  return [rect.points.map(([a,b])=>[a-rect.left+x,b-rect.bottom+y])];
}
function betaRotate(turn,target=0){
  const angle=el('betaAngle').valueAsNumber||0,next=turn?((angle+turn)%360+360)%360:target;
  el('betaAngle').value=next;
  if(betaSheet&&el('betaPlaced').hasAttribute('d')){
    const before=betaRectangle(angle),after=betaRectangle(next);
    // Keep the center steady, shifting only enough to stay on the sheet when possible.
    for(const [id,key,limit] of [['betaX','width',betaSheet.l],['betaY','height',betaSheet.w]]){
      const centered=el(id).valueAsNumber+(before[key]-after[key])/2;
      el(id).value=Math.max(0,Math.min(limit-after[key],Number(centered.toFixed(6))));
    }
  }
  betaRender();
}
function betaDrawStock(source){
  const svg=el('betaCanvas'),path=el('betaSheetPath');
  betaDrag=null;betaSheet=null;
  if(!source){path.removeAttribute('d');el('betaSummary').textContent='';return;}
  const l=Number(source.length),w=Number(source.width),pad=Math.max(l,w)*.12,cuts=source.cutouts||[];
  svg.setAttribute('viewBox',[-pad,-w-pad,l+2*pad,w+2*pad].join(' '));
  path.setAttribute('d',betaG().path([[0,0],[l,0],[l,w],[0,w]])+cuts.map(betaG().path).join(''));
  const remaining=l*w-cuts.reduce((n,p)=>n+betaG().area(p),0);
  betaSheet={source,l,w,remaining,vertices:cuts.reduce((n,p)=>n+p.length,0),holes:cuts.map(points=>({points,...betaBounds(points)}))};
  el('betaSummary').textContent=source.material+' · '+l+' × '+w+' inch · '+remaining.toFixed(2)+' square inches remaining';
}
// Stock is already validated. During drag compare just the moving rectangle with nearby cutouts.
// Recording still runs the full canonical validator, including on the server.
function betaCheckPlacement(ring){
  const {l,w,holes,vertices,remaining}=betaSheet,g=betaG();
  g.validate([ring],l,w);
  if(holes.length>=100||vertices+4>20000)throw Error('This sheet has reached its cutout limit.');
  const b=betaBounds(ring);
  for(const hole of holes){
    if(hole.left>b.right+1e-8||hole.right<b.left-1e-8||hole.top<b.bottom-1e-8||hole.bottom>b.top+1e-8)continue;
    if(g.inside(ring[0],hole.points)||g.inside(hole.points[0],ring)||g.edgesMeet(ring,hole.points))throw Error('Move the rectangle away from earlier cuts. Edges cannot touch.');
  }
  if(g.area(ring)>=remaining-1e-6)throw Error('The cut must leave some material.');
}
function betaRenderHandles(ring){
  const group=el('betaRotateHandles');
  const scale=ring&&el('betaCanvas').getScreenCTM()?.a;
  group.style.display=scale>0?'':'none';
  if(!(scale>0))return;
  const cx=(ring[0][0]+ring[2][0])/2,cy=(ring[0][1]+ring[2][1])/2;
  ring.forEach(([x,y],i)=>{
    const dx=x-cx,dy=y-cy;
    // Offset the handles away from the part so small parts remain draggable.
    const offset=15/(Math.hypot(dx,dy)*scale);
    group.children[i].setAttribute('transform',
      `translate(${x+dx*offset} ${-y-dy*offset}) scale(${1/scale})`);
  });
}
function betaRender(){
  if(!el('betaCanvas'))return;
  const source=betaSource(),node=el('betaPlaced'),status=el('betaStatus');
  if(source!==betaSheet?.source||!source)betaDrawStock(source);
  el('betaRecord').disabled=el('betaClean').disabled=true;
  const angle=el('betaAngle').valueAsNumber||0;
  el('betaSlider').value=angle===360?360:(angle%360+360)%360;
  status.classList.remove('fits','waiting');
  let ring;
  try{
    if(!source)throw Error('Choose an available sheet in Materials.');
    if(betaLoading)throw Error('Reading drawing size…');
    ring=betaPlaced()[0];node.setAttribute('d',betaG().path(ring));
    betaCheckPlacement(ring);
    node.classList.remove('invalid');status.classList.add('fits');
    status.textContent='Fits available material · cut area '+betaG().area(ring).toFixed(2)+' square inches.';
    el('betaRecord').disabled=el('betaClean').disabled=adminBusy;
  }catch(error){
    if(!ring)node.removeAttribute('d');
    if(betaLoading||(!el('betaWidth').value&&!el('betaHeight').value))status.classList.add('waiting');
    node.classList.add('invalid');status.textContent=error.message;
  }
  betaRenderHandles(ring);
}
function betaResetSize(){
  ++betaLoadRevision;betaCancelDwg();betaDimensions=null;betaLoading=false;betaDrag=null;
  for(const id of ['betaWidth','betaHeight']){el(id).value='';el(id).disabled=false;}
  for(const id of ['betaX','betaY','betaAngle'])el(id).value=0;
  el('betaUnitsLabel').hidden=true;
  el('betaSizeNote').textContent='Enter equal sides for a square. You can also fill both dimensions from a drawing.';
}
function betaApplyDimensions(){
  if(!betaDimensions)return;
  const {name,width,height,fromJob,guides}=betaDimensions,factor=fromJob?1:Number(el('betaUnits').value);
  el('betaWidth').value=Number((width*factor).toPrecision(12));
  el('betaHeight').value=Number((height*factor).toPrecision(12));
  el('betaUnitsLabel').hidden=fromJob;
  el('betaSizeNote').textContent=name+' · '+(fromJob?'Using the saved job size.':'Using the drawing bounds.')+(guides?' Construction guides ignored.':'')+' Check both dimensions before recording.';
  betaRender();
}
async function betaLoad(){
  betaResetSize();
  const revision=betaLoadRevision,savedId=el('betaExistingDrawing').value;
  let file=el('betaDrawing').files[0];
  if(!file&&!savedId){betaRender();return;}
  const saved=wsDrawingFiles.find(f=>f.id===savedId);
  const jobs=savedId?wsCuts.filter(item=>item.drawingIds?.includes(savedId)&&(!wsCompletionJob||item.id===wsCompletionJob.id)):[];
  const job=jobs.length===1?jobs[0]:null;
  el('betaUnits').value=job?.drawingUnits==='mm'?String(1/25.4):'1';
  // Only reuse a size that unambiguously belongs to this attachment.
  if(saved&&job?.sizingDrawingName===saved.name&&Number(job.length)>0&&Number(job.width)>0&&
    wsDrawingFiles.filter(f=>job.drawingIds.includes(f.id)&&f.name===saved.name).length===1){
    betaDimensions={name:saved.name,width:Number(job.length),height:Number(job.width),fromJob:true};
    betaApplyDimensions();return;
  }
  betaLoading=true;el('betaWidth').disabled=el('betaHeight').disabled=true;betaRender();
  let errorText='';
  try{
    if(savedId){
      const attachment=await rpc('getCutDrawing',savedId);
      if(revision!==betaLoadRevision)return;
      file=new File([wsDrawingBytes(attachment.data)],attachment.name);
    }
    if(file.size>5242880)throw Error('Select a drawing up to 5 MB.');
    const ext=file.name.split('.').pop().toLowerCase();
    const content=ext==='dwg'?await betaDwgToDxf(file):await file.text();
    if(revision!==betaLoadRevision)return;
    const rings=betaParse(content,ext==='dwg'?'dxf':ext);
    betaDimensions={name:file.name,...betaBounds(rings.flat()),guides:rings.ignoredConstruction};
  }catch(error){errorText=message(error);}
  if(revision!==betaLoadRevision)return;
  betaLoading=false;el('betaWidth').disabled=el('betaHeight').disabled=false;
  if(errorText){betaRender();el('betaStatus').classList.remove('waiting');el('betaSizeNote').textContent='Enter both dimensions manually or try another drawing.';el('betaStatus').textContent=errorText;}
  else betaApplyDimensions();
}
function betaDownloadRectangle(){
  const ring=betaPlaced()[0],pairs=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','1','0','ENDSEC','0','SECTION','2','ENTITIES','0','LWPOLYLINE','100','AcDbEntity','8','0','100','AcDbPolyline','90','4','70','1'];
  for(const [x,y] of ring)pairs.push('10',String(x),'20',String(y));
  pairs.push('0','ENDSEC','0','EOF');
  saveDownload(pairs.join('\n')+'\n','application/dxf','rectangle.dxf');
}
async function betaRecord(){
  if(adminBusy||betaLoading)return;
  const source=betaSource();if(!source)return;
  try{
    const placed=betaPlaced(),completing=wsCompletionJob;
    betaG().validate([...(source.cutouts||[]),...placed],Number(source.length),Number(source.width));
    if(!window.confirm('Remove the entire '+el('betaWidth').value+' × '+el('betaHeight').value+' inch rectangle from one sheet of '+source.material+' and save the remnant'+(completing?' and mark this job done':'')+'?'))return;
    setBusy(true);el('betaRecord').disabled=true;
    const id=completing?await rpc('reportCompletedShapeCut',{id:completing.id,version:completing.version},completing.stockOriginal,placed,completing.drawingId,{}):await rpc('reportShapeCut',{id:source.id,version:source.version},placed,{details:'Recorded a rectangular stock cut.'});
    betaStockId=id;
    if(completing)wsClearCutCompletion();
    betaResetSize();el('betaDrawing').value='';el('betaExistingDrawing').value='';
    await refreshWorkspaceData();betaRefresh();
    el('betaStatus').className='status fits';el('betaStatus').textContent=completing?'Cut recorded and job marked done. An admin can undo reports in Settings.':'Cut recorded. Enter another size to continue, or undo it in Settings.';
  }catch(error){el('betaStatus').className='status';el('betaStatus').textContent=message(error);el('betaRecord').disabled=!el('betaPlaced').hasAttribute('d');}
  finally{setBusy(false);}
}
