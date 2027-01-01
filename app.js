// ---- the course list ----
// a browser that blocks storage still gets a working page; what is saved then lasts until the page closes
const kept=k=>{let s;const m={};try{s=window[k]}catch(e){}return{getItem(i){try{return s.getItem(i)}catch(e){return i in m?m[i]:null}},setItem(i,v){try{s.setItem(i,v)}catch(e){m[i]=String(v)}},removeItem(i){delete m[i];try{s.removeItem(i)}catch(e){}}}},LS=kept('localStorage'),SS=kept('sessionStorage');
const DEPTS={FMPE:'Farm Machinery & Power Engineering',ASPE:'Agricultural Structures & Process Engineering',SWCE:'Soil & Water Conservation Engineering',IDE:'Irrigation & Drainage Engineering',PFE:'Processing & Food Engineering',REE:'Renewable Energy Engineering',CSE:'Computer Science & Engineering',AS:'Applied Sciences',CAE:'Agricultural Engineering',SEC:'Skill Enhancement',MDC:'Multidisciplinary Course',AEC:'Ability Enhancement Course',VAC:'Value-Added Course',FC:'Foundation Course'};
const PILLS=[['Semester 1','Sem 1'],['Semester 2','Sem 2'],['Semester 3','Sem 3'],['Semester 4','Sem 4'],['Semester 5','Sem 5'],['Semester 6','Sem 6'],['Semester 7','Sem 7'],['Semester 8','Sem 8'],['Semester 8 — Electives','Sem 8 electives'],['Skill Enhancement Courses (Semester 2)','Sem 2 skill courses'],['all','All'],['starred','Saved']];
// the M.Tech. and ICAR-NET disciplines are the section names in mtech.json; each has its own tab
let MTECH_SECTIONS=[];
const MTECH_PILLS=[['all','All units'],['starred','Saved']];
const discName=s=>s.split('—').pop().trim();
const grid=document.querySelector('#courseGrid'), search=document.querySelector('#searchInput'), pillBox=document.querySelector('#semPills'), emptyState=document.querySelector('#emptyState'), onlyNotes=document.querySelector('#onlyNotes'), filesNote=document.querySelector('#filesNote');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const dept=code=>DEPTS[code.replace(/[^A-Z].*$/,'')]||'Agricultural Engineering';
// saved data of the wrong kind counts as nothing saved
const load=(k,d)=>{const z=JSON.parse(d);try{const v=JSON.parse(LS.getItem(k));return v&&typeof v==='object'&&Array.isArray(v)===Array.isArray(z)?v:z}catch(e){return z}};
let courses=[], activePill='all', activeProg='btech', activeDisc='', filesIdx={}, specialsIdx={}, filesReady=false, filesLost=false;
let progress=load('theciae-progress','{}'), stars=new Set(load('theciae-stars','[]'));
const doneCount=c=>{const p=progress[c.code]||{};return c.lectures.filter(l=>p[l.n]).length};
const many=(n,one)=>`${n} ${one}${n===1?'':'s'}`;
// no request may keep the page waiting for ever
const get=(u,o)=>fetch(u,{signal:AbortSignal.timeout?.(12000),...o});

// Discover uploaded files from the repo tree. Any file dropped into
// courses/<Semester>/<Course>/<Lecture>/ on GitHub shows up here automatically.
// /api/files serves a cached copy (GitHub allows a browser only 60 calls an hour);
// the direct GitHub API is the fallback, and is used right after an admin upload.
const REPO='kumarmohit69948-hub/theciae', BRANCHES=['main','feat/syllabus-course-folders'], FILES_KEY='theciae-files-v3';
// notes are served from this site's own copy of the repo; raw GitHub is the fallback for brand-new uploads
const site=p=>'/'+p.split('/').map(encodeURIComponent).join('/');
async function loadFiles(){
  try{const c=JSON.parse(SS.getItem(FILES_KEY));if(c&&Array.isArray(c.files)&&Array.isArray(c.dirs))return c}catch(e){}
  if(!SS.getItem('theciae-direct')){
    try{
      const r=await get('/api/files');
      if(r.ok){const out=await r.json();if(out.dirs&&out.dirs.length){SS.setItem(FILES_KEY,JSON.stringify(out));return out}}
    }catch(e){}
  }
  for(const br of BRANCHES){
    try{
      const r=await get(`https://api.github.com/repos/${REPO}/git/trees/${br}?recursive=1`);
      if(!r.ok)continue;
      const t=await r.json();
      const files=(t.tree||[]).filter(e=>e.type==='blob'&&e.path.startsWith('courses/')&&!/(\.gitkeep|README\.md)$/.test(e.path)).map(e=>e.path);
      const dirs=(t.tree||[]).filter(e=>e.type==='tree'&&e.path.startsWith('courses/')).map(e=>e.path);
      if(dirs.length){const out={branch:br,files,dirs};SS.setItem(FILES_KEY,JSON.stringify(out));return out}
    }catch(e){}
  }
  return {branch:'main',files:[],dirs:[]};
}
// a note's name without the course code and the file number: "FMPE-U2 T11a - Construction of …" is "Construction of …"
const noteName=(code,name)=>{const b=name.replace(/\.[a-z0-9]+$/i,'');return (b.startsWith(code)?b.slice(code.length):b).replace(/^[\s-]*([A-Z]{1,2}\d+[a-z]?\s+-\s+)?/,'')||b};
// electives sit one folder deeper: courses/Semester 8/Electives/CODE - Title/…
const courseAt=seg=>seg[2]==='Electives'?3:2;
function indexFiles({branch,files}){
  const idx={};
  files.forEach(path=>{
    const seg=path.split('/');if(seg.length<4||/(\.gitkeep|README\.md)$/.test(path))return;
    const at=courseAt(seg), code=seg[at].split(' - ')[0].trim();
    idx[code]=idx[code]||{course:[],lectures:{}};
    const name=seg[seg.length-1];
    const enc=seg.map(encodeURIComponent).join('/');
    // fallbacks for files not deployed yet: jsDelivr, then raw GitHub (blocked on some Indian networks)
    const f={name,url:site(path),cdn:`https://cdn.jsdelivr.net/gh/${REPO}@${branch}/${enc}`,raw:`https://raw.githubusercontent.com/${REPO}/${branch}/${enc}`,path};
    // quiz.json / flashcards.json in a course folder power the practice features
    if(seg.length===at+2&&/^(quiz|flashcards)\.json$/i.test(name)){
      specialsIdx[code]=specialsIdx[code]||{};
      specialsIdx[code][name.toLowerCase().startsWith('quiz')?'quiz':'flash']=f;
      return;
    }
    if(seg.length===at+2){idx[code].course.push(f)}
    else{const n=parseInt(seg[at+1],10);if(isNaN(n)){idx[code].course.push(f)}else{(idx[code].lectures[n]=idx[code].lectures[n]||[]).push(f)}}
  });
  return idx;
}
const fileCount=code=>{const f=filesIdx[code];return f?f.course.length+Object.values(f.lectures).reduce((a,b)=>a+b.length,0):0};

