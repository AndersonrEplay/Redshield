const euro = n => new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(n);
let products = [], cart = [];
const $ = id => document.getElementById(id);
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function load(){
  const [p,c] = await Promise.all([fetch("/api/products").then(r=>r.json()),fetch("/api/config").then(r=>r.json())]);
  products=p; $("discord").href=c.discordUrl||"#"; renderProducts(); renderCart();
}
function renderProducts(){
  $("productsGrid").innerHTML=products.length?products.map(p=>`<article class="card"><div class="cardart"><span>${p.category==="Security"?"⬡":p.category==="Services"?"✦":"⌘"}</span></div><div class="cardbody"><small>${esc(p.category)}</small><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="cardbottom"><b>${euro(p.price)}</b><button class="button add" data-id="${esc(p.id)}">In den Warenkorb</button></div></div></article>`).join(""):'<p>Aktuell sind keine Produkte verfügbar.</p>';
}
function renderCart(){
  $("count").textContent=cart.reduce((s,x)=>s+x.qty,0);
  $("cartLines").innerHTML=cart.length?cart.map(x=>`<div class="cartline"><div><b>${esc(x.name)}</b><small>${euro(x.price)} · Anzahl: ${x.qty}</small></div><div class="qty"><button data-dec="${x.id}">−</button><button data-inc="${x.id}">+</button><button data-remove="${x.id}" aria-label="Entfernen">×</button></div></div>`).join(""):'<p class="muted">Dein Warenkorb ist leer.</p>';
  $("total").textContent=euro(cart.reduce((s,x)=>s+x.price*x.qty,0));
}
function openCart(){ $("shade").classList.add("show");$("drawer").classList.add("show");}
function closeCart(){ $("shade").classList.remove("show");$("drawer").classList.remove("show");}
$("productsGrid").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(!b)return;const p=products.find(x=>x.id===b.dataset.id);if(!p)return;const item=cart.find(x=>x.id===p.id);if(item)item.qty=Math.min(10,item.qty+1);else cart.push({...p,qty:1});renderCart();});
$("cartLines").addEventListener("click",e=>{const id=e.target.dataset.inc||e.target.dataset.dec||e.target.dataset.remove;if(!id)return;const item=cart.find(x=>x.id===id);if(e.target.dataset.inc)item.qty=Math.min(10,item.qty+1);if(e.target.dataset.dec)item.qty--;if(e.target.dataset.remove||item.qty<1)cart=cart.filter(x=>x.id!==id);renderCart();});
$("openCart").onclick=openCart;$("closeCart").onclick=closeCart;$("shade").onclick=closeCart;
$("checkout").addEventListener("submit",async e=>{e.preventDefault();if(!cart.length){$("checkoutMessage").textContent="Dein Warenkorb ist leer.";return;}const f=new FormData(e.target);const payload={name:f.get("name"),email:f.get("email"),discord:f.get("discord"),note:f.get("note"),items:cart.map(x=>({id:x.id,quantity:x.qty}))};const btn=e.target.querySelector("button");btn.disabled=true;btn.textContent="Wird gesendet …";try{const r=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Fehler");$("checkoutMessage").textContent=`Danke! Deine Bestellnummer: ${d.orderId}. ${d.message}`;cart=[];renderCart();e.target.reset();}catch(err){$("checkoutMessage").textContent=err.message;}finally{btn.disabled=false;btn.textContent="Bestellung senden";}});
$("year").textContent=new Date().getFullYear();load().catch(()=>{$("productsGrid").textContent="Shop konnte nicht geladen werden. Bitte Seite neu laden.";});