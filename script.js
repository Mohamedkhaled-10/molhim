// Ensure a unique user ID for ownership
let userId = localStorage.getItem('userId');
if (!userId) {
  userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  localStorage.setItem('userId', userId);
}

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyBxB9ZFmGrwgh79Q64N7HSuNRg7U",
  authDomain: "gameonline-101d2.firebaseapp.com",
  databaseURL: "https://gameonline-101d2-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "gameonline-101d2",
  storageBucket: "gameonline-101d2.appspot.com",
  messagingSenderId: "523218455368",
  appId: "1:523218455368:web:8541ed35a82f0f2aa0817d",
  measurementId: "G-65NGWHJ07V"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// DOM Elements
const writeBtn = document.getElementById("writeBtn");
const modal = document.getElementById("modal");
const closeBtn = document.getElementById("closeBtn");
const submitBtn = document.getElementById("submitBtn");
const wasiatInput = document.getElementById("wasiatInput");
const wasiatContainer = document.getElementById("wasiatContainer");

// Modal handlers
writeBtn.addEventListener("click", () => { modal.classList.add("show"); wasiatInput.focus(); });
closeBtn.addEventListener("click", () => modal.classList.remove("show"));
modal.addEventListener("click", e => { if (e.target===modal) modal.classList.remove("show"); });

// Notify
function notify(msg,type="success"){ Toastify({ text:msg,duration:3000,gravity:"top",position:"right",backgroundColor: type==='success'? 'var(--color-success)' : 'var(--color-error)' }).showToast(); }

// Submit new wasiay with ownership
submitBtn.addEventListener("click", () => {
  const text=wasiatInput.value.trim();
  if(!text) return notify("من فضلك اكتب وصيتك قبل الإرسال.","error");
  const ref=db.ref("wasaia").push();
  ref.set({ text, timestamp:Date.now(), author: userId })
    .then(()=>{ wasiatInput.value=""; modal.classList.remove("show"); notify("تم إرسال وصيتك!"); })
    .catch(e=>notify(`خطأ: ${e.message}`,'error'));
});

// Load
const params=new URLSearchParams(window.location.search);
const shared=params.get('wasiat');
if(shared){ renderCard({id:null,text:decodeURIComponent(shared),likes:0,comments:{},author:userId},false); }
else{
  let list=[],rend=0,batch=5;
  db.ref("wasaia").orderByChild("timestamp").on("value",snap=>{
    const data=snap.val()||{};
    list=Object.entries(data).sort(([,a],[,b])=>b.timestamp-a.timestamp).map(([id,item])=>({id,...item}));
    rend=0; wasiatContainer.innerHTML=""; load();
  });
  window.addEventListener("scroll",()=>{ if(window.innerHeight+window.scrollY>=document.body.offsetHeight-100) load(); });
  function load(){ const end=Math.min(rend+batch,list.length); for(let i=rend;i<end;i++)renderCard(list[i],true); rend=end; }
}

function renderCard(w,attach){
  const {id,text,likes,comments,author}=w;
  const likeCount=likes||0, commCount=comments?Object.keys(comments).length:0;
  const card=document.createElement('div');card.className='wasiat-card';
  card.innerHTML=`
    ${author===userId?`<button class="delete-btn" data-id="${id}"><i class="fa-solid fa-trash"></i></button>`:''}
    <div class="wasiat-text">${text}</div>
    <div class="card-separator"></div>
    <div class="card-footer">
      <button class="like-btn" data-id="${id}"><i class="fa-solid fa-heart"></i><span class="count badge">${likeCount}</span></button>
      <button class="comment-toggle-btn" data-id="${id}"><i class="fa-solid fa-comment-dots"></i><span class="count badge">${commCount}</span></button>
      <button class="share-btn"><i class="fa-solid fa-share"></i></button>
    </div>
    <div class="comments-section hidden">
      <div class="comments-list"></div>
      <div class="add-comment">
        <input type="text" class="comment-input" placeholder="اكتب تعليقك...">
        <button class="comment-submit"><i class="fa-solid fa-paper-plane"></i></button>
      </div>
    </div>`;
  wasiatContainer.appendChild(card);
  if(attach){
    if(author===userId) attachDeleteListener(card.querySelector('.delete-btn'),id,'wasiay');
    attachLikeListener(card.querySelector('.like-btn'),id);
    attachShareListener(card.querySelector('.share-btn'),text);
    attachCommToggle(card.querySelector('.comment-toggle-btn'),card,id,userId);
  }
}

function attachDeleteListener(btn,id,type){ btn.addEventListener('click',()=>{
  const path= type==='wasiay'? `wasaia/${id}`:`wasaia/${id}/comments/${btn.dataset.id}`;
  db.ref(path).remove().then(()=>btn.closest(type==='wasiay'?'.wasiat-card':'.comment-item').remove())
    .catch(e=>notify(`خطأ بالحذف: ${e.message}`,'error'));
}); }

function attachLikeListener(btn,id){ const key=`liked_${id}`; const span=btn.querySelector('.count');
 const ref=db.ref(`wasaia/${id}/likes`);
 btn.addEventListener('click',()=>{if(localStorage.getItem(key))return notify('لقد أعجبت!', 'error'); ref.transaction(c=> (c||0)+1);localStorage.setItem(key,'true');span.textContent=parseInt(span.textContent)+1;btn.classList.add('liked');}); }

function attachCommToggle(btn,card,id,uid){ const sec=card.querySelector('.comments-section');const list=sec.querySelector('.comments-list');const inp=sec.querySelector('.comment-input');const sub=sec.querySelector('.comment-submit');const badge=btn.querySelector('.count');const ref=db.ref(`wasaia/${id}/comments`);
  btn.addEventListener('click',()=>{sec.classList.toggle('hidden');if(!sec.classList.contains('hidden')) load();});
  function load(){ list.innerHTML='';ref.once('value',snap=>{const d=snap.val()||{};badge.textContent=Object.keys(d).length;Object.entries(d).forEach(([cid,c])=>{const div=document.createElement('div');div.className='comment-item';div.innerHTML=`<button class="delete-btn" data-id="${cid}"${c.author===userId?''+'':' style="display:none"'}><i class="fa-solid fa-trash"></i></button>${c.text}`;list.appendChild(div);attachDeleteListener(div.querySelector('.delete-btn'),id,'comment');});});}
  sub.addEventListener('click',()=>{const t=inp.value.trim();if(!t)return;ref.push({text:t,timestamp:Date.now(),author:uid}).then(()=>{inp.value='';load();}).catch(e=>notify(`خطأ: ${e.message}`,'error'));}); }

function attachShareListener(btn,text){ btn.addEventListener('click',()=>{const url=`${window.location.origin}?wasiat=${encodeURIComponent(text)}`;if(navigator.share) navigator.share({title:'وصية',text,url}).catch(()=>{});else{navigator.clipboard.writeText(text+"\n"+url);notify("تم النسخ!");}}); }