const groupLabel=c=>c.prog==='mtech'?(/-U\d/.test(c.code)?'ICAR-NET: ':'M.Tech.: ')+discName(c.section):c.section.replace(' — ',' ');
function courseRow(c){
  const nf=fileCount(c.code), dn=doneCount(c), tot=c.lectures.length, sp=specialsIdx[c.code]||{}, code=encodeURIComponent(c.code), on=stars.has(c.code);
  const word=c.prog==='mtech'?'topic':'lecture';
  const status=c.practical?'Practical or skill course':tot?(dn?`${dn} of ${tot} ${word}s done`:many(tot,word)):'Lecture plan not ready';
  const tags=!filesReady?'':nf?`<span class="tg tg-files">${many(nf,'note')}</span>${sp.quiz?'<span class="tg">Quiz</span>':''}`:'<span class="tg">No notes yet</span>';
  return `<article class="course-row${filesReady&&!nf?' bare':''}" data-i="${c.i}"><span class="cr-code">${esc(c.code)}</span><div class="cr-main"><h3><a href="course/${code}.html" data-i="${c.i}">${esc(c.title)}</a></h3><p>${esc(dept(c.code))}, ${status}</p>${dn?`<div class="mini-progress"><i style="width:${Math.round(dn/tot*100)}%"></i></div>`:''}</div><div class="cr-tags">${tags}</div><div class="cr-actions">${sp.quiz?`<a class="card-reel" href="reels.html?course=${code}">Revision cards<span class="cg-vh"> for ${esc(c.title)}</span></a>`:''}<button type="button" class="star${on?' on':''}" data-star="${esc(c.code)}" aria-pressed="${on}"><i aria-hidden="true">${on?'★':'☆'}</i>Save${on?'d':''}<span class="cg-vh"> ${esc(c.title)}</span></button></div></article>`;
}
function renderCourses(){
  // a search looks across both programmes, for every word, in any order; otherwise the tabs choose the shelf
  const typed=search.value.trim(), q=typed.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean), only=onlyNotes.checked&&filesReady;
  const matches=courses.filter(c=>(q.length?q.every(w=>c.text.includes(' '+w)):activePill==='starred'?stars.has(c.code):c.prog===activeProg
    &&(activeProg!=='mtech'||c.section===activeDisc)&&(activePill==='all'||c.section===activePill))&&(!only||fileCount(c.code)));
  const grouped=q.length||activePill==='starred'||(activeProg==='btech'&&activePill==='all');
  if(grouped){
    const groups=new Map();
    matches.forEach(c=>{const k=groupLabel(c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c)});
    grid.innerHTML=[...groups].map(([k,list])=>`<h3 class="group-h">${esc(k)}<span>${many(list.length,'course')}</span></h3>`+list.map(courseRow).join('')).join('');
  }else grid.innerHTML=matches.map(courseRow).join('');
  pillBox.hidden=!!q.length;document.querySelector('#discTabs').hidden=!!q.length||activeProg!=='mtech'||activePill==='starred';
  const sum=document.querySelector('#dirSummary'), lib=`<a href="library.html?q=${encodeURIComponent(typed)}">Search the PDF notes for it</a>`;
  sum.hidden=!q.length||!matches.length;
  if(q.length)sum.innerHTML=`${many(matches.length,'course')} for “${esc(typed)}”. ${lib}, or <button type="button" class="text-link" id="clearSearch">clear the search</button>.`;
  // a subject with two or more question banks also has one paper on the whole subject
  const banks=q.length||activeProg!=='mtech'||activePill==='starred'?[]:courses.filter(c=>c.section===activeDisc&&(specialsIdx[c.code]||{}).quiz);
  if(banks.length>1){sum.hidden=false;sum.innerHTML=`Ready to test yourself? <a href="exams.html?course=MIX:${{FMPE:'fmpe',SWCE:'swce',IDE:'ide',ASPE:'pfe',REE:'ree'}[banks[0].code.split('-')[0]]}">Take a practice paper on the whole subject</a>.`}
  emptyState.hidden=!!matches.length;
  emptyState.innerHTML=matches.length?'':only?'No course here has notes yet. <button type="button" class="text-link" id="showAll">Show all courses</button>':q.length?`No course matches “${esc(typed)}”. ${lib}, or <button type="button" class="text-link" id="clearSearch">clear the search</button>.`:'Nothing saved yet. Choose “Save” on a course and it waits here.';
}
let openCourse=null;
function updateLectureProgress(c){
  const dn=doneCount(c), tot=c.lectures.length, prog=document.querySelector('#lecProg');
  prog.hidden=!tot;
  if(tot){document.querySelector('#lecProgBar').style.width=Math.round(dn/tot*100)+'%';document.querySelector('#lecProgText').textContent=`${dn} of ${tot} ${c.prog==='mtech'?'topics':'lectures'} done`}
}
// only the owner, who has opened #admin, sees the button that deletes a file
function fileLinks(code,list){
  const admin=SS.getItem('theciae-admin')==='1';
  return `<span class="syl-files">${list.map(x=>`<span>${/\.pdf$/i.test(x.name)
    ?`<a href="view.html?f=${encodeURIComponent(x.path)}" class="pdf-chip" data-path="${esc(x.path)}">${esc(noteName(code,x.name))}</a>`
    :`<a href="${esc(x.url)}" download>${esc(noteName(code,x.name))} (${esc(x.name.split('.').pop().toUpperCase())}, download)</a>`}${admin?`<button type="button" class="file-del" data-path="${esc(x.path)}" data-fname="${esc(x.name)}">Delete</button>`:''}</span>`).join('')}</span>`;
}
function openLecture(i){
  const c=courses[i], f=filesIdx[c.code]||{course:[],lectures:{}}, p=progress[c.code]||{}, sp=specialsIdx[c.code]||{}, code=encodeURIComponent(c.code), nf=fileCount(c.code), word=c.prog==='mtech'?'Topic':'Lecture';
  openCourse=c;
  document.querySelector('#lecCode').textContent=c.code+', '+groupLabel(c);
  document.querySelector('#lecTitle').textContent=c.title;
  updateLectureProgress(c);
  document.querySelector('#lecBody').innerHTML=
    (filesReady&&!nf?`<p class="syl-note"><strong>No notes yet, only the syllabus.</strong> Until they come, look for a <a href="library.html?view=books">free book in the library</a>.</p>`:!filesReady?`<p class="syl-note">${filesLost?'The list of notes did not load. Check your internet connection, then reload the page.':'Looking for the notes of this course…'}</p>`:'')+
    (nf?`<div class="practice-row"><a class="button button-plain" href="classroom.html?course=${code}">3D classroom</a>${sp.quiz?`<button type="button" class="button button-plain" data-practice="quiz">Practice quiz</button>`:''}${sp.quiz||sp.flash?`<a class="button button-plain" href="reels.html?course=${code}">Revision cards</a>`:''}</div>`:'')+
    (f.course.length?`<h3 class="syl-h">Notes for the whole course</h3>${fileLinks(c.code,f.course)}`:'')+
    (c.lectures.length?`<ol class="syl-lectures">${c.lectures.map(l=>`<li class="${p[l.n]?'done':''}"><i class="lec-n">${String(l.n).padStart(2,'0')}</i>${esc(l.t)}${f.lectures[l.n]?fileLinks(c.code,f.lectures[l.n]):''}<label class="lec-check"><input type="checkbox" data-n="${l.n}" aria-label="${word} ${l.n} done"${p[l.n]?' checked':''}></label></li>`).join('')}</ol><p class="syl-hint">Tick each ${word.toLowerCase()} when you finish it. Your ticks are saved in this browser.</p>`:`<p class="syl-note">${c.practical?'This is a hands-on course, so it has no lecture list.':'The lecture plan for this course is not ready yet.'}</p>`);
  const dlg=document.querySelector('#lectureDialog');
  if(!dlg.open)dlg.showModal();
  // keep the course in the address bar, so Back from the notes reader reopens it
  history.replaceState(null,'','#course='+encodeURIComponent(c.code));
}
document.querySelector('#lectureDialog').addEventListener('close',()=>{
  if(location.hash.startsWith('#course='))history.replaceState(null,'',location.pathname+location.search);
});
function renderPills(){
  const list=activeProg==='mtech'?MTECH_PILLS:PILLS;
  pillBox.innerHTML=list.map(([v,l])=>`<button type="button" class="pill${v===activePill?' active':''}" data-v="${esc(v)}" aria-pressed="${v===activePill}">${esc(l)}</button>`).join('');
  pillBox.querySelectorAll('.pill').forEach(b=>b.onclick=()=>{activePill=b.dataset.v;rememberShelf();mark(pillBox,b);renderCourses()});
}
const mark=(box,b)=>box.querySelectorAll('button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',x===b)});
// B.Tech. opens on the student's last semester (Semester 1 the first time) instead of all 115 courses
const savedShelf=()=>{const v=LS.getItem('theciae-shelf');return PILLS.some(p=>p[0]===v)?v:'Semester 1'};
const rememberShelf=()=>{if(activeProg==='btech')try{LS.setItem('theciae-shelf',activePill)}catch(e){}};
function showShelf(){
  mark(document.querySelector('#progTabs'),document.querySelector(`.prog-tab[data-prog=${activeProg}]`));
  renderDiscTabs();renderPills();renderCourses();
}
function renderDiscTabs(){
  const box=document.querySelector('#discTabs');
  box.innerHTML=MTECH_SECTIONS.map(s=>`<button type="button" class="disc-tab${s===activeDisc?' active':''}" data-disc="${esc(s)}" aria-pressed="${s===activeDisc}">${esc(discName(s).replace(/ Engineering$/,''))}</button>`).join('');
  box.querySelectorAll('.disc-tab').forEach(b=>b.onclick=()=>{activeDisc=b.dataset.disc;activePill='all';mark(box,b);renderPills();renderCourses()});
}
// the list of uploaded files comes after the courses, so a weak network never hides the syllabus
function takeFiles(){
  filesLost=false;filesNote.hidden=false;filesNote.textContent='Checking which courses have notes…';
  return loadFiles().then(tree=>{
    if(!tree.files.length)throw 0;
    specialsIdx={};filesIdx=indexFiles(tree);filesReady=true;filesNote.hidden=true;
    populateUploadPickers(tree.dirs||[]);if(courses.length)renderCourses();
    if(openCourse&&document.querySelector('#lectureDialog').open)openLecture(openCourse.i);
    loadFresh(tree);
  }).catch(()=>{filesNote.innerHTML='The list of notes did not load. <button type="button" class="text-link" id="retryFiles">Try again</button>';filesLost=true;if(openCourse&&document.querySelector('#lectureDialog').open)openLecture(openCourse.i);loadFresh(null)})
    .then(()=>{window.theciaeReady=true;document.dispatchEvent(new Event('theciae-ready'))}); // home.js reuses this file list
}
filesNote.addEventListener('click',e=>{if(e.target.closest('#retryFiles'))takeFiles()});
takeFiles();
Promise.all([get('courses.json').then(r=>r.json()),get('mtech.json').then(r=>r.json()).catch(()=>[])]).then(([sections,msections])=>{
  let i=0;
  const add=(list,prog)=>list.forEach(sec=>sec.courses.forEach(c=>courses.push({...c,prog,section:sec.section,i:i++,
    text:(' '+[c.code,c.code.replace('-',' ').replace(/([a-z])(\d)/i,'$1 $2'),c.title,sec.section,...c.lectures.map(l=>l.t)].join(' ')).toLowerCase().replace(/[^a-z0-9.]+/g,' ')})));
  add(sections,'btech');add(msections,'mtech');
  MTECH_SECTIONS=msections.map(s=>s.section);
  activeDisc=MTECH_SECTIONS[0]||'';
  activePill=savedShelf();
  const ask=new URLSearchParams(location.search).get('q');if(ask)search.value=ask; // ?q= comes from the search box on the map
  document.querySelectorAll('.prog-tab').forEach(b=>b.onclick=()=>{
    activeProg=b.dataset.prog;activePill=activeProg==='btech'?savedShelf():'all';
    showShelf();
  });
  showShelf();
  renderStreak();
  grid.addEventListener('click',e=>{
    if(e.target.closest('.card-reel')||e.ctrlKey||e.metaKey||e.shiftKey)return; // let the link work
    const st=e.target.closest('[data-star]');
    if(st){
      const code=st.dataset.star, on=!stars.has(code);on?stars.add(code):stars.delete(code);LS.setItem('theciae-stars',JSON.stringify([...stars]));
      renderCourses();grid.querySelector(`[data-star="${CSS.escape(code)}"]`)?.focus({preventScroll:true});toast(on?'Saved. Find it again under “Saved”.':'Removed from “Saved”.');return;
    }
    const t=e.target.closest('[data-i]');if(!t)return;
    e.preventDefault();openLecture(+t.dataset.i);
  });
  search.addEventListener('input',renderCourses);onlyNotes.addEventListener('change',renderCourses);
  document.querySelector('#resources').addEventListener('click',e=>{
    if(e.target.closest('#clearSearch')){search.value='';renderCourses();search.focus()}
    if(e.target.closest('#showAll')){onlyNotes.checked=false;renderCourses();onlyNotes.focus()}
  });
  // deep link: index.html#course=CODE opens that course's popup (used by the revision cards and the notes reader)
  const openFromHash=()=>{
    const m=location.hash.match(/^#course=(.+)$/);if(!m)return;
    const c=courses.find(x=>x.code===decodeURIComponent(m[1]));
    if(!c)return;
    activeProg=c.prog;
    if(c.prog==='mtech'){activeDisc=c.section;activePill='all'}else activePill=c.section;
    showShelf();
    document.querySelector('#courses').scrollIntoView();
    openLecture(c.i);
  };
  window.addEventListener('hashchange',openFromHash);
  openFromHash();
}).catch(()=>{grid.innerHTML='<p class="empty-state">The courses did not load. Refresh the page, or open the <a href="syllabus.html">full syllabus</a>.</p>'});

// ---- "New on theciae": latest uploads (from /api/files, else straight from the repo's commits) ----
async function loadFresh(tree){
  const list=document.querySelector('#freshList');if(!list)return;
  try{
    let items=tree&&Array.isArray(tree.fresh)?tree.fresh:null;
    if(!items){
      const cached=SS.getItem('theciae-fresh-v2');
      if(cached)items=JSON.parse(cached);
    }
    if(!items){
      const commits=await (await get(`https://api.github.com/repos/${REPO}/commits?path=courses&per_page=3`)).json();
      if(!Array.isArray(commits))throw 0;
      items=[];const seen=new Set();
      for(const c of commits){
        if(items.length>=5)break;
        const det=await (await get(c.url)).json();
        for(const f of (det.files||[])){
          if(items.length>=5)break;
          if(f.status!=='added'||!f.filename.startsWith('courses/')||/(\.gitkeep|README\.md|\.json)$/.test(f.filename))continue;
          if(f.filename.split('/').length<4||seen.has(f.filename))continue;
          seen.add(f.filename);
          items.push({path:f.filename,date:det.commit.author.date});
        }
      }
      SS.setItem('theciae-fresh-v2',JSON.stringify(items));
    }
    if(!items.length)throw 0;
    const ago=d=>{const days=Math.floor((Date.now()-new Date(d).getTime())/864e5);
      return days<1?'today':days===1?'yesterday':days<7?days+' days ago':days<35?many(Math.floor(days/7),'week')+' ago':many(Math.floor(days/30),'month')+' ago'};
    const seen=new Set();
    list.innerHTML=items.map(it=>{
      const seg=it.path.split('/'), name=seg[seg.length-1], code=seg[courseAt(seg)].split(' - ')[0].trim(), title=noteName(code,name);
      if(seen.has(code+title))return '';seen.add(code+title); // two versions of one file count once
      return `<li><a ${/\.pdf$/i.test(name)?`href="view.html?f=${encodeURIComponent(it.path)}" class="pdf-chip" data-path="${esc(it.path)}"`:`href="#course=${encodeURIComponent(code)}"`}><b>${esc(title)}</b><span>${esc(code)}, ${ago(it.date)}</span></a></li>`;
    }).filter(Boolean).slice(0,4).join('');
  }catch(e){
    list.innerHTML='<li class="fc-empty">New notes appear here when they are added. Everything published so far is in the courses below.</li>';
  }
}
document.querySelector('#closeLecture').onclick=()=>document.querySelector('#lectureDialog').close();
document.querySelector('#lecBody').addEventListener('change',e=>{
  const cb=e.target.closest('input[data-n]');if(!cb||!openCourse)return;
  const code=openCourse.code;progress[code]=progress[code]||{};
  if(cb.checked)progress[code][cb.dataset.n]=1;else delete progress[code][cb.dataset.n];
  LS.setItem('theciae-progress',JSON.stringify(progress));
  cb.closest('li').classList.toggle('done',cb.checked);
  updateLectureProgress(openCourse);renderCourses();
  if(cb.checked)recordStudy();
});
// in-page PDF viewer + admin file delete + practice launchers
document.querySelector('#lecBody').addEventListener('click',async e=>{
  const pr=e.target.closest('[data-practice]');
  if(pr&&openCourse){
    const sp=specialsIdx[openCourse.code];if(!sp)return;
    pr.disabled=true;
    try{
      const data=await getJSON(sp.quiz);
      if(!Array.isArray(data)||!data.length)throw new Error('quiz.json is empty or invalid');
      quizzes.__custom=data;QUIZ_TITLES.__custom=openCourse.code+' practice';
      document.querySelector('#lectureDialog').close();
      document.querySelectorAll('.quiz-option').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed',false)});
      startQuiz('__custom');
      document.querySelector('.quiz-card').scrollIntoView({block:'center'});
    }catch(err){toast('This did not load. Check your connection and try again.')}
    finally{pr.disabled=false}
    return;
  }
  const del=e.target.closest('.file-del');
  if(del){
    e.preventDefault();
    const name=del.dataset.fname;
    if(!confirm(`Delete "${name}" from the website?\n(Only the site owner can complete this.)`))return;
    const pw=prompt('Admin password:');
    if(!pw)return;
    del.disabled=true;
    try{
      const r=await fetch('/api/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw,path:del.dataset.path})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||('Delete failed ('+r.status+')'));
      SS.removeItem(FILES_KEY);SS.setItem('theciae-direct','1');
      alert('"'+name+'" deleted.');
      location.reload();
    }catch(err){alert('⚠ '+err.message);del.disabled=false}
    return;
  }
});
// PDF notes. Laptops and desktops open them in the browser's own PDF viewer inside a popup;
// phones and tablets (whose browsers download a PDF instead of showing it in a frame)
// follow the link to view.html, a full-screen reader that draws the pages with PDF.js.
const pdfDialog=document.querySelector('#pdfDialog'), pdfFrame=document.querySelector('#pdfFrame');
const NATIVE_PDF=navigator.pdfViewerEnabled===true&&!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)&&!(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent));
async function openPdf(path){
  const seg=path.split('/'), name=seg[seg.length-1], url=site(path), reader='view.html?f='+encodeURIComponent(path);
  document.querySelector('#pdfName').textContent=name.replace(/\.pdf$/i,'');
  document.querySelector('#pdfCode').textContent=(seg[courseAt(seg)]||'').split(' - ')[0].trim();
  const dl=document.querySelector('#pdfDownload');dl.href=url;dl.setAttribute('download',name);
  const tab=document.querySelector('#pdfNewTab');tab.href=url;
  pdfFrame.src='about:blank';
  if(!pdfDialog.open)pdfDialog.showModal();
  // a file uploaded a minute ago is on GitHub before this site redeploys; the reader falls back to GitHub
  let here=false;try{here=(await fetch(url,{method:'HEAD'})).ok}catch(e){}
  if(!here){tab.href=reader;dl.href=`https://cdn.jsdelivr.net/gh/${REPO}@main/${seg.map(encodeURIComponent).join('/')}`}
  pdfFrame.src=here?url+'#view=FitH':reader+'&embed=1';
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a.pdf-chip');
  if(!a||!NATIVE_PDF||innerWidth<760||e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;
  e.preventDefault();openPdf(a.dataset.path);
});
document.querySelector('#closePdf').onclick=()=>pdfDialog.close();
pdfDialog.addEventListener('close',()=>{pdfFrame.src='about:blank'});
const getJSON=async f=>{
  for(const u of [f.url,f.cdn]){try{const r=await get(u);if(r.ok)return await r.json()}catch(e){}}
  return (await fetch(f.raw)).json();
};

