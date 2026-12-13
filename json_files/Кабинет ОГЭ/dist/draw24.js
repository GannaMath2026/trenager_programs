(() => {
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
  const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
  const scale = (p,k) => [p[0]*k,p[1]*k];
  const unit = p => scale(p,1/(Math.hypot(...p)||1));
  const format = p => p.map(n => Number(n.toFixed(2))).join(' ');
  const subscript = name => name.replace(/\d/g, digit => '₀₁₂₃₄₅₆₇₈₉'[digit]);

  function bounds(points, items) {
    const extrema = points.map(p => p.slice(0,2));
    for (const item of items) {
      if (item.k === 'C') extrema.push(add(item.center,[-item.r,-item.r]),add(item.center,[item.r,item.r]));
      if (item.k === 'X') extrema.push(item.p);
    }
    const x = extrema.map(p => p[0]), y = extrema.map(p => p[1]);
    return [Math.min(...x)-34,Math.min(...y)-29,Math.max(...x)+34,Math.max(...y)+29];
  }

  function pointSegmentDistance(p,a,b) {
    const u=sub(b,a), v=sub(p,a);
    const t=Math.max(0,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(u[0]**2+u[1]**2||1)));
    return Math.hypot(...sub(p,add(a,scale(u,t))));
  }

  function labelAt(point, outward, vertices, segments, placed, box, name) {
    const width = name.length > 1 ? 12 : 8;
    const dirs = [outward,[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[1,0],[0,1],[-1,0]];
    let best, lowest = Infinity;
    for (const distance of [16,22,29]) {
      for (const dir of dirs) {
        const [x,y] = add(point,scale(unit(dir),distance));
        if (x-width < box[0] || x+width > box[2] || y-9 < box[1] || y+9 > box[3]) continue;
        const placement = [x,y];
        const labelPenalty = placed.reduce((sum,other) => sum +
          (Math.abs(x-other[0]) < width + other[2] + 3 && Math.abs(y-other[1]) < 20 ? 90 : 0),0);
        const pointPenalty = vertices.reduce((sum,vertex) => sum +
          (Math.abs(x-vertex[0]) < width + 5 && Math.abs(y-vertex[1]) < 12 ? 70 : 0),0);
        const segmentPenalty = segments.reduce((sum,[a,b]) => sum +
          Math.max(0,9-pointSegmentDistance(placement,a,b))*2,0);
        const score = labelPenalty + pointPenalty + segmentPenalty + (distance-16)*.35 +
          Math.hypot(...sub(unit(dir),outward))*2;
        if (score < lowest) { lowest = score; best = placement; }
      }
    }
    return best || add(point,[0,-17]);
  }

  function marks(item, point, current) {
    const active = current ? ' new' : '';
    if (item.k === 'T') {
      const a=point(item.a), b=point(item.b);
      const middle=scale(add(a,b),.5), u=unit(sub(b,a)), v=[-u[1],u[0]];
      return '<g class="' + active + '">' + Array.from({length:item.n},(_,i) => {
        const tick=add(middle,scale(u,(i-(item.n-1)/2)*5));
        return '<path class="ln" style="stroke:' + item.c + '" d="M' + format(add(tick,scale(v,6))) +
          'L' + format(add(tick,scale(v,-6))) + '"/>';
      }).join('') + '</g>';
    }
    if (item.k !== 'Q' && item.k !== 'R') return '';
    const v=point(item.v), u1=unit(sub(point(item.a),v)), u2=unit(sub(point(item.b),v));
    if (item.k === 'R') {
      const a=add(v,scale(u1,10)), b=add(a,scale(u2,10)), c=add(v,scale(u2,10));
      return '<path class="ln' + active + '" pathLength="1" style="stroke:#8e24aa" d="M' +
        format(a) + 'L' + format(b) + 'L' + format(c) + '"/>';
    }
    const sweep = u1[0]*u2[1]-u1[1]*u2[0] > 0 ? 1 : 0;
    return Array.from({length:item.n},(_,i) => {
      const r=(item.r||20)+5*i, a=add(v,scale(u1,r)), b=add(v,scale(u2,r));
      return '<path class="ln' + active + '" pathLength="1" style="stroke:' + item.c + '" d="M' +
        format(a) + 'A' + r + ' ' + r + ' 0 0 ' + sweep + ' ' + format(b) + '"/>';
    }).join('');
  }

  window.draw24 = (scene, frame, still, fixed) => {
    const P=scene.P, point=name => typeof name === 'string' ? P[name] : name;
    const elements=scene.it.map(item => item.k === 'C' ? { ...item,center:point(item.o) } : item);
    const visible=elements.filter(item => item.s <= frame && (item.e == null || frame < item.e));
    const vertices=Object.entries(P).filter(([name,p]) => (p[2]||0) <= frame && !scene.nl?.includes(name));
    const base=vertices.map(([,p])=>p);
    const center=scale(base.reduce((sum,p)=>add(sum,p),[0,0]),1/base.length);
    const box=fixed ? bounds(Object.values(P),elements) : bounds(base,visible);
    const [left,top,right,bottom]=box;
    const segments=visible.filter(item=>item.k==='L').map(item=>[point(item.a),point(item.b)]);
    const placed=visible.filter(item=>item.k==='X').map(item=>[item.p[0],item.p[1]-6,9]);
    let back='', lines='', annotations='';
    for (const item of visible) {
      const current=!still && item.s===frame;
      const active=current ? ' new' : '';
      if (item.k==='G') {
        back+='<polygon class="' + active + '" points="' + item.p.map(n=>point(n).slice(0,2).join(',')).join(' ') +
          '" fill="' + item.c + '" fill-opacity="' + item.o + '"/>';
      } else if (item.k==='C') {
        back+='<circle class="ln' + active + '" cx="' + item.center[0] + '" cy="' + item.center[1] +
          '" r="' + item.r + '" style="stroke:' + item.c + '"/>';
      } else if (item.k==='L') {
        lines+='<path class="ln' + (item.c ? '' : ' bs') + (item.d ? ' dsh' : '') + active +
          '" ' + (item.d ? 'stroke-dasharray="6 5"' : 'pathLength="1"') + (item.c ? ' style="stroke:' + item.c + '"' : '') +
          ' d="M' + format(point(item.a).slice(0,2)) + 'L' + format(point(item.b).slice(0,2)) + '"/>';
      } else if (item.k==='X') {
        annotations+='<text class="ft' + active + '" x="' + item.p[0] + '" y="' + item.p[1] +
          '" fill="' + item.c + '" font-size="' + item.z + '" text-anchor="middle">' + item.t + '</text>';
      } else {
        annotations+=marks(item,point,current);
      }
    }
    const labels=vertices.map(([name,p])=>{
      const [x,y]=labelAt(p,unit(sub(p,center)),base,segments,placed,box,name);
      placed.push([x,y,name.length > 1 ? 12 : 8]);
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="var(--ink)"/>' +
        '<text class="lab" x="' + x + '" y="' + (y+5.5) + '" text-anchor="middle" font-size="17">' + subscript(name) + '</text>';
    }).join('');
    return '<svg viewBox="' + format([left,top,right-left,bottom-top]) + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Геометрический чертёж">' +
      back + lines + annotations + labels + '</svg>';
  };
})();
