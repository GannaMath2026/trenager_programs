(() => {
  const synth = window.speechSynthesis;
  synth?.getVoices();
  const pavel = /pavel|павел/i;
  let generation = 0;
  let current = null;
  let timer = 0;

  function stop() {
    generation++;
    clearTimeout(timer);
    current = null;
    synth?.cancel();
    if (synth?.paused) synth.resume();
  }

  function play(config) {
    stop();
    const run = generation;
    current = { ...config, paused: false, started: false, offset: 0 };
    const ready = () => {
      if (run !== generation) return;
      const russian = (synth?.getVoices() || []).filter(voice => /^ru([-_]|$)/i.test(voice.lang));
      const voice = russian.find(item => pavel.test(item.name)) || russian[0];
      if (!synth || !window.SpeechSynthesisUtterance || !voice) {
        stop();
        config.unavailable();
        return;
      }
      const entry = current;
      const utterance = new SpeechSynthesisUtterance(entry.text);
      entry.utterance = utterance;
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = entry.rate;
      utterance.onboundary = event => { if (run === generation) entry.offset = event.charIndex; };
      utterance.onstart = () => {
        if (run !== generation) return;
        entry.started = true;
        config.active(voice.name);
      };
      utterance.onend = () => {
        if (run !== generation) return;
        current = null;
        config.done();
      };
      utterance.onerror = () => {
        if (run !== generation) return;
        stop();
        config.unavailable();
      };
      if (entry.paused) return;
      synth.speak(utterance);
    };
    current.ready = ready;
    if (config.lead > 0) timer = setTimeout(ready, config.lead);
    else ready();
  }

  function pause() {
    if (!current || current.paused) return;
    current.paused = true;
    clearTimeout(timer);
    if (current.utterance) synth.pause();
  }

  function resume() {
    if (!current?.paused) return;
    current.paused = false;
    if (current.started) synth.resume();
    else if (current.utterance && synth.speaking) synth.resume();
    else current.ready();
  }

  function rate(value) {
    if (!current || current.rate === value) return;
    if (!current.started) { current.rate = value; return; }
    const entry = current;
    if (entry.paused) {
      entry.rate = value;
      entry.ready = () => play({ ...entry, lead: 0, text: entry.text.slice(entry.offset) });
      entry.started = false;
      entry.utterance = null;
      generation++;
      synth.cancel();
      return;
    }
    play({ ...entry, rate: value, lead: 0, text: entry.text.slice(entry.offset) });
  }

  window.speech24 = { play, stop, pause, resume, rate };
})();
