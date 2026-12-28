'use strict';
const $=s=>document.querySelector(s),utf8=new TextEncoder();
async function bytes(url,signal){
 const r=await fetch(url,{signal,credentials:'omit'});
 if(!r.ok)throw Error('Network');
 return new Uint8Array(await r.arrayBuffer())
}
function decrypt(key,id,box){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:box.slice(0,12),additionalData:utf8.encode(id)},key,box.slice(12))
}
$('#reveal').onclick=()=>{
 const hidden=$('#password').type==='password';
 $('#password').type=hidden?'text':'password';
 $('#reveal').textContent=hidden?'Скрыть':'Показать'
};
$('#unlock').onsubmit=async e=>{
 e.preventDefault();
 if(!window.isSecureContext||!crypto.subtle){$('#message').textContent='Откройте показ по HTTPS в современном браузере.';return}
 $('#enter').disabled=true;$('#message').textContent='Открываем показ…';
 try{
  const seed=await crypto.subtle.importKey('raw',utf8.encode($('#password').value.trim()),'PBKDF2',false,['deriveKey']);
  $('#password').value='';$('#password').type='password';$('#reveal').textContent='Показать';
  const box=await bytes('./gallery-bd571a0c3ba5.bin');
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:box.slice(0,16),iterations:600000},seed,{name:'AES-GCM',length:256},false,['decrypt']);
  const data=await decrypt(key,'gallery',box.slice(16));
  viewer(JSON.parse(new TextDecoder().decode(data)),key);
 }catch(err){
  $('#message').textContent=err.name==='OperationError'?'Пароль не подошёл. Попробуйте ещё раз.':'Не удалось открыть показ. Проверьте соединение и обновите страницу.';
  $('#password').focus()
 }finally{$('#enter').disabled=false}
};
function viewer({list,clips,sky},key){
 const v=$('video'),slider=$('.controls input'),tip=$('#tip'),prefs=list.map(s=>s.pref);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let index=0,mode=0,look=0,hud=0,speed=1,busy=false,failed=false,url='',pending,version=0;
 const skill=()=>list[index],inactive=()=>mode===1&&['attack','defense','fortify'].includes(skill().id);
 const impact=()=>mode?({fortify:1.75,attack:1.6,defense:1.6,stomp:3.98,magnum:2.45}[skill().id]??skill().key):skill().key;
 const hideLink=()=>{$('#share').textContent='Скопировать ссылку на кадр';$('#url').hidden=true};
 function update(){
  $('.play').textContent=failed?'Повторить':v.paused?(v.ended?'Повтор':'▶ Пуск'):'Ⅱ Пауза';
  $('.arena').setAttribute('aria-label',$('.play').textContent);
  slider.value=v.currentTime;
  $('time').textContent=v.currentTime.toFixed(2).replace('.',',')+' / 5 с';
 }
 async function start(){if(busy)return;if(failed)return load(0,true);if(v.currentTime>=4.99)v.currentTime=0;try{await v.play()}catch{update()}}
 function pauseAt(t){if(busy)return;v.pause();v.currentTime=t;update()}
 function load(t,play){
  const token=++version;
  pending?.abort();pending=new AbortController();busy=true;failed=false;v.pause();hideLink();
  const id=[skill().id,mode,inactive()?0:look,hud].join('-');
  $('#status').textContent='Загрузка…';
  slider.disabled=true;
  const fail=()=>{
   if(token!==version)return;
   busy=false;failed=true;$('#status').textContent='Сцена не загрузилась. Нажмите для повтора.';update()
  };
  (async()=>{
   const box=await bytes('./'+clips[id],pending.signal);
   const clear=await decrypt(key,id,box);
   if(token!==version)return;
   if(url)URL.revokeObjectURL(url);
   url=URL.createObjectURL(new Blob([clear],{type:'video/mp4'}));
   v.onerror=fail;
   v.onloadedmetadata=()=>{
    if(token!==version)return;
    v.currentTime=Math.min(t,4.999);v.playbackRate=speed;
    busy=false;slider.disabled=false;$('#status').textContent='';update();if(play)start()
   };
   v.src=url;v.load()
  })().catch(fail)
 }
 function options(selector,set,current,choose,disabled=false){
  $(selector).replaceChildren(...set.map((html,i)=>{
   const b=document.createElement('button');b.innerHTML=html;
   b.setAttribute('aria-pressed',String(i===current));b.disabled=disabled;
   b.className=selector==='.modes'?'choice':selector==='#hud'?'hud':'look';
   b.onclick=()=>choose(i);return b
  }))
 }
 function select(){
  const s=skill();
  $('#jump').value=s.id;
  for(const [j,a] of [...$('#list').children].entries()){
   if(j===index)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')
  }
  $('.show img').src=s.icon;$('h2').textContent=s.name;$('.meta').textContent=[s.type,s.target,'Макс. ур. '+s.max].join(' · ');
  $('.intro').textContent=s.text;$('.how').textContent=s.modes[mode][1];$('figcaption').textContent=s.modes[mode][2];
  $('figure').dataset.mode=mode;
  options('.modes',s.modes.map(m=>'<b>'+m[0]+'</b>'),mode,j=>{mode=j;select();load(0,true)});
  function change(k,h){
   const playing=!v.paused,at=v.currentTime;
   look=k;hud=h;
   prefs[index]={effect:k,hud:h,effectName:s.effects[k][0],hudName:s.hud[h][0]};
   select();load(playing?0:at>0&&at<4.96?at:impact(),playing)
  }
  options('#effects',s.effects.map(([name],j)=>'<img alt="" src="'+s.thumbs[j]+'"><span>'+name+'</span>'),look,j=>change(j,hud),inactive());
  options('#hud',s.hud.map(([name])=>'<span>'+name+'</span>'),hud,j=>change(look,j));
  $('.effectHelp').textContent=inactive()?'В этом сценарии эффект не срабатывает.':s.effects[look][1];
  $('.hudHelp').textContent=s.hud[hud][1];
  $('#next').textContent=list[(index+1)%list.length].name+' →';
 }
 function route(){
  const [id,params]=location.hash.slice(1).split('?'),p=new URLSearchParams(params);
  const number=(name,max,fallback)=>p.has(name)&&/^\d+$/.test(p.get(name))&&+p.get(name)<=max?+p.get(name):fallback;
  index=Math.max(0,list.findIndex(s=>s.id===id));mode=number('m',1,0);
  look=number('e',2,prefs[index].effect);hud=number('h',2,prefs[index].hud);
  const still=p.has('t')||reduced;
  select();load(still?number('t',5000,Math.round(impact()*1000))/1000:0,!still);
  if(id&&id!=='top')$('#scene').scrollIntoView();else scrollTo(0,0)
 }
 $('#list').innerHTML=list.map(s=>'<a href="#'+s.id+'"><img class="icon" alt="" src="'+s.icon+'">'+s.name+'</a>').join('');
 list.forEach(s=>$('#jump').add(new Option(s.name,s.id)));
 $('#jump').onchange=()=>{location.hash=$('#jump').value};
 $('#next').onclick=()=>{location.hash=list[(index+1)%list.length].id};
 $('#exit').onclick=()=>location.reload();
 $('#sky').src=sky;$('#mark').src=list[7].icon;
 $('.play').onclick=$('.arena').onclick=()=>v.paused?start():v.pause();
 $('.restart').onclick=()=>{pauseAt(0);start()};$('.key').onclick=()=>pauseAt(impact());
 $('.speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;v.playbackRate=speed;$('.speed').textContent=speed+'×'};
 slider.oninput=()=>pauseAt(+slider.value);
 for(const name of ['timeupdate','seeked','play','pause','ended'])v.addEventListener(name,update);
 $('.info').onclick=$('.show').onclick=()=>{
  v.pause();const s=skill();
  $('#tipbody').innerHTML='<div class="game-name"><img class="icon" alt="" src="'+s.icon+'"><b>'+s.name+'</b></div><div>Макс. уровень <strong>'+s.max+'</strong></div><div>Тип <em>'+s.type+'</em></div><div>Цель <em>'+s.target+'</em></div><p>'+s.description[0]+'</p>'+s.description.slice(1).map((t,i)=>'<div class="'+(i===mode?'equipped':'')+'">'+t+(i===mode?' ✓':'')+'</div>').join('');
  tip.showModal()
 };
 $('.tip-title button').onclick=()=>tip.close();tip.onclick=e=>{if(e.target===tip)tip.close()};
 $('#share').onclick=async()=>{
  if(busy||failed)return;v.pause();
  const addr=new URL(location.href);addr.search='';
  addr.hash=skill().id+'?m='+mode+'&e='+look+'&h='+hud+'&t='+Math.round(v.currentTime*1000);
  try{await navigator.clipboard.writeText(addr.href);$('#share').textContent='Ссылка скопирована ✓';setTimeout(hideLink,2600)}
  catch{$('#url').value=addr.href;$('#url').hidden=false;$('#url').select()}
 };
 $('#save').onclick=()=>{
  const link=document.createElement('a');link.download='swordman-preset.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(list.map((s,i)=>[s.id,prefs[i]])),null,2)],{type:'application/json'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 };
 $('#gate').hidden=true;$('#inside').hidden=false;document.title='Мечник в бою · Атлас навыков';
 addEventListener('hashchange',route);route()
}
