import {clock} from './stage.js'
import {instruments,overview} from './instruments.js'

const mark = `<svg width="61" height="31" viewBox="0 0 61 31" fill="currentColor" aria-hidden="true">
 <path d="M0 29 24 2h10L10 29zM15 29 39 2h21L48 15h-9l7-7h-5L23 29zm16-9h16l6 9H41l-3-5-4 5H23z"/>
</svg>`
const flag = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
 <path d="M4 3h16v12H6v6H4zM6 5v4h4V5zm8 0v4h4V5zm-4 4v4h4V9z" fill-rule="evenodd"/>
</svg>`
const layout = `
<div class="pass-brand">${mark}<div><div class="location">Вересковый перевал</div>
  <div class="route-info"><span data-id="way"></span><i></i><span data-id="length"></span><i></i><span data-id="climb"></span></div></div>
</div>
<button class="menu-key" data-action="pause" aria-label="Меню и пауза"><kbd>Esc</kbd><span></span></button>
<div class="stage-info" data-id="timeWrap" hidden>
  <div><span class="micro" data-id="sector"></span><strong data-id="time"></strong></div>
  <div class="stage-line"><i data-id="progress"></i></div>
  <div class="small-pair"><span data-id="points"></span><span data-id="left"></span></div>
</div>
<div class="readout" data-id="callout" hidden></div>
<div class="combo" data-id="combo" hidden>
  <div><strong data-id="chain"></strong> <b data-id="multi"></b></div>
  <span data-id="angle"></span>
  <i><em data-id="decay"></em></i>
</div>
<div class="launch" data-id="launch">
  <button class="go" data-action="race"><kbd data-id="raceKey">E</kbd><span>Начать заезд</span>${flag}</button>
  <button class="other" data-action="swap"><kbd data-id="swapKey">F</kbd><span data-id="swap"></span></button>
  <button class="go" data-action="retry" hidden><kbd>Q</kbd><span>Повторить сектор</span></button>
</div>
<div class="map-stack"><canvas width="400" height="400" class="route-map" aria-label="Схема ближайших поворотов"></canvas>
 <div data-id="section"></div>
</div>
<div class="cluster">
  <canvas width="480" height="480" class="tach" aria-hidden="true"></canvas>
  <div class="gear" data-id="gear">1</div>
  <strong data-id="speed">0</strong>
  <div class="units">КМ/Ч</div>
  <div class="mode"><span data-id="model">SLK 55 AMG</span><i></i><b data-id="mode"></b></div>
