/* 비교 설명·PNG 내보내기. 네트워크나 외부 라이브러리 없이 동작합니다. */
function describeDifference(a,b,item) {
  if (a.id === b.id) return '같은 지역을 선택했어요. 다른 지역을 골라 비교해 보세요.';
  const av = item.value(a), bv = item.value(b);
  if (av === bv) return `${a.name}와 ${b.name}의 ${item.label} 값이 같아요.`;
  const high = av > bv ? a : b, low = high === a ? b : a;
  const diff = Math.abs(av-bv), base = Math.min(av,bv);
  const amount = diff < .01 ? '0.01 미만' : number(diff,2);
  const percent = base > 0 ? (diff/base*100 < .1 ? '0.1% 미만' : `${number(diff/base*100,1)}%`) : null;
  return `${high.name}의 ${item.label}이 ${low.name}보다 ${amount} ${item.unit}${percent ? ` (${low.name} 기준 ${percent})` : ''} 높아요.`;
}

function validateViewState(state,regionIds,metricIds) {
  if (!state || typeof state !== 'object' || Array.isArray(state) || state.version !== 1) return null;
  const valid = {};
  if (metricIds.includes(state.metric)) valid.metric = state.metric;
  for (const key of ['selectedId','compareA','compareB']) {
    if (regionIds.includes(state[key])) valid[key] = state[key];
  }
  if (typeof state.ascending === 'boolean') valid.ascending = state.ascending;
  return valid;
}

async function exportComparison() {
  const button = $('save-comparison');
  const status = $('export-status');
  button.disabled = true;
  button.textContent = '이미지 만드는 중…';
  status.textContent = '';
  // 클릭 시점의 선택을 고정해 생성 도중 화면을 바꾸어도 내용이 섞이지 않게 합니다.
  const a = regions.find(r=>r.id === $('compare-a').value);
  const b = regions.find(r=>r.id === $('compare-b').value);
  const currentMetric = metric;
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const canvas = createComparisonCanvas(a,b,currentMetric);
    const blob = await new Promise((resolve,reject)=>canvas.toBlob(value=>value ? resolve(value) : reject(new Error('PNG 생성 실패')),'image/png'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `도로한눈에_${a.name}_${b.name}_${currentMetric}_${ROAD_DATA.metadata.asOf}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent = 'PNG 저장을 요청했어요. 브라우저의 다운로드 목록을 확인해 주세요.';
  } catch {
    status.textContent = '이미지를 만들지 못했어요. 다시 시도하거나 브라우저의 다운로드 설정을 확인해 주세요.';
  } finally {
    button.disabled = false;
    button.textContent = '비교 결과 이미지 저장 (PNG)';
  }
}

function createComparisonCanvas(a,b,key) {
  const canvas = document.createElement('canvas');
  const width = 1000, height = 1390, scale = 2;
  canvas.width = width*scale;
  canvas.height = height*scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 사용 불가');
  ctx.scale(scale,scale);
  const font = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const text = (value,x,y,size=22,color='#20333e',bold=false)=>{
    ctx.font = `${bold?'700':'400'} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(value,x,y);
  };
  const wrap = (value,x,y,maxWidth,size=21,color='#536872',lineHeight=32)=>{
    ctx.font = `400 ${size}px ${font}`;
    let line = '';
    for (const char of value) {
      if (ctx.measureText(line+char).width > maxWidth && line) {
        text(line,x,y,size,color); y += lineHeight; line = '';
      }
      line += char;
    }
    if (line) text(line,x,y,size,color);
    return y+lineHeight;
  };
  ctx.fillStyle = '#f5f7f8';ctx.fillRect(0,0,width,height);
  ctx.fillStyle = '#fff';ctx.fillRect(32,32,width-64,height-64);
  text('도로 한눈에',64,94,25,'#116c60',true);
  text(`${a.name} · ${b.name} 도로 보급 비교`,64,154,34,'#20333e',true);
  text(`자료 기준일: ${ROAD_DATA.metadata.asOf} · 전체 도로연장 기준`,64,199,20,'#697b85');
  const m = metrics[key];
  text(`${m.label} · ${m.unit}`,64,258,24,'#116c60',true);
  const max = Math.max(m.value(a),m.value(b),1e-12);
  [a,b].forEach((r,i)=>{
    const y = 310+i*90;
    text(r.fullName,64,y,23,'#20333e',true);
    ctx.textAlign='right';text(`${number(m.value(r),2)} ${m.unit}`,936,y,23,'#20333e',true);ctx.textAlign='left';
    ctx.fillStyle = '#edf1f3';ctx.fillRect(64,y+17,872,14);
    ctx.fillStyle = i === 0 ? '#257b6f' : '#648da7';ctx.fillRect(64,y+17,872*m.value(r)/max,14);
  });
  let y = wrap(describeDifference(a,b,m),64,477,872,22,'#116c60',34)+24;
  ctx.fillStyle='#f2f6f5';ctx.fillRect(64,y-24,872,46);
  text('지표',80,y+6,20,'#536872',true);
  ctx.textAlign='right';text(a.name,690,y+6,20,'#536872',true);text(b.name,920,y+6,20,'#536872',true);ctx.textAlign='left';
  const rows = Object.values(metrics).map(item=>[`${item.label} (${item.unit})`,number(item.value(a),2),number(item.value(b),2)]);
  rows.push(['포장률 (개통 도로 기준)',`${number(pavedRate(a),1)}%`,`${number(pavedRate(b),1)}%`]);
  rows.forEach(([label,av,bv])=>{
    y+=55;text(label,80,y,20);ctx.textAlign='right';text(av,690,y,21);text(bv,920,y,21);ctx.textAlign='left';
    ctx.strokeStyle='#e3e9eb';ctx.beginPath();ctx.moveTo(64,y+15);ctx.lineTo(936,y+15);ctx.stroke();
  });
  y+=69;text('세 가지 기준 함께 읽기',64,y,23,'#116c60',true);y+=40;
  const descriptions = a.id === b.id ? ['같은 지역을 선택했습니다. 다른 지역을 선택하면 지표별 차이를 볼 수 있습니다.'] : Object.values(metrics).map(item=>describeDifference(a,b,item));
  for (const value of descriptions) y=wrap(value,64,y,872,20,'#536872',31)+10;
  y=wrap('면적·인구·자동차 수에 따라 지표가 달라집니다. 높은 값이 이동 편의나 응급 접근성이 더 좋다는 뜻은 아닙니다.',64,y+8,872,19,'#697b85',29);
  // 출처와 정의는 고정 하단에 표시합니다. 위 내용은 가장 긴 지역명 조합도 이 영역보다 위에 배치됩니다.
  text('전체 도로연장: 개통 + 미개통 + 미개설 · 농어촌도로 별도',64,1220,18,'#697b85');
  text('포장률: 포장 연장 ÷ 개통 연장 × 100 · 저장된 2025년 말 자료',64,1250,18,'#697b85');
  text('출처: 국토교통부 도로현황조서 · e-나라지표 도로보급률',64,1292,19,'#536872');
  text('stat.molit.go.kr  /  index.go.kr (지표번호 1207)',64,1323,18,'#697b85');
  return canvas;
}
