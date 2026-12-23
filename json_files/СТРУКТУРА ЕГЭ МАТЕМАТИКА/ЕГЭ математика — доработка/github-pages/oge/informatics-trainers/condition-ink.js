(() => {
  const states = new Map();
  function mount(condition, key) {
    if (!condition || condition.dataset.inkMounted) return;
    condition.dataset.inkMounted = 'true';
    const state = states.get(key) || { enabled: false, strokes: [] };
    states.set(key, state);

    condition.classList.add('condition-ink');
    const canvas = document.createElement('canvas');
    canvas.className = 'condition-ink-layer';
    canvas.setAttribute('aria-hidden', 'true');
    condition.append(canvas);

    const tools = document.createElement('div');
    tools.className = 'condition-ink-tools actions row';
    const buttons = ['Рисовать по условию', 'Отменить штрих', 'Очистить рисунок'].map(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiet btn sm';
      button.textContent = label;
      tools.append(button);
      return button;
    });
    condition.after(tools);
    const [toggle, undo, clear] = buttons;
    toggle.setAttribute('aria-pressed', String(state.enabled));
    const context = canvas.getContext('2d');
    let active = null;

    function paint() {
      const { width, height } = canvas;
      const density = devicePixelRatio || 1;
      context.clearRect(0, 0, width, height);
      context.strokeStyle = '#d12c42';
      context.fillStyle = '#d12c42';
      context.lineWidth = 2.7 * density;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      for (const stroke of state.strokes) {
        const [start, ...rest] = stroke;
        context.beginPath();
        if (!rest.length) {
          context.arc(start[0] * width, start[1] * height, 1.35 * density, 0, Math.PI * 2);
          context.fill();
        } else {
          context.moveTo(start[0] * width, start[1] * height);
          for (const [x, y] of rest) context.lineTo(x * width, y * height);
          context.stroke();
        }
      }
    }
    function resize() {
      const density = devicePixelRatio || 1;
      const rect = condition.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * density));
      canvas.height = Math.max(1, Math.round(rect.height * density));
      paint();
    }
    function updateTools() {
      canvas.classList.toggle('active', state.enabled);
      toggle.textContent = state.enabled ? 'Закончить рисование' : 'Рисовать по условию';
      toggle.setAttribute('aria-pressed', String(state.enabled));
      undo.disabled = clear.disabled = state.strokes.length === 0;
    }
    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
    }
    canvas.addEventListener('pointerdown', event => {
      if (active || event.button !== 0) return;
      event.preventDefault();
      const stroke = [point(event)];
      state.strokes.push(stroke);
      active = { pointer: event.pointerId, stroke };
      canvas.setPointerCapture(event.pointerId);
      paint();
      updateTools();
    });
    canvas.addEventListener('pointermove', event => {
      if (active?.pointer !== event.pointerId) return;
      active.stroke.push(point(event));
      paint();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(event, e => {
        if (active?.pointer === e.pointerId) active = null;
      });
    }
    toggle.onclick = () => { state.enabled = !state.enabled; updateTools(); };
    undo.onclick = () => { state.strokes.pop(); paint(); updateTools(); };
    clear.onclick = () => { state.strokes.length = 0; paint(); updateTools(); };
    const observer = new ResizeObserver(resize);
    observer.observe(condition);
    const removal = new MutationObserver(() => {
      if (!condition.isConnected) { observer.disconnect(); removal.disconnect(); }
    });
    removal.observe(document.body, { childList: true, subtree: true });
    resize();
    updateTools();
  }
  const style = document.createElement('style');
  style.textContent = '.condition-ink{position:relative;overflow:hidden}.condition-ink-layer{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:2}.condition-ink-layer.active{pointer-events:auto;touch-action:none;cursor:crosshair}.condition-ink-tools{margin:8px 0 12px}';
  document.head.append(style);
  window.InformaticsInk = { mount };
})();
