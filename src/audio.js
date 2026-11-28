const MAIN_SOURCE = '/audio/loser.mp3';
const MAIN_VIDEO = 'vaUPb5C8ExM';
const FFT = 1024;

function loadYouTube() {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    document.head.append(script);
  });
}

export function createMusic() {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = false;

  const listeners = [];
  const state = { bass: 0, mode: 'idle', playing: false, track: 'main' };
  let context = null;
  let analyser = null;
  let spectrum = null;
  let previous = null;
  let fluxAverage = 0;
  let lastOnset = 0;
  let player = null;

  function connect() {
    if (context) return;
    context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.fftSize = FFT;
    analyser.smoothingTimeConstant = 0.6;
    context.createMediaElementSource(audio).connect(analyser);
    analyser.connect(context.destination);
    spectrum = new Uint8Array(analyser.frequencyBinCount);
    previous = new Uint8Array(analyser.frequencyBinCount);
  }

  async function startYouTube(id) {
    state.mode = 'youtube';
    state.playing = true;
    const YT = await loadYouTube();
    if (player) {
      player.loadVideoById(id);
      return;
    }
    player = new YT.Player('yt', {
      videoId: id,
      playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
      events: { onReady: (e) => e.target.playVideo() },
    });
  }

  function emit(strength) {
    listeners.forEach((fn) => fn(strength));
  }

  function analyse(now) {
    analyser.getByteFrequencyData(spectrum);
    let low = 0;
    for (let i = 1; i < 7; i++) low += spectrum[i];
    state.bass += (low / 6 / 255 - state.bass) * 0.35;

    let flux = 0;
    for (let i = 0; i < 64; i++) flux += Math.max(0, spectrum[i] - previous[i]);
    previous.set(spectrum);
    fluxAverage += (flux - fluxAverage) * 0.04;
    if (flux > fluxAverage * 1.7 + 40 && now - lastOnset > 380) {
      lastOnset = now;
      emit(flux);
    }
  }

  function simulate(now) {
    const beat = (now % 620) / 620;
    state.bass += (Math.max(0, 1 - beat * 3) * 0.7 - state.bass) * 0.3;
    if (now - lastOnset > 620 + Math.random() * 900) {
      lastOnset = now;
      emit(1);
    }
  }

  return {
    state,
    onOnset: (fn) => listeners.push(fn),

    get time() {
      if (state.mode === 'youtube') return player?.getCurrentTime?.() ?? 0;
      return audio.currentTime;
    },

    start() {
      audio.src = MAIN_SOURCE;
      connect();
      context.resume();
      const fallback = () => {
        audio.pause();
        startYouTube(MAIN_VIDEO);
      };
      audio.addEventListener('error', fallback, { once: true });
      audio.play().then(
        () => {
          state.mode = 'file';
          state.playing = true;
        },
        fallback,
      );
    },

    toggle() {
      if (state.mode === 'youtube') {
        const playing = player?.getPlayerState?.() === 1;
        if (playing) player.pauseVideo();
        else player?.playVideo();
        return !playing;
      }
      if (audio.paused) {
        audio.play();
        return true;
      }
      audio.pause();
      return false;
    },

    get ended() {
      if (state.mode === 'youtube') return player?.getPlayerState?.() === 0;
      return audio.ended;
    },

    seek(time) {
      if (state.mode === 'youtube') player?.seekTo?.(time, true);
      else audio.currentTime = time;
    },

    get duration() {
      if (state.mode === 'youtube') return player?.getDuration?.() ?? 0;
      return audio.duration || 0;
    },

    playTrack(id) {
      audio.pause();
      state.track = id;
      return startYouTube(id);
    },

    update(now) {
      if (!state.playing) return;
      if (state.mode === 'file') analyse(now);
      else simulate(now);
    },
  };
}
