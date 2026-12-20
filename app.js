'use strict';

const LEVELS = [
  { label: '모름', short: '모름', color: 'var(--l0)' },
  { label: '이름을 들어봄', short: '이름', color: 'var(--l1)' },
  { label: '출연작을 앎', short: '출연작', color: 'var(--l2)' },
  { label: 'SNS 팔로우를 함', short: '팔로우', color: 'var(--l3)' },
  { label: '실물을 봄', short: '실물', color: 'var(--l4)' },
  { label: '팬미팅을 감', short: '팬미팅', color: 'var(--l5)' },
];
const STORAGE_KEY = 'bangdream-voice-experience-v1';
const SHARE_VERSION = '2';
const $ = id => document.getElementById(id);
const normalize = text => String(text).normalize('NFKC').toLowerCase().replace(/\s+/g, '');
const roles = window.BAND_DATA.flatMap(band => band.members.map((member, index) => ({
  id: member[4] || `${band.id}:${index}`, alias: member[5] || '', bandId: band.id, bandName: band.name,
  name: member[0], japanese: member[1], role: member[2], roleJapanese: member[3],
})));
const voices = roles.filter((role, i) => roles.findIndex(other => other.id === role.id) === i);
const voiceIds = new Set(voices.map(voice => voice.id));
let scores = {};

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== 1 || typeof saved.scores !== 'object' || !saved.scores) return {};
    return Object.fromEntries(Object.entries(saved.scores).filter(([id, value]) => voiceIds.has(id) && Number.isInteger(value) && value >= 1 && value <= 5));
  } catch { return {}; }
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, scores })); } catch { /* Browsers can disable storage. */ }
}

function readShared() {
  try {
    const url = new URL(location.href);
    const encoded = url.searchParams.get('r');
    const version = url.searchParams.get('v');
    const expected = version === '1' ? 55 : version === SHARE_VERSION ? voices.length : 0;
    if (!encoded || encoded.length !== expected || !/^[0-5]+$/.test(encoded)) return null;
    return Object.fromEntries(voices.flatMap((voice, index) => Number(encoded[index]) ? [[voice.id, Number(encoded[index])]] : []));
  } catch { return null; }
}

function clearSharedQuery() {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has('r') && !url.searchParams.has('v')) return;
    url.searchParams.delete('r');
    url.searchParams.delete('v');
    history.replaceState(null, '', url);
  } catch { /* Some file:// browsers cannot update history. */ }
}

function shareUrl() {
  const url = new URL(location.href);
  url.searchParams.set('v', SHARE_VERSION);
  url.searchParams.set('r', voices.map(voice => scores[voice.id] || 0).join(''));
  url.hash = '';
  return url.href;
}

async function copyLink() {
  const page = new URL(location.href);
  if (page.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(page.hostname)) {
    $('message').textContent = '공유 링크는 GitHub Pages에 올린 뒤 사용할 수 있어요.';
    return;
  }
  const url = shareUrl();
  try {
    if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(url);
    $('message').textContent = '결과 링크를 복사했어요.';
  } catch {
    window.prompt('아래 결과 링크를 복사해 주세요.', url);
    $('message').textContent = '링크에는 현재 선택한 단계가 포함됩니다.';
  }
}

function setupLevels() {
  LEVELS.forEach((level, index) => {
    const count = document.createElement('div');
    count.className = 'count-item';
    count.style.setProperty('--level-color', level.color);
    const swatch = document.createElement('span');
    swatch.className = 'count-swatch';
    const label = document.createElement('span');
    label.textContent = level.short;
    const number = document.createElement('strong');
    number.id = `count-${index}`;
    number.textContent = '0명';
    count.append(swatch, label, number);
    $('level-counts').append(count);
    if (index) {
      const guide = document.createElement('div');
      guide.className = 'guide-item';
      guide.style.setProperty('--level-color', level.color);
      const step = document.createElement('span');
      step.className = 'step';
      step.textContent = `${index}점`;
      const name = document.createElement('strong');
      name.textContent = level.label;
      guide.append(step, name);
      $('level-guide').append(guide);
    }
  });
}

function updateStats() {
  const counts = Array(LEVELS.length).fill(0);
  let total = 0;
  voices.forEach(voice => { const value = scores[voice.id] || 0; counts[value]++; total += value; });
  $('total-score').textContent = total.toLocaleString('ko-KR');
  $('score-max').textContent = ` / ${voices.length * 5}점`;
  $('known-count').textContent = `알고 있는 성우 ${voices.length - counts[0]} / ${voices.length}명`;
  counts.forEach((count, index) => { $(`count-${index}`).textContent = `${count}명`; });
}