// ---- streaks, badges, toast ----
const BADGES=[
  ['seed','First lecture done',s=>s.ticks>=1],
  ['sprout','10 lectures done',s=>s.ticks>=10],
  ['harvest','First whole course done',s=>s.courseDone],
  ['flame3','3 study days in a row',s=>s.streak>=3],
  ['flame7','7 study days in a row',s=>s.streak>=7],
  ['ace','Full marks in a quiz',s=>s.perfect]
];
let studyDays=new Set(load('theciae-days','[]')), earned=new Set(load('theciae-badges','[]'));
const todayStr=()=>new Date().toISOString().slice(0,10);
function streakLen(){
  let n=0,d=new Date();
  if(!studyDays.has(todayStr()))d.setDate(d.getDate()-1); // streak may end yesterday
  while(studyDays.has(d.toISOString().slice(0,10))){n++;d.setDate(d.getDate()-1)}
  return n;
}
function toast(msg){
  const t=document.querySelector('#toast');
  t.textContent=msg;t.hidden=false;t.classList.add('show');
  clearTimeout(t._h);t._h=setTimeout(()=>{t.classList.remove('show');setTimeout(()=>t.hidden=true,300)},3200);
}
function statsNow(){
  const ticks=Object.values(progress).reduce((a,p)=>a+Object.keys(p).length,0);
  const courseDone=courses.some(c=>c.lectures.length&&doneCount(c)===c.lectures.length);
  return {ticks,courseDone,streak:streakLen(),perfect:LS.getItem('theciae-perfect')==='1'};
}
function checkBadges(){
  const s=statsNow();
  BADGES.forEach(([id,label,test])=>{
    if(!earned.has(id)&&test(s)){earned.add(id);LS.setItem('theciae-badges',JSON.stringify([...earned]));toast(label+'. Well done.')}
  });
  renderStreak();
}
function renderStreak(){
  const s=statsNow(), strip=document.querySelector('#streakStrip');
  if(!s.ticks&&!s.streak&&!earned.size){strip.hidden=true;return}
  strip.innerHTML=[s.streak?`<b>${many(s.streak,'study day')} in a row</b>`:'',s.ticks?many(s.ticks,'lecture')+' done':''].filter(Boolean).join(', ');
  if(!strip.innerHTML){strip.hidden=true;return}
  strip.hidden=false;
}
function recordStudy(){
  if(!studyDays.has(todayStr())){studyDays.add(todayStr());LS.setItem('theciae-days',JSON.stringify([...studyDays]))}
  checkBadges();
}

