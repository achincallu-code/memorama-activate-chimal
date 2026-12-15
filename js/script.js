const sports = [
  {name:"FÚTBOL",image:"assets/cards/card-01.png"},
  {name:"BÁSQUETBOL",image:"assets/cards/card-02.png"},
  {name:"BOXEO",image:"assets/cards/card-03.png"},
  {name:"CALZADO DEPORTIVO",image:"assets/cards/card-04.png"},
  {name:"VOLEIBOL",image:"assets/cards/card-05.png"},
  {name:"GAFAS DE NATACIÓN",image:"assets/cards/card-06.png"},
  {name:"PESAS",image:"assets/cards/card-07.png"},
  {name:"BARRAS DE EJERCICIO",image:"assets/cards/card-08.png"},
  {name:"BOTELLA DEPORTIVA",image:"assets/cards/card-09.png"},
  {name:"COLCHONETA",image:"assets/cards/card-10.png"},
  {name:"ESCALERA DE AGILIDAD",image:"assets/cards/card-11.png"},
  {name:"CORREDOR",image:"assets/cards/card-12.png"},
  {name:"CRONÓMETRO",image:"assets/cards/card-13.png"},
  {name:"BANDAS ELÁSTICAS",image:"assets/cards/card-14.png"},
  {name:"TROFEO",image:"assets/cards/card-15.png"},
  {name:"MEDALLA",image:"assets/cards/card-16.png"}
];
const board = document.getElementById("board");
const $ = id => document.getElementById(id);
const INITIAL_OPPORTUNITIES = 3;
const MAX_HINTS = 3;
const HAPTIC_PATTERNS = {
  tap: 12,
  button: 10,
  match: [24,36,24],
  mismatch: [70,35,70],
  hint: [12,30,12],
  restart: [18,30,18],
  roundComplete: [24,40,24,40,55],
  victory: [30,45,60]
};
let first = null, second = null, locked = false, opportunities = INITIAL_OPPORTUNITIES;
let hints = MAX_HINTS;
let pairs = 0, totalPairsFound = 0, moves = 0, seconds = 0, clock = null, mismatchTimer = null, completionTimer = null;
let hintTimer = null, roundTransitionTimer = null, soundOn = true, started = false;
let round = 1, rounds = [], firstRoundCompleted = false;
const PAIRS_PER_ROUND = 8;

