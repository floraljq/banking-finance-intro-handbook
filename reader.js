'use strict';
const {pages,parts,terms,short,routes}=window.book;
const $=(s,e=document)=>e.querySelector(s),all=(s,e=document)=>[...e.querySelectorAll(s)],md=markdownit({html:false}),esc=md.utils.escapeHtml;
const main=$('main'),modal=$('dialog'),panel=$('#panel'),chapters=pages.filter(p=>p.topics);
const by=id=>pages.find(p=>p.id===id),title=p=>p.id==='home'?'导读':p.title.replace(/[★☆]+/g,'').trim().replace(/^第(\d+)章\s*/,'$1　');
const labels=['','专题拓展','建立认知','熟悉理解','重点掌握','核心必会'];
const gold=n=>'<span class="stars" aria-label="'+n+'星">'+'★'.repeat(n)+'☆'.repeat(5-n)+'</span>';
const score=p=>p.title.match(/★+/)?.[0].length||0;
const key='bank-handbook.full.v1',defaults=()=>({marks:[],done:[],recent:[],learned:[],size:0,spacing:1.75,edition:3});
let state=defaults(),page,heads=[],level=0,mastery='',timer,view=0,active='',bookmode='收藏',category='全部',expanded=new Set(),lastTerm='';
const link=(id,text,cls='')=>'<button class="link '+cls+'" data-go="'+esc(id)+'">'+esc(text)+'</button>';
function show(name,html,wide=false){
 modal.classList.toggle('wide',wide);$('.top strong').textContent=name;panel.innerHTML=html;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{if(!window.warned){window.warned=true;alert('浏览器不允许保存，离开前请导出记录。')}}}
