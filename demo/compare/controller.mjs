import {periodGrid} from '../inline.mjs';
import {mountComparison,compareBases} from '../../dist/chat.js';
import {icon} from '../composition/icons.mjs';
import {equality,samples,comparisonPair,periodReading,labelFormat} from './read.mjs';

export function mountPeriods(root, {scene, onScene, source, onChange, sales, reading}={}){
  const $=s=>root.querySelector(s);
  source??=sales?.source;
  const original=source&&{
    labels:source.items.map(row=>row.label),values:source.items.map(row=>row.value),
    unit:source.unit??source.items[0].unit??'',title:source.title||'本次对话的记录'
  };
  const fields=$('#fields'),sample=$('#sample'),blindButton=$('#blind'),playButton=$('#play'),download=$('#png');
  let key,current,values,plan,blind=false,perHundred=false,pinned,playing=null;
  const chart=mountComparison($('#drawing'),{onSelect:read});
  function read(index){
    if(!plan?.ok)return;
    const i=plan.live?plan.received-1:index;
    Array.from(fields.children).forEach((field,j)=>{
      field.toggleAttribute('data-current',i===j);
      field.toggleAttribute('data-base',i!=null&&j===i-1);
      field.toggleAttribute('data-unseen',plan.live&&j>=plan.received);
    });
    $('#explanation').textContent=plan.live?'':periodReading(plan,index,blind);
    $('#instruction').textContent=plan.live?'每期与前一期配对，收齐后再标出各行最高点。':
      blind?'点击「显示数字」核对判断。':'选中图中任意一列查看计算过程，或直接修改上方的数字。';
  }
  function records(count=values.length){
    return {unit:current.unit,measure:'value',relation:'ordered',items:values.slice(0,count).map((value,i)=>({label:dates[i],value}))};
  }
  function update(count){
    const live=count!=null;
    const issue=Array.from(fields.querySelectorAll('input')).some(f=>!f.validity.valid||f.value==='');
    plan=issue?{ok:false,reason:original?'请为每一期填写非负数值。':'请补全原始记录，数量为 0 至 9999 的整数。'}:
      chart.render(records(count),{live,periods:dates});
    $('#alert').hidden=plan.ok;
    $('#alert').textContent=plan.ok?'':plan.reason;
    $('#content').hidden=!plan.ok;
    busy(live);
    if(onChange)onChange({
      ready:plan.ok&&!live&&!blind,
      edits:values.flatMap((value,i)=>value!==current.values[i]?[{index:i,label:dates[i],before:current.values[i],value}]:[]),
      data:plan.ok&&!live?records():undefined,
      summary:plan.ok&&!live?periodReading(plan):''
    });
    if(!plan.ok)return;
    read(chart.selected);
    $('#running').hidden=!live;
    if(!live)showPair();
    else {
      $('#detail').hidden=true;$('#exception').hidden=true;
      showIncoming(count);
      $('#progress').textContent='收到 '+count+' / '+dates.length+' 期 · '+dates[count-1];
    }
  }
  // The comparison beside the live chart reads the same confirmed prefix.
  // Even the denominator used for the two lengths excludes unseen observations.
  function showIncoming(count){
    const rows=plan.columns.slice(Math.max(0,count-2),count);
    const limit=Math.max(...rows.map(c=>c.value))||1;
    $('#prompt').textContent=count===1?'第一期只有原值。收到下一期，就可以比较了。':'用相同的刻度，比较刚刚收到的两期原值。';
    $('#running').querySelectorAll('.before').forEach((field,i)=>{
      const row=rows[i],track=field.nextElementSibling;
      field.hidden=track.hidden=!row;
      field.querySelector('strong').textContent=row?.label??'';
      field.querySelector('output').textContent=blind||!row?'':row.value+plan.unit;
      track.querySelector('i').style.width=(row?100*row.value/limit:0)+'%';
    });
    $('#running p').hidden=count===1;
    $('#running p').textContent=count===1?'':blind?'后一条比前一条长还是短？再看图中同一列的增量方向。':periodReading(plan,count-1);
  }

  function busy(live){
    const freeze=live||!plan.ok;
    sample.disabled=live;
    for(const field of fields.querySelectorAll('input'))field.disabled=live;
    $('#reset').disabled=live;
    $('#reset').hidden=blind;
    playButton.disabled=!plan.ok;
    playButton.innerHTML=icon(live?'stop':'play')+(live?'停止播放':'逐期播放');
    blindButton.disabled=freeze;
    blindButton.innerHTML=icon(blind?'eye':'closed')+(blind?'显示数字':'隐去数字');
    blindButton.setAttribute('aria-pressed',String(blind));
    download.disabled=freeze;
    fields.hidden=blind||live;
    $('#progress').hidden=!blind&&!live;
    if(blind&&!live)$('#progress').textContent='只看图形，三行最高的位置在哪一列？';
    $('#content').setAttribute('aria-busy',String(live));
  }

  const displays=[0,1].map(k=>{
    const row=document.createElement('div');
    row.innerHTML='<div class="before"><div class="label"><span></span><label class="select"><select aria-label="第'+(k+1)+'个比较时期"></select>'+
      '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></label></div><output></output></div>'+
      '<div class="track" aria-hidden="true"><i></i><i class="add"></i><b></b></div>';
    $('#pairs').append(row);
    const find=s=>row.querySelector(s),select=find('select');
    select.onchange=()=>{
      pinned=[...displays.map(d=>Number(d.select.value))];
      showPair();
    };
    return {select,previous:find('span'),out:find('output'),bar:find('.track'),base:find('.track i'),change:find('.add'),tick:find('.track b')};
  });
  function showPair(){
    // A fixed pair keeps the blind exercise independent of the winners.
    const pair=pinned??(blind&&!plan.growthIssue?[1,Math.min(3,plan.received-1)]:comparisonPair(plan));
    const view=pair&&compareBases(plan,pair,perHundred);
    $('#detail').hidden=!view;
    $('#exception').hidden=!!view;
    $('#prompt').textContent=!view?'':perHundred?'把每个上期都看作 100，再看这两期各自变化了多少。':'选两期对照。先比实际增量，再把上期换算成相同的起点，比一比增长率。';
    if(!view){
      $('#exception').textContent=plan.growthIssue??'请选择两个可比较的时期。';
      return;
    }
    const fmt=labelFormat(plan);
    $('#absolute').setAttribute('aria-pressed',String(!perHundred));
    $('#relative').setAttribute('aria-pressed',String(perHundred));
    $('#relative').textContent=blind?'拉齐上期':'上期都按 100 算';
    const metric=perHundred?'growthRate':'delta';
    const changeText=v=>(v>0?'+':'')+fmt(metric,v);
    view.rows.forEach(({previous,index,change,start,end},j)=>{
      const d=displays[j];
      d.select.value=index;
      for(const option of d.select.options)option.disabled=Number(option.value)===pair[1-j];
      d.previous.textContent=previous+' →';
      d.out.textContent=blind?'':changeText(change);
      d.base.style.width=100*Math.min(start,end)+'%';
      d.change.style.left=100*Math.min(start,end)+'%';
      d.change.style.width=100*Math.abs(end-start)+'%';
      d.bar.classList.toggle('minus',change<0);
      d.tick.style.left='calc('+100*start+'% - 1px)';
      d.tick.hidden=change===0||start===0;
    });
    const [a,b]=view.rows;
    const bigger=a.change>b.change?a:b;
    const focus=perHundred?'增长率':'增量';
    const inset=$('#inset');
    inset.hidden=!view.detail;
    if(view.detail){
      const {low,high,positions}=view.detail;
      const unit=perHundred?'%':plan.unit;
      inset.querySelector('strong').textContent=focus+'局部放大 · 比较圆点的位置';
      inset.querySelectorAll('.ruler span').forEach((el,i)=>{
        el.textContent=view.rows[i].label;
        el.style.left=positions[i]*100+'%';
      });
      inset.querySelectorAll('.scale span').forEach((el,i)=>{
        el.textContent=blind?(i?'高':'低'):Number((i?high:low).toPrecision(9))+unit;
      });
    }
    if(blind){
      $('#feedback').textContent='哪一期的'+focus+'更高？';
      $('#because').textContent=perHundred?'现在上期的长度相同，可以直接比较变化所占的比例。':'先比较变化的长度，再拉齐上期的长度，观察次序是否改变。';
    }else{
      $('#feedback').textContent=a.change===b.change?'这两期的'+focus+'相同。':bigger.label+'的'+focus+'更高，达到 '+fmt(metric,bigger.change)+'。';
      const explain=row=>{
        const c=plan.columns[row.index],prev=plan.columns[row.index-1];
        const label=row.label+' ';
        if(!perHundred)return label+'从 '+prev.value+plan.unit+' 到 '+c.value+plan.unit+'。';
        const text=fmt(metric,row.change);
        return label+c.delta+' ÷ '+prev.value+equality(row.change,text)+text+'。';
      };
      const c=plan.columns[a.index],d=plan.columns[b.index];
      const reverse=Math.sign(c.delta-d.delta)*Math.sign(c.growthRate-d.growthRate)<0;
      const lower=c.delta<d.delta?a:b,other=lower===a?b:a;
      const reason=reverse&&c.delta>0&&d.delta>0?perHundred?
        lower.previous+'的基数更低，所以'+lower.label+'虽然比'+other.label+'增加得少，增长率却更高。':
        '把上期拉齐，看看谁的增长率更高。':'';
      $('#because').textContent=explain(a)+explain(b)+(reason?' '+reason:'');
    }
  }
  function changeBase(on){
    perHundred=on;
    showPair();
  }
  $('#absolute').onclick=()=>changeBase(false);
  $('#relative').onclick=()=>changeBase(true);
  let dates;
  function load(id){
    stop();
    key=id;current=original??samples[key];values=key===sales?.key?sales.values:current.values.slice();pinned=undefined;perHundred=reading==='growth';
    sample.value=id;
    chart.select();
    fields.replaceChildren();
    periodGrid(fields,values.length);
    $('#title').textContent=original?'一图三问':current.week?'哪一天表现最好？':'哪一个月表现最好？';
    $('#lead').textContent=original?'沿同一列核对三项读数。'+(current.unit?'原值单位「'+current.unit+'」。':''):
      current.title+'。沿同一列看卖了多少、多卖了多少、比上期增长了百分之几。';
    dates=original?.labels??values.map((v,i)=>current.week?'周'+'一二三四五六日'[i]:(i+1)+'月');
    for(const d of displays){
      d.select.replaceChildren();
      for(let i=1;i<dates.length;i++)d.select.add(new Option(dates[i],String(i)));
    }
    dates.forEach((date,i)=>{
      const field=document.createElement('label'),label=document.createElement('span'),input=document.createElement('input');
      label.textContent=date;label.title=date;input.type='number';input.min=0;
      if(!original)input.max=9999;
      input.step=original?'any':'1';
      input.required=true;input.inputMode=original?'decimal':'numeric';input.value=values[i];
      input.setAttribute('aria-label',date+'，单位'+current.unit);
      field.append(label,input);fields.append(field);
      input.onfocus=()=>{input.select();if(plan?.ok)chart.select(i)};
      input.oninput=()=>{
        values[i]=Number(input.value);
        update();
        if(plan?.ok){
          chart.select(i);
          if(key===sales?.key)sales.update(values,sync);
        }
      };
    });
    update();
  }
  function stop(){
    if(!playing)return;
    clearTimeout(playing.timer);
    playing=null;
    chart.cancel();
    update();
  }
  function play(){
    if(playing){stop();return}
    chart.select();
    playing={count:0};
    function tick(){
      if(!playing)return;
      if(++playing.count>values.length){
        playing=null;update();return;
      }
      update(playing.count);
      playing.timer=setTimeout(tick,790);
    }
    tick();
  }
  function anchor(){
    const anchor=key+(blind?'-blind':'');
    if(scene===undefined){try{history.replaceState(null,'','#'+anchor)}catch{}}
    else if(!original)onScene?.(anchor);
  }
  function route(){
    const [id,mode]=(scene??location.hash.slice(1)).split('-');
    blind=mode==='blind';
    chart.showValues(!blind);
    load(original?'current':Object.hasOwn(samples,id)?id:sales?'bakery':'coffee');
  }
  if(original){
    sample.parentElement.hidden=true;
    blindButton.className+=' hide-values';
    download.className+=' save-periods';
    fields.dataset.source='current';
    $('#title').hidden=true;
    $('#reset').setAttribute('aria-label','还原记录');
    $('#reset').title='还原记录';
    fields.parentElement.setAttribute('aria-label','修改这张图的记录');
  }else for(const [id,s] of Object.entries(samples))sample.add(new Option(s.label+' · '+s.unit,id));
  sample.onchange=()=>{load(sample.value);anchor()};
  function sync(){
    if(key!==sales?.key)return;
    stop();
    values=sales.values;
    fields.querySelectorAll('input').forEach((el,i)=>el.value=values[i]);
    update();
  }
  const release=sales?.observe(sync);
  $('#reset').onclick=()=>{
    if(key===sales?.key)sales.update(current.values,sync);
    load(key);
  };
  playButton.onclick=play;
  blindButton.onclick=()=>{blind=!blind;chart.select();chart.showValues(!blind);update();anchor()};
  download.innerHTML=icon('download')+'下载 PNG';
  download.onclick=async()=>{
    download.disabled=true;
    try{await chart.downloadPNG(original?'Sayfig-comparison':'Sayfig-'+key+(blind?'-blind':'')+'-compare',blind?'一图三问':current.title)}
    catch{$('#alert').hidden=false;$('#alert').textContent='导出失败，请重试。'}
    finally{download.disabled=!!playing||!plan.ok}
  };
  if(scene===undefined)window.addEventListener('hashchange',route);
  route();
  return {
    get shared(){return key===sales?.key&&!!plan?.ok&&!playing&&!blind},
    draft(){
      if(!plan?.ok||playing)return;
      const question='请画出走势，同时比较各期的原值、增量和增长率，分别在哪一期最高？';
      const actual=records().items.map(row=>row.label+' '+row.value+current.unit).join('，');
      return {text:current.title+'。'+actual+'。'+question};
    },
    pause:stop,
    destroy(){release?.();stop();chart.destroy()}
  };
}
