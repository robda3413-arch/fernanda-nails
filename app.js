/* Fernanda Nails — interface mobile-first */
const cfg = window.FERNANDA_CONFIG || {};
const configured = cfg.supabaseUrl && !cfg.supabaseUrl.startsWith("COLE_AQUI") && cfg.supabaseAnonKey && !cfg.supabaseAnonKey.startsWith("COLE_AQUI");
const db = configured && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
const $ = (id) => document.getElementById(id);
const DAYS = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
const HOURS = Array.from({length:9},(_,i)=>`${String(i+9).padStart(2,"0")}:00`);
let services = [], selectedSlot = null, currentSession = null;

$("year").textContent = new Date().getFullYear();
const today = new Date();
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
$("date").min = localDate(today); $("date").value = localDate(today);
$("admin-date").value = localDate(today); $("block-date").value = localDate(today);
$("block-time").innerHTML = HOURS.map(h=>`<option value="${h}">${h} – ${String(Number(h.slice(0,2))+1).padStart(2,"0")}:00</option>`).join("");

function say(id,msg,error=false){const el=$(id);el.textContent=msg;el.style.color=error?"#b83d4a":"#9f6870";}
function needConfig(){if(!db){say("message","O site está no modo de demonstração. Para ativar os agendamentos, configure o Supabase seguindo o README.",true);return false;}return true;}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

async function loadServices(){
  if(!db){services=[{id:"manicure",name:"Manicure",price:null},{id:"pedicure",name:"Pedicure",price:null}];}
  else{
    const {data,error}=await db.from("services").select("id,name,price,description").eq("active",true).order("name");
    if(error){say("message","Não foi possível carregar os serviços: "+error.message,true);return;}
    services=data||[];
  }
  $("service").innerHTML='<option value="">Selecione um serviço</option>'+services.map(s=>`<option value="${safe(s.id)}">${safe(s.name)}${s.price!==null&&s.price!==undefined?" · R$ "+Number(s.price).toFixed(2).replace(".",","):""}</option>`).join("");
  $("service-cards").innerHTML=services.map((s,i)=>`<article class="service-card"><span>${i%2?"✧":"✳"}</span><h3>${safe(s.name)}</h3><p>${safe(s.description||"Um momento especial de cuidado.")}${s.price!==null&&s.price!==undefined?"<br><strong>R$ "+Number(s.price).toFixed(2).replace(".",",")+"</strong>":""}</p></article>`).join("");
}
async function getSlots(date){
  if(!db){return HOURS.map(time=>({time,available:true}));}
  const {data,error}=await db.rpc("get_available_slots",{p_date:date});
  if(error){say("message","Erro ao consultar horários. Confira a configuração do banco de dados.",true);return [];}
  return data||[];
}
async function renderSlots(){
  selectedSlot=null;$("booking-form").classList.add("hidden");$("message").textContent="";
  const date=$("date").value;
  if(!date){$("slots").innerHTML='<p class="empty-state">Escolha uma data para consultar os horários.</p>';return;}
  if(date<localDate(new Date())){$("slots").innerHTML='<p class="empty-state">Escolha uma data a partir de hoje.</p>';return;}
  $("slots").innerHTML='<p class="empty-state">Consultando disponibilidade...</p>';
  const slots=await getSlots(date);
  if(!slots.length){$("slots").innerHTML='<p class="empty-state">Não há horários de atendimento neste dia.</p>';return;}
  $("slots").innerHTML=slots.map(s=>`<button type="button" class="slot ${s.available?"available":"unavailable"}" data-time="${safe(s.time)}" ${s.available?"":"disabled"}>${safe(s.time)} · ${s.available?"Livre":"Ocupado"}</button>`).join("");
  $("slots").querySelectorAll(".slot.available").forEach(btn=>btn.addEventListener("click",()=>{
    $("slots").querySelectorAll(".slot").forEach(b=>b.classList.remove("selected"));
    btn.classList.add("selected");selectedSlot=btn.dataset.time;$("booking-form").classList.remove("hidden");
    $("booking-form").scrollIntoView({behavior:"smooth",block:"nearest"});
  }));
}
$("date").addEventListener("change",renderSlots);$("service").addEventListener("change",()=>{if($("date").value)renderSlots();});