</div>
`
const overlayLayout=`
<div class="sheet-inner">
 <div class="sheet-tag">${mark} <span>RIVA &nbsp; / &nbsp; ВЕРЕСКОВЫЙ ПЕРЕВАЛ</span></div>
 <h1 data-id="title"></h1>
 <div class="session-tabs">
  <button data-tab="main">Заезд</button>
  <button data-tab="route">Маршрут</button>
  <button data-tab="help">Управление</button>
  <button data-tab="options">Настройки</button>
 </div>
 <div data-page="main">
  <div class="sheet-stats"><div><span data-id="timeLabel"></span><strong data-id="totalTime"></strong></div>
   <div><span data-id="scoreLabel"></span><strong data-id="totalPoints"></strong></div></div>
  <div data-id="summary"></div>
  <div class="sheet-actions">
   <button data-action="resume" class="primary"><kbd>Esc</kbd>Продолжить</button>
   <button data-action="race">${flag}<span data-id="startLabel">Начать заезд</span></button>
   <button data-action="swap"><span class="swap-icon">⇅</span><span data-id="otherLabel"></span></button>
   <button data-action="free">Свободная езда</button>
   <button data-action="photo"><kbd>O</kbd>Фоторежим и повтор</button>
   <button data-action="garage"><kbd>K</kbd>Гараж · цвет и номер</button>
  </div>
  <p data-id="hint"></p>
 </div>
 <div data-page="route" hidden>
  <div class="route-page"><canvas width="1024" height="1024" aria-label="Карта перевала с двумя отсечками и текущим положением машины"></canvas>
   <div><h2 data-id="direction"></h2><p data-id="distance"></p>
    <div data-id="splitList"></div>
    <p>Для финиша проедь оба створа с флагами по порядку.</p>
   </div>
  </div>
  <div class="practice-list">
   <h3>Тренировка дрифта</h3>
   <div><button data-action="sector0">Сектор 01</button><button data-action="sector1">Сектор 02</button><button data-action="sector2">Сектор 03</button></div>
   <p data-id="practiceHint"></p>
  </div>
 </div>
 <div data-page="help" hidden>
  <p data-id="padHelp" hidden>Левый стик управляет рулём, RT и LT отвечают за газ и тормоз. A — ручник, B — взгляд назад, X — заезд, Y — камера. LB и RB переключают передачи на МКПП. Крестовина и A работают в меню.</p>
  <div class="controls">
   <span>Газ и тормоз</span><b>W / S</b>
   <span>Руль</span><b>A / D</b>
   <span>Ручник</span><b>Пробел</b>
   <span>Заезд с текущего старта</span><b>E</b>
   <span>К озеру / на вершину</span><b>R / F</b>
   <span>Маршрут / пауза</span><b>M / Esc</b>
   <span>Тренировать сектор / повторить</span><b>M / Q</b>
   <span>Ракурс / взгляд назад</span><b>C / B</b>
   <span>Фото и повтор / сохранить кадр</span><b>O / Enter</b>
   <span>Гараж, цвет и номер</span><b>K</b>
   <span>В фоторежиме — повтор / шаг</span><b>Пробел / [ ]</b>
   <span>Фары / звук / интерфейс</span><b>L / V / H</b>
   <span>Помощники / настройки</span><b>P / F3</b>
   <span>Графика с перезапуском</span><b>G</b>
   <span>Регион / полигон</span><b>N / T</b>
  </div>
  <p>В заезде проходи новые метры боком от 22 км/ч при угле 10–70°. Каждые 20 м растёт множитель. Выпрями машину на 1,15 с, чтобы сохранить серию. Удар, разворот или выезд с асфальта сжигают текущую серию.</p>
 </div>
 <div data-page="options" hidden>
  <div class="setting-label">Графика</div>
  <div class="qualities">
   <button data-tier="0">Eco</button>
   <button data-tier="1">High</button>
   <button data-tier="2">Ultra</button>
  </div>
  <p data-id="detail"></p>
  <div class="setting-label">Освещение</div>
  <div class="qualities lighting">
   <button data-light="day">День</button>
   <button data-light="sunset">Закат</button>
   <button data-light="mist">Туман</button>
  </div>
  <div class="sheet-actions">
   <button data-action="apply" class="primary" hidden>Применить и перезапустить</button>
   <button data-action="ghost" class="ghost-toggle" aria-pressed="false">Призрак рекорда <b data-id="ghost"></b></button>
   <button data-action="sound" class="ghost-toggle" aria-pressed="false">Звук <b data-id="sound"></b></button>
   <label class="volume-row">Громкость
    <input data-id="volume" aria-label="Громкость" type="range" min="0" max="100" step="1">
    <output data-id="level"></output>
   </label>
   <button data-action="camera"><kbd>C</kbd>Сменить ракурс и продолжить</button>
  </div>
  <p>Смена графики или освещения прервёт заезд и перезагрузит трассу. Рекорды сохранятся.</p>
 </div>
 <button class="sheet-close" data-action="resume" aria-label="Закрыть">×</button>
