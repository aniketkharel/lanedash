// Canvas-generated result card shared via Web Share API, with image download fallback.
function drawCard(result) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, '#081326');
  gradient.addColorStop(0.55, '#1a2440');
  gradient.addColorStop(1, '#3b1c3b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = '#3ef2d6';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, 1008, 1278);
  ctx.fillStyle = '#ffd35c';
  ctx.font = '700 42px system-ui, sans-serif';
  ctx.fillText('SCATTERSHIFT', 86, 130);
  ctx.fillStyle = '#f7f2e8';
  ctx.font = '800 74px system-ui, sans-serif';
  ctx.fillText(result.title || 'WIPEOUT', 86, 230);
  ctx.fillStyle = '#ffd35c';
  ctx.font = '800 150px system-ui, sans-serif';
  ctx.fillText(String(result.score ?? 0), 80, 400);
  ctx.fillStyle = '#a9b7c9';
  ctx.font = '600 36px system-ui, sans-serif';
  ctx.fillText(`BEST ${result.best ?? 0}${result.isNewBest ? '  ·  NEW BEST' : ''}`, 86, 458);
  const rows = [
    ['DISTANCE', `${result.distance ?? 0} m`],
    ['COINS', String(result.coins ?? 0)],
    ['CLOSE CALLS', String(result.closeCalls ?? 0)],
    ['NITRO', String(result.nitros ?? 0)],
    ['SMASHED', String(result.smashed ?? 0)],
  ];
  ctx.font = '700 40px system-ui, sans-serif';
  rows.forEach(([label, value], index) => {
    const y = 580 + index * 86;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(86, y + 16, 908, 2);
    ctx.fillStyle = '#8ee9dd';
    ctx.fillText(label, 86, y);
    ctx.fillStyle = '#f7f2e8';
    ctx.textAlign = 'right';
    ctx.fillText(value, 994, y);
    ctx.textAlign = 'left';
  });
  const highlight = (result.highlights || '').slice(0, 150);
  if (highlight) {
    ctx.fillStyle = '#ffd35c';
    ctx.font = '600 30px system-ui, sans-serif';
    const words = highlight.split(' ');
    let line = '';
    let y = 1100;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 900) {
        ctx.fillText(line, 86, y);
        line = word;
        y += 42;
      } else line = test;
    }
    if (line) ctx.fillText(line, 86, y);
  }
  ctx.fillStyle = '#8ee9dd';
  ctx.font = '600 28px system-ui, sans-serif';
  ctx.fillText('playlanedash.vercel.app', 86, 1268);
  return canvas;
}

function toBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

export async function shareResult(result) {
  const text = `I scored ${result.score ?? 0} in Scattershift${result.title ? ` (${result.title})` : ''}!`;
  try {
    const canvas = drawCard(result);
    const blob = await toBlob(canvas);
    canvas.width = 0;
    canvas.height = 0;
    if (blob && typeof File === 'function' && navigator.canShare) {
      const file = new File([blob], 'scattershift-result.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Scattershift', text });
        return 'shared';
      }
    }
    if (navigator.share) {
      await navigator.share({ title: 'Scattershift', text });
      return 'shared';
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'scattershift-result.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return 'downloaded';
    }
  } catch (error) {
    if (error?.name === 'AbortError') return 'cancelled';
  }
  try {
    await navigator.clipboard?.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
