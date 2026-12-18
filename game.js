(() => {
  const $ = id => document.getElementById(id);
  const store = {
    read(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
    write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  };
  let player = 0, bot = 0, time = 60, running = false, power = 1, coins = store.read('jb-coins', 0), best = store.read('jb-best', 0);
  let timerId = null, botId = null;
  const difficulty = { easy: [2.4, 3.4], normal: [4.1, 5.4], hard: [6.0, 7.6] };
  const cost = () => 25 * power;
  function setCharacter() {
    const isMom = $('characterChoice').value === 'mom';
    $('playerAvatar').classList.toggle('mom', isMom);
    $('playerName').textContent = isMom ? 'МАМА КИРИЛЛА' : 'ИГРОК';
  }
  const weight = taps => 50 + taps * 0.35;
  const size = taps => Math.min(1.95, 1 + taps / 220);
  function update() {
    $('playerScore').textContent = player; $('botScore').textContent = bot; $('timer').textContent = time;
    $('playerWeight').textContent = weight(player).toFixed(1) + ' кг';
    $('botWeight').textContent = weight(bot).toFixed(1) + ' кг';
    $('playerAvatar').style.setProperty('--size', size(player));
    $('botAvatar').style.setProperty('--size', size(bot));
    $('playerMeter').style.width = Math.min(100, player / Math.max(1, player + bot) * 100) + '%';
    $('botMeter').style.width = Math.min(100, bot / Math.max(1, player + bot) * 100) + '%';
    $('coins').textContent = coins; $('best').textContent = best; $('power').textContent = power;
    $('upgradeCost').textContent = cost(); $('upgrade').disabled = coins < cost();
  }
  function finish() {
    running = false; clearInterval(timerId); clearInterval(botId); $('tap').disabled = true;
    const won = player > bot, lost = player < bot;
    const reward = won ? 20 : lost ? 5 : 10;
    coins += reward; store.write('jb-coins', coins);
    if (player > best) { best = player; store.write('jb-best', best); }
    $('resultEmoji').textContent = won ? '🏆' : lost ? '🤖' : '🤝';
    $('resultTitle').textContent = won ? 'ТЫ ПОБЕДИЛ!' : lost ? 'БОТ ПОБЕДИЛ!' : 'НИЧЬЯ!';
    $('resultText').textContent = 'Счёт ' + player + ' : ' + bot + '. Награда: +' + reward + ' монет.';
    $('result').classList.add('show'); $('start').textContent = 'БОЙ ЗАВЕРШЁН';
    update();
  }
  function start() {
    if (running) return;
    player = 0; bot = 0; time = Number($('duration').value); running = true;
    $('result').classList.remove('show'); $('tap').disabled = false; $('start').textContent = '⚔ БОЙ ИДЁТ';
    $('duration').disabled = true; $('difficulty').disabled = true; update();
    timerId = setInterval(() => { time--; update(); if (time <= 0) finish(); }, 1000);
    const [min, max] = difficulty[$('difficulty').value];
    botId = setInterval(() => { if (!running) return; bot += Math.random() < .25 ? 2 : 1; update(); }, 1000 / ((min + max) / 2));
  }
  function tap() {
    if (!running) return;
    player += power; update();
    const avatar = $('playerAvatar'); avatar.classList.remove('bounce'); void avatar.offsetWidth; avatar.classList.add('bounce');
  }
  $('characterChoice').addEventListener('change', setCharacter);
  setCharacter();
  $('tap').addEventListener('click', tap);
  document.addEventListener('keydown', e => { if (e.code === 'Space' && running) { e.preventDefault(); tap(); } });
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', () => { $('result').classList.remove('show'); $('start').textContent = '▶ НАЧАТЬ БОЙ'; $('duration').disabled = false; $('difficulty').disabled = false; start(); });
  $('upgrade').addEventListener('click', () => { if (running || coins < cost()) return; coins -= cost(); power++; store.write('jb-coins', coins); update(); });
  $('duration').addEventListener('change', () => { if (!running) { time = Number($('duration').value); update(); } });
  update();
})();