// ---- calculators ----
function bindCalc(ids,fn,outId){
  const els=ids.map(id=>document.querySelector('#'+id)), out=document.querySelector('#'+outId);
  const run=()=>{const v=els.map(e=>parseFloat(e.value)), k=els.findIndex((e,i)=>!isFinite(v[i])||v[i]<0||(e.min>0&&!v[i])||(e.max&&v[i]>+e.max));out.innerHTML=k<0?fn(...v):`Check “${esc(els[k].closest('label').firstChild.textContent.trim())}”.`};
  els.forEach(e=>e.addEventListener('input',run));run();
}
bindCalc(['dripEto','dripKc','dripSp','dripSr'],(eto,kc,sp,sr)=>{
  const l=eto*kc*sp*sr;
  return `≈ <strong>${l.toFixed(1)} litres</strong> per plant per day`;
},'dripOut');
bindCalc(['pumpQ','pumpH','pumpEff'],(q,h,eff)=>{
  const kw=(9.81*(q/1000)*h)/(eff/100);
  return `≈ <strong>${kw.toFixed(2)} kW</strong> (${(kw*1.341).toFixed(2)} hp) shaft power`;
},'pumpOut');
bindCalc(['seedPop','seedTgw','seedGerm','seedPur'],(pop,tgw,g,p)=>{
  const kg=(pop/((g/100)*(p/100)))*tgw/1e6;
  return `≈ <strong>${kg.toFixed(1)} kg/ha</strong> seed required`;
},'seedOut');

