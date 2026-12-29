import * as T from 'three'

const palette=[
  ['Гранат',0x98030c,'#c71d30'],['Мандарин',0xdb5408,'#ff7d21'],
  ['Солнечный',0xe8a20d,'#ffcc42'],['Хвоя',0x045044,'#168771'],
  ['Лагуна',0x00739b,'#16b6dc'],['Ультрамарин',0x1534aa,'#3b5ce5'],
  ['Аметист',0x622572,'#9b58bb'],['Графит',0x262b34,'#3e444d'],
  ['Серебро',0x999da6,'#a8b1bc'],['Жемчуг',0xf3efe4,'#fff8e9']
]
function registration(text){
  return typeof text==='string'?text.toUpperCase().replace(/[^A-ZА-ЯЁ0-9 -]/g,'').slice(0,8):''
}

// One small atlas and one draw for both faces. Coordinates are model local,
// so suspension, body roll and replay do not require any extra transforms.
function plates(model,gt){
  const pos=[],uv=[],idx=[]
  function face(sign,y,z,lean,bend){
    const c=Math.cos(lean),s=Math.sin(lean)
    for(let i=0;i<=8;i++){
      const u=i/8,x=(u-.5)*.514*sign
      const k=pos.length/3
      for(const j of [0,1]){
        const v=(j-.5)*.111
        pos.push(x,y+c*v,z+s*v-bend*x*x)
        uv.push(.004+u*.992,(sign<0?.505:.005)+.49*j)
      }
      if(i<8)idx.push(k,k+2,k+1,k+1,k+2,k+3)
    }
  }
  if(gt){face(-1,.329,-2.179,0,0);face(1,.217,2.18,0,0)}
  else{face(-1,.611,-1.944,.266,0);face(1,.226,2.073,0,.395)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const image=document.createElement('canvas')
  image.width=512;image.height=224
  const ctx=image.getContext('2d')
  const map=new T.CanvasTexture(image)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,roughness:.51}))
  mesh.receiveShadow=true
  model.add(mesh)
  let last
  return value=>{
    if(value===last)return
    last=value
    mesh.visible=!!value
    if(!value)return
    ctx.fillStyle='#13202a';ctx.fillRect(0,0,512,224)
    for(let i=0;i<2;i++){
      ctx.save();ctx.translate(0,i*112)
      ctx.fillStyle=i?'#fcfcf6':'#ffc936'
      ctx.beginPath();ctx.roundRect(7,6,498,100,10);ctx.fill()
      ctx.fillStyle='#142638';ctx.fillRect(12,9,38,94)
      ctx.fillStyle='#d5fe46';ctx.font='italic 900 29px Arial';ctx.textAlign='center'
      ctx.fillText('R',30,65)
      ctx.fillStyle='#101922';ctx.font='900 83px Arial'
      ctx.fillText(value,278,86,404)
      ctx.fillStyle='#72736c'
      for(const x of [64,491]){ctx.beginPath();ctx.arc(x,53,4.6,0,Math.PI*2);ctx.fill()}
      ctx.restore()
    }
    map.needsUpdate=true
  }
}

export function garage(root,model,paint,redraw,exit){
  const gt=!!model.userData.label
  const plate=plates(model,gt),key='riva.pass.style.'+(gt?'gt':'slk')
  const defaults={color:0,text:gt?'RIVA GT':'RIVA 55'}
  let saved=defaults,draft
  try{
    const data=JSON.parse(localStorage.getItem(key))
    if(Number.isInteger(data?.color)&&palette[data.color]&&typeof data.text==='string'){
      saved={color:data.color,text:registration(data.text).trim()}
    }
  }catch{}
  const tray=document.createElement('section')
  tray.className='paint-shop';tray.hidden=true
  tray.innerHTML=`
    <div><div class="paint-label">Кузов <output></output></div><div class="chips"></div></div>
    <label>Номер<input maxlength="8" spellcheck="false" autocomplete="off" placeholder="Без номера" aria-label="Номер автомобиля"></label>
    <div class="paint-actions">
      <button data-factory title="Заводской вид" aria-label="Заводской вид">↺</button>
      <button data-apply>Применить</button>
    </div>`
  root.append(tray)
  const input=tray.querySelector('input'),label=tray.querySelector('output')
  const chips=palette.map(([title,,color],i)=>{
    const chip=document.createElement('button')
    chip.type='button';chip.title=title
    chip.setAttribute('aria-label',title)
    chip.style.setProperty('--swatch',color)
    chip.onclick=()=>select(i)
    tray.querySelector('.chips').append(chip)
    return chip
  })
  function update(style){
    paint.color.setHex(palette[style.color][1])
    plate(style.text.trim())
  }
  update(saved)
  function select(index){
    draft.color=index
    label.textContent=palette[index][0]
    chips.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    update(draft)
    redraw()
  }
  function show(style){
    draft={...style}
    input.value=draft.text
    select(draft.color)
  }
  function apply(){
    saved={color:draft.color,text:draft.text.trim()}
    try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
    exit()
  }
  input.oninput=()=>{
    const clean=registration(input.value)
    if(input.value!==clean){
      const offset=registration(input.value.slice(0,input.selectionStart)).length
      input.value=clean
      input.setSelectionRange(offset,offset)
    }
    draft.text=clean
    update(draft);redraw()
  }
  tray.querySelector('[data-factory]').onclick=()=>show(defaults)
  tray.querySelector('[data-apply]').onclick=apply
  tray.onclick=e=>e.stopPropagation()
  return {
    get active(){return !tray.hidden},
    get height(){return tray.offsetHeight},
    open(){tray.hidden=false;root.classList.add('styling');show(saved)},
    close(){
      if(tray.hidden)return
      input.blur();tray.hidden=true;root.classList.remove('styling')
      update(saved)
    },
    cycle(step){select((draft.color+palette.length+step)%palette.length)},
    apply
  }
}
