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
const MELODY_NOTES = [392,494,587,494,440,523,659,587,494,587,659,784,659,587,494,392];
const BASS_NOTES = [196,130.81,164.81,146.83];
const MELODY_BEAT = 0.36;
const HAPTIC_PATTERNS = {
  tap: 12,
  button: 10,
  match: [24,36,24],
  mismatch: [70,35,70],
  hint: [12,30,12],
  restart: [18,30,18],
  victory: [30,45,60]
};
let first = null, second = null, locked = false, opportunities = INITIAL_OPPORTUNITIES;
let hints = MAX_HINTS;
let pairs = 0, moves = 0, seconds = 0, clock = null, mismatchTimer = null, completionTimer = null;
let hintTimer = null, started = false;
let musicContext = null, musicMaster = null, musicTimer = null, musicPlaying = false, melodyStep = 0;
let lastGameSports = [];
const PAIR_COUNT = 8;

function shuffle(items){
  const a = [...items];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function chooseSportsForGame(){
  const available=lastGameSports.length
    ?sports.filter(item=>!lastGameSports.some(previous=>previous.name===item.name))
    :sports;
  lastGameSports=shuffle(available).slice(0,PAIR_COUNT);
  return lastGameSports;
}
function clearGameTimers(){
  clearTimeout(mismatchTimer);clearTimeout(hintTimer);clearTimeout(completionTimer);
  if(clock){clearInterval(clock);clock=null;}
}
function showConfetti(){
  const rain=$("confettiRain");
  rain.replaceChildren();
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const colors=["#ffcf33","#15d7ff","#a855f7","#ff5f79","#62e6a7","#ffffff"];
  for(let index=0;index<44;index++){
    const piece=document.createElement("span");
    piece.style.left=`${Math.random()*100}%`;
    piece.style.width=`${5+Math.random()*7}px`;
    piece.style.height=`${8+Math.random()*9}px`;
    piece.style.backgroundColor=colors[index%colors.length];
    piece.style.setProperty("--fall-duration",`${2.8+Math.random()*1.8}s`);
    piece.style.setProperty("--fall-delay",`${Math.random()*.65}s`);
    piece.style.setProperty("--drift",`${Math.round(Math.random()*120-60)}px`);
    piece.style.setProperty("--spin",`${Math.round(Math.random()*900-450)}deg`);
    if(index%3===0)piece.style.borderRadius="50%";
    rain.appendChild(piece);
  }
}
function vibrate(pattern){
  if(typeof navigator.vibrate==="function")navigator.vibrate(pattern);
}
function updateMusicButton(){
  const button=$("soundToggle");
  button.classList.toggle("is-muted",!musicPlaying);
  button.setAttribute("aria-label",musicPlaying?"Desactivar melodía":"Activar melodía");
  button.setAttribute("aria-pressed",String(musicPlaying));
  button.title=musicPlaying?"Desactivar melodía":"Activar melodía";
}
function playMusicTone(frequency,duration,volume,waveform){
  const oscillator=musicContext.createOscillator();
  const envelope=musicContext.createGain();
  const startAt=musicContext.currentTime;
  oscillator.type=waveform;
  oscillator.frequency.setValueAtTime(frequency,startAt);
  envelope.gain.setValueAtTime(.0001,startAt);
  envelope.gain.exponentialRampToValueAtTime(volume,startAt+.025);
  envelope.gain.exponentialRampToValueAtTime(.0001,startAt+duration);
  oscillator.connect(envelope);envelope.connect(musicMaster);
  oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
  oscillator.start(startAt);oscillator.stop(startAt+duration+.01);
}
function scheduleMelodyNote(){
  if(!musicPlaying||!musicContext||!musicMaster)return;
  const step=melodyStep;
  playMusicTone(MELODY_NOTES[step],MELODY_BEAT*.82,.12,"sine");
  if(step%4===0)playMusicTone(BASS_NOTES[step/4],MELODY_BEAT*3.5,.035,"triangle");
  melodyStep=(step+1)%MELODY_NOTES.length;
  musicTimer=setTimeout(scheduleMelodyNote,MELODY_BEAT*1000);
}
function stopMusic(){
  musicPlaying=false;
  clearTimeout(musicTimer);musicTimer=null;
  if(musicMaster&&musicContext){
    const master=musicMaster;
    const now=musicContext.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(.0001,now,.025);
    musicMaster=null;
    setTimeout(()=>master.disconnect(),150);
  }
  updateMusicButton();
}
async function toggleMusic(){
  if(musicPlaying){stopMusic();return;}
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass){setStatus("Este navegador no admite la melodía.","⚠️");return;}
  if(!musicContext)musicContext=new AudioContextClass();
  if(musicContext.state==="suspended")await musicContext.resume();
  musicMaster=musicContext.createGain();
  musicMaster.gain.setValueAtTime(.45,musicContext.currentTime);
  musicMaster.connect(musicContext.destination);
  musicPlaying=true;melodyStep=0;updateMusicButton();scheduleMelodyNote();
}
function setStatus(message,icon="💡"){$("status").innerHTML=`<span class="feedback-icon">${icon}</span><span>${message}</span>`;}
function formatTime(value){return `${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`;}
function updateStats(){
  $("moves").textContent=moves;
  $("time").textContent=formatTime(seconds);
  $("chances").textContent=opportunities;
  $("pairs").textContent=`${pairs}/${PAIR_COUNT}`;
  $("progressText").textContent=`PROGRESO ${Math.round(pairs/PAIR_COUNT*100)}%`;
  $("progressCount").textContent=`${pairs} de ${PAIR_COUNT} parejas`;
  $("progressBar").style.width=`${pairs/PAIR_COUNT*100}%`;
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
  clearGameTimers();
  first=second=null;locked=false;opportunities=INITIAL_OPPORTUNITIES;hints=MAX_HINTS;pairs=0;moves=0;seconds=0;started=false;
  $("overlay").classList.remove("show","victory");$("confettiRain").replaceChildren();$("prize").hidden=true;$("playAgain").hidden=false;
  renderRound(chooseSportsForGame());
}
function renderRound(roundSports){
  first=second=null;locked=false;pairs=0;
  updateHintControl();
  $("roundHeading").textContent=`Encuentra las ${PAIR_COUNT} parejas`;
  $("roundLabel").textContent="RONDA 1 DE 1";
  $("progressTrack").setAttribute("aria-valuemax",PAIR_COUNT);
  board.innerHTML="";
  shuffle([...roundSports,...roundSports]).forEach((item,index)=>board.appendChild(makeCard(item,index)));
  board.setAttribute("aria-label","Tablero de memorama, ronda 1 de 1");
  updateStats();setStatus("Toca dos tarjetas para encontrar una pareja.","💡");
}
function flip(card){
  if(locked||card.classList.contains("revealed")||card.classList.contains("matched"))return;
  if(!started){started=true;startClock();}
  card.classList.add("revealed");card.setAttribute("aria-pressed","true");card.setAttribute("aria-label",card.dataset.name);
  if(!first){first=card;vibrate(HAPTIC_PATTERNS.tap);return;}
  second=card;moves++;updateStats();
  if(first.dataset.name===second.dataset.name){
    first.classList.add("matched");second.classList.add("matched");
    first.disabled=second.disabled=true;pairs++;opportunities++;
    const usedHint=first.dataset.hintUsed==="true"||second.dataset.hintUsed==="true";
    const earnedHint=!usedHint&&hints<MAX_HINTS;
    if(earnedHint)hints++;
    vibrate(HAPTIC_PATTERNS.match);
    first=second=null;updateStats();updateHintControl();
    const matchMessage=earnedHint
      ?"¡Pareja encontrada! Ganaste +1 oportunidad y +1 pista."
      :usedHint
        ?"¡Pareja encontrada! Ganaste +1 oportunidad; esta pareja ya recibió una pista."
        :"¡Pareja encontrada! Ganaste +1 oportunidad; tienes el máximo de 3 pistas.";
    setStatus(matchMessage,"✨");
    if(pairs===PAIR_COUNT){
      locked=true;updateHintControl();
      clearInterval(clock);completionTimer=setTimeout(()=>finish(true),650);
    }
  }else{
    opportunities=Math.max(0,opportunities-1);updateStats();locked=true;updateHintControl();vibrate(HAPTIC_PATTERNS.mismatch);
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
  pair.forEach(c=>{c.dataset.hintUsed="true";c.classList.add("revealed","hinted");c.setAttribute("aria-label",c.dataset.name);});
  setStatus("¡Pista activada! Observa estas dos tarjetas.","✨");vibrate(HAPTIC_PATTERNS.hint);
  hintTimer=setTimeout(()=>{
    pair.forEach(c=>{c.classList.remove("revealed","hinted");c.setAttribute("aria-label","Tarjeta oculta");});
    locked=false;updateHintControl();setStatus("Ahora encuentra la pareja por tu cuenta.","🧠");
  },1250);
}
function finish(won){
  const victory=won&&pairs===PAIR_COUNT&&opportunities>0;
  clearTimeout(completionTimer);
  vibrate(victory?HAPTIC_PATTERNS.victory:HAPTIC_PATTERNS.mismatch);
  locked=true;updateHintControl();if(clock)clearInterval(clock);
  $("resultEmoji").textContent=victory?"🏆🐆":"💪🐆";
  $("resultEyebrow").textContent=victory?"MISIÓN COMPLETADA":"RETO TERMINADO";
  $("resultTitle").textContent=victory?"¡Recompensa obtenida!":"¡Buen intento!";
  $("resultText").textContent=victory?"Parejas encontradas: 8/8. ¡Cecyto celebra contigo!":"Esta partida terminó. ¡Cada intento es una nueva oportunidad!";
  $("prize").hidden=!victory;
  $("finalTime").textContent=formatTime(seconds);$("finalMoves").textContent=moves;
  $("playAgain").hidden=false;
  $("playAgain").textContent="JUGAR OTRA VEZ";
  $("overlay").classList.toggle("victory",victory);
  $("overlay").classList.add("show");
  if(victory)showConfetti();
  $("playAgain").focus();
}
$("restart").addEventListener("click",()=>{vibrate(HAPTIC_PATTERNS.restart);startGame();});
$("playAgain").addEventListener("click",()=>{vibrate(HAPTIC_PATTERNS.restart);startGame();});
$("menuBtn").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  clearGameTimers();
  $("gameApp").hidden=true;
  $("startScreen").hidden=false;
  $("startButton").focus();
});
$("hintBtn").addEventListener("click",showHint);
$("soundToggle").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  toggleMusic().catch(error=>{
    console.error("No se pudo activar la melodía.",error);
    setStatus("No se pudo reproducir la melodía. Revisa el audio del dispositivo.","⚠️");
  });
});
$("startButton").addEventListener("click",()=>{
  vibrate(HAPTIC_PATTERNS.button);
  $("startScreen").hidden=true;
  $("gameApp").hidden=false;
  startGame();
});
$("overlay").addEventListener("click",e=>{if(e.target===$("overlay"))($("playAgain").hidden?$("resultTitle"):$("playAgain")).focus();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("overlay").classList.contains("show"))($("playAgain").hidden?$("resultTitle"):$("playAgain")).focus();});
