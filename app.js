'use strict';
/* Fresh, dependency-free implementation. Existing js/ files are not used. */
const TypingMetrics = Object.freeze({
  characters: text => Array.from(text.normalize('NFC')),
  correct(text, target) {
    const typed = this.characters(text), expected = this.characters(target);
    return typed.reduce((total, character, index) => total + Number(character === expected[index]), 0);
  },
  wpm(correct, elapsedMs) { return elapsedMs > 0 ? (correct / 5) / (elapsedMs / 60000) : 0; },
  accuracy(correctAttempts, attempts) { return attempts ? correctAttempts / attempts * 100 : 100; },
  inserted(previous, next) {
    const old = this.characters(previous), fresh = this.characters(next);
    let start = 0;
    while (start < old.length && start < fresh.length && old[start] === fresh[start]) start++;
    let endOld = old.length, endNew = fresh.length;
    while (endOld > start && endNew > start && old[endOld - 1] === fresh[endNew - 1]) { endOld--; endNew--; }
    return {start, characters: fresh.slice(start, endNew)};
  },
  feedback(accuracy, wpm, durationMinutes, english, details = {}) {
    const parts = [];
    const attempts = details.attempts;
    const sampleIsSmall = Number.isFinite(attempts) && (attempts < 30 || durationMinutes < 0.25);
    if (attempts === 0) return 'No committed characters this time, so there is not enough evidence to assess accuracy or speed yet. When you feel ready, try typing a short passage.';
    if (sampleIsSmall) parts.push('A small snapshot: this session was very short or contained fewer than 30 character attempts. Treat these numbers as a starting point, not a firm assessment.');
    const evidence = Number.isFinite(attempts) ? ` (${details.correctAttempts} correct of ${attempts} character attempts)` : '';
    let precision;
    if (accuracy >= 98) precision = 'Lovely precision! Keep the same relaxed hand position; you can gently challenge your rhythm without sacrificing care.';
    else if (accuracy >= 95) precision = 'A strong foundation! Aim for 98% accuracy next; check each word ending before moving on.';
    else if (accuracy >= 85) precision = 'Try shorter groups of words and glance at the next character before pressing its key. Let precision lead for now.';
    else precision = 'Try one character at a time and return your fingers to the home row. A simpler passage may help you rebuild a comfortable rhythm.';
    parts.push(`Accuracy: ${accuracy.toFixed(1)}%${evidence}. ${precision}`);
    const mistakes = Object.entries(details.errors || {}).sort((a,b) => b[1] - a[1]).slice(0,3);
    if (mistakes.length) {
      const describe = character => character === ' ' ? 'space' : character === '\n' ? 'line break' : character === '[extra]' ? 'extra characters' : `“${character}”`;
      parts.push(`Your most-missed targets: ${mistakes.map(([character,count]) => `${describe(character)} (${count} ${count === 1 ? 'error' : 'errors'})`).join(', ')}. Try slowly repeating these characters in short words before your next passage.`);
      const top = mistakes[0][0];
      if (top === ' ') parts.push('For spaces, finish the word, tap the spacebar once with your thumb, then begin the next word.');
      else if (/^[A-Z]$/.test(top)) parts.push('For capitals, hold Shift with the opposite hand, then press the letter; release Shift before continuing.');
      else if (/^[0-9.,;:!?"'()\-]$/.test(top)) parts.push('Try Keyboard essentials next for focused number and punctuation practice.');
    }
    if (english) {
      let speedTip;
      if (accuracy < 95) speedTip = 'Hold off on a faster target for now. Keep a comfortable rhythm and aim for 95% accuracy before increasing speed.';
      else if (wpm < 15) speedTip = 'Focus on finding keys without looking down. Practice small home-row groups, then build up to short words.';
      else if (wpm < 30) speedTip = 'Try reading one short word ahead instead of stopping between letters. Keep the rhythm gentle and even.';
      else if (wpm < 60) speedTip = 'Your pace is growing! Work on smooth transitions between words rather than rushing individual keys.';
      else speedTip = 'Your rhythm is fluent. Try Keyboard essentials for a precision challenge while keeping your hands relaxed.';
      parts.push(`Speed: ${wpm.toFixed(1)} WPM. ${speedTip}`);
      if (wpm < 30 && durationMinutes < 10) parts.push(`Practice time: ${durationMinutes.toFixed(1)} minutes. A little more regular practice will help—consider another short session when you feel ready, with accuracy as your goal.`);
      else if (wpm < 30 && durationMinutes > 30) parts.push(`Practice time: ${durationMinutes.toFixed(1)} minutes. Rest your hands, stretch, and come back refreshed; you have already put in a substantial session.`);
    } else parts.push('This language is practice-only: no English WPM or speed-based duration advice. Focus on character recognition and a comfortable input rhythm.');
    const previous = details.previous;
    if (previous && !sampleIsSmall) {
      const delta = accuracy - previous.accuracy;
      parts.push(`Compared with your last comparable session: accuracy ${Math.abs(delta) < 0.05 ? 'was steady' : `${delta > 0 ? 'rose' : 'fell'} by ${Math.abs(delta).toFixed(1)} percentage points`}${english && Number.isFinite(previous.wpm) ? `; speed ${Math.abs(wpm - previous.wpm) < 0.05 ? 'was steady' : `${wpm > previous.wpm ? 'rose' : 'fell'} by ${Math.abs(wpm - previous.wpm).toFixed(1)} WPM`}` : ''}. This is a comparison, not a judgment—passages and pauses can affect results.`);
    }
    return parts.join('\n\n');
  },
  encouragementDelay(character) {
    if (/[.!?]/.test(character)) return 450;
    if (/[,;:]/.test(character)) return 260;
    if (/\s/.test(character)) return 150;
    return 110;
  },
  expired(mode, start, lastActivity, now, durationMs) {
    if (start === null) return null;
    if (mode === 'countdown' && now - start >= durationMs) return 'time';
    if (mode === 'stopwatch' && now - lastActivity > 60000) return 'idle';
    return null;
  }
});
globalThis.TypingMetrics = TypingMetrics;
if (typeof document !== 'undefined') (() => {
  const $ = id => document.getElementById(id);
  const input = $('typing-input');
  const passageEncouragement = document.createElement('button');
  passageEncouragement.className = 'button subtle';
  passageEncouragement.id = 'passage-encouragement-button';
  passageEncouragement.textContent = 'A little encouragement ♡';
  passageEncouragement.hidden = true;
  document.querySelector('.actions').insertBefore(passageEncouragement, $('finish-button'));
  passageEncouragement.addEventListener('click', showEncouragement);
  const passages = {
    en: {
      everyday: ['There is something lovely about a quiet morning. The light falls softly through the window, a warm cup waits on the table, and the day is still full of possibility. Take your time. Small moments can make a beautiful day.', 'A familiar song, a friendly smile, a walk around the block. Happiness often lives in the little things we almost miss. Leave a little room in your day to notice them, and let the ordinary become something wonderful.'],
      nature: ['The garden wakes slowly in the morning light. A little bird rests on the fence, leaves dance in the breeze, and soft clouds drift across the blue sky. There is no hurry here. Everything grows at its own quiet pace.', 'Follow the path beside the river. Listen to the water, notice the trees, and breathe in the fresh air. Nature reminds us that even the smallest seed can grow into something strong, given a little time and care.'],
      focus: ['You do not need to do everything at once. Choose one small thing, give it your attention, and begin. A steady rhythm is more useful than a perfect start. With every gentle effort, you are making a little more progress.', 'Clear a little space, take a slow breath, and put your hands on the keys. This moment belongs to you. Let distractions wait while you focus on one word, then the next. Confidence is built one small step at a time.'],
      essentials: ['A calm fox jumps over the lazy dog. Practice makes progress! Try these keys: a, s, d, f; j, k, l. Numbers have their place too: 12, 34, 56, 78, 90. Keep your wrists relaxed, and enjoy the rhythm of each word.', 'Hello, world! It is 9:30, and we are ready to practice. Can you type this? Yes, you can. Use commas, periods, and a question mark. A quote says: "Keep going!" Try 100% effort, one gentle keystroke at a time.']
    },
    es: {
      everyday: ['Hay algo hermoso en una mañana tranquila. La luz entra suavemente por la ventana y una taza caliente espera sobre la mesa. El día está lleno de posibilidades. Respira y disfruta de los pequeños momentos.', 'Una canción familiar, una sonrisa y un paseo por el barrio. La felicidad vive en las cosas pequeñas. Deja un poco de espacio en tu día para descubrirlas y disfrutar de cada paso.'],
      nature: ['El jardín despierta con la luz de la mañana. Los pájaros cantan entre los árboles y las hojas bailan con el viento. No hay prisa. Cada flor crece a su propio ritmo, con tiempo y cuidado.'],
      focus: ['No tienes que hacerlo todo a la vez. Elige una pequeña tarea y comienza con calma. Cada intento cuenta. La confianza crece con la práctica y con la atención que dedicas a cada palabra.'],
      essentials: ['¡Hola! ¿Cómo estás? Practica con calma: á, é, í, ó, ú, ñ. Hoy son las 9:30. Los números son 12, 34, 56 y 78. Una pequeña pausa ayuda a encontrar un ritmo cómodo.']
    },
    fr: {
      everyday: ['Il y a quelque chose de doux dans un matin tranquille. La lumière entre par la fenêtre et une tasse chaude attend sur la table. La journée est pleine de possibilités. Prenez votre temps et savourez les petits moments.', 'Une chanson familière, un sourire et une promenade dans le quartier. Le bonheur se cache souvent dans les petites choses. Gardez un peu de place dans votre journée pour les découvrir.'],
      nature: ['Le jardin se réveille dans la lumière du matin. Les oiseaux chantent et les feuilles dansent avec le vent. Ici, rien ne presse. Chaque fleur grandit à son rythme, avec du temps et de la douceur.'],
      focus: ['Vous ne devez pas tout faire à la fois. Choisissez une petite chose et commencez tranquillement. Chaque effort compte. La confiance se construit avec patience, un mot après l’autre.'],
      essentials: ['Bonjour ! Comment allez-vous ? Essayez ces lettres : é, è, ê, à, ç, ù. Il est 9:30. Les nombres sont 12, 34, 56 et 78. Trouvez votre rythme et gardez les mains détendues.']
    },
    de: {
      everyday: ['Ein ruhiger Morgen hat etwas Schönes. Das Licht fällt sanft durch das Fenster, eine warme Tasse wartet auf dem Tisch, und der Tag ist voller Möglichkeiten. Nimm dir Zeit und genieße die kleinen Momente.', 'Ein vertrautes Lied, ein freundliches Lächeln und ein Spaziergang. Das Glück liegt oft in den kleinen Dingen. Lass in deinem Tag etwas Raum, um sie zu entdecken und zu genießen.'],
      nature: ['Der Garten erwacht im Morgenlicht. Ein kleiner Vogel sitzt auf dem Zaun, die Blätter tanzen im Wind und die Wolken ziehen über den Himmel. Hier gibt es keine Eile. Alles wächst in seinem eigenen Tempo.'],
      focus: ['Du musst nicht alles auf einmal schaffen. Wähle eine kleine Aufgabe und beginne in Ruhe. Jeder Versuch zählt. Mit Geduld und regelmäßiger Übung wächst dein Vertrauen, ein Wort nach dem anderen.'],
      essentials: ['Hallo! Wie geht es dir? Übe diese Buchstaben: ä, ö, ü, ß. Es ist 9:30 Uhr. Die Zahlen sind 12, 34, 56 und 78. Bleib entspannt und finde deinen eigenen Rhythmus.']
    },
    zh: {
      everyday: ['安静的早晨总有一种温柔的美。阳光轻轻穿过窗户，一杯热茶放在桌上，新的一天充满了可能。慢慢来，深呼吸，享受生活中小小的美好。每一次练习都是向前的一步。', '一首熟悉的歌，一个友善的微笑，一次轻松的散步。快乐常常藏在平凡的小事里。给自己一点时间，发现身边的美好，让每一天都多一份温暖。'],
      nature: ['花园在晨光中慢慢醒来。小鸟停在树枝上，叶子随着微风轻轻摇动，白云漂过蓝色的天空。这里没有匆忙。每一朵花都按照自己的节奏成长，只需要时间和细心的照顾。'],
      focus: ['你不需要一次完成所有事情。选择一件小事，用心去做，然后慢慢开始。稳定的节奏比完美的起点更重要。每一次温柔的努力，都在帮助你建立信心。相信自己，一步一步向前走。'],
      essentials: ['你好！今天感觉怎么样？让我们一起练习中文输入。请使用你喜欢的输入法，慢慢输入每一个字。现在是九点半，天气很好。别忘了逗号、句号和问号。放松双手，找到自己的节奏。']
    }
  };
  const languageNames = {en:'English',es:'Español',fr:'Français',de:'Deutsch',zh:'中文'};
  let mode = 'countdown', durationMs = 60000, passageIndex = 0;
  let state, timer = null, composing = false, compositionBase = '', audio = null, encouragementTimer = null, petTimer = null, toastTimer = null;
  const historyKey = 'typing-in-your-hands-history-v1';
  let history = [];
  try { const saved = JSON.parse(localStorage.getItem(historyKey) || '[]'); if (Array.isArray(saved)) history = saved.filter(item => item && typeof item.accuracy === 'number').slice(0,20); } catch (_) {}
  const now = () => Date.now();
  function formatted(ms) { const seconds = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
  function target() { const list = passages[$('language-select').value][$('lesson-select').value]; return list[passageIndex % list.length]; }
  function elapsed(time = now()) { return state.start === null ? 0 : Math.max(0, (state.end === null ? time : state.end) - state.start); }
  function correct() { return state.committed + TypingMetrics.correct(state.value, state.target); }
  function speed() { return TypingMetrics.wpm(correct(), elapsed()); }
  function accuracy() { return TypingMetrics.accuracy(state.correctAttempts,state.attempts); }
  function sound(gentle = false) {
    if (!$('sound-toggle').checked) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime((gentle ? 280 : 430) + Math.random()*60,audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(120,audio.currentTime + (gentle ? .045 : .028));
      gain.gain.setValueAtTime(gentle ? .012 : .027,audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime + (gentle ? .065 : .04));
      oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + (gentle ? .07 : .045));
    } catch (_) { /* Audio is optional; typing is never blocked. */ }
  }
  function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'),4000); }
  function drawPassage() {
    const typed = TypingMetrics.characters(state.value), expected = TypingMetrics.characters(state.target);
    const fragment = document.createDocumentFragment();
    expected.forEach((character,index) => { const span = document.createElement('span'); span.textContent = character; if (index < typed.length) span.className = typed[index] === character ? 'correct' : 'incorrect'; else if (index === typed.length) span.className = 'current'; fragment.append(span); });
    $('passage').replaceChildren(fragment);
    $('character-progress').textContent = `${Math.min(typed.length, expected.length)} / ${expected.length} characters`;
    $('progress-fill').style.width = `${Math.min(100,typed.length/expected.length*100)}%`;
    const current = $('passage').querySelector('.current');
    if (current) { const parent = $('passage'); if (current.offsetTop > parent.scrollTop + parent.clientHeight - 65 || current.offsetTop < parent.scrollTop) parent.scrollTop = Math.max(0,current.offsetTop - 50); }
  }
  function renderStats() {
    const english = $('language-select').value === 'en';
    $('speed-stat').hidden = !english; $('result-speed-stat').hidden = !english;
    document.querySelector('.stats').style.gridTemplateColumns = english ? '1fr 1fr 1fr' : '1fr 1fr';
    $('wpm').textContent = Math.round(speed()); $('accuracy').textContent = Math.round(accuracy());
    $('time').textContent = formatted(mode === 'countdown' ? durationMs - elapsed() : elapsed());
    $('time-label').textContent = mode === 'countdown' ? 'TIME REMAINING' : 'TIME ELAPSED';
    $('time-caption').textContent = mode === 'countdown' ? 'A little time, just for you' : 'Your own comfortable pace';
  }
  function loadPassage() {
    state.target = target(); state.value = ''; input.value = '';
    $('passage-accessible').textContent = state.target;
    $('language-label').textContent = languageNames[$('language-select').value];
    $('lesson-label').textContent = $('lesson-select').selectedOptions[0].textContent;
    $('word-count').textContent = $('language-select').value === 'zh' ? `${Array.from(state.target).length} characters` : `${state.target.split(/\s+/).length} words`;
    $('passage').scrollTop = 0; drawPassage();
  }
  function settingsLocked(locked) { ['language-select','lesson-select','duration-input','countdown-mode','stopwatch-mode'].forEach(id => $(id).disabled = locked); document.querySelectorAll('[data-minutes]').forEach(button => button.disabled = locked); }
  function reset(changeText = false) {
    clearInterval(timer); timer = null; composing = false;
    if (changeText) passageIndex++;
    state = {start:null,end:null,lastActivity:null,target:'',value:'',committed:0,attempts:0,correctAttempts:0,errors:{},passages:0,finished:false};
    input.disabled = false; $('finish-button').disabled = true; $('finish-button').textContent = 'Finish session ↗';
    $('session-badge').textContent = '● Ready when you are'; $('typing-hint').textContent = '● Your timer starts with your first keystroke';
    $('focus-prompt').hidden = false; $('accuracy-breakdown').hidden = true; passageEncouragement.hidden = true; settingsLocked(false); loadPassage(); renderStats();
  }
  function checkDeadline(time = now()) {
    if (state.finished) return true;
    const reason = TypingMetrics.expired(mode,state.start,state.lastActivity,time,durationMs);
    if (reason) { finish(reason,reason === 'time' ? state.start + durationMs : state.lastActivity + 60000); return true; }
    return false;
  }
  function beginSession(time = now()) {
    if (state.start !== null) return;
    state.start = time; state.lastActivity = time;
    settingsLocked(true); $('finish-button').disabled = false;
    $('session-badge').textContent = '● Finding your flow';
    $('typing-hint').textContent = mode === 'countdown' ? '● Keep going—new passages arrive as you finish' : '● Your pace. Finish whenever you feel ready';
    timer = setInterval(() => { if (!checkDeadline()) renderStats(); },100);
  }
  function processInput(previous) {
    if (checkDeadline()) { input.value = state.value; return; }
    const next = input.value.normalize('NFC');
    if (next === state.value) return;
    const time = now();
    if (state.start === null && next.length) beginSession(time);
    state.lastActivity = time;
    const change = TypingMetrics.inserted(previous,next), expected = TypingMetrics.characters(state.target);
    change.characters.forEach((character,index) => {
      state.attempts++;
      const expectedCharacter = expected[change.start+index];
      if (character === expectedCharacter) state.correctAttempts++;
      else { const missed = expectedCharacter === undefined ? '[extra]' : expectedCharacter; state.errors[missed] = (state.errors[missed] || 0) + 1; }
    });
    state.value = next; input.value = next; $('focus-prompt').hidden = next.length > 0; drawPassage(); renderStats(); sound();
    if (state.value === state.target) {
      if (mode === 'stopwatch') { state.passages++; finish('passage'); return; }
      state.committed += TypingMetrics.characters(state.target).length; state.passages++; passageIndex++;
      passageEncouragement.hidden = false;
      loadPassage(); renderStats(); toast('Beautiful work! A fresh passage is ready. A little encouragement is here if you like.');
      $('session-badge').textContent = `● ${state.passages} passage${state.passages === 1 ? '' : 's'} completed`;
    }
  }
  input.addEventListener('beforeinput', event => {
    if (checkDeadline()) { event.preventDefault(); return; }
    if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') { event.preventDefault(); toast('This little space is for physical-keyboard practice.'); }
  });
  input.addEventListener('paste',event => { event.preventDefault(); toast('Try typing with your keyboard instead.'); });
  input.addEventListener('drop',event => event.preventDefault());
  input.addEventListener('compositionstart',() => { if (checkDeadline()) return; beginSession(); composing = true; compositionBase = state.value; });
  input.addEventListener('compositionupdate',() => { if (!checkDeadline()) state.lastActivity = now(); });
  input.addEventListener('compositionend',() => { composing = false; processInput(compositionBase); });
  input.addEventListener('input',event => { if (!composing && !event.isComposing) processInput(state.value); });
  function finish(reason = 'manual', endTime = now()) {
    if (state.finished || state.start === null) return;
    state.end = endTime; state.finished = true; clearInterval(timer); timer = null; input.disabled = true; settingsLocked(false); renderStats();
    $('session-badge').textContent = '● A little progress made'; $('typing-hint').textContent = '● Well done. Take a breath and enjoy your progress.';
    $('finish-button').textContent = 'Feedback & results ↗'; $('finish-button').disabled = false;
    $('result-reason').textContent = reason === 'time' ? 'Your practice time is up. Every little effort counts.' : reason === 'idle' ? 'You’ve been away for over a minute, so we stopped your stopwatch.' : 'A little practice, and a step in the right direction.';
    $('result-wpm').textContent = Math.round(speed()); $('result-accuracy').textContent = `${Math.round(accuracy())}%`; $('result-time').textContent = formatted(elapsed());
    const language = $('language-select').value, lesson = $('lesson-select').value;
    const previous = history.find(item => item.language === language && item.lesson === lesson && item.mode === mode && item.attempts >= 30 && item.duration >= 15000);
    $('result-feedback').textContent = TypingMetrics.feedback(accuracy(),speed(),elapsed()/60000,language === 'en', {attempts:state.attempts,correctAttempts:state.correctAttempts,errors:state.errors,previous});
    $('accuracy-breakdown').textContent = `${state.correctAttempts} correct insertion attempts out of ${state.attempts} total attempts (${accuracy().toFixed(1)}%). ${state.attempts-state.correctAttempts} incorrect attempts. Correcting a mistake does not erase it from accuracy. Speed counts ${correct()} currently correct characters across all passages, including spaces and punctuation; backspace and retyping never double-count the same character.`;
    $('accuracy-breakdown').hidden = true;
    history.unshift({date:new Date().toISOString(),language,lesson,mode,attempts:state.attempts,accuracy:accuracy(),wpm:language === 'en' ? speed() : null,duration:elapsed(),passages:state.passages}); history = history.slice(0,20);
    try { localStorage.setItem(historyKey,JSON.stringify(history)); } catch (_) {}
    $('results-dialog').showModal();
    if (reason === 'time') showEncouragement();
  }
  $('finish-button').addEventListener('click',() => { if (state.finished) $('results-dialog').showModal(); else finish(); });
  $('restart-button').addEventListener('click',() => { cancelEncouragement(); reset(); input.focus(); });
  $('new-text-button').addEventListener('click',() => { cancelEncouragement(); reset(true); input.focus(); });
  $('practice-again-button').addEventListener('click',() => { $('results-dialog').close(); reset(true); input.focus(); });
  $('view-accuracy-button').addEventListener('click',() => { $('accuracy-breakdown').hidden = !$('accuracy-breakdown').hidden; });
  ['language-select','lesson-select'].forEach(id => $(id).addEventListener('change',() => { passageIndex = 0; reset(); if ($('language-select').value === 'zh') toast('Use your preferred Chinese IME. We check characters only after composition is committed.'); }));
  function setMode(next) { mode = next; $('countdown-mode').classList.toggle('selected',mode === 'countdown'); $('stopwatch-mode').classList.toggle('selected',mode === 'stopwatch'); $('countdown-mode').setAttribute('aria-pressed',String(mode === 'countdown')); $('stopwatch-mode').setAttribute('aria-pressed',String(mode === 'stopwatch')); $('duration-controls').hidden = mode !== 'countdown'; $('stopwatch-note').hidden = mode !== 'stopwatch'; reset(); }
  $('countdown-mode').addEventListener('click',() => setMode('countdown')); $('stopwatch-mode').addEventListener('click',() => setMode('stopwatch'));
  function setDuration(minutes) { const valid = Number.isFinite(minutes) && minutes >= .1 && minutes <= 120; if (!valid) { $('duration-input').value = durationMs/60000; toast('Choose a duration between 0.1 and 120 minutes.'); return; } durationMs = minutes*60000; $('duration-input').value = minutes; document.querySelectorAll('[data-minutes]').forEach(button => { const selected = Number(button.dataset.minutes) === minutes; button.classList.toggle('selected',selected); button.setAttribute('aria-pressed',String(selected)); }); reset(); }
  $('duration-input').addEventListener('change',() => setDuration(Number($('duration-input').value)));
  document.querySelectorAll('[data-minutes]').forEach(button => button.addEventListener('click',() => setDuration(Number(button.dataset.minutes))));
  const encouragements = [
    ['Every small step is progress. Trust your hands, enjoy the rhythm, and keep growing at your own pace.','每一个小小的步伐都是进步。相信自己的双手，享受节奏，按照自己的步调慢慢成长。'],
    ['You showed up for yourself today. That matters more than any number. Take a breath and celebrate your effort.','今天你为自己付出了努力。这比任何数字都更重要。深呼吸，为自己的努力感到骄傲。'],
    ['Your fingers are learning something new with every word. Be kind to yourself; confidence takes practice.','每一个词都让你的手指学到新的东西。温柔地对待自己，信心来自一次又一次的练习。']
  ];
  function cancelEncouragement() { clearTimeout(encouragementTimer); encouragementTimer = null; if ($('encouragement-dialog').open) $('encouragement-dialog').close(); }
  function showEncouragement() {
    cancelEncouragement(); const [english,chinese] = encouragements[Math.floor(Math.random()*encouragements.length)];
    $('encouragement-english').textContent = ''; $('encouragement-chinese').textContent = chinese; $('encouragement-dialog').showModal();
    let index = 0; const characters = Array.from(english);
    function type() {
      if (!$('encouragement-dialog').open) return;
      const character = characters[index++];
      $('encouragement-english').textContent += character;
      if (!/\s/.test(character)) sound(true);
      if (index < characters.length) encouragementTimer = setTimeout(type,TypingMetrics.encouragementDelay(character));
      else encouragementTimer = null;
    }
    encouragementTimer = setTimeout(type,400);
  }
  $('encouragement-button').addEventListener('click',showEncouragement);
  $('cancel-encouragement').addEventListener('click',cancelEncouragement); $('encouragement-done').addEventListener('click',cancelEncouragement);
  $('encouragement-dialog').addEventListener('cancel',() => { clearTimeout(encouragementTimer); encouragementTimer = null; });
  $('encouragement-dialog').addEventListener('close',() => { clearTimeout(encouragementTimer); encouragementTimer = null; });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click',() => $(button.dataset.close).close()));
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click',event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) { dialog.close(); if (dialog.id === 'encouragement-dialog') cancelEncouragement(); } } }));
  function renderHistory() {
    $('history-list').replaceChildren();
    if (!history.length) { const empty = document.createElement('p'); empty.textContent = 'Your first little milestone is waiting. Try a practice session!'; $('history-list').append(empty); return; }
    history.forEach(item => { const row = document.createElement('div'); row.className = 'history-row'; const label = document.createElement('div'); label.textContent = languageNames[item.language] || 'Practice'; const date = document.createElement('small'); date.textContent = new Date(item.date).toLocaleString(); label.append(date); const stats = document.createElement('span'); stats.textContent = `${Math.round(item.accuracy)}% accuracy · ${formatted(item.duration)}${item.wpm === null ? '' : ` · ${Math.round(item.wpm)} WPM`}`; row.append(label,stats); $('history-list').append(row); });
  }
  $('history-nav').addEventListener('click',() => { renderHistory(); $('history-dialog').showModal(); });
  $('clear-history-button').addEventListener('click',() => { history = []; try { localStorage.removeItem(historyKey); } catch (_) {} renderHistory(); });
  $('practice-nav').addEventListener('click',() => input.focus());
  $('lessons-nav').addEventListener('click',() => { $('lesson-select').focus(); toast(state.start !== null && !state.finished ? 'Finish or restart your session to choose a new lesson.' : 'Choose a lesson in Make it yours.'); });
  const keyRows = [
    [['`','Backquote'],['1','Digit1'],['2','Digit2'],['3','Digit3'],['4','Digit4'],['5','Digit5'],['6','Digit6'],['7','Digit7'],['8','Digit8'],['9','Digit9'],['0','Digit0'],['−','Minus'],['=','Equal'],['delete','Backspace','wide']],
    [['tab','Tab','wide'],['Q','KeyQ'],['W','KeyW'],['E','KeyE'],['R','KeyR'],['T','KeyT'],['Y','KeyY'],['U','KeyU'],['I','KeyI'],['O','KeyO'],['P','KeyP'],['[','BracketLeft'],[']','BracketRight'],['\\','Backslash']],
    [['caps','CapsLock','wide'],['A','KeyA'],['S','KeyS'],['D','KeyD'],['F','KeyF'],['G','KeyG'],['H','KeyH'],['J','KeyJ'],['K','KeyK'],['L','KeyL'],[';','Semicolon'],["'",'Quote'],['return','Enter','wide']],
    [['shift','ShiftLeft','wide'],['Z','KeyZ'],['X','KeyX'],['C','KeyC'],['V','KeyV'],['B','KeyB'],['N','KeyN'],['M','KeyM'],[',','Comma'],['.','Period'],['/','Slash'],['shift','ShiftRight','wide']],
    [['ctrl','ControlLeft'],['alt','AltLeft'],['⌘','MetaLeft'],['space','Space','space'],['⌘','MetaRight'],['alt','AltRight'],['ctrl','ControlRight']]
  ];
  const keys = new Map();
  keyRows.forEach(row => { const container = document.createElement('div'); container.className = 'key-row'; row.forEach(([label,code,size]) => { const key = document.createElement('span'); key.className = `key ${size || ''}${['KeyA','KeyS','KeyD','KeyF','KeyJ','KeyK','KeyL','Semicolon'].includes(code) ? ' home' : ''}`; key.textContent = label; keys.set(code,key); container.append(key); }); $('keyboard').append(container); });
  function recordActivity() { if (!checkDeadline() && state.start !== null) state.lastActivity = now(); }
  document.addEventListener('pointerdown',recordActivity);
  document.addEventListener('keydown',event => { recordActivity(); keys.get(event.code)?.classList.add('pressed'); });
  document.addEventListener('keyup',event => { keys.get(event.code)?.classList.remove('pressed'); });
  window.addEventListener('blur',() => keys.forEach(key => key.classList.remove('pressed')));
  document.addEventListener('visibilitychange',() => { if (!document.hidden) checkDeadline(); });
  const petNames = {cat:'Miso',bunny:'Clover',fox:'Maple',bear:'Bruno'};
  const petMessages = {cat:['A friendly tail swish.','A tiny head nuzzle.','A lovely big stretch.','One gentle paw hello.'],bunny:['A little happy hop!','Those ears are listening.','A curious nose twitch.','A joyful bunny binky!'],fox:['A fluffy tail hello.','A playful little pounce.','A curious listening tilt.','Time for a cozy curl.'],bear:['A big little wave.','A calm belly breath.','A gentle happy sway.','A sleepy, friendly nod.']};
  let petAnimation = 0;
  function drawPet() { clearTimeout(petTimer); petAnimation = 0; const species = $('pet-select').value; $('pet-art').className = `pet ${species}`; $('pet-art').innerHTML = '<span class="tail"></span><span class="body"></span><span class="belly"></span><span class="head"><span class="ear left"></span><span class="ear right"></span><span class="eye left"></span><span class="eye right"></span><span class="nose"></span><span class="mouth"></span><span class="cheek left"></span><span class="cheek right"></span><span class="whisker left"></span><span class="whisker right"></span></span><span class="paw left"></span><span class="paw right"></span>'; $('pet-title').textContent = `Meet ${petNames[species]}.`; $('pet-button').setAttribute('aria-label',`Play with ${petNames[species]} the ${species}`); $('pet-message').textContent = 'Good things take a little practice.'; }
  $('pet-select').addEventListener('change',drawPet);
  $('pet-button').addEventListener('click',() => { const species = $('pet-select').value, animation = petAnimation++ % 4; clearTimeout(petTimer); $('pet-art').className = `pet ${species}`; void $('pet-art').offsetWidth; $('pet-art').classList.add(`anim-${animation}`); $('pet-message').textContent = petMessages[species][animation]; petTimer = setTimeout(() => { $('pet-art').className = `pet ${species}`; },2600); });
  drawPet(); setMode('stopwatch');
})();
