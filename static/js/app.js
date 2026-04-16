/**
 * ═══════════════════════════════════════════════════════════
 * 🏏 CRICKET FAN-GRID: ANTI-GRAVITY EDITION
 * Main App — Auth, Lobby, Match Cards, View Management
 * ═══════════════════════════════════════════════════════════
 */

window.onerror = function (msg, url, line) {
    console.error(`Global Error: ${msg} at ${url}:${line}`);
    if (window.APP && APP._toast) {
        APP._toast('A glitch in the grid! Refreshing might help.', 'error');
    }
    return false;
};

const APP = {
    token: null,
    user: null,
    currentView: 'auth', // auth | lobby | fanzone
    currentMatch: null,
    lobbyEngine: null,
    chaosMode: false,

    API: '/api',

    /** Initialize the entire app */
    init() {
        this._initParticles();
        this._initAuth();
        this._initGravityControls();
        this._initChaosToggle();
        this._initSoundToggle();
        this._initLogout();

        // Check for saved session
        const saved = localStorage.getItem('fangrid_token');
        const savedUser = localStorage.getItem('fangrid_user');
        if (saved && savedUser) {
            this.token = saved;
            this.user = JSON.parse(savedUser);
            this._setLoggedIn();
        }
    },

    // ── AUTH ──────────────────────────────────────────────────

    _initAuth() {
        // Tab switching
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const isLogin = tab.dataset.tab === 'login';
                document.getElementById('login-form').classList.toggle('hidden', !isLogin);
                document.getElementById('signup-form').classList.toggle('hidden', isLogin);
                soundFX.click();
            });
        });

        // Login
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;
            const errEl = document.getElementById('login-error');
            errEl.textContent = '';

            try {
                const res = await this._fetch('/auth/login/', 'POST', { email, password });
                if (res.access) {
                    this.token = res.access;
                    this.user = res.user;
                    localStorage.setItem('fangrid_token', this.token);
                    localStorage.setItem('fangrid_user', JSON.stringify(this.user));
                    this._setLoggedIn();
                } else {
                    errEl.textContent = res.detail || res.error || 'Login failed';
                }
            } catch (err) {
                errEl.textContent = err.message || 'Network error';
            }
        });

        // Signup
        document.getElementById('signup-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('signup-username').value.trim();
            const email = document.getElementById('signup-email').value.trim();
            const password = document.getElementById('signup-password').value;
            const password2 = document.getElementById('signup-password2').value;
            const errEl = document.getElementById('signup-error');
            errEl.textContent = '';

            if (password !== password2) {
                errEl.textContent = 'Passwords do not match';
                return;
            }

            try {
                const res = await this._fetch('/auth/register/', 'POST', { username, email, password, password2: password });
                if (res.access) {
                    this.token = res.access;
                    this.user = res.user;
                    localStorage.setItem('fangrid_token', this.token);
                    localStorage.setItem('fangrid_user', JSON.stringify(this.user));
                    this._setLoggedIn();
                } else {
                    const errMsg = res.username?.[0] || res.email?.[0] || res.password?.[0] || res.error || 'Signup failed';
                    errEl.textContent = errMsg;
                }
            } catch (err) {
                errEl.textContent = err.message || 'Network error';
            }
        });
    },

    _setLoggedIn() {
        // Update user display
        const avatar = document.getElementById('user-avatar');
        const name = document.getElementById('user-name');
        avatar.style.background = this.user.avatar_color;
        avatar.textContent = this.user.username[0].toUpperCase();
        name.textContent = this.user.username;

        soundFX.join();
        this._showView('lobby');
        this._loadMatches();
    },

    _initLogout() {
        document.getElementById('logout-btn').addEventListener('click', () => {
            localStorage.removeItem('fangrid_token');
            localStorage.removeItem('fangrid_user');
            this.token = null;
            this.user = null;
            if (this.lobbyEngine) { this.lobbyEngine.stop(); this.lobbyEngine.clearAll(); }
            if (window.FANZONE) FANZONE.disconnect();
            this._showView('auth');
            soundFX.click();
        });
    },

    // ── VIEW MANAGEMENT ──────────────────────────────────────

    _showView(viewName) {
        this.currentView = viewName;
        ['auth-screen', 'lobby-screen', 'fanzone-screen'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        document.getElementById('control-bar').classList.toggle('hidden', viewName === 'auth');

        switch (viewName) {
            case 'auth':
                document.getElementById('auth-screen').classList.remove('hidden');
                break;
            case 'lobby':
                document.getElementById('lobby-screen').classList.remove('hidden');
                try { this._startLobbyPhysics(); } catch(e) { console.error('Lobby physics error:', e); }
                break;
            case 'fanzone':
                document.getElementById('fanzone-screen').classList.remove('hidden');
                break;
        }
        console.log('📺 View switched to:', viewName);
    },

    // ── LOBBY & MATCH CARDS ──────────────────────────────────

    async _loadMatches() {
        try {
            const res = await this._fetch('/matches/live/', 'GET');
            if (res.matches && res.matches.length > 0) {
                this._renderMatchCards(res.matches);
            } else {
                this._renderEmptyLobby();
            }
        } catch (err) {
            console.error("Load Matches Error:", err);
            this._toast('Failed to load matches', 'error');
            this._renderEmptyLobby();
        }
    },

    _renderEmptyLobby() {
        const container = document.getElementById('physics-container');
        container.innerHTML = `
            <div class="empty-lobby-msg">
                <h2 style="font-family: var(--font-display); color: var(--neon-cyan); margin-bottom: 20px;">🏏 No Live Matches found</h2>
                <p style="color: var(--text-secondary); margin-bottom: 30px;">The anti-gravity sensors are scanning for signals...</p>
                <button class="btn-primary btn-glow" onclick="APP._loadMatches()" style="margin: 0 auto;">
                    ⚡ Force Signal Sync
                </button>
            </div>
        `;
    },

    _startLobbyPhysics() {
        if (this.lobbyEngine) {
            try {
                this.lobbyEngine.stop();
                this.lobbyEngine.clearAll();
            } catch(e) { /* ignore cleanup errors */ }
        }
        this.lobbyEngine = new AntiGravityEngine('physics-container');
        this.lobbyEngine.setGravity('zero');
        this.lobbyEngine.start();
    },


    _renderMatchCards(matches) {
        const container = document.getElementById('physics-container');
        // Clear existing cards
        container.querySelectorAll('.match-card').forEach(c => {
            if (this.lobbyEngine) this.lobbyEngine.removeElement(c);
            c.remove();
        });

        matches.forEach((match, index) => {
            const card = this._createMatchCard(match);
            container.appendChild(card);

            // Stagger spawn positions
            const cols = 3;
            const row = Math.floor(index / cols);
            const col = index % cols;
            const cw = container.offsetWidth || window.innerWidth;
            const ch = container.offsetHeight || (window.innerHeight - 60);
            const spacing = Math.min(400, cw / cols);

            if (this.lobbyEngine) {
                // Brief delay to let DOM measure the card
                setTimeout(() => {
                    this.lobbyEngine.addBody(card, {
                        x: spacing * 0.5 + col * spacing,
                        y: 120 + row * 250 + Math.random() * 40,
                        width: 320,
                        height: card.offsetHeight || 220,
                        bounce: 0.4,
                        airFriction: 0.03,
                        density: 0.0015,
                        label: 'match-card',
                        initialSpeed: 0.8,
                    });
                }, 50 + index * 80);
            }
        });
    },

    _createMatchCard(match) {
        const card = document.createElement('div');
        card.className = 'match-card';
        card.dataset.matchId = match.id;

        const scores = match.score || [];
        let scoreHTML = '';
        if (Array.isArray(scores)) {
            scores.forEach(s => {
                const scoreStr = s.r !== undefined ? `${s.r}/${s.w} (${s.o})` : (s.score || '');
                scoreHTML += `
                    <div class="team-row">
                        <span class="team-name">${s.team || ''}</span>
                        <span class="team-score">${scoreStr}</span>
                    </div>`;
            });
        } else if (typeof scores === 'string') {
            scoreHTML = `<div class="team-row"><span class="team-score">${scores}</span></div>`;
        }

        card.innerHTML = `
            <div class="match-type">${match.matchType || 'LIVE'}</div>
            <div class="match-status">
                <span class="live-dot"></span>
                ${match.status || 'LIVE'}
            </div>
            <div class="teams">${scoreHTML}</div>
            <div class="venue">📍 ${match.venue || 'Unknown Venue'}</div>
            <button class="enter-fanzone-btn" onclick="APP.enterFanzone('${match.id}', this.closest('.match-card'))">
                🌀 ENTER FANZONE
            </button>
        `;

        // Prevent button click from being a drag
        const btn = card.querySelector('.enter-fanzone-btn');
        btn.addEventListener('mousedown', e => e.stopPropagation());
        btn.addEventListener('touchstart', e => e.stopPropagation());

        return card;
    },

    async enterFanzone(matchId, cardEl) {
        const match = { id: matchId };
        // Get match info from card
        const rows = cardEl.querySelectorAll('.team-row');
        const teams = [];
        let scoreText = '';
        rows.forEach(r => {
            const name = r.querySelector('.team-name')?.textContent || '';
            const score = r.querySelector('.team-score')?.textContent || '';
            teams.push(name);
            scoreText += `${name} ${score} `;
        });

        match.name = teams.join(' vs ');
        match.scoreText = scoreText.trim();
        match.matchType = cardEl.querySelector('.match-type')?.textContent || '';
        match.venue = cardEl.querySelector('.venue')?.textContent?.replace('📍 ', '') || '';

        this.currentMatch = match;

        // Stop lobby physics
        if (this.lobbyEngine) {
            this.lobbyEngine.stop();
        }

        // Switch to fanzone
        this._showView('fanzone');
        soundFX.join();

        // Initialize fanzone
        if (window.FANZONE) {
            await FANZONE.init(match);
        }
    },

    // ── GRAVITY CONTROLS ─────────────────────────────────────

    _initGravityControls() {
        document.querySelectorAll('.grav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.mode;
                document.querySelectorAll('.grav-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                if (this.currentView === 'lobby' && this.lobbyEngine) {
                    this.lobbyEngine.setGravity(mode);
                } else if (this.currentView === 'fanzone' && window.FANZONE?.engine) {
                    FANZONE.engine.setGravity(mode);
                }
                soundFX.click();
            });
        });
    },

    _initChaosToggle() {
        const btn = document.getElementById('chaos-toggle');
        btn.addEventListener('click', () => {
            this.chaosMode = !this.chaosMode;
            btn.classList.toggle('chaos-active', this.chaosMode);
            document.getElementById('mode-label').textContent = this.chaosMode ? 'CHAOS' : 'Stability';
            document.body.classList.toggle('chaos-mode', this.chaosMode);

            const engine = this.currentView === 'lobby' ? this.lobbyEngine : (window.FANZONE?.engine);
            if (engine) {
                if (this.chaosMode) {
                    engine.setChaos(0.6);
                    engine.setGravity('anti');
                    engine.triggerExplosion(window.innerWidth / 2, window.innerHeight / 2, 0.04);
                    engine.triggerScreenShake(8, 400);
                    soundFX.explosion();
                } else {
                    engine.setChaos(0);
                    engine.setGravity('normal');
                    this._toast('Stability Mode Active', 'info');
                }
            }
        });
    },

    _initSoundToggle() {
        const btn = document.getElementById('sound-toggle');
        btn.addEventListener('click', () => {
            const on = soundFX.toggle();
            btn.textContent = on ? '🔊' : '🔇';
            soundFX.click();
        });
    },

    // ── PARTICLE BACKGROUND ──────────────────────────────────

    _initParticles() {
        const canvas = document.getElementById('particle-bg');
        const ctx = canvas.getContext('2d');
        let w, h, particles;

        function resize() {
            w = canvas.width = window.innerWidth;
            h = canvas.height = window.innerHeight;
        }

        function createParticles() {
            const count = Math.min(120, Math.floor((w * h) / 12000));
            particles = [];
            for (let i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    vx: (Math.random() - 0.5) * 0.4,
                    vy: (Math.random() - 0.5) * 0.4,
                    r: 1 + Math.random() * 2,
                    color: ['#00f0ff', '#ff00aa', '#00ff88', '#aa44ff', '#ffaa00'][Math.floor(Math.random() * 5)],
                    alpha: 0.2 + Math.random() * 0.4,
                });
            }
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);

            particles.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0) p.x = w;
                if (p.x > w) p.x = 0;
                if (p.y < 0) p.y = h;
                if (p.y > h) p.y = 0;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = p.alpha;
                ctx.fill();
            });

            // Draw connection lines between nearby particles
            ctx.globalAlpha = 0.06;
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 0.5;
            for (let i = 0; i < particles.length; i++) {
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const dist = dx * dx + dy * dy;
                    if (dist < 15000) {
                        ctx.beginPath();
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        ctx.stroke();
                    }
                }
            }

            ctx.globalAlpha = 1;
            requestAnimationFrame(draw);
        }

        resize();
        createParticles();
        draw();

        window.addEventListener('resize', () => {
            resize();
            createParticles();
        });
    },

    // ── UTILITIES ────────────────────────────────────────────

    async _fetch(endpoint, method = 'GET', body = null) {
        const opts = {
            method,
            headers: { 'Content-Type': 'application/json' },
        };
        if (this.token) {
            opts.headers['Authorization'] = `Bearer ${this.token}`;
        }
        if (body) {
            opts.body = JSON.stringify(body);
        }
        const res = await fetch(this.API + endpoint, opts);
        return res.json();
    },

    _toast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: '✅', error: '❌', info: '💡' };
        toast.innerHTML = `<span>${icons[type] || '💡'}</span> ${message}`;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3500);
    },
};

// ── Boot ──
document.addEventListener('DOMContentLoaded', () => {
    APP.init();
});
