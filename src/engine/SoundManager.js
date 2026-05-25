class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterVolume = null;
    this.sfxVolume = 1.0;
    this.musicVolume = 0.5;
    this.ambientSound = null;
    this.initialized = false;
    this.isMuted = false;
  }

  init() {
    if (this.initialized) return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.masterVolume = this.ctx.createGain();
      this.masterVolume.gain.setValueAtTime(0.4, this.ctx.currentTime); // default comfortable volume
      this.masterVolume.connect(this.ctx.destination);
      this.initialized = true;
      console.log('SoundManager initialized successfully.');
    } catch (e) {
      console.warn('Web Audio API not supported in this browser:', e);
    }
  }

  // Ensure AudioContext is running (browsers block autoplay)
  resumeContext() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolumes(master, sfx, music) {
    this.resumeContext();
    if (!this.initialized) return;
    
    this.sfxVolume = sfx;
    this.musicVolume = music;
    if (this.masterVolume) {
      this.masterVolume.gain.setValueAtTime(master * 0.4, this.ctx.currentTime);
    }
  }

  // Spatial Panning Helper
  createSpatialPanner(position, listenerPosition, listenerForward) {
    if (!this.ctx || !position || !listenerPosition || !listenerForward) return null;
    
    // Simple 3D panning calculation (cross-platform fallback or custom stereo panner)
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (!panner) return null;

    // Calculate relative direction vector
    const dx = position.x - listenerPosition.x;
    const dz = position.z - listenerPosition.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    
    if (distance < 0.1) {
      panner.pan.setValueAtTime(0, this.ctx.currentTime);
      return { panner, volumeModifier: 1 };
    }

    // Normalized direction
    const ndx = dx / distance;
    const ndz = dz / distance;

    // Calculate left/right pan based on camera forward (right vector is [-forward.z, forward.x])
    const rx = -listenerForward.z;
    const rz = listenerForward.x;
    const rightDot = ndx * rx + ndz * rz;

    // Set pan (-1 to 1)
    const panVal = Math.max(-1, Math.min(1, rightDot));
    panner.pan.setValueAtTime(panVal, this.ctx.currentTime);

    // Calculate volume falloff (inverse square law or linear)
    const maxRadius = 80; // audibility limit in meters
    const volumeModifier = Math.max(0, 1 - distance / maxRadius);

    return { panner, volumeModifier };
  }

  // 1. Synthesize Weapon Shot
  playShot(weaponType = 'rifle', isLocal = true, position = null, listenerPos = null, listenerForward = null) {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    
    // Master Node for this shot
    const shotGain = this.ctx.createGain();
    let vol = isLocal ? 0.8 : 0.4;
    
    let pannerInfo = null;
    if (!isLocal && position && listenerPos && listenerForward) {
      pannerInfo = this.createSpatialPanner(position, listenerPos, listenerForward);
      if (pannerInfo) {
        vol *= pannerInfo.volumeModifier;
        if (vol <= 0.01) return; // silent
      }
    }

    shotGain.gain.setValueAtTime(vol * this.sfxVolume, time);

    // Connecting panning
    let targetNode = this.masterVolume;
    if (pannerInfo && pannerInfo.panner) {
      pannerInfo.panner.connect(this.masterVolume);
      targetNode = pannerInfo.panner;
    }
    shotGain.connect(targetNode);

    // Generate specific weapon sounds
    if (weaponType === 'sniper') {
      // 1. Booming bass oscillator
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(90, time);
      osc.frequency.exponentialRampToValueAtTime(10, time + 0.3);

      oscGain.gain.setValueAtTime(1.0, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.35);

      osc.connect(oscGain);
      oscGain.connect(shotGain);
      osc.start(time);
      osc.stop(time + 0.4);

      // 2. High-intensity powder blast noise
      const noise = this.createNoiseBufferNode();
      if (noise) {
        const noiseFilter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();

        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(400, time);
        noiseFilter.frequency.exponentialRampToValueAtTime(100, time + 0.25);
        noiseFilter.Q.setValueAtTime(1.5, time);

        noiseGain.gain.setValueAtTime(1.5, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.45);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(shotGain);
        noise.start(time);
      }

    } else if (weaponType === 'pistol') {
      // Snappy, fast noise click
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(250, time);
      osc.frequency.exponentialRampToValueAtTime(50, time + 0.08);

      oscGain.gain.setValueAtTime(0.6, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.09);

      osc.connect(oscGain);
      oscGain.connect(shotGain);
      osc.start(time);
      osc.stop(time + 0.1);

      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();

        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1000, time);

        noiseGain.gain.setValueAtTime(0.8, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(shotGain);
        noise.start(time);
      }

    } else if (weaponType === 'shotgun') {
      // Heavy boom + gravel scatter
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, time);
      osc.frequency.exponentialRampToValueAtTime(10, time + 0.2);

      oscGain.gain.setValueAtTime(1.2, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.25);

      osc.connect(oscGain);
      oscGain.connect(shotGain);
      osc.start(time);
      osc.stop(time + 0.3);

      // Shotgun shell scatter (noise)
      for (let i = 0; i < 3; i++) {
        const noise = this.createNoiseBufferNode();
        if (noise) {
          const filter = this.ctx.createBiquadFilter();
          const noiseGain = this.ctx.createGain();
          
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(600 + i * 200, time + i * 0.01);
          
          noiseGain.gain.setValueAtTime(0.7, time + i * 0.01);
          noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15 + i * 0.02);

          noise.connect(filter);
          filter.connect(noiseGain);
          noiseGain.connect(shotGain);
          noise.start(time + i * 0.01);
        }
      }

    } else { // 'rifle' or 'smg' or 'lmg'
      const isSMG = weaponType === 'smg';
      const isLMG = weaponType === 'lmg';
      
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isSMG ? 180 : (isLMG ? 110 : 140), time);
      osc.frequency.exponentialRampToValueAtTime(30, time + 0.12);

      oscGain.gain.setValueAtTime(isSMG ? 0.7 : (isLMG ? 0.95 : 0.9), time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

      osc.connect(oscGain);
      oscGain.connect(shotGain);
      osc.start(time);
      osc.stop(time + 0.16);

      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1500, time);
        filter.frequency.exponentialRampToValueAtTime(300, time + 0.14);

        noiseGain.gain.setValueAtTime(0.9, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.18);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(shotGain);
        noise.start(time);
      }
    }
  }

  // 2. Synthesize Reload Clicks
  playReloadClick(type = 'mag_out') {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 * this.sfxVolume, time);
    gain.connect(this.masterVolume);

    if (type === 'mag_out') {
      // Fast metallic mechanical slide
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, time);
      osc.frequency.linearRampToValueAtTime(300, time + 0.08);

      const oscGain = this.ctx.createGain();
      oscGain.gain.setValueAtTime(0.4, time);
      oscGain.gain.linearRampToValueAtTime(0.01, time + 0.08);

      osc.connect(oscGain);
      oscGain.connect(gain);
      osc.start(time);
      osc.stop(time + 0.09);
    } else if (type === 'mag_in') {
      // Thick click
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, time);
      osc.frequency.setValueAtTime(100, time + 0.05);

      const oscGain = this.ctx.createGain();
      oscGain.gain.setValueAtTime(0.6, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.09);

      osc.connect(oscGain);
      oscGain.connect(gain);
      osc.start(time);
      osc.stop(time + 0.1);
    } else if (type === 'bolt_pull') {
      // Scrape metal sliding
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, time);
      osc.frequency.linearRampToValueAtTime(1200, time + 0.06);
      osc.frequency.linearRampToValueAtTime(700, time + 0.15);

      const oscGain = this.ctx.createGain();
      oscGain.gain.setValueAtTime(0.3, time);
      oscGain.gain.setValueAtTime(0.5, time + 0.06);
      oscGain.gain.linearRampToValueAtTime(0.01, time + 0.16);

      osc.connect(oscGain);
      oscGain.connect(gain);
      osc.start(time);
      osc.stop(time + 0.17);
    }
  }

  // 3. Footstep Synthesizer (Concrete, Wood, Metal, Sand/Dirt, Snow)
  playFootstep(surface = 'concrete', volume = 0.3) {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const stepGain = this.ctx.createGain();
    stepGain.gain.setValueAtTime(volume * this.sfxVolume, time);
    stepGain.connect(this.masterVolume);

    if (surface === 'wood') {
      // Hollow low thunk
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(100, time);
      osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);

      oscGain.gain.setValueAtTime(0.9, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.14);

      osc.connect(oscGain);
      oscGain.connect(stepGain);
      osc.start(time);
      osc.stop(time + 0.15);

    } else if (surface === 'metal') {
      // High pitch metallic ring + thud
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, time);
      osc.frequency.exponentialRampToValueAtTime(200, time + 0.15);

      oscGain.gain.setValueAtTime(0.4, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

      osc.connect(oscGain);
      oscGain.connect(stepGain);
      osc.start(time);
      osc.stop(time + 0.16);

      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1000, time);
        
        noiseGain.gain.setValueAtTime(0.4, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(stepGain);
        noise.start(time);
      }

    } else if (surface === 'sand' || surface === 'dirt') {
      // Scuffing friction noise
      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();
        
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(200, time);
        filter.frequency.linearRampToValueAtTime(800, time + 0.08);
        filter.Q.setValueAtTime(1.0, time);

        noiseGain.gain.setValueAtTime(1.1, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.14);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(stepGain);
        noise.start(time);
      }

    } else if (surface === 'snow') {
      // Crunchy, high-freq compression squeak
      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1200, time);
        filter.frequency.exponentialRampToValueAtTime(400, time + 0.12);
        filter.Q.setValueAtTime(2.0, time);

        noiseGain.gain.setValueAtTime(0.8, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(stepGain);
        noise.start(time);
      }

    } else { // 'concrete' / default
      // Solid flat thud + scuff
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(50, time + 0.1);

      oscGain.gain.setValueAtTime(0.8, time);
      oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);

      osc.connect(oscGain);
      oscGain.connect(stepGain);
      osc.start(time);
      osc.stop(time + 0.11);

      const noise = this.createNoiseBufferNode();
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(300, time);

        noiseGain.gain.setValueAtTime(0.6, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(stepGain);
        noise.start(time);
      }
    }
  }

  // 4. Synthesize Heavy Grenade Explosion
  playExplosion(position = null, listenerPos = null, listenerForward = null) {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const expGain = this.ctx.createGain();
    
    let vol = 1.8; // extremely loud base
    let pannerInfo = null;
    if (position && listenerPos && listenerForward) {
      pannerInfo = this.createSpatialPanner(position, listenerPos, listenerForward);
      if (pannerInfo) {
        vol *= pannerInfo.volumeModifier;
        if (vol <= 0.02) return;
      }
    }

    expGain.gain.setValueAtTime(vol * this.sfxVolume, time);
    
    let targetNode = this.masterVolume;
    if (pannerInfo && pannerInfo.panner) {
      pannerInfo.panner.connect(this.masterVolume);
      targetNode = pannerInfo.panner;
    }
    expGain.connect(targetNode);

    // 1. Massive booming sub drop
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(100, time);
    subOsc.frequency.exponentialRampToValueAtTime(15, time + 0.6);

    subGain.gain.setValueAtTime(1.5, time);
    subGain.gain.exponentialRampToValueAtTime(0.01, time + 0.8);

    subOsc.connect(subGain);
    subGain.connect(expGain);
    subOsc.start(time);
    subOsc.stop(time + 1.0);

    // 2. High density tearing blast (filtered noise)
    const noise = this.createNoiseBufferNode();
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      const noiseGain = this.ctx.createGain();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1000, time);
      filter.frequency.exponentialRampToValueAtTime(80, time + 0.7);

      noiseGain.gain.setValueAtTime(2.0, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 1.2);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(expGain);
      noise.start(time);
    }

    // 3. Ringing ears / high metallic shell-shock
    const ringOsc = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ringOsc.type = 'sine';
    ringOsc.frequency.setValueAtTime(4500, time);

    ringGain.gain.setValueAtTime(vol < 0.5 ? 0.0 : 0.1, time); // only ring if close
    ringGain.gain.linearRampToValueAtTime(0.0, time + 1.5);

    ringOsc.connect(ringGain);
    ringGain.connect(this.masterVolume);
    ringOsc.start(time);
    ringOsc.stop(time + 1.6);
  }

  // 5. Flashbang tinnitus (continuous ringing)
  playFlashbangTinnitus(duration = 4.0) {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(8000, time); // extreme high pitch

    gain.gain.setValueAtTime(0.5 * this.sfxVolume, time);
    gain.gain.linearRampToValueAtTime(0.2, time + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterVolume);
    
    osc.start(time);
    osc.stop(time + duration + 0.1);
  }

  // 6. Hit Markers & Headshots
  playHitmarker() {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4 * this.sfxVolume, time);
    gain.connect(this.masterVolume);

    // Ultra short plastic click
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2000, time);
    osc.frequency.linearRampToValueAtTime(1000, time + 0.02);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(1.0, time);
    oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.02);

    osc.connect(oscGain);
    oscGain.connect(gain);
    osc.start(time);
    osc.stop(time + 0.03);
  }

  playHeadshotDing() {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.65 * this.sfxVolume, time);
    gain.connect(this.masterVolume);

    // Highly resonant brassy ding!
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1500, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2200, time);

    const combGain = this.ctx.createGain();
    combGain.gain.setValueAtTime(1.0, time);
    combGain.gain.exponentialRampToValueAtTime(0.01, time + 0.35);

    osc1.connect(combGain);
    osc2.connect(combGain);
    combGain.connect(gain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.4);
    osc2.stop(time + 0.4);
  }

  // 7. Ambient Loop generator (Desert wind, Warehouse hum, Snow storm)
  startAmbient(type = 'desert') {
    this.resumeContext();
    if (!this.initialized) return;

    this.stopAmbient();

    const time = this.ctx.currentTime;
    this.ambientSound = this.ctx.createGain();
    this.ambientSound.gain.setValueAtTime(this.musicVolume * 0.15, time);
    this.ambientSound.connect(this.masterVolume);

    // Synthesize looping wind / hum
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.getSharedNoiseBuffer();
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();

    if (type === 'warehouse') {
      // Low indoor generator hum
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(120, time);
      filter.Q.setValueAtTime(2.0, time);

      // Add a low oscillator to rumble
      const humOsc = this.ctx.createOscillator();
      const humGain = this.ctx.createGain();
      humOsc.type = 'sine';
      humOsc.frequency.setValueAtTime(60, time); // 60Hz hum
      humGain.gain.setValueAtTime(0.2, time);
      
      humOsc.connect(humGain);
      humGain.connect(this.ambientSound);
      humOsc.start(time);
      
      this.activeHum = humOsc;
    } else if (type === 'snow') {
      // Howling freezing wind
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, time);
      filter.Q.setValueAtTime(0.5, time);

      // Modulate filter frequency to "howl"
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.frequency.setValueAtTime(0.1, time); // slow oscillation (10 seconds)
      oscGain.gain.setValueAtTime(300, time); // sweep range

      osc.connect(oscGain);
      oscGain.connect(filter.frequency);
      osc.start(time);

      this.activeMod = osc;
    } else { // 'desert' or 'urban'
      // Low rustling sand storm wind
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, time);
      
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.frequency.setValueAtTime(0.05, time);
      oscGain.gain.setValueAtTime(150, time);

      osc.connect(oscGain);
      oscGain.connect(filter.frequency);
      osc.start(time);

      this.activeMod = osc;
    }

    noise.connect(filter);
    filter.connect(this.ambientSound);
    noise.start(time);

    this.activeNoise = noise;
  }

  stopAmbient() {
    if (this.activeNoise) {
      try { this.activeNoise.stop(); } catch(e) {}
      this.activeNoise = null;
    }
    if (this.activeMod) {
      try { this.activeMod.stop(); } catch(e) {}
      this.activeMod = null;
    }
    if (this.activeHum) {
      try { this.activeHum.stop(); } catch(e) {}
      this.activeHum = null;
    }
    if (this.ambientSound) {
      this.ambientSound.disconnect();
      this.ambientSound = null;
    }
  }

  // 8. General Soft Click (Menus)
  playUIClick() {
    this.resumeContext();
    if (!this.initialized) return;

    const time = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15 * this.sfxVolume, time);
    gain.connect(this.masterVolume);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, time);
    osc.frequency.exponentialRampToValueAtTime(500, time + 0.05);

    osc.connect(gain);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  // Utilities to create noise buffers efficiently
  createNoiseBufferNode() {
    if (!this.ctx) return null;
    const node = this.ctx.createBufferSource();
    node.buffer = this.getSharedNoiseBuffer();
    return node;
  }

  getSharedNoiseBuffer() {
    if (this.sharedNoiseBuffer) return this.sharedNoiseBuffer;

    const bufferSize = this.ctx.sampleRate * 2.0; // 2 seconds of noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.sharedNoiseBuffer = buffer;
    return this.sharedNoiseBuffer;
  }
}

export default new SoundManager();
