// 麻醉科忘年會 — 照片展示＋「故障雜訊」轉場特效（觀眾手機、主持人台、遊戲共用）
// 不需要修改這個檔案。

const cache = {};
export function loadImg(src){
  if(cache[src]) return cache[src];
  cache[src] = new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=src; });
  return cache[src];
}

// 建立展示區：box 是一個空的 div，會填滿它
export function createStage(box){
  box.innerHTML='';
  box.classList.add('fx-stage');
  const cv=document.createElement('canvas'); cv.className='fx-cv'; box.appendChild(cv);
  const st={box,cv,ctx:cv.getContext('2d'),cur:null,busy:false};
  const fit=()=>{ const r=box.getBoundingClientRect(), d=window.devicePixelRatio||1; cv.width=Math.max(10,r.width*d); cv.height=Math.max(10,r.height*d); if(st.cur && !st.busy) drawPlain(st,st.cur); };
  new ResizeObserver(fit).observe(box); fit();
  st.fit=fit;
  return st;
}
function contain(cv,im){ const s=Math.min(cv.width/im.width,cv.height/im.height); const w=im.width*s,h=im.height*s; return [(cv.width-w)/2,(cv.height-h)/2,w,h]; }
function drawPlain(st,im,alpha=1){
  const {cv,ctx}=st; ctx.globalAlpha=1; ctx.fillStyle='#000'; ctx.fillRect(0,0,cv.width,cv.height);
  ctx.globalAlpha=alpha; const [x,y,w,h]=contain(cv,im); ctx.drawImage(im,x,y,w,h); ctx.globalAlpha=1;
}

// 第一次顯示：淡入
export async function showImage(st,src){
  const im=await loadImg(src); st.cur=im; st.fit();
  const t0=performance.now();
  await new Promise(res=>{ (function f(now){ const k=Math.min(1,(now-t0)/500); drawPlain(st,im,k); if(k<1) requestAnimationFrame(f); else res(); })(t0); });
}

// 故障雜訊轉場：舊圖 → 新圖
export async function glitchTo(st,src,{dur=1600,sound=null}={}){
  const next=await loadImg(src); const prev=st.cur||next;
  st.busy=true; st.fit();
  const {cv,ctx,box}=st, W=cv.width, H=cv.height;
  // 預先畫好兩張圖到暫存畫布
  const mk=(im)=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,W,H); const [x,y,w,h]=contain(c,im); g.drawImage(im,x,y,w,h); return c; };
  const A=mk(prev), B=mk(next);
  const t0=performance.now(); let lastSnd=0;
  await new Promise(res=>{
    (function f(now){
      const k=Math.min(1,(now-t0)/dur);
      const intensity = Math.sin(Math.PI*Math.min(1,k*1.05)); // 中間最強
      // 換圖：中段前後快速閃爍
      let src2 = k<.42? A : k>.62? B : (Math.random()<(k-.42)/.2? B : A);
      ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
      ctx.drawImage(src2,0,0);
      // 水平切片錯位
      const n=Math.floor(4+intensity*18);
      for(let i=0;i<n;i++){
        const sh=Math.max(2,Math.random()*H*.08*(.3+intensity)), sy=Math.random()*H, dx=(Math.random()-.5)*W*.18*intensity;
        const from = Math.random()<.25 ? (src2===A?B:A) : src2;
        ctx.drawImage(from,0,sy,W,sh,dx,sy,W,sh);
      }
      // RGB 分離（紅 / 青 色偏）
      ctx.globalCompositeOperation='screen';
      ctx.globalAlpha=.35*intensity;
      ctx.fillStyle='#ff0040'; for(let i=0;i<3;i++){ const y=Math.random()*H; ctx.fillRect(0,y,W,Math.random()*H*.05); }
      ctx.fillStyle='#00e5ff'; for(let i=0;i<3;i++){ const y=Math.random()*H; ctx.fillRect(0,y,W,Math.random()*H*.05); }
      ctx.globalAlpha=.5*intensity; ctx.drawImage(src2, 6*intensity*(Math.random()<.5?-1:1)*(W/400), 0);
      // 雜訊
      ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=.25*intensity;
      for(let i=0;i<120*intensity;i++){ ctx.fillStyle=Math.random()<.5?'#fff':'#000'; ctx.fillRect(Math.random()*W,Math.random()*H,Math.random()*W*.04,2); }
      // 掃描線
      ctx.globalAlpha=.18; ctx.fillStyle='#000'; for(let y=0;y<H;y+=4) ctx.fillRect(0,y,W,2);
      ctx.globalAlpha=1;
      // 整個畫面抖動
      box.style.transform = intensity>.05 ? `translate(${(Math.random()-.5)*14*intensity}px,${(Math.random()-.5)*6*intensity}px) skewX(${(Math.random()-.5)*4*intensity}deg)` : '';
      box.style.filter = intensity>.05 && Math.random()<.3 ? `hue-rotate(${Math.random()*180}deg) contrast(1.4)` : '';
      if(sound && now-lastSnd>70 && intensity>.15){ lastSnd=now; sound(intensity); }
      if(k<1) requestAnimationFrame(f); else res();
    })(t0);
  });
  box.style.transform=''; box.style.filter='';
  st.cur=next; st.busy=false; drawPlain(st,next);
}

// 故障音效（只有大螢幕會出聲）
export function glitchSound(actx){
  return (inten)=>{
    try{
      const o=actx.createOscillator(), g=actx.createGain();
      o.type=Math.random()<.5?'square':'sawtooth'; o.frequency.value=80+Math.random()*1400;
      g.gain.value=.04*inten; o.connect(g); g.connect(actx.destination); o.start();
      g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+.06); o.stop(actx.currentTime+.07);
    }catch(e){}
  };
}