function setScore(voice, value, card, select) {
  if (!Number.isInteger(value) || value < 0 || value >= LEVELS.length) return;
  if (value === 0) delete scores[voice.id]; else scores[voice.id] = value;
  clearSharedQuery();
  save();
  card.dataset.level = String(value);
  card.style.setProperty('--level-color', LEVELS[value].color);
  select.style.setProperty('--level-color', LEVELS[value].color);
  updateStats();
  if (roles.some(item => item !== voice && item.id === voice.id)) {
    render();
    return;
  }
  const bandVoices = roles.filter(item => item.bandId === voice.bandId);
  const count = bandVoices.filter(item => scores[item.id] > 0).length;
  const display = document.getElementById(`known-${voice.bandId}`);
  if (display) display.textContent = `${count} / ${bandVoices.length}명 기록`;
  $('message').textContent = '';
}

function cardFor(voice) {
  const current = scores[voice.id] || 0;
  const card = document.createElement('article');
  card.className = 'voice-card';
  card.dataset.level = String(current);
  card.style.setProperty('--level-color', LEVELS[current].color);
  const role = document.createElement('p');
  role.className = 'voice-role';
  role.textContent = `${voice.role} 역`;
  const name = document.createElement('h4');
  name.textContent = voice.name;
  const japanese = document.createElement('p');
  japanese.className = 'voice-jp';
  japanese.textContent = voice.japanese === voice.name ? '\u00a0' : voice.japanese;
  const select = document.createElement('select');
  select.className = 'voice-select';
  select.setAttribute('aria-label', `${voice.name} 경험 단계`);
  select.style.setProperty('--level-color', LEVELS[current].color);
  LEVELS.forEach((level, value) => {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = value ? `${value}점 · ${level.label}` : '0점 · 모름';
    select.append(option);
  });
  select.value = String(current);
  select.addEventListener('change', () => setScore(voice, Number(select.value), card, select));
  const portrait = document.createElement('div');
  portrait.className = 'voice-portrait';
  portrait.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('span');
  fallback.textContent = voice.name.trim().charAt(0);
  portrait.append(fallback);
  const imageUrl = window.VOICE_PORTRAITS[voice.id];
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    fallback.hidden = true;
    image.addEventListener('error', () => { image.hidden = true; fallback.hidden = false; });
    portrait.append(image);
  }
  card.append(role, name, japanese, select, portrait);
  return card;
}

function render() {
  const query = normalize($('search').value);
  const selected = $('band-filter').value;
  $('cast-list').replaceChildren();
  $('band-nav').replaceChildren();
  const visible = new Set();
  let previousSeries;
  window.BAND_DATA.forEach(band => {
    const series = band.series || '뱅드림';
    if (selected !== 'all' && selected !== band.id && selected !== series) return;
    const group = roles.filter(voice => voice.bandId === band.id &&
      normalize([voice.name, voice.japanese, voice.role, voice.roleJapanese, band.name, band.label, band.aliases, voice.alias, series, series === '뱅드림' ? 'bang dream' : 'love live ラブライブ'].join(' ')).includes(query));
    if (!group.length) return;
    group.forEach(voice => visible.add(voice.id));
    if (series !== previousSeries) {
      const heading = document.createElement('h2');
      heading.className = 'series-heading';
      heading.textContent = series;
      $('cast-list').append(heading);
      previousSeries = series;
    }
    const link = document.createElement('a');
    link.href = `#band-${band.id}`;
    link.textContent = band.name;
    $('band-nav').append(link);
    const section = document.createElement('section');
    section.className = 'band-section';
    section.id = `band-${band.id}`;
    section.style.setProperty('--band-color', band.color);
    const heading = document.createElement('div');
    heading.className = 'band-heading';
    const mark = document.createElement('div');
    mark.className = 'band-mark';
    const title = document.createElement('h3');
    title.textContent = band.name;
    const translated = document.createElement('small');
    translated.textContent = band.label;
    title.append(translated);
    const count = document.createElement('span');
    count.id = `known-${band.id}`;
    const bandVoices = roles.filter(voice => voice.bandId === band.id);
    count.textContent = `${bandVoices.filter(voice => scores[voice.id] > 0).length} / ${bandVoices.length}명 기록`;
    heading.append(mark, title, count);
    const grid = document.createElement('div');
    grid.className = 'voice-grid';
    group.forEach(voice => grid.append(cardFor(voice)));
    section.append(heading, grid);
    $('cast-list').append(section);
  });
  $('visible-count').textContent = `${visible.size}명 표시 중`;
  $('no-results').hidden = visible.size !== 0;
}

if (!voices.length || voices.length !== voiceIds.size) throw new Error('Invalid or duplicate cast IDs');
scores = readShared() ?? readSaved();
setupLevels();
window.BAND_DATA.forEach(band => {
  const option = document.createElement('option');
  option.value = band.id;
  option.textContent = `${band.name} (${band.label})`;
  $('band-filter').append(option);
});
$('search').addEventListener('input', render);
$('band-filter').addEventListener('change', render);
$('share').addEventListener('click', copyLink);
$('reset').addEventListener('click', () => {
  if (!confirm('모든 성우의 경험 단계를 초기화할까요?')) return;
  scores = {};
  clearSharedQuery();
  save();
  updateStats();
  render();
  $('message').textContent = '기록을 초기화했어요.';
});
if (readShared()) $('message').textContent = '공유 링크의 결과를 불러왔어요.';
updateStats();
render();