// ---- upload dialog (commits to GitHub via /api/upload) ----
const dialog=document.querySelector('#uploadDialog');document.querySelector('#closeUpload').onclick=()=>dialog.close();document.querySelector('#cancelUpload').onclick=()=>dialog.close();
// Owner-only quiet access: visiting #upload (or #admin) opens the upload box. Still password-protected server-side, so the link is safe to leave discoverable.
const openUploadByHash=()=>{if(/^#(upload|admin)$/.test(location.hash)&&!dialog.open){SS.setItem('theciae-admin','1');dialog.showModal();}};window.addEventListener('hashchange',openUploadByHash);openUploadByHash();
// mobile hamburger menu
(function(){const hdr=document.querySelector('.site-header'),tog=document.querySelector('#navToggle');
  if(!tog)return;
  const shut=()=>{hdr.classList.remove('nav-open');tog.setAttribute('aria-expanded',false)};
  tog.onclick=e=>{e.stopPropagation();const open=hdr.classList.toggle('nav-open');tog.setAttribute('aria-expanded',open);if(open)document.querySelector('#siteNav a').focus()};
  document.querySelector('#siteNav').addEventListener('click',e=>{if(e.target.closest('a'))shut()});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))shut()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&hdr.classList.contains('nav-open')){shut();tog.focus()}});
})();
let courseDirs=[],lectureDirs=[];
function populateUploadPickers(dirs){
  // course folders start with a course code, e.g. "courses/Semester 1/SWCE1.4 - ..."
  courseDirs=dirs.filter(d=>/^[A-Z]{2,4}[-0-9]/.test(d.split('/').pop()));
  lectureDirs=dirs.filter(d=>/^\d\d /.test(d.split('/').pop()));
  const sel=document.querySelector('#upCourse');if(!sel)return;
  const groups={};
  courseDirs.forEach(d=>{const seg=d.split('/');const g=seg.slice(1,-1).join(' / ');(groups[g]=groups[g]||[]).push(d)});
  sel.innerHTML='<option value="">Select a course…</option>'+Object.keys(groups).map(g=>`<optgroup label="${esc(g)}">${groups[g].map(d=>`<option value="${esc(d)}">${esc(d.split('/').pop())}</option>`).join('')}</optgroup>`).join('');
}
document.querySelector('#upCourse').addEventListener('change',e=>{
  const course=e.target.value, lec=document.querySelector('#upLecture');
  const kids=lectureDirs.filter(d=>d.startsWith(course+'/')&&d.split('/').length===course.split('/').length+1).sort();
  lec.innerHTML='<option value="">— course level (no specific lecture) —</option>'+kids.map(d=>`<option value="${esc(d)}">${esc(d.split('/').pop())}</option>`).join('');
});
// multi-file batch upload with drag & drop and a session-remembered password
const upFile=document.querySelector('#upFile'), dropZone=document.querySelector('#dropZone'), pwInput=document.querySelector('#uploadForm [name=password]');
let uploadedSomething=false;
pwInput.value=SS.getItem('theciae-pw')||'';
['dragover','dragenter'].forEach(ev=>dropZone.addEventListener(ev,e=>{e.preventDefault();dropZone.classList.add('drag')}));
['dragleave','drop'].forEach(ev=>dropZone.addEventListener(ev,e=>{e.preventDefault();dropZone.classList.remove('drag')}));
dropZone.addEventListener('drop',e=>{if(e.dataTransfer.files.length){upFile.files=e.dataTransfer.files;upFile.dispatchEvent(new Event('change'))}});
upFile.addEventListener('change',()=>{
  document.querySelector('#uploadList').innerHTML=[...upFile.files].map(f=>`<div class="up-item" data-f="${esc(f.name)}"><span>${esc(f.name)}</span><b>${f.size>3*1024*1024?'⚠ over 3 MB':'ready'}</b></div>`).join('');
});
const closeUploadDialog=()=>{dialog.close();if(uploadedSomething){uploadedSomething=false;location.reload()}};
document.querySelector('#closeUpload').onclick=closeUploadDialog;
document.querySelector('#cancelUpload').onclick=closeUploadDialog;
document.querySelector('#uploadForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=new FormData(e.target), files=[...upFile.files], status=document.querySelector('#uploadStatus'), btn=document.querySelector('#uploadSubmit');
  if(!f.get('course')){status.textContent='Please select a course.';return}
  if(!files.length){status.textContent='Please choose at least one file.';return}
  const dir=f.get('lecture')||f.get('course'), pw=f.get('password');
  btn.disabled=true;status.textContent='';
  let ok=0;
  for(const file of files){
    const row=document.querySelector(`.up-item[data-f="${CSS.escape(file.name)}"] b`);
    if(file.size>3*1024*1024){if(row)row.textContent='⚠ skipped (over 3 MB)';continue}
    if(row)row.textContent='uploading…';
    btn.textContent=`Uploading ${ok+1} / ${files.length}…`;
    const safeName=file.name.replace(/[<>:"/\\|?*]/g,' ').replace(/\s+/g,' ').trim();
    try{
      const b64=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result.split(',')[1]);rd.onerror=rej;rd.readAsDataURL(file)});
      const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw,path:`${dir}/${safeName}`,content:b64})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||('failed ('+r.status+')'));
      ok++;uploadedSomething=true;
      if(row)row.textContent='✓ uploaded';
      SS.setItem('theciae-pw',pw);
    }catch(err){
      if(row)row.textContent='✗ '+err.message;
      if(/password/i.test(err.message)){status.textContent='⚠ '+err.message;SS.removeItem('theciae-pw');break}
    }
  }
  if(uploadedSomething){SS.removeItem(FILES_KEY);SS.setItem('theciae-direct','1')}
  btn.disabled=false;btn.textContent='Upload to site';
  if(ok===files.length&&ok>0){status.textContent='';toast(`${ok} file${ok>1?'s':''} uploaded ✓ — same course selected for more`);upFile.value='';document.querySelector('#uploadList').innerHTML=''}
  else if(ok>0)status.textContent=`Uploaded ${ok} of ${files.length} — see the list above.`;
});

