import { defaults, options, settings, accents, project, updateFrame } from './project.mjs';
import { exportKit, json } from './export.mjs';
import { save } from './archive.mjs';

const byId = id=>document.getElementById(id);
const form = byId('options'), frame = byId('preview'), page = byId('page');
const titles = {layout:'Navigation',mode:'Color mode',accent:'Accent color',corners:'Corners',width:'Content width',density:'Spacing'};
const glyphs = {dark:'moon-stars',light:'sun',system:'display',boxed:'layout-three-columns',fluid:'arrows-expand-vertical'};
const key = 'nalika.workspaces.v13.builder';
const capitalize = s=>s[0].toUpperCase()+s.slice(1);
let timer, config=defaults;
function notify(msg) {
  clearTimeout(timer);
  byId('notice').textContent=msg;
  timer=setTimeout(()=>byId('notice').textContent='',3500);
}
try {
  const saved = localStorage.getItem(key);
  if (saved) config=settings(JSON.parse(saved));
} catch { /* Start with defaults if the draft isn't available. */ }
function choice(k,v) {
  let label=capitalize(v);
  if (k==='layout') label='<span aria-hidden="true"><b></b><b></b><b></b><b></b></span>'+label;
  if (k==='accent') label=`<b style="--swatch:${accents[v][0]}"><i class="bi bi-check-lg" aria-hidden="true"></i></b>`;
  if (glyphs[v]) label=`<i class="bi bi-${glyphs[v]}" aria-hidden="true"></i>`+label;
  return `<label title="${capitalize(v)}"><input type="radio" name="${k}" value="${v}" aria-label="${capitalize(v)}">${label}</label>`;
}
form.innerHTML=Object.entries(options).map(([k,choices])=>`<fieldset>
  <legend>${titles[k]}${k==='accent'?'<span id="color"></span>':''}</legend>
  <div class="choices ${k}">${choices.map(v=>choice(k,v)).join('')}</div>
</fieldset>`).join('');
function apply(value,persist=true) {
  config=settings(value);
  for (const [key,val] of Object.entries(config)) form.elements[key].value=val;
  byId('color').textContent=config.accent;
  updateFrame(frame,config);
  if(persist) {
    try { localStorage.setItem(key,json(config)); }
    catch { notify('Browser storage is unavailable. Save JSON to keep this draft.'); }
  }
}
function preview() {
  frame.srcdoc=project(page.value,config,true);
}
frame.addEventListener('load',()=>{
  updateFrame(frame,config);
  frame.contentDocument.addEventListener('click',e=>{
    const link=e.target.closest('a[data-route]');
    if (!link) return;
    e.preventDefault();
    page.value=link.dataset.route;
    preview();
  });
  frame.contentDocument.addEventListener('pointerdown',()=>edit(false));
  frame.contentDocument.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !frame.contentDocument.querySelector('dialog[open], [aria-expanded=true]') && document.body.classList.contains('expanded')) toggleExpand();
  },true);
});
page.onchange=preview;
form.onchange=()=>apply(Object.fromEntries(new FormData(form)));
byId('reset').onclick=()=>{apply(defaults);notify('Default project settings restored.');};
byId('save').onclick=()=>save(new Blob([json(config)],{type:'application/json'}),'settings.json');
byId('import').onclick=()=>byId('file').click();
byId('file').onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  try {
    if (file.size>8192) throw Error();
    apply(JSON.parse(await file.text()));
    notify('Project settings imported.');
  } catch { notify('Choose a valid settings.json from a Nalika layout export.'); }
  finally {e.target.value='';}
};
byId('download').onclick=async e=>{
  const button=e.currentTarget;
  button.disabled=true;
  try { await exportKit(config);notify('Export ready. Open index.html in the extracted folder.'); }
  catch(err) {notify(err.message);}
  finally {button.disabled=false;}
};
document.querySelectorAll('[data-size].tool').forEach(button=>{
  button.onclick=()=>{
    document.querySelectorAll('[data-size].tool').forEach(node=>node.setAttribute('aria-pressed',String(node===button)));
    frame.dataset.size=button.dataset.size;
  };
});
new ResizeObserver(()=>byId('dimensions').textContent=frame.clientWidth+' px').observe(frame);
const toggle=byId('customize'), expand=byId('expand');
function edit(open) {
  document.body.classList.toggle('editing',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.lastChild.textContent=open?'Done':'Customize';
  toggle.firstElementChild.className='bi '+(open?'bi-check-lg':'bi-sliders');
  if(open) form.querySelector(':checked').focus();
}
toggle.onclick=()=>edit(!document.body.classList.contains('editing'));
matchMedia('(max-width:900px)').onchange=()=>edit(false);
document.addEventListener('pointerdown',e=>{
  byId('notice').textContent='';
  if (!e.target.closest('#controls,#customize')) edit(false);
});
function toggleExpand() {
  edit(false);
  const active=document.body.classList.toggle('expanded');
  byId('controls').inert=document.querySelector('.studio-bar').inert=active;
  expand.setAttribute('aria-pressed',String(active));
  expand.title=active?'Exit expanded preview':'Expand preview';
  expand.setAttribute('aria-label',expand.title);
  expand.firstElementChild.className='bi bi-'+(active?'fullscreen-exit':'arrows-fullscreen');
  expand.focus();
}
expand.onclick=toggleExpand;
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape') return;
  if(document.body.classList.contains('editing')) {edit(false);toggle.focus();}
  else if(document.body.classList.contains('expanded')) toggleExpand();
});
apply(config,false);
preview();
