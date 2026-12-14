import { recipes, defaults, project, updateFrame } from './project.mjs';
import { exportKit } from './export.mjs';

const names = {filter:'funnel',table:'table',dialog:'window',range:'calendar-range',chart:'graph-up-arrow'};
const icon = name => `<i class="bi bi-${name}" aria-hidden="true"></i>`;
const tabs = Object.entries(recipes).map(([k,[name]])=>
  `<button type="button" class="w-btn" data-recipe="${k}">${icon(names[k])}${name}</button>`).join('');
const markup = `<section class="w-panel recipe-board" aria-label="Standalone components">
  <div class="recipe-tabs" role="group" aria-label="Choose a component">${tabs}</div>
  <div class="recipe-intro"><div><h2></h2><p></p></div>
    <div class="w-tools">
      <select aria-label="Example state">
        <option value="">Default</option><option value="loading">Loading</option>
        <option value="empty">Empty</option><option value="error">Error</option>
      </select>
      <button class="w-btn" type="button" data-code aria-expanded="false" aria-controls="recipe-code">${icon('code-slash')} View code</button>
    </div>
  </div>
  <div id="recipe-code" hidden>
    <p>Paste this block into the main element of <code>starter.html</code>. It includes the sample data. Use the bundled Bootstrap CSS, <code>kit.css</code>, <code>theme.css</code> and <code>kit.js</code>.</p>
    <textarea readonly aria-label="Component HTML" rows="9" spellcheck="false"></textarea>
    <div class="w-tools"><button type="button" class="w-btn" data-copy>${icon('clipboard')} Copy HTML</button>
      <button type="button" class="w-btn w-primary" data-download>${icon('download')} Export starter</button>
      <span role="status"></span>
    </div>
  </div>
  <iframe title="Interactive component example"></iframe>
  <p class="recipe-help"></p>
</section>`;
function mount() {
  const box=document.querySelector('#recipe-gallery');
  if(!box || box.hasChildNodes()) return;
  box.innerHTML=markup;
  const get=selector=>box.querySelector(selector);
  const frame=get('iframe'), state=get('select'), source=get('#recipe-code'), area=get('textarea');
  const notice=get('[role=status]'),toggle=get('[data-code]');
  let current='filter';
  const config=()=>({...defaults,mode:document.documentElement.dataset.bsTheme});
  function displayCode(){
    const html=recipes[current][3];
    area.value=state.value ? html.replace('data-kit>',`data-kit data-view="${state.value}">`) : html;
  }
  function display(key) {
    current=key;
    state.value='';
    state.hidden = !['filter','table'].includes(key);
    notice.textContent='';
    for(const button of box.querySelectorAll('[data-recipe]'))
      button.setAttribute('aria-pressed',String(button.dataset.recipe===key));
    const [name,desc,keys,html]=recipes[key];
    get('h2').textContent=name;
    get('.recipe-intro p').textContent=desc;
    get('.recipe-help').textContent=keys;
    displayCode();
    frame.srcdoc=project('index',config(),true,html);
  }
  let observer;
  frame.onload=()=>{
    observer?.disconnect();
    const card=frame.contentDocument.querySelector('[data-kit]');
    if (!card) return;
    observer=new ResizeObserver(()=>{
      if (!frame.isConnected) {observer.disconnect();return;}
      frame.style.height=Math.max(current==='dialog'?310:175,Math.ceil(card.getBoundingClientRect().height)+26)+'px';
    });
    observer.observe(card);
    card.querySelector('[data-retry]')?.addEventListener('click',()=>{state.value='';displayCode();});
    updateFrame(frame,config());
    applyState();
  };
  function applyState(){
    const block=frame.contentDocument.querySelector('[data-kit]');
    if (!block) return;
    block.dataset.view=state.value;
    block.dispatchEvent(new Event('kit:refresh'));
    displayCode();
  }
  state.onchange=applyState;
  for(const button of box.querySelectorAll('[data-recipe]')) button.onclick=()=>display(button.dataset.recipe);
  toggle.onclick=()=>{
    source.hidden=!source.hidden;
    toggle.setAttribute('aria-expanded',String(!source.hidden));
    toggle.innerHTML=icon('code-slash')+(source.hidden?' View code':' Hide code');
  };
  get('[data-copy]').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(area.value);
      notice.textContent='Copied HTML';
    } catch {area.select();notice.textContent='Use your copy shortcut to copy the selection.';}
  };
  get('[data-download]').onclick=async e=>{
    const button=e.currentTarget;
    button.disabled=true;
    try{await exportKit(config());notice.textContent='Starter exported.';}
    catch(err){notice.textContent=err.message;}
    finally{button.disabled=false;}
  };
  display('filter');
}
document.addEventListener('workspace-change',mount);
document.addEventListener('nalika:theme',()=>{
  const frame=document.querySelector('#recipe-gallery iframe');
  if(frame) updateFrame(frame,{...defaults,mode:document.documentElement.dataset.bsTheme});
});
mount();