function shuffle(items){
  const a = [...items];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function vibrate(pattern){
  if(typeof navigator.vibrate==="function")navigator.vibrate(pattern);
}
function beep(freq=520,duration=.08){
  if(!soundOn) return;
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    const ctx=new Ctx(), osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.frequency.value=freq; osc.type="sine"; gain.gain.value=.045;
    osc.connect(gain);gain.connect(ctx.destination);osc.start();gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);
    osc.stop(ctx.currentTime+duration);osc.onended=()=>ctx.close();
  }catch(e){}
}
function setStatus(message,icon="💡"){$("status").innerHTML=`<span class="feedback-icon">${icon}</span><span>${message}</span>`;}
function formatTime(value){return `${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`;}
function updateStats(){
  $("moves").textContent=moves;
  $("time").textContent=formatTime(seconds);
  $("chances").textContent=opportunities;
  $("pairs").textContent=`${pairs}/${PAIRS_PER_ROUND}`;
  $("progressText").textContent=`PROGRESO ${Math.round(pairs/PAIRS_PER_ROUND*100)}%`;
  $("progressCount").textContent=`${pairs} de ${PAIRS_PER_ROUND} parejas`;
  $("progressBar").style.width=`${pairs/PAIRS_PER_ROUND*100}%`;
  $("progressTrack").setAttribute("aria-valuenow",pairs);
}
function updateHintControl(){
  $("hintCount").textContent=hints;
  $("hintBtn").disabled=locked||hints===0;
  $("hintBtn").setAttribute("aria-label",`Usar una pista. ${hints} disponibles.`);
}
function startClock(){
  if(clock) clearInterval(clock);
  clock=setInterval(()=>{seconds++;$("time").textContent=formatTime(seconds);},1000);
}
function makeCard(item,index){
  const card=document.createElement("button");
  card.type="button";card.className="card";card.dataset.name=item.name;card.dataset.index=index;
  card.setAttribute("aria-label","Tarjeta oculta");card.setAttribute("aria-pressed","false");
  card.innerHTML=`<span class="card-inner"><span class="face card-back"><img class="card-back-image" src="assets/card-back.png" alt=""></span><span class="face card-front"><img class="sport-image" src="${item.image}" alt=""></span></span>`;
  card.addEventListener("click",()=>flip(card));
  return card;
}
function startGame(){
  clearTimeout(mismatchTimer);clearTimeout(hintTimer);clearTimeout(roundTransitionTimer);clearTimeout(completionTimer);if(clock)clearInterval(clock);
  first=second=null;locked=false;opportunities=INITIAL_OPPORTUNITIES;hints=MAX_HINTS;pairs=0;totalPairsFound=0;moves=0;seconds=0;started=false;round=1;firstRoundCompleted=false;
  const shuffledSports=shuffle(sports);
  rounds=[shuffledSports.slice(0,PAIRS_PER_ROUND),shuffledSports.slice(PAIRS_PER_ROUND)];
  $("overlay").classList.remove("show");$("playAgain").hidden=false;
  renderRound();
}
function renderRound(){
  first=second=null;locked=false;pairs=0;
  updateHintControl();
  $("roundHeading").textContent=`Ronda ${round}: encuentra las ${PAIRS_PER_ROUND} parejas`;
  $("roundLabel").textContent=`RONDA ${round} DE 2`;
  $("progressTrack").setAttribute("aria-valuemax",PAIRS_PER_ROUND);
  board.innerHTML="";
  shuffle([...rounds[round-1],...rounds[round-1]]).forEach((item,index)=>board.appendChild(makeCard(item,index)));
  board.setAttribute("aria-label",`Tablero de memorama, ronda ${round} de 2`);
  updateStats();setStatus("Toca dos tarjetas para encontrar una pareja.","💡");
}
function flip(card){
  if(locked||card.classList.contains("revealed")||card.classList.contains("matched"))return;
  if(!started){started=true;startClock();}
  card.classList.add("revealed");card.setAttribute("aria-pressed","true");card.setAttribute("aria-label",card.dataset.name);
  beep(430,.06);
  if(!first){first=card;vibrate(HAPTIC_PATTERNS.tap);return;}
  second=card;moves++;updateStats();
  if(first.dataset.name===second.dataset.name){
    first.classList.add("matched");second.classList.add("matched");
    first.disabled=second.disabled=true;pairs++;totalPairsFound++;opportunities++;
    const earnedHint=hints<MAX_HINTS;
    if(earnedHint)hints++;
    beep(760,.13);vibrate(HAPTIC_PATTERNS.match);
    first=second=null;updateStats();updateHintControl();
    setStatus(earnedHint?"¡Pareja encontrada! Ganaste +1 oportunidad y +1 pista.":"¡Pareja encontrada! Ganaste +1 oportunidad; tienes el máximo de 3 pistas.","✨");
    if(pairs===PAIRS_PER_ROUND){
      locked=true;updateHintControl();
      if(round===1){firstRoundCompleted=true;completionTimer=setTimeout(showRoundComplete,650);}
      else {clearInterval(clock);completionTimer=setTimeout(()=>finish(true),650);}
    }
  }else{
    opportunities=Math.max(0,opportunities-1);updateStats();locked=true;updateHintControl();beep(220,.16);vibrate(HAPTIC_PATTERNS.mismatch);
    setStatus(opportunities===0?"¡Última oportunidad!":"¡Casi! Fíjate bien en las tarjetas.","👀");
    mismatchTimer=setTimeout(()=>{
      if(opportunities===0){finish(false);return;}
      [first,second].forEach(c=>{c.classList.remove("revealed");c.setAttribute("aria-pressed","false");c.setAttribute("aria-label","Tarjeta oculta");});
      first=second=null;locked=false;updateHintControl();setStatus("¡Sigue intentando! Cecyto va contigo.","🐆");
    },850);
  }
}
function showHint(){
  if(locked||hints===0)return;
  const hidden=[...board.querySelectorAll(".card:not(.revealed):not(.matched)")];
  if(hidden.length<2){setStatus("Ya casi terminas. ¡Tú puedes!","🏆");return;}
  const name=hidden[0].dataset.name;
  const pair=hidden.filter(c=>c.dataset.name===name).slice(0,2);
  if(pair.length!==2)return;
  hints--;locked=true;updateHintControl();
  pair.forEach(c=>{c.classList.add("revealed","hinted");c.setAttribute("aria-label",c.dataset.name);});
  setStatus("¡Pista activada! Observa estas dos tarjetas.","✨");beep(650,.12);vibrate(HAPTIC_PATTERNS.hint);
  hintTimer=setTimeout(()=>{
    pair.forEach(c=>{c.classList.remove("revealed","hinted");c.setAttribute("aria-label","Tarjeta oculta");});
    locked=false;updateHintControl();setStatus("Ahora encuentra la pareja por tu cuenta.","🧠");
  },1250);
}
function finish(won){
  const victory=won&&firstRoundCompleted&&round===2&&pairs===PAIRS_PER_ROUND&&totalPairsFound===PAIRS_PER_ROUND*2&&opportunities>0;
  clearTimeout(completionTimer);clearTimeout(roundTransitionTimer);
  vibrate(victory?HAPTIC_PATTERNS.victory:HAPTIC_PATTERNS.mismatch);
  locked=true;updateHintControl();if(clock)clearInterval(clock);
  $("resultEmoji").textContent=victory?"🏆🐆":"💪🐆";
  $("resultEyebrow").textContent=victory?"MISIÓN COMPLETADA":"RETO TERMINADO";
  $("resultTitle").textContent=victory?"¡COMPLETASTE LAS 2 RONDAS!":"¡Buen intento!";
  $("resultText").textContent=victory?"Parejas encontradas: 16/16. ¡Cecyto celebra contigo!":"Esta partida terminó. ¡Cada intento es una nueva oportunidad!";
  $("prize").hidden=!victory;
  $("finalTime").textContent=formatTime(seconds);$("finalMoves").textContent=moves;
  $("playAgain").hidden=false;
  $("playAgain").textContent="JUGAR OTRA VEZ";
  $("overlay").classList.add("show");$("playAgain").focus();beep(won?880:300,.22);
}
function showRoundComplete(){
  vibrate(HAPTIC_PATTERNS.roundComplete);
  $("resultEmoji").textContent="✨🐆";
  $("resultEyebrow").textContent="RONDA 1 COMPLETADA";
  $("resultTitle").textContent="¡RONDA 1 COMPLETADA!";
  $("resultText").textContent="Preparando la segunda ronda...";
  $("prize").hidden=true;
  $("finalTime").textContent=formatTime(seconds);$("finalMoves").textContent=moves;
  $("playAgain").hidden=true;
  $("overlay").classList.add("show");beep(880,.22);
  $("resultTitle").focus();
  roundTransitionTimer=setTimeout(()=>{
    round=2;
    renderRound();
    $("overlay").classList.remove("show");
    board.animate(
      [{opacity:0,transform:"translateY(12px) scale(.985)"},{opacity:1,transform:"translateY(0) scale(1)"}],
      {duration:550,easing:"ease-out"}
    );
  },1400);
}
$("restart").addEventListener("click",()=>{vibrate(HAPTIC_PATTERNS.restart);startGame();beep(500,.07);});
$("playAgain").addEventListener("click",()=>{vibrate(HAPTIC_PATTERNS.restart);startGame();});
$("menuBtn").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  startGame();
  $("gameApp").hidden=true;
  $("startScreen").hidden=false;
  $("startButton").focus();
});
$("hintBtn").addEventListener("click",showHint);
$("soundToggle").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  soundOn=!soundOn;
  const soundToggle=$("soundToggle");
  soundToggle.classList.toggle("is-muted",!soundOn);
  soundToggle.setAttribute("aria-label",soundOn?"Desactivar sonido":"Activar sonido");
  soundToggle.setAttribute("aria-pressed",String(soundOn));
  soundToggle.title=soundOn?"Desactivar sonido":"Activar sonido";
  if(soundOn)beep(600,.08);
});
$("startButton").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  $("startScreen").hidden=true;
  $("gameApp").hidden=false;
  startGame();
});
$("overlay").addEventListener("click",e=>{if(e.target===$("overlay"))($("playAgain").hidden?$("resultTitle"):$("playAgain")).focus();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("overlay").classList.contains("show"))($("playAgain").hidden?$("resultTitle"):$("playAgain")).focus();});