// ---- quizzes ----
const QUIZ_TITLES={irrigation:'Irrigation basics',soil:'Soil basics',machinery:'Farm machinery',energy:'Renewable energy',food:'Food processing',surveying:'Surveying'};
const quizzes={
irrigation:[['Which method supplies water drop by drop near the roots?',['Flood irrigation','Drip irrigation','Furrow irrigation','Sprinkler irrigation'],1],['What is the main purpose of irrigation?',['Increase soil salinity','Meet crop water needs','Reduce sunlight','Replace fertilizer'],1],['Which device measures water flow in a channel?',['Weir','Thermometer','Barometer','Hygrometer'],0],['Water applied beyond the root zone is called?',['Runoff','Deep percolation','Evaporation','Infiltration'],1],['Which is a micro-irrigation method?',['Basin irrigation','Border irrigation','Drip irrigation','Wild flooding'],2]],
soil:[['The uppermost layer of soil is called?',['Bedrock','Subsoil','Topsoil','Parent material'],2],['Soil texture depends mainly on?',['Colour','Particle size','Temperature','Organic label'],1],['Which soil holds the most water?',['Sand','Clay','Gravel','Silt'],1],['Soil pH below 7 is?',['Alkaline','Neutral','Acidic','Saline'],2],['A good soil structure improves?',['Root growth','Only colour','Wind speed','Temperature'],0]],
machinery:[['Which is a primary tillage implement?',['Harrow','Mouldboard plough','Roller','Leveller'],1],['PTO on a tractor stands for?',['Power Take-Off','Pull Tractor Operation','Pressure Take-Off','Power Torque Output'],0],['A seed drill is used for?',['Harvesting crops','Sowing seeds in rows','Spraying pesticide','Threshing grain'],1],['Drawbar pull of a tractor is measured with a?',['Tachometer','Speedometer','Dynamometer','Hygrometer'],2],['A combine harvester performs?',['Only cutting','Only threshing','Tillage and sowing','Reaping, threshing and winnowing'],3]],
energy:[['The main combustible gas in biogas is?',['Carbon dioxide','Methane','Nitrogen','Oxygen'],1],['Photovoltaic cells convert sunlight directly into?',['Heat','Electricity','Steam','Biogas'],1],['Which of these is NOT a renewable source?',['Solar','Wind','Coal','Biomass'],2],['A wind turbine converts wind energy into?',['Chemical energy','Mechanical/electrical energy','Nuclear energy','Sound energy'],1],['Optimum temperature range for biogas production is about?',['0–5°C','30–40°C','70–80°C','95–100°C'],1]],
food:[['Pasteurization of milk is done to?',['Freeze it','Destroy harmful microbes','Add flavour','Increase moisture'],1],['Which dryer suits liquid foods like milk?',['Tray dryer','Sun drying','Spray dryer','Bin dryer'],2],['Cold storage preserves produce mainly by?',['Adding preservatives','Slowing spoilage processes','Removing all water','Sterilizing it'],1],['Parboiling is a treatment associated with?',['Wheat','Rice','Cotton','Sugarcane'],1],['Winnowing separates grain from?',['Stones','Chaff','Water','Oil'],1]],
surveying:[['Which instrument measures horizontal and vertical angles?',['Chain','Theodolite','Level staff','Planimeter'],1],['Contour lines join points of equal?',['Temperature','Rainfall','Elevation','Slope'],2],['Levelling is used to determine?',['Soil type','Differences in elevation','Wind speed','Area colour'],1],['GPS stands for?',['General Plot Survey','Global Positioning System','Ground Plane Station','Geographic Point Scale'],1],['A planimeter measures?',['Angles','Volume','Area on a map','Temperature'],2]]};
let quiz='irrigation',order=[],pos=0,score=0,wrong=[],selected=null,checked=false,summary=false;
const answerBox=document.querySelector('#answers'),nextBtn=document.querySelector('#nextQuestion');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// ten questions at a time; a second try takes another ten
function startQuiz(bank,indices){quiz=bank;order=shuffle(indices||quizzes[bank].map((_,i)=>i)).slice(0,indices?undefined:10);pos=0;score=0;wrong=[];summary=false;showQuestion()}
function showQuestion(){
  const q=quizzes[quiz][order[pos]];selected=null;checked=false;
  document.querySelector('#quizLabel').textContent=QUIZ_TITLES[quiz];
  document.querySelector('#questionNumber').textContent=`${pos+1} / ${order.length}`;
  document.querySelector('#questionText').textContent=q[0];
  document.querySelector('#progressBar').style.width=`${(pos+1)/order.length*100}%`;
  document.querySelector('#quizFeedback').textContent='';
  nextBtn.textContent='Check answer';nextBtn.disabled=true;
  answerBox.innerHTML=q[1].map((a,i)=>`<button type="button" class="answer" data-index="${i}" aria-pressed="false">${String.fromCharCode(65+i)}. ${esc(a)}</button>`).join('');
  answerBox.querySelectorAll('.answer').forEach(b=>b.onclick=()=>{if(checked)return;answerBox.querySelectorAll('.answer').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',x===b)});selected=+b.dataset.index;nextBtn.disabled=false});
}
function showSummary(){
  summary=true;
  const total=order.length;
  document.querySelector('#questionNumber').textContent='Done';
  document.querySelector('#progressBar').style.width='100%';
  document.querySelector('#questionText').textContent=`You scored ${score} / ${total}`;
  document.querySelector('#quizFeedback').textContent=score===total?'All correct.':'Go over the ones you missed, then try them again.';
  if(score===total)LS.setItem('theciae-perfect','1');
  recordStudy();
  answerBox.innerHTML=wrong.length?`<button type="button" class="answer" id="retryWrong">Try the ${wrong.length} you missed again</button>`:'';
  const rw=document.querySelector('#retryWrong');if(rw)rw.onclick=()=>startQuiz(quiz,wrong);
  nextBtn.textContent=quizzes[quiz].length>10?'Ten more questions':'Start again';nextBtn.disabled=false;
}
nextBtn.onclick=()=>{
  if(summary){startQuiz(quiz);return}
  const q=quizzes[quiz][order[pos]];
  if(!checked){
    checked=true;
    answerBox.querySelectorAll('.answer').forEach(b=>{const i=+b.dataset.index;if(i===q[2])b.classList.add('correct');if(i===selected&&i!==q[2])b.classList.add('wrong')});
    if(selected===q[2])score++;else wrong.push(order[pos]);
    document.querySelector('#quizFeedback').textContent=selected===q[2]?'Correct.':`Not quite. The answer is ${q[1][q[2]]}.`;
    nextBtn.textContent=pos===order.length-1?'See my score':'Next question';
  }else{
    pos++;
    if(pos>=order.length)showSummary();else showQuestion();
  }
};
document.querySelectorAll('.quiz-option').forEach(b=>b.onclick=()=>{mark(document.querySelector('.quiz-list'),b);startQuiz(b.dataset.quiz)});
startQuiz('irrigation');
document.querySelector('#year').textContent=new Date().getFullYear();
// header Search, and #search from other pages: go to the search box of the directory
const toSearch=()=>{document.querySelector('.dir-bar').scrollIntoView({block:'start'});document.querySelector('#searchInput').focus({preventScroll:true})};
document.querySelector('#headerSearch').addEventListener('click',e=>{e.preventDefault();toSearch()});
if(location.hash==='#search')toSearch();