</div>`

const integer = new Intl.NumberFormat('ru-RU')
const whole = n=>integer.format(Math.floor(n))
const write=(node,value)=>{
  const text=String(value)
  if(node.textContent!==text)node.textContent=text
}
const visible=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const delta=value=>value===null?'':(value<0?'−':'+')+Math.abs(value).toFixed(2).replace('.',',')+' с'
const sections=[
  [235,'Озёрный берег'],[565,'Сосновый лес'],[855,'Сторожевая башня'],
  [1480,'Лесные связки'],[2085,'Сосновая гряда'],[2410,'Северная дуга'],
  [3240,'Скальный карниз'],[4040,'Нижние шпильки'],[4950,'Верхние шпильки'],
  [5480,'Вересковый склон'],[5870,'Последний гребень'],[Infinity,'Смотровая площадка']
]
const sectorNames=['Лес','Карниз','Шпильки']
export function passPanel(points,height,run,act,settings,model) {
  const root=document.createElement('div')
  root.id='pass-hud'
  root.innerHTML=layout
  document.querySelector('#hud').append(root)
  const sheet=document.createElement('section')
  sheet.id='pass-sheet';sheet.hidden=true
  sheet.setAttribute('role','dialog')
  sheet.setAttribute('aria-modal','true')
  sheet.setAttribute('aria-label','Вересковый перевал')
  sheet.innerHTML=overlayLayout
  document.body.append(sheet)
  const ui={}
  for(const part of [root,sheet]){
    for(const node of part.querySelectorAll('[data-id]'))ui[node.dataset.id]=node
    part.addEventListener('click',e=>{
      const button=e.target.closest('button')
      if(!button)return
      if(!sheet.contains(button)||e.detail)button.blur()
      if(button.dataset.tab) tab(button.dataset.tab)
      else if(button.dataset.tier!==undefined)choose(+button.dataset.tier)
      else if(button.dataset.light)choose(selected,button.dataset.light)
      else if(button.dataset.action==='apply')settings.changeQuality(selected,run.reverse,light)
      else if(button.dataset.action==='sound'){settings.toggleSound();sound()}
      else act(button.dataset.action)
    })
  }
  const action=name=>sheet.querySelector('[data-action="'+name+'"]')
  if(model)write(ui.model,model)
  let selected=settings.tier,light=settings.light,currentPage
  function choose(tier,conditions=light){
    selected=tier
    light=conditions
    for(const button of sheet.querySelectorAll('[data-light]'))button.setAttribute('aria-pressed',String(button.dataset.light===light))
    for(const button of sheet.querySelectorAll('[data-tier]'))button.setAttribute('aria-pressed',String(+button.dataset.tier===tier))
    write(ui.detail,['До 1280 × 720. Облегчённые тени и растительность.','До 1920 × 1080. Подробные тени и солнечные лучи.','До 2560 × 1440. Расширенная дальность и отражения на кузове.'][tier])
    action('apply').hidden=tier===settings.tier&&light===settings.light
  }
  ui.volume.oninput=()=>{
    settings.setVolume(ui.volume.valueAsNumber)
    sound()
  }
  ui.volume.onkeydown=e=>{if(e.key.startsWith('Arrow'))e.stopPropagation()}
  function sound(){
    const level=settings.getVolume()
    ui.volume.value=level
    write(ui.level,level+'%')
    action('sound').setAttribute('aria-pressed',String(settings.soundOn()))
    write(ui.sound,settings.soundOn()?'Вкл':'Выкл')
  }
  function setGhost(value){
    action('ghost').setAttribute('aria-pressed',String(value))
    write(ui.ghost,value?'Вкл':'Выкл')
  }
  const go=ui.launch.querySelector('[data-action=race]')
  const swap=ui.launch.querySelector('.other'),retry=ui.launch.querySelector('[data-action=retry]')
  const instrumentsDraw=instruments(root,points,height)
  const climb=Math.round(points.at(-1).y-points[0].y)
  const distance=(run.distance/1000).toFixed(2).replace('.',',')+' км'
  const direction=()=>run.reverse?'Спуск':'Подъём'
  const other=()=>run.reverse?'На подъём':'На спуск'
  const ascent=()=>(run.reverse?'−':'+')+climb+' м'
  const name=()=>run.reverse?'Вершина → Озеро':'Озеро → Вершина'
  function tab(name){
    currentPage=name
    sheet.classList.toggle('route-open',name==='route')
    for(const el of sheet.querySelectorAll('[data-page]'))el.hidden=el.dataset.page!==name
    for(const el of sheet.querySelectorAll('[data-tab]'))el.classList.toggle('selected',el.dataset.tab===name)
  }
  function show(page,p,yaw,ghost){
    const final=!!run.result,record=run.records[+run.reverse]
    sheet.hidden=false
    sheet.classList.toggle('results',final)
    tab(page)
    choose(settings.tier,settings.light);sound()
    action('camera').hidden=final
    write(ui.title,final?(run.result.faster?'Личный рекорд':'Финиш'):'Пауза')
    write(ui.timeLabel,final?'Время':'Лучшее время')
    write(ui.scoreLabel,final?'Дрифт · очки':'Лучший дрифт')
    write(ui.totalTime,clock(final?run.elapsed:record.time))
    write(ui.totalPoints,final?whole(run.points):record.time?whole(record.points):'—')
    action('resume').hidden=final
    action('free').hidden=!final&&!run.active&&run.phase!=='countdown'&&!run.drill
    action('race').classList.toggle('primary',final)
    write(ui.startLabel,final||run.active?'Повторить заезд':'Начать заезд')
    write(ui.otherLabel,final?(run.reverse?'Подъём на время':'Спуск на время'):other())
    setGhost(ghost)
    write(ui.summary,name()+'   /   '+distance+'   /   '+ascent())
    if(final) {
      const result=run.result
      const gain=result.previous.time===null?'Первый финиш':delta(run.elapsed-result.previous.time)+' к лучшему времени'
      write(ui.summary,gain+(result.higher?'  ·  Рекорд дрифта':''))
      write(ui.hint,(result.saved?'':'Не удалось сохранить рекорд на устройстве. ')+
        'Максимум '+Math.round(run.topSpeed)+' км/ч  ·  В заносе '+Math.round(run.driftMetres)+' м  ·  Касания '+run.hits)
    }else{
      write(ui.hint,ghost&&!record.ghost.length?'Призрак записывается для лучшего заезда до 15 минут.':'Время и очки сохраняются отдельно для подъёма и спуска на этом устройстве.')
    }
    write(ui.direction,direction())
    write(ui.practiceHint,(run.active||run.phase==='countdown'?'Текущий заезд прервётся. ':'')+
      'Выбери участок для тренировки без записи рекорда. Q возвращает к его началу.')
    write(ui.distance,distance+'   /   '+ascent())
    const list=ui.splitList
    list.replaceChildren()
    const times=run.splits.length?run.splits:record.splits
    const caption=document.createElement('div')
    caption.className='split-title'
    caption.textContent=run.splits.length?'Текущие отсечки':'Лучшие отсечки'
    list.append(caption)
    for(let i=0;i<3;i++){
      const row=document.createElement('div')
      row.className='split-row'
      row.textContent=(i===2?'Финиш':'Сектор '+(i+1))+'    '+clock(times[i])
      list.append(row)
      const prev=i?run.along(run.marks[i-1]):0
      const metres=run.along(run.marks[i])-prev
      const name=sectorNames[run.reverse?2-i:i]
      write(action('sector'+i),'0'+(i+1)+'  '+name+' · '+Math.round(metres)+'\u00a0м')
    }
    overview(sheet.querySelector('canvas'),points,p,yaw,run)
  }
  let last=-1,pad=false
  function device(name){
    pad=name==='pad'
    write(ui.raceKey,pad?'X':'E')
    write(root.querySelector('.menu-key kbd'),pad?'Start':'Esc')
    write(action('resume').querySelector('kbd'),pad?'Start':'Esc')
    ui.padHelp.hidden=!pad
    ui.swapKey.hidden=pad
  }
  function navigate(dir){
    if(sheet.hidden||dir==='in'||dir==='out')return
    if(dir==='left'||dir==='right'){
      const items=Array.from(sheet.querySelectorAll('[data-tab]'))
      const index=items.findIndex(b=>b.classList.contains('selected'))
      const target=items[(index+(dir==='left'?-1:1)+items.length)%items.length]
      tab(target.dataset.tab)
      target.focus()
      return
    }
    const items=Array.from(sheet.querySelectorAll('[data-page]:not([hidden]) button:not([hidden]),.sheet-close'))
    const index=items.indexOf(document.activeElement)
    if(dir==='confirm'){items[Math.max(0,index)].click();return}
    const next=index<0?0:(index+(dir==='previous'?-1:1)+items.length)%items.length
    items[next].focus()
  }
  function draw(now,p,yaw,s){
    if(sheet.hidden===false||root.parentNode.hidden)return
    if(now>last&&now-last<16)return
    last=now
    const speed=Math.hypot(s.u,s.v)
    const race=run.active,drill=run.drill
    const counting=run.phase==='countdown'
    const marker=run.along(run.next)-run.progress
    const start=run.phase==='practice' && speed<2 && run.progress<20
    const atEnd=run.phase==='practice' && speed<3 && run.progress>run.distance-8
    visible(ui.launch,drill?drill.done||speed<1.6:start||atEnd)
    visible(go,!atEnd&&!drill)
    visible(swap,!drill)
    visible(retry,!!drill)
    root.classList.toggle('in-race',race||counting||!!drill)
    write(ui.way,direction())
    write(ui.length,distance)
    write(ui.climb,ascent())
    write(ui.mode,s.mode)
    write(ui.swapKey,run.reverse?'R':'F')
    write(ui.swap,other())
    write(ui.speed,Math.round(speed*3.6))
    write(ui.gear,s.gear||'R')
    ui.gear.classList.toggle('limit',s.rpm>6550)
    const metres=run.reverse?run.length-run.progress-run.spawn:run.progress+run.spawn
    write(ui.section,sections.find(([end])=>metres<end)[1])
    instrumentsDraw(now,p,yaw,s,run)
    visible(ui.timeWrap,race||counting||!!drill)
    if(drill){
      const progress=Math.min(1,Math.max(0,(run.progress-drill.start)/(drill.end-drill.start)))
      write(ui.sector,(drill.done?'Итог':'Дрифт')+'  0'+(drill.sector+1))
      write(ui.time,whole(run.points)+' очк.')
      write(ui.points,'В заносе '+Math.round(run.driftMetres)+' м')
      write(ui.left,drill.done?'Пик '+Math.round(run.peak)+'°':Math.ceil(Math.max(0,run.progress<drill.start?drill.start-run.progress:marker))+' м')
      ui.progress.style.transform='scaleX('+(drill.done?1:progress)+')'
    }else if(race||counting){
      write(ui.sector,'Сектор 0'+(run.splits.length+1)+' / 03')
      write(ui.time,clock(run.elapsed))
      write(ui.points,whole(run.points)+' очк.')
      write(ui.left,Math.round(Math.max(0,run.distance-run.progress))+' м')
      ui.progress.style.transform='scaleX('+Math.min(1,Math.max(0,run.progress/run.distance))+')'
    }
    const combo=ui.combo
    visible(combo,run.pending>=1)
    if(!combo.hidden){
      write(ui.chain,'+'+whole(run.pending))
      write(ui.multi,'×'+run.combo.toFixed(1))
      write(ui.angle,'Дрифт    '+Math.round(Math.abs(run.angle))+'°  /  '+Math.round(run.chainMetres)+' м')
      ui.decay.style.transform='scaleX('+Math.max(0,1-run.gap/1.15)+')'
    }
    let text='',kind=''
    if(drill?.done){text='Сектор пройден';kind='good'}
    else if(drill&&run.progress<drill.start-.3){text='Разгон до флагов'}
    else if(counting){text=Math.ceil(run.countdown);kind='go'}
    else if(race&&run.elapsed<.65){text='Старт';kind='go'}
    else if(race&&marker< -3){text='Пропущена отсечка  ·  '+Math.round(-marker)+' м';kind='bad'}
    else if(race&&run.wrongWay>.65){text='Обратное направление';kind='bad'}
    else if(run.flash){
      const {kind:type,value}=run.flash
      if(type==='split'){
        text='Сектор '+(value.index+1)+'   '+clock(value.time)+'   '+delta(value.delta)
        kind=value.delta>0?'late':'good'
      }else if(type==='lost'){text='Серия прервана';kind='bad'}
      else{text='+'+whole(value)+'  ·  Дрифт';kind='good'}
    }else if(race&&marker<95&&marker>0)text=(run.splits.length===2?'Финиш':'Отсечка')+'   '+Math.ceil(marker)+' м'
    visible(ui.callout,!!text)
    if(text){
      write(ui.callout,text)
      if(ui.callout.className!=='readout '+kind)ui.callout.className='readout '+kind
    }
  }
  return {draw,show,device,navigate,setGhost,hide(){sheet.hidden=true},get page(){return currentPage}}
}
