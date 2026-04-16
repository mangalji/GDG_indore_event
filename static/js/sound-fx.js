/**
 * ═══════════════════════════════════════════════════════════
 * 🔊 SOUND EFFECTS ENGINE
 * Web Audio API synthesized sounds — no external files needed
 * ═══════════════════════════════════════════════════════════
 */

class SoundFX {
    constructor() {
        this.enabled = true;
        this.ctx = null;
        this._ready = false;
    }

    _init() {
        if (this._ready) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this._ready = true;
        } catch (e) {
            this.enabled = false;
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    _play(freq, type = 'sine', duration = 0.15, volume = 0.15) {
        if (!this.enabled) return;
        this._init();
        if (!this._ready) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    /** Chat message pop */
    pop() { this._play(880, 'sine', 0.08, 0.1); }

    /** Emoji throw whoosh */
    whoosh() {
        if (!this.enabled) return;
        this._init();
        if (!this._ready) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    /** Six explosion */
    explosion() {
        if (!this.enabled) return;
        this._init();
        if (!this._ready) return;
        // Noise burst for explosion
        const bufferSize = this.ctx.sampleRate * 0.4;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.15));
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
        noise.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
    }

    /** Wicket alert */
    alert() {
        this._play(440, 'square', 0.1, 0.1);
        setTimeout(() => this._play(330, 'square', 0.15, 0.1), 120);
    }

    /** Cheer sound */
    cheer() {
        this._play(523, 'triangle', 0.1, 0.08);
        setTimeout(() => this._play(659, 'triangle', 0.1, 0.08), 80);
        setTimeout(() => this._play(784, 'triangle', 0.15, 0.08), 160);
    }

    /** UI click */
    click() { this._play(1200, 'sine', 0.04, 0.06); }

    /** Notification */
    notify() {
        this._play(660, 'sine', 0.1, 0.1);
        setTimeout(() => this._play(880, 'sine', 0.12, 0.1), 100);
    }

    /** Join room */
    join() {
        this._play(440, 'sine', 0.1, 0.08);
        setTimeout(() => this._play(554, 'sine', 0.1, 0.08), 100);
        setTimeout(() => this._play(660, 'sine', 0.15, 0.08), 200);
    }
}

window.soundFX = new SoundFX();
