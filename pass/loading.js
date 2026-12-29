// Show the controls while the GLB and terrain are prepared. The bar only
// moves on actual loading events and is dismissed after the first frame.
export function loading(params,tier){
  if(!params.has('pass')||params.has('track'))return null
  document.title='RIVA · Вересковый перевал'
  document.body.classList.add('on-pass','loading-pass')
  const cover=document.createElement('section')
  cover.id='pass-load'
  cover.innerHTML=`
    <div class="load-inner">
      <div class="load-type"><svg width="61" height="31" viewBox="0 0 61 31" fill="currentColor">
       <path d="M0 29 24 2h10L10 29zM15 29 39 2h21L48 15h-9l7-7h-5L23 29zm16-9h16l6 9H41l-3-5-4 5H23z"/>
      </svg>RIVA &nbsp; / &nbsp; ГОРНЫЙ СПРИНТ</div>
      <h1>Вересковый<br>перевал</h1>
      <p>6,00 км &nbsp; · &nbsp; 400 м &nbsp; · &nbsp; DRIFT &nbsp; / &nbsp; RWD &nbsp; · &nbsp; ${['Eco','High','Ultra'][tier]}</p>
      <div class="boot-progress"><i></i></div>
      <div role="status">Подготовка трассы…</div>
      <div class="load-keys"><span><kbd>WASD</kbd> Езда</span><span><kbd>Пробел</kbd> Ручник</span><span><kbd>E</kbd> Заезд</span><span><kbd>Esc</kbd> Меню</span></div>
      <div class="load-failed" hidden><a href="">Повторить</a><a href="?pass&eco">Открыть Eco</a></div>
    </div>`
  document.body.append(cover)
  const status=cover.querySelector('[role=status]'),bar=cover.querySelector('.boot-progress i')
  let failed=false,progress=0,done=false
  const report=(message,fraction)=>{
    if(done||failed)return
    if(status.textContent!==message)status.textContent=message
    progress=Math.max(progress,fraction)
    bar.style.transform='scaleX('+progress+')'
  }
  function error(event){
    if(done||failed)return
    const cause=event.error||event.reason||event.message
    if(!cause)return
    failed=true
    const problem=String(cause?.message??cause)
    status.textContent=/webgl|context/i.test(problem)?'Браузер не смог запустить WebGL 2. Проверь аппаратное ускорение.':
      'Не удалось загрузить перевал. '+problem.slice(0,160)
    cover.querySelector('.load-failed').hidden=false
    cover.querySelector('.load-keys').hidden=true
  }
  window.addEventListener('error',error)
  window.addEventListener('unhandledrejection',error)
  return {report,finish(){
    if(done||failed)return
    report('Трасса готова',1)
    done=true
    window.removeEventListener('error',error)
    window.removeEventListener('unhandledrejection',error)
    document.body.classList.remove('loading-pass')
    cover.classList.add('loaded')
    setTimeout(()=>cover.remove(),320)
  }}
}
