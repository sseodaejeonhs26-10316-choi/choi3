/* 공식 XLSX 원본에서 추출한 2025년 말 공공데이터: data.js 참조.
   area: km², population: 명(천 명 단위 공표), cars: 대(천 대 단위 공표), 길이: km.
   road에는 미개통·미개설을 포함하며, 포장률의 분모는 opened(개통 연장). */
const regions = ROAD_DATA.regions;
const pavedRate = region => region.paved / region.opened * 100;

const metrics = {
  area: { label:'면적당 도로연장', unit:'km/km²', description:'땅의 넓이 1km²당 도로 길이입니다. 지역 면적에 비해 도로가 얼마나 있는지 보여줘요.', value:r=>r.road/r.area },
  population: { label:'인구당 도로연장', unit:'km/천 명', description:'주민 1,000명당 도로 길이입니다. 주민 수에 비해 도로가 얼마나 있는지 보여줘요.', value:r=>r.road/r.population*1000 },
  cars: { label:'자동차당 도로연장', unit:'km/천 대', description:'등록 자동차 1,000대당 도로 길이입니다. 자동차 수에 비해 도로가 얼마나 있는지 보여줘요.', value:r=>r.road/r.cars*1000 }
};
let metric = 'area';
let selectedId = 'gangwon';
let ascending = false;
const $ = id => document.getElementById(id);
const number = (n, digits=0) => n.toLocaleString('ko-KR', { minimumFractionDigits:digits, maximumFractionDigits:digits });
const ranked = () => [...regions].sort((a,b)=>metrics[metric].value(b)-metrics[metric].value(a));
const rankOf = region => {
  const value = metrics[metric].value(region);
  return 1 + regions.filter(r=>metrics[metric].value(r)>value).length;
};

// 높은 보급 수준은 빨강, 낮은 보급 수준은 파랑으로 표시합니다.
// 순위 백분위로 색을 정해 값의 분포가 치우쳐도 지역 차이를 볼 수 있게 합니다.
function colorFor(region) {
  const position = (rankOf(region)-1)/(regions.length-1);
  const start = position<0.5 ? [234,177,167] : [243,236,232];
  const end = position<0.5 ? [243,236,232] : [94,159,206];
  const t = position<0.5 ? position*2 : (position-.5)*2;
  return `rgb(${start.map((v,i)=>Math.round(v+(end[i]-v)*t)).join(',')})`;
}

function selectRegion(id, showDetail = false) {
  selectedId = id;
  renderMap();
  renderDetail();
  renderRanking();
  saveViewState();
  if (showDetail && window.matchMedia('(max-width: 680px)').matches) {
    revealSection('detail-title');
  }
}