function nameOf(id){
 if(typeof id!=='string'||!/^\w+(\/\w+)?$/.test(id))return '';
 const [k,i]=id.split('/');if(k==='terms'&&/^t\d+$/.test(i))return terms[+i.slice(1)]?.term||'';
 const p=by(k);if(id==='terms')return '术语速查';if(!p)return '';if(!i||i==='0')return title(p);
 if(p.units?.includes(i))return title(p)+' · '+p.topics[p.units.indexOf(i)];
 const h=p.body.split('\n').filter(l=>/^#{2,4} /.test(l))[+i];
 return !p.units&&h?title(p)+' · '+h.replace(/^#+ /,''):''
}
function migrate(id){
 if(typeof id!=='string')return '';
 if(/^gl\d+\/t\d+$/.test(id))return 'terms/'+id.split('/')[1];
 if(/^gl\d+$/.test(id))return 'terms';
 return id
}
function syncProgress(v){
 const known=new Set(v.learned);
 v.done=chapters.filter(p=>p.units.every(i=>known.has(p.id+'/'+i))).map(p=>p.id);
}
function loadData(v){
 if(!v||!Array.isArray(v.done)||!Array.isArray(v.marks))throw Error();
 const a=defaults();
 for(const k of ['marks','done','recent','learned'])a[k]=[...new Set((Array.isArray(v[k])?v[k]:[]).map(migrate).filter(id=>nameOf(id)||id==='terms'))];
 a.done=a.done.filter(x=>by(x)?.units);a.learned=a.learned.filter(x=>by(x.split('/')[0])?.units?.includes(x.split('/')[1]));
 if(v.edition!==3){
  const oldCount={ch01:5,ch04:4,ch05:7,ch07:5,ch10:6,ch19:8,ch21:5,ch23:3,ch24:2,ch29:3};
  a.learned=a.done.flatMap(x=>by(x).units.filter(i=>+i<=(oldCount[x]??Infinity)).map(i=>x+'/'+i));
 }
 syncProgress(a);
 if([0,16,18,20,22,24].includes(v.size))a.size=v.size;
 if([1.6,1.75,1.9,2.2].includes(v.spacing))a.spacing=v.spacing;
 a.sans=+!!v.sans;a.focus=!!v.focus;
 a.last=by(v.last)?.id;a.y=Number.isFinite(v.y)?v.y:0;
 if(typeof v.pos?.id==='string'&&/^\w+$/.test(v.pos.id)&&Number.isFinite(v.pos.r))a.pos={id:v.pos.id,r:Math.min(1,Math.max(0,v.pos.r))};
 a.anchor=/^\w+$/.test(v.anchor||'')?v.anchor:'';return a
}
try{state=loadData(JSON.parse(localStorage.getItem(key)))}catch{}
const toggle=(k,id)=>{state[k]=state[k].includes(id)?state[k].filter(v=>v!==id):state[k].concat(id);save()};
function directory(){
 const done=state.done.length,match=n=>!level||(level===6?n>=4:n===level);
 let s='<h2>全书目录</h2><div class="progress"><span>学习进度</span><b>'+done+' / '+chapters.length+'</b></div><progress max="'+chapters.length+'" value="'+done+'"></progress>';
 s+='<div class="filters"><select class="filter" aria-label="学习优先级">'+[0,6,5,4,3,2,1].map(i=>'<option value="'+i+'" '+(level===i?'selected':'')+'>'+(!i?'全部星级':i===6?'四星及以上':i+' 星 · '+labels[i])+'</option>').join('')+'</select><select class="status" aria-label="掌握状态">'+['','已掌握','未掌握'].map(x=>'<option '+(x===mastery?'selected':'')+' value="'+x+'">'+(x||'全部状态')+'</option>').join('')+'</select></div>';
 s+='<div class="tools"><button data-expand="1">全部展开</button><button data-expand="0">全部收起</button></div>';
 if(level||mastery){
 let topics=chapters.flatMap(p=>p.units.map((i,j)=>{let id=p.id+'/'+i,t=p.topics[j];return match(p.priority[t])&&(!mastery||state.learned.includes(id)===(mastery==='已掌握'))?link(id,(state.learned.includes(id)?'✓ ':'')+(p.id==='chccb'?'建行':p.id.slice(2))+' · '+t):''})).filter(Boolean)
 s+='<details><summary>知识点 · '+topics.length+'</summary>'+topics.join('')+'</details>';
 if(level&&!mastery){let a=terms.map((t,i)=>match(t.priority)?link('terms/t'+i,t.term):'').filter(Boolean);s+='<details><summary>专业术语 · '+a.length+'</summary>'+a.join('')+'</details>'}
 }
 short.forEach((name,i)=>{
 const items=pages.filter(p=>p.part===i&&(!(level||mastery)||p.units&&match(score(p))&&(!mastery||state.done.includes(p.id)===(mastery==='已掌握'))));
 if(items.length)s+='<details data-part="'+i+'" '+(expanded.has(i)?'open':'')+'><summary>'+name+'</summary>'+items.map(p=>link(p.id,(state.done.includes(p.id)?'✓ ':'')+title(p),p===page?'active':'')).join('')+'</details>'
 });
 return s+link('terms','术语速查 · '+terms.length)
}
function tree(){
 const root=$('#tree'),top=root.scrollTop;root.innerHTML=directory();root.scrollTop=top;
 const a=$('.active',root);if(a&&(a.offsetTop<top||a.offsetTop>top+root.clientHeight-60))root.scrollTop=a.offsetTop-160;
}
function pin(id){let on=state.marks.includes(id);return '<button class="pin" data-pin="'+id+'" aria-pressed="'+on+'">'+(on?'已收藏':'＋收藏')+'</button>'}
function learn(id){let on=state.learned.includes(id);return '<button class="pin" data-learn="'+id+'" aria-pressed="'+on+'">'+(on?'✓ 已掌握':'掌握本节')+'</button>'}
function refresh(){
 for(const b of all('[data-pin]'))b.outerHTML=pin(b.dataset.pin);
 for(const b of all('[data-learn]'))b.outerHTML=learn(b.dataset.learn);
 if($('#done'))$('#done').textContent=state.done.includes(page.id)?'✓ 已掌握':'标记为已掌握';
 tree()
}
function chart(){
 return '<div class="case"><div class="row"><b>模拟案例 · 流贷分项</b><button data-chart aria-label="放大案例">⤢</button></div><div class="numbers">'+['分项额度','已用','可用'].map((s,i)=>'<div>'+s+'<br><strong>'+[3,2,1][i]+',000</strong> 万元</div>').join('')+'</div><div class="bar"><span style="flex-basis:66.6667%">已用 66.7%</span><span>可用 33.3%</span></div>申请 1,500 万元，超出流贷分项可用额度 <strong>500 万元</strong>。</div>';
}
function decorate(){
 const article=$('article');
 if(page.id==='map'){
 const img=$('img',article);img.src='./assets/map.svg';
 const coords=[[320,20],[20,198],[320,198],[320,376],[620,198],[20,376],[620,376],[320,554],[320,732]];
 img.parentNode.classList.add('graph');coords.forEach(([x,y],i)=>img.insertAdjacentHTML('afterend','<a class="node" style="left:'+x/9+'%;top:'+y/8.8+'%" aria-label="'+routes[i][1]+'" href="#ch'+('0'+routes[i][0]).slice(-2)+'"></a>'))
 img.parentNode.insertAdjacentHTML('afterend','<button class="pin" data-map>放大知识地图 ↗</button>')
 }
 if(page.id==='ch10')all('article table').find(t=>t.textContent.includes('流动资金贷款分项')&&t.textContent.includes('3000'))?.insertAdjacentHTML('afterend',chart());
 all('article table').forEach((t,i)=>{
 const w=document.createElement('div');w.className='scroll';w.tabIndex=0;t.replaceWith(w);w.append(t);
 w.insertAdjacentHTML('beforebegin','<div class="tb"><small>左右滑动查看更多</small><button class="pin" data-table="'+i+'">放大表格 ↗</button></div>')
 });
 all('article img').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.title='放大查看'});
 all('article a[href^="http"]').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
 for(let el of all('article p')){
 const t=el.textContent
 if(/^本章结论/.test(t))el.className='sum'
 else if(/^关联阅读/.test(t))el.className='related'
 else if(/^本章问题/.test(t))el.className='questionBox'
 else if(/^材料[甲乙丙丁]|^模拟|^例　/.test(t))el.className='material'
 else if(/^计算公式|^公式|^今天的价格/.test(t))el.className='formula'
 else if(/^注意|^风险提示|^一个反例|^最容易犯/.test(t))el.className='warn'
 else if(/^参阅|^资料|^可对照/.test(t))el.className='source'
 else if(el.firstChild?.tagName==='STRONG'&&/^(是|指|描述|规定)/.test(el.firstChild.nextSibling?.textContent||''))el.className='definition'
 }
 for(const box of all('article blockquote')){
 if($('strong',box)?.textContent!=='辨析')continue;
 box.className='qa';box.firstElementChild.className='qa-title';
 if(box.children.length<2)continue;
 const d=document.createElement('details');d.innerHTML='<summary>查看参考答案</summary>';d.append(...Array.from(box.children).slice(1));box.append(d)
 }
 let j=0,parent='0',idx=0,group='';
 heads=all('article h2,article h3,article h4,article h5').map(h=>{
 const sub=h.tagName==='H5',isUnit=page.units&&h.tagName==='H4',i=isUnit?page.units[j++]:sub?parent+'s'+(++idx):page.units?'0':String(j++);
 if(!sub){parent=i;idx=0}
 const label=h.textContent.replace(/[★☆]+/g,'').trim();
 if(isUnit){
 const id=page.id+'/'+i;group=page.groups[i]||group;
 h.innerHTML=(page.part===9?'':'<span class="num">'+String(j).padStart(2,'0')+'</span>')+esc(label)+' '+gold(page.priority[label])+pin(id)+learn(id);
 if(page.groups[i])h.insertAdjacentHTML('beforebegin','<div class="group">'+esc(group)+'</div>')
 }else if(!sub&&page.units)h.className='question'
 else if(!sub)h.insertAdjacentHTML('beforeend',pin(page.id+'/'+i))
 h.id='h'+i;return {h,i,label,sub,parent,group}
 });
 if(page.part===8&&page.units){
 const quick=[["客户旅程", "泳道图", "业务能力"], ["对象建模", "产品变更", "授权关系"], ["需求访谈", "需求说明", "优先级"], ["额度测算", "决策表", "状态机"], ["系统分工", "接口约定", "对账"], ["数据粒度", "存量与流量", "指标卡"], ["权限矩阵", "数据保护", "业务恢复"], ["工作分工", "验收证据", "争议处理"], ["投产与回退", "试点对比", "收益测算"], ["任务选择", "预测评估", "证据核验", "运行监测"], ["建行实践", "岗位分工", "报告材料"], ["原始材料", "分析表", "起草任务", "报告样张", "人工复核", "补件更新"], ["处理流程", "字段追踪", "方法选择", "智能体"], ["初稿查错", "错误定位", "报告评价", "试点验证", "延伸应用"]][+page.id.slice(2)-25];
 heads[0].h.insertAdjacentHTML('afterend','<p class="shortcut">'+quick.map((t,i)=>'<a href="#'+page.id+'/'+(i+1)+'">'+t+'</a>').join('　→　')+'</p>')
 }
 if(page.part===9&&page.units){
 for(const q of all('article>p').filter(x=>/^请你(判断|主持)/.test(x.textContent))){
 q.className='qa-title challenge';
 let d=document.createElement('details');d.className='answer';d.innerHTML='<summary>展开参考思路与处理过程</summary>'
 while(q.nextElementSibling&&!q.nextElementSibling.matches('h4,.sum,.related'))d.append(q.nextElementSibling);
 if(d.children.length>1)q.after(d)
 }
 }
 const used=new Set(),order=terms.map((t,i)=>i).sort((a,b)=>terms[b].term.length-terms[a].term.length);
 for(const p of all('article p:not(.sum,.related,.questionBox,.challenge),article li')){
 let cnt=0;
 for(const n of [...p.childNodes]){
 if(n.nodeType!==3||cnt>=2)continue;
 const i=order.find(i=>!used.has(i)&&terms[i].term.length>1&&n.data.includes(terms[i].term)&&!(['清算','产品','存款','预留'].includes(terms[i].term)&&page.part!==terms[i].part))
 if(i===undefined)continue;const t=terms[i].term;used.add(i);cnt++;
 const a=n.splitText(n.data.indexOf(t));a.splitText(t.length);
 const b=document.createElement('button');b.className='term';b.dataset.term=i;b.textContent=t;b.title='查看释义';a.replaceWith(b)
 }
 }
}
function outline(){
 let s='<h2>本章目录</h2>',group='',chunk='';
 for(let k=0;k<heads.length;k++){
 const {i,label,sub,parent,group:g}=heads[k]
 if(g&&group!==g){s+='<b class="group">'+esc(g)+'</b>';group=g}
 const b='<button class="link '+(sub?'sub':'')+'" data-jump="'+i+'">'+esc(label)+'</button>';
 if(sub){chunk+=b;if(!heads[k+1]?.sub){s+='<details data-parent="'+parent+'"><summary>展开细目</summary>'+chunk+'</details>';chunk=''}}
 else s+=b
 }
 return s+(heads.length?'':link(page.id,title(page)))
}
function render(){
 const n=pages.indexOf(page),ch=!!page.units;
 const heading=esc(page.title.replace(/[★☆]+/g,'').trim()).replace(/^第(\d+)章\s*/,'<span class="badge">第 $1 章</span>');
 const stars=score(page),tag=stars?gold(stars)+'<span class="tag">'+labels[stars]+'</span>':'';
 const part=parts[page.part].split('　');
 document.title=title(page)+' · 银行业务手册';
 main.innerHTML='<div class="crumb row"><span><b>'+esc(part[0])+'</b>'+(part[1]?'　/　'+esc(part[1]):'')+'</span><button id="back" aria-label="返回阅读位置">↶ 返回</button></div><h1 class="row">'+heading+tag+'</h1><article>'+md.render(page.body)+'</article><div class="actions row">'+(n?'<button data-go="'+pages[n-1].id+'">‹ 上一页</button>':'')+(ch?'<button id="done"></button>':'')+(n<pages.length-1?'<button data-go="'+pages[n+1].id+'">下一页 ›</button>':'')+'</div>';
 if(page.id==='home'){
 const hero=document.createElement('div');hero.className='jacket';
 hero.innerHTML='<div><span lang="en">BANKING &amp; FINANCE</span><h1>商业银行业务<br>与金融知识<br><strong>入门手册</strong></h1><button data-go="home/0">阅读导读　↓</button><button data-go="map">知识地图</button></div>';
 $('main h1').replaceWith(hero);
 $('article p').remove()
 }
 decorate();$('#outline').innerHTML=outline();$('#outline').scrollTop=0;
 if(ch)for(const h of heads.filter(x=>!x.sub&&x.i!=='0')){
 const index=page.units.indexOf(h.i),prev=page.units[index-1],next=page.units[index+1];
 const target=next?$('#h'+next):$('.sum');
 const el=target?.previousElementSibling?.classList.contains('group')?target.previousElementSibling:target;
 el?.insertAdjacentHTML('beforebegin','<div class="neighbors">'+link(page.id+'/'+(prev||'0'),prev?'‹ 上一节':'‹ 章首')+(next?link(page.id+'/'+next,'下一节 ›'):'<button class="link" data-end>本章结论 ›</button>')+'</div>')
 }
 refresh();update()
}
function target(id){return heads.find(x=>x.i===id)?.h}
function reveal(h){for(let a=h?.parentElement;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true}
function update(){
 const y=scrollY,max=document.documentElement.scrollHeight-innerHeight;$('#meter').value=max>0?y/max:1;
 for(const w of all('article .scroll'))w.previousElementSibling?.classList.toggle('overflow',w.scrollWidth>w.clientWidth+1)
 const x=heads.filter(h=>h.h.offsetHeight&&h.h.getBoundingClientRect().top<=115).at(-1)||heads[0];
 if(!x)return;
 if(active===x.i&&$('#outline .current'))return;active=x.i;
 for(const b of all('aside [data-jump]')){
 b.classList.toggle('current',b.dataset.jump===active)
 if(b.dataset.jump===active){
 reveal(b);const box=$('#outline');
 if(b.offsetTop<box.scrollTop||b.offsetTop+b.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=b.offsetTop-90
 }}
}
function position(){
 const visible=heads.filter(x=>x.h.offsetHeight),y=scrollY+95;
 const anchor=visible.filter(x=>x.h.getBoundingClientRect().top+scrollY<=y).at(-1)
 if(!anchor||scrollY<10)return {id:'top',r:0};
 const next=visible[visible.indexOf(anchor)+1],start=anchor.h.getBoundingClientRect().top+scrollY;
 return {id:anchor.i,r:(y-start)/Math.max(1,(next?next.h.getBoundingClientRect().top+scrollY:document.documentElement.scrollHeight)-start)}
}
function remember(){if(!page)return;state.pos=position();state.y=scrollY;save()}
function restore(pos,y=0){
 if(!pos)return scrollTo(0,y)
 if(pos.id==='top')return scrollTo(0,0)
 const h=target(pos.id);if(!h)return scrollTo(0,y);
 reveal(h);const next=heads.slice(heads.findIndex(a=>a.h===h)+1).find(x=>x.h.offsetHeight);
 const top=scrollY+h.getBoundingClientRect().top;
 scrollTo(0,top+pos.r*((next?next.h.getBoundingClientRect().top+scrollY:document.documentElement.scrollHeight)-top)-95)
}
let pending=null;
function openPage(resume=false){
 clearTimeout(timer);const token=++view;let [id,i]=location.hash.slice(1).split('/');
 if(/^gl\d+$/.test(id)){id='terms'}
 if(id==='terms'){if(!page){page=by(state.last)||pages[0];render()}if(i&&/^t\d+$/.test(i)&&terms[+i.slice(1)])explain(+i.slice(1));else glossary();return}
 page=by(id||state.last)||pages[0];
 let pos=resume&&state.last===page.id&&(!i||i===state.anchor)?state.pos:history.state?.pos;
 let fallback=resume&&state.last===page.id&&!i?state.y:0;
 if(state.last&&state.last!==page.id)state.recent=[state.last,...state.recent.filter(x=>x!==state.last)].slice(0,12);
 state.last=page.id;state.anchor=i||'';expanded.add(page.part);active='';render()
 const query=pending;pending=null;
 const hit=query?highlight(query):null;
 function go(){
 if(token!==view)return;
 if(hit){reveal(hit);hit.scrollIntoView({block:'center'})}
 else if(pos)restore(pos,fallback)
 else if(target(i)){reveal(target(i));target(i).scrollIntoView()}
 else scrollTo(0,fallback||0)
 update();remember()
 }
 go();const images=all('article img');if(images.length)Promise.all(images.map(x=>x.decode().catch(()=>{}))).then(go)
}
function navigate(id){
 if(id.startsWith('terms/'))return explain(+id.split('/t')[1])
 if(id==='terms')return glossary();
 modal.close();remember();history.replaceState({...history.state,pos:state.pos},'');history.pushState({from:true},'','#'+id);openPage()
}
window.addEventListener('hashchange',()=>{modal.close();openPage()})
window.addEventListener('pagehide',remember)
let previous=0,showbar;
window.addEventListener('scroll',()=>{
 update();clearTimeout(timer);timer=setTimeout(remember,160);
 if(Math.abs(scrollY-previous)>12){document.body.classList.toggle('down',scrollY>100&&scrollY>previous);previous=scrollY;clearTimeout(showbar);showbar=setTimeout(()=>document.body.classList.remove('down'),650)}
},{passive:true});
let sizeTimer;window.addEventListener('resize',()=>{clearTimeout(sizeTimer);sizeTimer=setTimeout(update,100)})


const norm=t=>t.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function aliases(q){
 const val=norm(q),t=terms.find(x=>[x.term,...x.alias].some(v=>norm(v)===val))
 return Array.from(new Set([val,...(t?[t.term,...t.alias].map(norm):[])])).filter(Boolean).sort((a,b)=>b.length-a.length)
}
function termMatch(t,q){let k=norm(q);return !k||[t.term,...t.alias,t.py,t.initial].some(x=>norm(x).includes(k))}
function glossary(q='',part='',order='py'){
 show('术语速查 · '+terms.length,'<input type="search" aria-label="查术语" placeholder="中文、拼音、首字母或英文缩写"><div class="filters"><select id="area" aria-label="领域"><option value="">全部领域</option>'+short.slice(1,10).map((s,i)=>'<option value="'+(i+1)+'">'+s+'</option>').join('')+'</select><select id="order" aria-label="排序"><option value="py">拼音顺序</option><option value="en">英文缩写优先</option><option value="ch">章节顺序</option></select></div><div id="dict"></div>')
 const field=$('#panel input');field.value=q;$('#area').value=part;$('#order').value=order;
 function fill(){
 const en=t=>[t.term,...t.alias].find(x=>/^[a-z]/i.test(x))||'';
 const listed=terms.map((x,i)=>({...x,i})).filter(t=>(!$('#area').value||t.part===+$('#area').value)&&termMatch(t,field.value))
 const mode=$('#order').value;
 listed.sort((a,b)=>mode==='ch'?a.chapter-b.chapter:mode==='en'?((en(a)||'ZZZZ').localeCompare(en(b)||'ZZZZ')||a.py.localeCompare(b.py)):a.py.localeCompare(b.py));
 $('#dict').innerHTML='<small>'+listed.length+' 条</small>'+listed.map(t=>'<button class="link" data-term="'+t.i+'"><b>'+esc(t.term)+'</b> '+esc(t.alias.join(' · '))+'<br><small>'+short[t.part]+' · 第 '+t.chapter+' 章</small></button>').join('')
 lastTerm=[field.value,$('#area').value,mode]
 }field.oninput=fill;$('#area').onchange=fill;$('#order').onchange=fill;fill();field.focus()
}
function explain(i){
 const t=terms[i];if(!t)return;const j=terms.findIndex(k=>k.term===t.pair);
 if(!t)return;
 show(t.term,'<small>'+short[t.part]+'　</small>'+gold(t.priority)+'<p>'+esc(t.alias.join(' · '))+'</p><p>'+esc(t.meaning)+'</p>'+(t.formula?'<p class="formula">'+esc(t.formula)+'</p>':'')+(j>=0?'<button class="term" data-term="'+j+'">对照理解 · '+esc(t.pair)+'</button>':'')+link(t.go,'阅读第 '+t.chapter+' 章 →')+pin('terms/t'+i)+'<button class="pin" data-dict>术语索引</button>')
}
function chunks(e){return all('p,li,td,th,h2,h3,h4,h5',e).filter(x=>!x.classList.contains('shortcut')&&!x.querySelector('p,li'))}
function txts(el){
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),list=[];
 while(walk.nextNode())if(!walk.currentNode.parentElement.closest('.pin,.stars,.num,summary'))list.push(walk.currentNode)
 return list
}
let index;
function buildIndex(){
 index=[];
 for(const p of pages){
 const el=document.createElement('article');el.innerHTML=md.render(p.body);
 let section='',id=p.id,idx=0;
 for(const node of chunks(el)){
 if(/^H[234]$/.test(node.tagName)){
 if(p.units)id=p.id+'/'+(node.tagName==='H4'?p.units[idx++]:'0')
 else id=p.id+'/'+(idx++)
 section=node.textContent.replace(/[★☆]/g,'').trim()
 }
 if(node.tagName==='H5')section=node.textContent;
 const text=node.textContent.replace(/[★☆]/g,'').trim()
 if(text)index.push({text,id,p,section})
 }
 }
}
function findAll(s,words){
 const hits=[],map=[];let letters='';
 for(let i=0;i<s.length;i++){const v=norm(s[i]);if(v){letters+=v;for(let j=0;j<v.length;j++)map.push(i)}}
 for(let i=0;i<letters.length;){
 const w=words.find(x=>letters.startsWith(x,i));
 if(!w){i++;continue}
 hits.push([map[i],map[i+w.length-1]+1]);i+=w.length
 }
 return hits
}
let hits=[],cursor=0;
function highlight({words,seq}){
 hits=[];
 for(const el of chunks($('article'))){
 const nodes=txts(el);let start=0;
 const spans=nodes.map(n=>{const l=start;start+=n.length;return {l,r:start,n}})
 const matches=findAll(nodes.map(n=>n.data).join(''),words),marks=[]
 for(const [l,r] of matches.reverse()){
 let first;
 for(const span of spans)if(span.l<r&&span.r>l){
 let n=span.n.splitText(Math.max(l-span.l,0));n.splitText(Math.min(r,span.r)-Math.max(l,span.l));
 const m=document.createElement('mark');n.replaceWith(m);m.append(n);first??=m
 }
 if(first)marks.unshift(first)
 }
 hits.push(...marks)
 }
 if(!hits.length)return null;
 cursor=Math.min(seq,hits.length-1);
 main.insertAdjacentHTML('afterbegin','<div id="matchbar"><button data-step="-1">↑ 上一处</button><span></span><button data-step="1">下一处 ↓</button><button data-clear aria-label="退出匹配">×</button></div>')
 return choose(0)
}
function choose(step){
 cursor=(cursor+step+hits.length)%hits.length;
 for(const [i,m] of hits.entries())m.classList.toggle('picked',i===cursor);
 $('#matchbar span').textContent=(cursor+1)+' / '+hits.length;
 const m=hits[cursor];reveal(m);return m
}
let searchHits=[];
function search(){
 show('搜索全书','<input type="search" placeholder="输入第6章、流贷、NIM 等" aria-label="搜索关键词"><div id="results" aria-live="polite"></div>')
 const field=$('#panel input');field.focus();
 function fill(){
 const q=field.value.trim(),r=$('#results');if(!q){r.innerHTML='<p>常用入口</p>'+['map','cases','chccb','ch36','ch48','p13'].map(id=>link(id,title(by(id)))).join('')+link('terms','术语速查');return}
 let k=norm(q),chap=k.match(/^第?0*(\d+)章$/)
 if(chap){let p=by('ch'+chap[1].padStart(2,'0'));r.innerHTML=p?'<h3>章节</h3>'+link(p.id,title(p)):'没有该章';return}
 let words=aliases(q),groups=new Map(),counts={},num=0;
 const group=(g,s)=>groups.set(g,(groups.get(g)||[]).concat(s))
 for(const p of pages)if(words.some(w=>norm(title(p)).includes(w)))group('章节',link(p.id,title(p)))
 terms.forEach((t,i)=>{if(termMatch(t,q))group('术语',link('terms/t'+i,t.term+' '+t.alias.join(' · ')))})
 if(!index)buildIndex()
 searchHits=[];
 for(const {p,id,text,section} of index){
 if(!words.some(w=>norm(text).includes(w)))continue;
 let matches=findAll(text,words);if(!matches.length)continue;
 const [a,b]=matches[0],snip=esc(text.slice(Math.max(0,a-14),a))+'<mark>'+esc(text.slice(a,b))+'</mark>'+esc(text.slice(b,b+26));
 let g=p.part===9?'综合研读':p.units?'知识点':'导读与附录';
 searchHits.push({id,words,seq:counts[p.id]||0});counts[p.id]=(counts[p.id]||0)+matches.length;num+=matches.length;
 group(g,'<button class="link" data-found="'+(searchHits.length-1)+'"><small>'+esc(short[p.part]+' / '+title(p)+(section?' / '+section:''))+'</small><br>'+snip+'</button>')
 }
 r.innerHTML='<p>正文命中 '+num+' 处'+(words.length>1?' · 含相关名称':'')+'</p>'+Array.from(groups,([k,v])=>'<details open><summary>'+k+' · '+v.length+'</summary>'+v.join('')+'</details>').join('')
 }
 field.oninput=fill;fill()
}
function marks(mode='收藏',cat='全部'){
 bookmode=mode;category=cat;
 const types=['全部','章节','知识点','术语'],getType=id=>id.startsWith('terms/')?'术语':id.includes('/')?'知识点':'章节';
 const ids=mode==='收藏'?state.marks.filter(x=>cat==='全部'||getType(x)===cat):mode==='最近'?state.recent:chapters.filter(p=>state.done.includes(p.id)===(mode==='已掌握')).map(p=>p.id)
 const prog=short.slice(1,10).map((s,i)=>{
 const ps=chapters.filter(p=>p.part===i+1),ls=ps.flatMap(p=>p.units.map(x=>p.id+'/'+x))
 return '<div class="progress">'+s+'<small>'+ps.filter(p=>state.done.includes(p.id)).length+'/'+ps.length+' 章 · '+ls.filter(id=>state.learned.includes(id)).length+'/'+ls.length+' 节</small></div>'
 }).join('')
 const five=chapters.filter(p=>score(p)===5)
 show('学习记录','<button class="primary" id="toggle">'+(state.marks.includes(page.id)?'移除本页书签':'添加本页书签')+'</button>　已掌握 '+state.done.length+' / '+chapters.length+' 章<details><summary>各篇进度 · 五星 '+five.filter(p=>state.done.includes(p.id)).length+'/'+five.length+'</summary>'+prog+'</details><p class="tabs">'+['收藏','已掌握','未掌握','最近'].map(x=>'<button data-mode="'+x+'" class="'+(mode===x?'chosen':'')+'">'+x+'</button>').join('')+'</p>'+(mode==='收藏'?'<div class="tabs">'+types.map(x=>'<button data-cat="'+x+'" class="'+(cat===x?'chosen':'')+'">'+x+'</button>').join('')+'</div>':'')+(ids.map(id=>link(id,nameOf(id))).join('')||'<p>暂无记录</p>')+'<hr><div class="tabs"><button id="backup">导出记录</button><button id="restore">导入记录</button><button id="reset">重置</button></div><input type="file" accept=".json" hidden><small>记录保存在本机浏览器，换设备前请先导出。</small>')
 $('#toggle').onclick=()=>{toggle('marks',page.id);marks()}
 $('#backup').onclick=()=>{remember();const a=document.createElement('a');a.download='银行手册学习记录.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 const file=$('#panel input');$('#restore').onclick=()=>file.click()
 file.onchange=async()=>{
 try{
 const raw=JSON.parse(await file.files[0].text()),v=loadData(raw);
 if(!confirm('合并书签与进度，并恢复备份中的阅读位置和设置？'))return;
 for(const k of ['marks','done','learned'])v[k]=[...new Set([...state[k],...v[k]])];
 syncProgress(v);state=v;save();modal.close();apply();history.replaceState(null,'','#'+(v.last||'home'));openPage(true)
 }catch{alert('无法导入，请选择学习记录 JSON 文件。')}
 }
 $('#reset').onclick=()=>{if(confirm('重置本机全部学习记录？')&&confirm('清除书签、进度及阅读设置？')){state=defaults();modal.close();apply();history.replaceState(null,'','#home');openPage()}}
}
function settings(){
 const options=(name,label,values)=>'<label>'+label+'<select data-option="'+name+'">'+values.map(([v,t])=>'<option value="'+v+'" '+(state[name]===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 show('阅读设置',options('size','正文字号',[[0,'自动'],[16,'16 px'],[18,'18 px'],[20,'20 px'],[22,'22 px'],[24,'24 px']])+options('spacing','行距',[[1.6,'紧凑'],[1.75,'标准'],[1.9,'舒展'],[2.2,'宽松']])+options('sans','字体',[[0,'宋体'],[1,'黑体']])+'<button class="primary" id="focus">'+(state.focus?'退出':'进入')+'专注阅读</button><p><small>自动字号适配设备，表格和标题随正文字号缩放。</small></p>');
 $('#focus').onclick=()=>{const pos=position();state.focus=!state.focus;apply();modal.close();restore(pos)}
}
function apply(){
 document.body.classList.toggle('focus',!!state.focus);const style=document.body.style;
 style.setProperty('--size',state.size?state.size+'px':'');style.setProperty('--space',state.spacing);
 style.setProperty('--font',state.sans?'system-ui,sans-serif':'');save()
}
document.addEventListener('toggle',e=>{
 const d=e.target;if(d.matches('details[data-part]')){if(d.open)expanded.add(+d.dataset.part);else expanded.delete(+d.dataset.part)}
 if(d.matches('.answer'))update()
},true)
function refreshDir(){tree();if(modal.open)panel.innerHTML=directory()}
document.addEventListener('change',e=>{
 const t=e.target
 if(t.matches('.filter')){level=+t.value;refreshDir()}
 if(t.matches('.status')){mastery=t.value;refreshDir()}
 if(t.dataset.option){let pos=position();state[t.dataset.option]=+t.value;apply();restore(pos);update()}
})
document.addEventListener('click',e=>{
 const t=e.target.closest('button,img,a');if(!t)return;const d=t.dataset;
 if(t.matches('a[href^="#"]')){e.preventDefault();return navigate(t.hash.slice(1))}
 if(d.go)return navigate(d.go);
 if(d.jump!==undefined)return navigate(page.id+'/'+d.jump);
 if(d.term!==undefined)return explain(+d.term);
 if(d.dict!==undefined)return glossary(...lastTerm)
 if(d.mode)return marks(d.mode)
 if(d.cat)return marks('收藏',d.cat)
 if(d.pin){toggle('marks',d.pin);refresh();return}
 if(d.learn){
 toggle('learned',d.learn);
 const done=page.units.every(x=>state.learned.includes(page.id+'/'+x))
 if(done!==state.done.includes(page.id))toggle('done',page.id)
 refresh();return
 }
 if(d.expand!==undefined){expanded=new Set(+d.expand?parts.map((_,i)=>i):[]);refreshDir();all('details',modal.open?panel:$('#tree')).forEach(el=>el.open=!!+d.expand);return}
 if(d.found!==undefined){pending=searchHits[+d.found];return navigate(pending.id)}
 if(d.step){choose(+d.step).scrollIntoView({block:'center'});return}
 if(d.clear!==undefined){$('#matchbar').remove();all('article mark').forEach(m=>m.replaceWith(...m.childNodes));hits=[];return}
 if(d.end!==undefined)return $('.sum').scrollIntoView();
 if(d.chart!==undefined)return show('案例图表',chart().replace(/<button.*?<\/button>/,''),true)
 if(d.table!==undefined)return show('表格 · '+title(page),'<button class="pin" data-full>全屏查看</button><div class="bigtable">'+all('article table')[+d.table].outerHTML+'</div>',true)
 if(t.matches('article img')||d.map!==undefined){let im=t.matches('img')?t:$('article img');show(im.alt,'<button class="pin" data-full>全屏查看</button><img class="enlarge" alt="'+esc(im.alt)+'" src="'+esc(im.getAttribute('src'))+'">',true);return}
 if(d.full!==undefined){modal.classList.toggle('fullscreen');t.textContent=modal.classList.contains('fullscreen')?'退出全屏':'全屏查看';return}
 if(t.matches('.wide img'))return t.classList.toggle('zoom')
 switch(t.id){
 case 'back':if(history.state?.from)history.back();else show('最近阅读',state.recent.map(x=>link(x,nameOf(x))).join('')||'暂无记录');break
 case 'close':modal.close();break
 case 'chapters':case 'menu':show('浏览手册',directory());break
 case 'sections':show('章内导航',outline());for(const b of all('#panel [data-jump]'))if(b.dataset.jump===active){b.classList.add('current');reveal(b);b.scrollIntoView({block:'center'})}break
 case 'search':search();break
 case 'type':settings();break
 case 'saved':marks();break
 case 'done':
 toggle('done',page.id);
 state.learned=state.learned.filter(x=>!x.startsWith(page.id+'/'))
 if(state.done.includes(page.id))state.learned.push(...page.units.map(i=>page.id+'/'+i));save();refresh();break
 }
})
modal.onclose=()=>modal.classList.remove('fullscreen')
modal.onclick=e=>{if(e.target===modal)modal.close()}
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(e.key==='Enter'&&e.target.matches('article img'))e.target.click()
})
if(!/Mac|iPhone|iPad/.test(navigator.platform))$('kbd').textContent='Ctrl K'
history.scrollRestoration='manual';apply();openPage(true)

