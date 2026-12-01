let feedbackRows=[],feedbackBusy=false;
function feedbackRender(){
 const list=el('feedbackList');list.replaceChildren();el('feedbackEmpty').hidden=!!token&&feedbackRows.length>0;
 if(!token){el('feedbackInboxStatus').textContent='';return;}
 for(const row of feedbackRows){const card=wsNode('article',null,'shop-note');card.append(wsNode('strong',row.name||'Anonymous'),wsNode('p',new Date(row.createdAt).toLocaleString(),'hint'),wsNode('p',row.message,'note-body'),wsButton('Delete feedback',async()=>{
  if(feedbackBusy||!window.confirm('Delete this feedback?'))return;const session=token;feedbackBusy=true;
  try{await rpc('adminDeleteFeedback',session,row.id);if(token===session){feedbackRows=feedbackRows.filter(item=>item.id!==row.id);feedbackRender();}}catch(error){if(token===session)el('feedbackInboxStatus').textContent=message(error);}finally{feedbackBusy=false;}
 },'danger small'));list.append(card);}
}
el('openFeedback').addEventListener('click',()=>{el('feedbackForm').reset();el('feedbackStatus').textContent='';el('feedbackDialog').showModal();el('feedbackMessage').focus();});
el('closeFeedback').addEventListener('click',()=>el('feedbackDialog').close());
el('feedbackForm').addEventListener('submit',async event=>{
 event.preventDefault();if(feedbackBusy)return;feedbackBusy=true;el('feedbackFields').disabled=true;el('feedbackStatus').textContent='Sending…';
 try{await rpc('submitFeedback',{name:el('feedbackName').value,message:el('feedbackMessage').value});el('feedbackMessage').value='';el('feedbackStatus').textContent='Thank you! Your feedback was sent to the admins.';if(token)await feedbackRefresh();}catch(error){el('feedbackStatus').textContent=message(error);}finally{el('feedbackFields').disabled=false;feedbackBusy=false;}
});
async function feedbackRefresh(){
 const session=token;if(!session)return;el('feedbackInboxStatus').textContent='Loading feedback…';
 try{const rows=await rpc('adminListFeedback',session);if(token!==session)return;feedbackRows=rows;feedbackRender();el('feedbackInboxStatus').textContent='';}catch(error){if(token===session)el('feedbackInboxStatus').textContent=message(error);}
}
el('refreshFeedback').addEventListener('click',feedbackRefresh);