function revealSection(id) {
  const target = $(id);
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

let mapInitialized = false;
function renderMap() {
  const container = $('region-map');
  if(!mapInitialized) {
    const features = new Map(KOREA_MAP.features.map(feature=>[feature.id,feature]));
    const shapes = regions.map(r=>{
      const feature = features.get(r.id);
      return `<g class="province-region" data-region="${r.id}" role="button" tabindex="0"><title></title><path d="${feature.path}" fill-rule="evenodd" /></g>`;
    }).join('');
    const labels = regions.map(r=>{
      const feature = features.get(r.id);
      const [x,y] = feature.label;
      const [ax,ay] = feature.anchor;
      const leader = Math.hypot(x-ax,y-ay)>20 ? `<path class="map-leader" d="M${ax},${ay}L${x},${y}"/><circle class="map-anchor" cx="${ax}" cy="${ay}" r="2.5"/>` : '';
      return `<g class="map-label" data-region="${r.id}" aria-hidden="true">${leader}<rect class="map-label-hit" x="${x-23}" y="${y-22}" width="46" height="44" rx="8"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${r.name}</text></g>`;
    }).join('');
    const islands = KOREA_MAP.islandLabels.map(island=>`<g class="island-label" data-region="gyeongbuk" aria-hidden="true"><circle cx="${island.point[0]}" cy="${island.point[1]}" r="3"/><text x="${island.point[0]}" y="${island.point[1]-11}" text-anchor="middle">${island.name}</text></g>`).join('');
    container.innerHTML = `<svg class="korea-map" viewBox="0 0 ${KOREA_MAP.width} ${KOREA_MAP.height}" role="group" aria-label="2025년 말 대한민국 시도 경계 지도"><desc>실제 행정 경계를 간소화한 지도입니다. 북쪽이 위이며 제주도와 도서 지역은 원래 위치에 표시합니다. 시도 경계는 Tab 키로 이동하고 Enter 또는 스페이스 키로 선택할 수 있습니다.</desc><text class="sea-label" x="60" y="370">서해</text><text class="sea-label" x="465" y="355">동해</text><text class="north-label" x="563" y="50">N</text><path class="north-line" d="M563,62v25M558,69l5,-7l5,7"/>${shapes}${labels}${islands}</svg>`;
    $('map-region-select').innerHTML = regions.map(r=>`<option value="${r.id}">${r.fullName}</option>`).join('');
    mapInitialized = true;
  }
  // Update existing paths instead of rebuilding them so keyboard focus is retained.
  container.querySelectorAll('.province-region').forEach(group=>{
    const r = regions.find(region=>region.id===group.dataset.region);
    const description = `${r.fullName}, ${metrics[metric].label} ${number(metrics[metric].value(r),2)} ${metrics[metric].unit}, 전국 시도 ${rankOf(r)}위`;
    group.setAttribute('fill',colorFor(r));
    group.setAttribute('aria-pressed',String(r.id===selectedId));
    group.setAttribute('aria-label',description);
    group.querySelector('title').textContent = description;
  });
  container.querySelectorAll('[data-region]').forEach(group=>group.classList.toggle('is-selected',group.dataset.region===selectedId));
  $('map-region-select').value = selectedId;
  const selected = regions.find(r=>r.id===selectedId);
  $('map-selection').textContent = `${selected.fullName} · ${number(metrics[metric].value(selected),2)} ${metrics[metric].unit}`;
}

function renderDetail() {
  const r = regions.find(r=>r.id===selectedId);
  const m = metrics[metric];
  const mean = regions.reduce((sum,r)=>sum+m.value(r),0)/regions.length;
  const delta = (m.value(r)/mean-1)*100;
  $('detail-title').textContent = r.name;
  $('detail-full-name').textContent = r.fullName;
  $('compare-selected').textContent = `${r.name} 비교하기`;
  $('detail-rank').textContent = `시·도 ${rankOf(r)}위 / 17개`;
  $('detail-metric-label').textContent = m.label;
  $('detail-value').textContent = number(m.value(r),2);
  $('detail-unit').textContent = m.unit;
  $('detail-relative').textContent = `17개 시·도 단순 평균보다 ${number(Math.abs(delta),1)}% ${delta>=0?'높아요':'낮아요'}.`;
  $('basic-stats').innerHTML = [['면적',`${number(r.area)} km²`],['주민등록인구',`${number(r.population/1000)}천 명`],['자동차 등록',`${number(r.cars/1000)}천 대`],['전체 도로연장',`${number(r.road,3)} km`]].map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  const paved = pavedRate(r);
  $('paved-rate').textContent = `${number(paved,1)}%`;
  $('paved-bar').style.width = `${paved}%`;
  $('quality-description').textContent = `포장 ${number(r.paved,3)} km · 미포장 ${number(r.unpaved,3)} km (${number(r.unpaved/r.opened*100,1)}%)`;
  $('unopened-description').textContent = `미개통 ${number(r.unopened,3)} km · 미개설 ${number(r.unbuilt,3)} km`;
  $('detail-source').textContent = `${ROAD_DATA.metadata.year}년 말 기준 · 국토교통부 원본 자료`;
}

function renderRanking() {
  const query = $('region-search').value.trim().replace(/\s/g,'');
  let rows = ranked();
  if(ascending) rows.reverse();
  rows = rows.filter(r=>r.name.includes(query)||r.fullName.includes(query));
  $('ranking-unit').textContent = metrics[metric].unit;
  $('ranking-body').innerHTML = rows.map(r=>`<tr class="${r.id===selectedId?'selected':''}"><td>${rankOf(r)}</td><td><button type="button" data-rank-region="${r.id}" aria-label="${r.fullName} 상세 보기">${r.name}</button></td><td>${number(metrics[metric].value(r),2)}</td></tr>`).join('');
  $('search-empty').hidden = rows.length>0;
  $('sort-button').textContent = ascending?'높은 순 보기':'낮은 순 보기';
}

function renderComparison() {
  const a = regions.find(r=>r.id===$('compare-a').value);
  const b = regions.find(r=>r.id===$('compare-b').value);
  const m = metrics[metric];
  const max = Math.max(m.value(a),m.value(b));
  $('compare-metric').textContent = `${m.label} · ${m.unit}`;
  $('compare-chart').innerHTML = [a,b].map(r=>`<div class="compare-row"><div class="bar-label"><span>${r.name}</span><strong>${number(m.value(r),2)}</strong></div><div class="compare-track"><div class="compare-fill" style="width:${m.value(r)/max*100}%"></div></div></div>`).join('');
  $('compare-summary').textContent = describeDifference(a,b,m);
  $('compare-insights').replaceChildren(...Object.values(metrics).map(item=>{
    const li = document.createElement('li');
    li.textContent = describeDifference(a,b,item);
    return li;
  }));
  $('compare-insights').hidden = a.id === b.id;
  $('export-status').textContent = '';
  $('compare-table-head').innerHTML = `<tr><th scope="col">지표</th><th scope="col">${a.name}</th><th scope="col">${b.name}</th></tr>`;
  const rows = Object.values(metrics).map(item=>[`${item.label} (${item.unit})`,number(item.value(a),2),number(item.value(b),2)]);
  rows.push(['포장률 (개통 도로 기준)',`${number(pavedRate(a),1)}%`,`${number(pavedRate(b),1)}%`]);
  $('compare-table-body').innerHTML = rows.map(([label,av,bv])=>`<tr><th scope="row">${label}</th><td>${av}</td><td>${bv}</td></tr>`).join('');
  saveViewState();
}

function render() {
  document.querySelectorAll('[data-metric]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.metric===metric)));
  $('metric-description').textContent = metrics[metric].description;
  renderMap();renderDetail();renderRanking();renderComparison();
}

for(const id of ['compare-a','compare-b']) {
  $(id).innerHTML = regions.map(r=>`<option value="${r.id}">${r.name}</option>`).join('');
  $(id).addEventListener('change',renderComparison);
}
$('compare-a').value = 'seoul';
$('compare-b').value = 'gangwon';
document.querySelectorAll('[data-metric]').forEach(button=>button.addEventListener('click',()=>{metric=button.dataset.metric;render();}));
$('region-map').addEventListener('click',event=>{const region=event.target.closest('[data-region]');if(region)selectRegion(region.dataset.region, true);});
$('region-map').addEventListener('keydown',event=>{
  const region = event.target.closest('.province-region');
  if(region && (event.key==='Enter' || event.key===' ')) {
    event.preventDefault();
    selectRegion(region.dataset.region, true);
  }
});
$('map-region-select').addEventListener('change',event=>selectRegion(event.target.value));
$('ranking-body').addEventListener('click',event=>{
  const button = event.target.closest('[data-rank-region]');
  if(button) {
    const id = button.dataset.rankRegion;
    selectRegion(id, true);
    if (!window.matchMedia('(max-width: 680px)').matches) {
      $('ranking-body').querySelector(`[data-rank-region="${id}"]`)?.focus();
    }
  }
});
$('sort-button').addEventListener('click',()=>{ascending=!ascending;renderRanking();saveViewState();});
$('region-search').addEventListener('input',renderRanking);
$('show-detail').addEventListener('click',()=>revealSection('detail-title'));
$('compare-selected').addEventListener('click',()=>{
  $('compare-a').value = selectedId;
  if ($('compare-b').value === selectedId) {
    $('compare-b').value = regions.find(r=>r.id !== selectedId).id;
  }
  renderComparison();
  revealSection('compare-title');
});
const viewStateKey = 'road-at-a-glance:view:v1';
function saveViewState() {
  try {
    localStorage.setItem(viewStateKey,JSON.stringify({version:1,metric,selectedId,compareA:$('compare-a').value,compareB:$('compare-b').value,ascending}));
  } catch {
    $('state-note').textContent = '이 브라우저에서는 선택 상태를 저장할 수 없어요. 현재 화면의 조회·비교·이미지 저장은 계속 사용할 수 있습니다.';
  }
}
function restoreViewState() {
  try {
    const state = validateViewState(JSON.parse(localStorage.getItem(viewStateKey)),regions.map(r=>r.id),Object.keys(metrics));
    if (!state) return;
    metric = state.metric ?? metric;
    selectedId = state.selectedId ?? selectedId;
    $('compare-a').value = state.compareA ?? $('compare-a').value;
    $('compare-b').value = state.compareB ?? $('compare-b').value;
    ascending = state.ascending ?? ascending;
  } catch { /* 저장이 차단되거나 손상된 경우 기본값으로 계속 실행합니다. */ }
}
$('save-comparison').addEventListener('click',exportComparison);
restoreViewState();
render();
