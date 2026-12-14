/* Nalika starter. Native controls, no application imports. */
(() => {
  'use strict';
  const initialized = new WeakSet();
  const day = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');

  function setupRange(form) {
    const {from, to} = form.elements;
    const end = new Date(), start = new Date();
    start.setDate(end.getDate()-6);
    from.defaultValue = day(start);
    to.defaultValue = day(end);
    function apply() {
      const days = (to.valueAsNumber - from.valueAsNumber)/86400000 + 1;
      to.setCustomValidity(days < 1 ? 'End date must be on or after the start date.' : '');
      if (!form.reportValidity()) return;
      form.querySelector('[role=status]').textContent = days+' day'+(days===1?'':'s')+' · '+from.value+' – '+to.value;
      form.dispatchEvent(new CustomEvent('kit:range', {bubbles:true,detail:{from:from.value,to:to.value,days}}));
    }
    form.oninput = () => to.setCustomValidity('');
    form.onsubmit = e => { e.preventDefault(); apply(); };
    form.onreset = () => setTimeout(apply,0);
    apply();
  }

  function setupTable(block) {
    const table = block.querySelector('table');
    const body = table.tBodies[0], filters = block.querySelector('.kit-filters');
    const rows = [...body.rows], feedback = block.querySelector('[role=status]');
    const dialog = block.querySelector('dialog'), retry = block.querySelector('[data-retry]');
    function render(message = '') {
      const q = filters?.elements.query.value.trim().toLowerCase() || '';
      const state = filters?.elements.status.value || 'All statuses';
      const view = block.dataset.view;
      let count = 0;
      for (const row of rows) {
        const matches = [...row.cells].some((cell,i) => {
          const value = i===1 ? cell.querySelector('.kit-person').lastChild.textContent : cell.textContent;
          return value.toLowerCase().includes(q);
        });
        row.hidden = !matches || (state !== 'All statuses' && row.cells[3].textContent !== state);
        if (!row.hidden) count++;
      }
      const notices = {loading:'Loading orders…',error:'Unable to load orders.',empty:'No orders yet.'};
      retry.hidden = view !== 'error';
      table.parentElement.hidden = !!notices[view];
      feedback.textContent = notices[view] || message + (count ? count+' order'+(count===1?'':'s') : 'No matches. Clear filters to see all orders.');
    }
    block.addEventListener('kit:refresh',()=>render());
    retry.onclick = () => { delete block.dataset.view; render(); retry.closest('[data-kit]').querySelector('input,th button')?.focus(); };
    if (filters) {
      filters.oninput = () => render();
      filters.onsubmit = e => {e.preventDefault();render();};
      filters.onreset = () => setTimeout(()=>render(),0);
    }
    let orderBy = -1, direction = 1;
    const headers = [...table.tHead.rows[0].cells].slice(0,5);
    function sort() {
      if (orderBy < 0) return;
      function key(row) {
        const cell = row.cells[orderBy];
        if (orderBy===1) return cell.querySelector('.kit-person').lastChild.textContent;
        return cell.textContent.replace(/[$,#]/g,'');
      }
      rows.sort((a,b)=>direction*key(a).localeCompare(key(b),'en',{numeric:true}));
      body.append(...rows);
    }
    headers.forEach((head,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = head.textContent;
      head.replaceChildren(button);
      button.onclick = () => {
        direction = orderBy===i ? -direction : 1;
        orderBy = i;
        headers.forEach(el=>el.removeAttribute('aria-sort'));
        head.setAttribute('aria-sort',direction===1?'ascending':'descending');
        sort();
      };
    });
    let target;
    if (dialog) {
      const form = dialog.querySelector('form');
      body.addEventListener('click',e=>{
        const button = e.target.closest('[data-edit]');
        if (!button) return;
        target = button.closest('tr');
        dialog.querySelector('[data-number]').textContent = target.cells[0].textContent;
        form.elements.status.value = target.cells[3].textContent;
        dialog.showModal();
      });
      dialog.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>dialog.close());
      dialog.onclose = () => {
        if (target.hidden) filters?.elements.query.focus();
        else target.querySelector('[data-edit]').focus();
      };
      form.onsubmit = e => {
        e.preventDefault();
        const badge = target.querySelector('[data-state]');
        badge.textContent = badge.dataset.state = form.elements.status.value;
        sort();
        render('Updated '+target.cells[0].textContent+'. ');
        dialog.close();
      };
    }
    render();
  }

  function setupChart(chart) {
    const rows = [...chart.querySelectorAll('tbody tr')].map(tr=>[tr.cells[0].textContent, +tr.cells[1].textContent]);
    const toggle = chart.querySelector('[data-chart-toggle]'), plot = chart.querySelector('.kit-plot');
    const scroll = chart.querySelector('.kit-scroll');
    if (!rows.length || rows.some(([,n])=>!Number.isFinite(n)||n<0)) return;
    const highest = Math.max(20,Math.ceil(Math.max(...rows.map(r=>r[1]))/20)*20);
    const points = rows.map(([,n],i)=>[i*600/Math.max(1,rows.length-1),168-164*n/highest]);
    const path = points.map(([x,y],i) => {
      if (!i) return 'M'+x+','+y;
      const [a,b] = points[i-1], mid = (x+a)/2;
      return 'C'+[mid,b,mid,y,x,y].join(' ');
    }).join(' ');
    plot.innerHTML = '<div class="kit-scale"></div><div class="kit-graph"><svg viewBox="0 0 600 168" preserveAspectRatio="none" aria-hidden="true"><path class="kit-fill" d="'+path+' L600,168H0Z"/><path class="kit-stroke" vector-effect="non-scaling-stroke" d="'+path+'"/></svg></div><div class="kit-axis"></div>';
    const el = (parent, text) => {
      const label = document.createElement('span');
      label.textContent = text;
      plot.querySelector(parent).append(label);
      return label;
    };
    for(let i=4;i>=0;i--) el('.kit-scale',highest*i/4+'k');
    rows.forEach(([month,value],i)=>{
      const dot=el('.kit-graph','');
      dot.style.left=points[i][0]/6+'%';
      dot.style.top=points[i][1]/1.68+'%';
      dot.title=month+' · $'+value+'k';
      el('.kit-axis',month);
    });
    plot.setAttribute('role','img');
    plot.setAttribute('aria-label',rows.map(([m,v])=>m+' $'+v+'k').join(', '));
    toggle.hidden=false;
    const original=toggle.innerHTML;
    toggle.onclick=()=>{
      plot.hidden=!plot.hidden;
      scroll.hidden=!plot.hidden;
      if (plot.hidden) toggle.textContent='Show chart';
      else toggle.innerHTML=original;
    };
    toggle.click();
  }

  function mount(root=document) {
    for(const block of root.querySelectorAll('[data-kit]')) {
      if (initialized.has(block)) continue;
      initialized.add(block);
      if (block.querySelector('.kit-results')) setupTable(block);
      block.querySelectorAll('.kit-chart').forEach(setupChart);
      block.querySelectorAll('.kit-range').forEach(setupRange);
      if (block.matches('.kit-profile')) {
        const status = block.querySelector('[role=status]');
        block.onsubmit = e => {
          e.preventDefault();
          for(const input of block.querySelectorAll('input[required]')) {
            if (!input.value.trim()) {input.value='';input.reportValidity();return;}
          }
          status.textContent = 'Changes saved for this preview.';
        };
        block.oninput = block.onreset = () => {status.textContent='';};
      }
    }
  }
  window.NalikaKit={mount};
  mount();
  const nav = document.querySelector('.kit-nav');
  if (nav) {
    const button = nav.querySelector('button');
    const opened = () => button.getAttribute('aria-expanded')==='true';
    const close = () => button.setAttribute('aria-expanded','false');
    button.onclick=()=>button.setAttribute('aria-expanded',String(!opened()));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened()){close();button.focus();}});
    for(const type of ['click','focusin']) document.addEventListener(type,e=>{if(!nav.contains(e.target))close();});
    matchMedia('(min-width: 760px)').addEventListener('change',close);
  }
  const csv = document.querySelector('[data-export]');
  if(csv) csv.onclick=()=>{
    const rows = [...document.querySelectorAll('.kit-chart tbody tr')].map(tr=>tr.cells[0].textContent+','+Number(tr.cells[1].textContent)*1000);
    const url = URL.createObjectURL(new Blob(['Month,Revenue (USD)\r\n'+rows.join('\r\n')],{type:'text/csv'}));
    const a=document.createElement('a');
    a.href=url;
    a.download='monthly-revenue.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
})();