$("booking-form").addEventListener("submit",async(e)=>{
  e.preventDefault();if(!needConfig())return;
  if(!selectedSlot){say("message","Escolha um horário disponível.",true);return;}
  const service=services.find(s=>s.id===$("service").value);
  if(!service){say("message","Escolha um serviço.",true);return;}
  const name=$("customer-name").value.trim(),phone=$("customer-phone").value.trim();
  if(!name||!phone){say("message","Preencha seu nome e WhatsApp.",true);return;}
  const btn=$("booking-form").querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Salvando agendamento...";
  const {data,error}=await db.rpc("create_booking",{p_customer_name:name,p_customer_phone:phone,p_service_id:service.id,p_date:$("date").value,p_time:selectedSlot});
  btn.disabled=false;btn.innerHTML='Enviar agendamento <span>↗</span>';
  if(error||!data?.success){say("message",error?.code==="23P01"?"Esse horário acabou de ser reservado. Escolha outro.":(data?.message||error?.message||"Não foi possível concluir o agendamento."),true);await renderSlots();return;}
  const dateText=$("date").value.split("-").reverse().join("/");
  const msg=`Olá, Fernanda! Gostaria de solicitar um horário na Fernanda Nails.%0A%0ANome: ${encodeURIComponent(name)}%0AServiço: ${encodeURIComponent(service.name)}%0AData: ${dateText}%0AHorário: ${selectedSlot}`;
  say("message","Agendamento registrado! Abrindo o WhatsApp para enviar os detalhes.");
  const whatsapp=String(cfg.whatsapp||"").replace(/\D/g,"");
  if(whatsapp && whatsapp.length>=12)window.open(`https://wa.me/${whatsapp}?text=${msg}`,"_blank","noopener");
  else say("message","Agendamento registrado no banco. O WhatsApp ainda não foi configurado no arquivo config.js.");
  $("booking-form").reset();$("booking-form").classList.add("hidden");await renderSlots();
});

async function refreshSession(){
  if(!db)return;
  const {data}=await db.auth.getSession();currentSession=data.session;
  $("login-form").classList.toggle("hidden",!!currentSession);
  $("admin-panel").classList.toggle("hidden",!currentSession);
  if(currentSession){await renderAdmin();await loadWeekdays();}
}
$("login-form").addEventListener("submit",async e=>{
  e.preventDefault();if(!needConfig())return;
  const {error}=await db.auth.signInWithPassword({email:$("admin-email").value,password:$("admin-password").value});
  if(error){say("admin-message","Não foi possível entrar. Confira e-mail e senha.",true);return;}
  say("admin-message","Login realizado.");await refreshSession();
});
$("logout").addEventListener("click",async()=>{await db.auth.signOut();await refreshSession();});
$("admin-date").addEventListener("change",renderAdmin);
async function renderAdmin(){
  if(!db||!currentSession)return;
  const {data,error}=await db.from("bookings").select("id,customer_name,customer_phone,booking_date,start_time,status,services(name)").eq("booking_date",$("admin-date").value).neq("status","cancelled").order("start_time");
  if(error){$("admin-bookings").innerHTML='<p class="small-muted">Não foi possível carregar a agenda. Verifique as políticas do banco.</p>';return;}
  if(!data?.length){$("admin-bookings").innerHTML='<p class="empty-state">Nenhum agendamento para este dia.</p>';return;}
  $("admin-bookings").innerHTML=data.map(b=>`<div class="booking-row"><div><strong>${safe(b.start_time.slice(0,5))} · ${safe(b.customer_name)}</strong><small>${safe(b.services?.name||"Serviço")} · ${safe(b.customer_phone)}</small><small>Status: ${b.status==="confirmed"?"Confirmado":"Aguardando confirmação"}</small></div><div class="status-actions"><button data-confirm="${b.id}">Confirmar</button><button data-cancel="${b.id}">Cancelar</button></div></div>`).join("");
  $("admin-bookings").querySelectorAll("[data-confirm]").forEach(b=>b.onclick=()=>changeStatus(b.dataset.confirm,"confirmed"));
  $("admin-bookings").querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>changeStatus(b.dataset.cancel,"cancelled"));
}
async function changeStatus(id,status){
  const {error}=await db.from("bookings").update({status}).eq("id",id);
  if(error){say("admin-message","Não foi possível atualizar: "+error.message,true);return;}
  say("admin-message",status==="confirmed"?"Agendamento confirmado.":"Agendamento cancelado.");await renderAdmin();await renderSlots();
}
$("block-button").addEventListener("click",async()=>{
  if(!db||!currentSession)return;
  const {error}=await db.from("blocked_slots").insert({block_date:$("block-date").value,start_time:$("block-time").value,reason:$("block-reason").value.trim()||null});
  if(error){say("admin-message",error.code==="23505"?"Este horário já está bloqueado ou ocupado.":error.message,true);return;}
  say("admin-message","Horário bloqueado com sucesso.");$("block-reason").value="";await renderAdmin();await renderSlots();
});
async function loadWeekdays(){
  const {data,error}=await db.from("business_days").select("weekday,is_open").order("weekday");
  if(error)return;
  const map=new Map((data||[]).map(x=>[x.weekday,x.is_open]));
  $("weekdays").innerHTML=DAYS.map((d,i)=>`<label class="weekday-item"><input type="checkbox" data-day="${i}" ${map.get(i)?"checked":""}> ${d}</label>`).join("");
}
$("save-weekdays").addEventListener("click",async()=>{
  if(!db||!currentSession)return;
  const rows=[...$("weekdays").querySelectorAll("[data-day]")].map(el=>({weekday:Number(el.dataset.day),is_open:el.checked}));
  const {error}=await db.from("business_days").upsert(rows,{onConflict:"weekday"});
  if(error){say("admin-message","Erro ao salvar dias: "+error.message,true);return;}
  say("admin-message","Dias de atendimento atualizados.");await renderSlots();
});
if(db){db.auth.onAuthStateChange(()=>setTimeout(refreshSession,0));}
loadServices().then(renderSlots);if(db)refreshSession();
