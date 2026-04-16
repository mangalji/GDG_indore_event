/**
 * ═══════════════════════════════════════════════════════════
 * 🌪️ FANZONE — Anti-Gravity Interactive Space
 * WebSocket chat, emoji reactions, rooms, polls, AI insights
 * ═══════════════════════════════════════════════════════════
 */

const FANZONE = {
    engine: null,
    ws: null,
    currentRoom: null,
    currentMatch: null,
    cheerLevel: 0,
    rooms: [],
    pollElements: new Map(),

    /** One-time setup — attach all DOM event listeners. Call once at page load. */
    setup() {
        this._setupChat();
        this._setupEmoji();
        this._setupEvents();
        this._setupRoomCreation();
        this._setupAICoach();
        this._setupBackButton();
        console.log('🌪️ FANZONE listeners attached');
    },

    /** Initialize the fanzone for a specific match */
    async init(match) {
        this.currentMatch = match;

        // Setup physics engine for fanzone
        this.engine = new AntiGravityEngine('fanzone-container');
        this.engine.setGravity('zero');
        this.engine.start();

        // Update match info bar
        this._updateMatchInfoBar(match);

        // Show loading state in chat
        const input = document.getElementById('chat-input');
        if (input) {
            input.disabled = true;
            input.placeholder = "Identifying Zone...";
        }

        // Load rooms and THEN join
        try {
            await this._loadRooms(match.id);
            await this._autoJoinDefaultRoom(match);
            
            if (input) {
                input.disabled = false;
                input.placeholder = "Type a message...";
            }
        } catch (err) {
            console.error('Fanzone Init Error:', err);
            APP._toast('Grid Sync Failed. Try again.', 'error');
        }
    },

    /** Disconnect and cleanup */
    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        if (this.engine) {
            this.engine.stop();
            this.engine.clearAll();
            this.engine = null;
        }
        this.currentRoom = null;
        this.currentMatch = null;
        this.cheerLevel = 0;
        this.pollElements.clear();
        const container = document.getElementById('fanzone-container');
        if (container) container.innerHTML = '';
    },

    // ── WEBSOCKET ────────────────────────────────────────────

    _connectWebSocket(roomId) {
        if (this.ws) {
            this.ws.close();
        }

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/fanzone/${roomId}/?token=${APP.token}`;

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            console.log('🌀 WebSocket connected to room:', roomId);
            const statusIndicator = document.getElementById('connection-status');
            if (statusIndicator) {
                statusIndicator.textContent = '🟢 Connected';
                statusIndicator.style.color = '#00ff88';
            }
            APP._toast('Connected to room', 'success');
            soundFX.join();
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this._handleWSMessage(data);
        };

        this.ws.onclose = () => {
            console.log('💫 WebSocket disconnected');
            const statusIndicator = document.getElementById('connection-status');
            if (statusIndicator) {
                statusIndicator.textContent = '🔴 Disconnected';
                statusIndicator.style.color = '#ff3355';
            }
        };

        this.ws.onerror = (err) => {
            console.error('WebSocket error:', err);
            APP._toast('Connection error. Trying to reconnect...', 'error');
            // Auto-reconnect after 3s
            setTimeout(() => {
                if (this.currentRoom) this._connectWebSocket(roomId);
            }, 3000);
        };
    },

    _sendWS(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    },

    _handleWSMessage(data) {
        switch (data.type) {
            case 'message_history':
                this._renderMessageHistory(data.messages);
                break;
            case 'chat_message':
                this._renderChatMessage(data);
                this._spawnFloatingBubble(data);
                soundFX.pop();
                break;
            case 'emoji_reaction':
                this._handleEmojiReaction(data);
                soundFX.whoosh();
                break;
            case 'cheer_update':
                this._updateCheerMeter(data.delta);
                break;
            case 'cheer_burst':
                this._handleCheerBurst(data);
                soundFX.cheer();
                break;
            case 'poll_update':
                this._updatePoll(data);
                break;
            case 'match_event':
                this._handleMatchEvent(data);
                break;
            case 'user_joined':
                this._renderSystemMessage(`${data.username} joined the fanzone`, data.avatar_color);
                soundFX.notify();
                break;
            case 'user_left':
                this._renderSystemMessage(`${data.username} left the fanzone`);
                break;
            case 'user_typing':
                // Show typing indicator (could show floating dots)
                break;
            case 'ai_insight':
                data.insights.forEach(insight => this._spawnAIHologram(insight));
                break;
        }
    },

    // ── MATCH INFO ───────────────────────────────────────────

    _updateMatchInfoBar(match) {
        const content = document.getElementById('match-info-content');
        content.innerHTML = `
            <span class="mi-badge">${match.matchType || 'LIVE'}</span>
            <span class="mi-teams">${match.name || 'Match'}</span>
            <span class="mi-score">${match.scoreText || ''}</span>
        `;
    },

    _setupBackButton() {
        document.getElementById('back-to-lobby').addEventListener('click', () => {
            console.log('🔙 Back to Lobby clicked');
            try {
                this.disconnect();
            } catch (err) {
                console.error('Disconnect error (non-fatal):', err);
            }
            APP._showView('lobby');
            APP._loadMatches();
            soundFX.click();
        });
    },

    // ── ROOMS ────────────────────────────────────────────────

    async _loadRooms(matchId) {
        try {
            const res = await APP._fetch(`/fanzone/rooms/?match_id=${matchId}`, 'GET');
            this.rooms = Array.isArray(res) ? res : (res.results || []);
            this._renderRoomList();
        } catch (err) {
            console.error('Failed to load rooms:', err);
        }
    },

    _renderRoomList() {
        const list = document.getElementById('room-list');
        list.innerHTML = '';

        this.rooms.forEach(room => {
            const item = document.createElement('div');
            item.className = `room-item ${this.currentRoom?.id === room.id ? 'active' : ''}`;
            item.innerHTML = `
                <span class="room-name">${room.is_private ? '🔒' : '🏟️'} ${this._escapeHtml(room.name)}</span>
                <span class="room-users">${room.user_count || 0} 👤</span>
            `;
            item.addEventListener('click', () => this._joinRoom(room));
            list.appendChild(item);

            // Also spawn floating room orb in the physics world
            this._spawnRoomOrb(room);
        });
    },

    _spawnRoomOrb(room) {
        const container = document.getElementById('fanzone-container');
        // Check if orb already exists
        if (container.querySelector(`[data-room-orb="${room.id}"]`)) return;

        const orb = document.createElement('div');
        orb.className = 'room-orb';
        orb.dataset.roomOrb = room.id;
        orb.innerHTML = `
            <span class="orb-name">${this._escapeHtml(room.name)}</span>
            <span class="orb-count">${room.user_count || 0} 👤</span>
        `;
        orb.addEventListener('click', () => this._joinRoom(room));
        container.appendChild(orb);

        if (this.engine) {
            setTimeout(() => {
                this.engine.addBody(orb, {
                    isCircle: true, radius: 40,
                    bounce: 0.7,
                    airFriction: 0.01,
                    density: 0.0008,
                    label: 'room-orb',
                });
            }, 100);
        }
    },

    async _joinRoom(room) {
        this.currentRoom = room;
        document.getElementById('room-name-display').textContent = room.name;

        // Highlight active room
        document.querySelectorAll('.room-item').forEach(item => item.classList.remove('active'));
        document.querySelectorAll('.room-item').forEach(item => {
            if (item.querySelector('.room-name')?.textContent.includes(room.name)) {
                item.classList.add('active');
            }
        });

        // Connect WebSocket
        this._connectWebSocket(room.id);

        // Load polls
        await this._loadPolls(room.id);

        soundFX.click();
    },

    async _autoJoinDefaultRoom(match) {
        // Check if there's a default room for this match
        if (this.rooms.length > 0) {
            await this._joinRoom(this.rooms[0]);
            return;
        }

        // Create default room
        try {
            const res = await APP._fetch('/fanzone/rooms/', 'POST', {
                name: `${match.name || 'Match'} Zone`,
                match_id: match.id,
                is_private: false,
            });
            if (res.id) {
                this.rooms.push(res);
                this._renderRoomList();
                await this._joinRoom(res);
            }
        } catch (err) {
            console.error('Room creation failed:', err);
            APP._toast('Failed to create room', 'error');
        }
    },

    _setupRoomCreation() {
        const modal = document.getElementById('create-room-modal');
        const form = document.getElementById('create-room-form');

        document.getElementById('create-room-btn').addEventListener('click', () => {
            modal.classList.remove('hidden');
            soundFX.click();
        });

        document.getElementById('cancel-room-btn').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('room-name-input').value.trim();
            const isPrivate = document.getElementById('room-private-check').checked;

            if (!name) return;

            try {
                const res = await APP._fetch('/fanzone/rooms/', 'POST', {
                    name,
                    match_id: this.currentMatch?.id || '',
                    is_private: isPrivate,
                });

                if (res.id) {
                    this.rooms.push(res);
                    this._renderRoomList();
                    this._joinRoom(res);
                    modal.classList.add('hidden');
                    form.reset();

                    if (isPrivate && res.invite_code) {
                        APP._toast(`Room created! Invite code: ${res.invite_code}`, 'success');
                    } else {
                        APP._toast('Room created!', 'success');
                    }
                    soundFX.notify();
                }
            } catch (err) {
                APP._toast('Failed to create room', 'error');
            }
        });

        // Join by invite code
        document.getElementById('join-invite-btn').addEventListener('click', async () => {
            const code = document.getElementById('invite-code-input').value.trim().toUpperCase();
            if (!code) return;

            try {
                const res = await APP._fetch('/fanzone/rooms/join/', 'POST', { invite_code: code });
                if (res.id) {
                    if (!this.rooms.find(r => r.id === res.id)) {
                        this.rooms.push(res);
                        this._renderRoomList();
                    }
                    this._joinRoom(res);
                    document.getElementById('invite-code-input').value = '';
                    APP._toast('Joined room via invite!', 'success');
                }
            } catch (err) {
                APP._toast('Invalid invite code', 'error');
            }
        });
    },

    // ── CHAT ─────────────────────────────────────────────────

    _setupChat() {
        const input = document.getElementById('chat-input');
        const sendBtn = document.getElementById('send-msg-btn');

        const sendMessage = () => {
            const content = input.value.trim();
            if (!content || !this.currentRoom) return;

            this._sendWS({
                type: 'chat_message',
                content,
                message_type: 'text',
            });

            input.value = '';
        };

        sendBtn.addEventListener('click', sendMessage);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') sendMessage();
            else {
                // Typing indicator
                this._sendWS({ type: 'typing' });
            }
        });
    },

    _renderMessageHistory(messages) {
        const container = document.getElementById('chat-messages');
        container.innerHTML = '';
        messages.forEach(msg => this._renderChatMessage(msg, false));
        container.scrollTop = container.scrollHeight;
    },

    _renderChatMessage(msg, scroll = true) {
        const container = document.getElementById('chat-messages');
        const div = document.createElement('div');
        div.className = 'chat-msg';

        const color = msg.avatar_color || '#00f0ff';
        const initial = (msg.username || '?')[0].toUpperCase();

        div.innerHTML = `
            <div class="msg-avatar" style="background: ${color}">${initial}</div>
            <div class="msg-body">
                <div class="msg-username" style="color: ${color}">${this._escapeHtml(msg.username) || 'Unknown'}</div>
                <div class="msg-content">${this._escapeHtml(msg.content)}</div>
            </div>
        `;

        container.appendChild(div);
        if (scroll) container.scrollTop = container.scrollHeight;
    },

    _renderSystemMessage(text, color = '#aa44ff') {
        const container = document.getElementById('chat-messages');
        const div = document.createElement('div');
        div.className = 'chat-msg system-msg';
        div.innerHTML = `
            <div class="msg-body" style="width:100%">
                <div class="msg-content" style="text-align:center; border-left: 3px solid ${color}">
                    ${this._escapeHtml(text)}
                </div>
            </div>
        `;
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    },

    /** Spawn a floating chat bubble in the physics world */
    _spawnFloatingBubble(msg) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');

        const bubble = document.createElement('div');
        bubble.className = 'floating-bubble';
        const color = msg.avatar_color || '#00f0ff';
        bubble.style.borderColor = color + '40';
        bubble.innerHTML = `
            <div class="fb-username" style="color: ${color}">${this._escapeHtml(msg.username)}</div>
            <div>${this._escapeHtml(msg.content).substring(0, 80)}</div>
        `;
        container.appendChild(bubble);

        setTimeout(() => {
            const bodyId = this.engine.addBody(bubble, {
                width: 200, height: 60,
                bounce: 0.5,
                airFriction: 0.03,
                density: 0.0006,
                label: 'chat-bubble',
                y: container.offsetHeight - 100,
                x: 300 + Math.random() * (container.offsetWidth - 600),
            });

            // Auto-remove after 12 seconds
            setTimeout(() => {
                this.engine.removeBody(bodyId);
                bubble.style.transition = 'opacity 0.5s';
                bubble.style.opacity = '0';
                setTimeout(() => bubble.remove(), 500);
            }, 12000);
        }, 50);
    },

    // ── EMOJI REACTIONS ──────────────────────────────────────

    _setupEmoji() {
        document.querySelectorAll('.emoji-btn:not(.cheer-btn)').forEach(btn => {
            btn.addEventListener('click', () => {
                const emoji = btn.dataset.emoji;
                if (!emoji || !this.currentRoom) return;

                // Send via WebSocket
                this._sendWS({
                    type: 'emoji_reaction',
                    emoji,
                    x: Math.random(),
                    y: 0.8 + Math.random() * 0.15,
                    velocity: {
                        x: (Math.random() - 0.5) * 0.03,
                        y: -(0.015 + Math.random() * 0.02),
                    },
                });

                // Visual feedback on button
                btn.style.transform = 'scale(1.4)';
                setTimeout(() => btn.style.transform = '', 200);
            });
        });

        // Cheer button
        document.getElementById('cheer-btn').addEventListener('click', () => {
            if (!this.currentRoom) return;
            this._sendWS({ type: 'cheer', intensity: 1 });

            // Spawn emoji burst locally
            const container = document.getElementById('fanzone-container');
            const cx = container.offsetWidth / 2;
            const cy = container.offsetHeight * 0.6;
            const emojis = ['🏏', '🔥', '👏', '⚡', '🎉', '💥'];
            for (let i = 0; i < 8; i++) {
                setTimeout(() => {
                    const e = emojis[Math.floor(Math.random() * emojis.length)];
                    this.engine.spawnEmoji(e,
                        cx + (Math.random() - 0.5) * 200,
                        cy + (Math.random() - 0.5) * 100
                    );
                }, i * 60);
            }
            soundFX.cheer();
        });
    },

    _handleEmojiReaction(data) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');
        const x = data.x * container.offsetWidth;
        const y = data.y * container.offsetHeight;

        this.engine.spawnEmoji(data.emoji, x, y, data.velocity ? {
            x: data.velocity.x,
            y: data.velocity.y,
        } : null);
    },

    // ── CHEER METER ──────────────────────────────────────────

    _updateCheerMeter(delta) {
        this.cheerLevel = Math.max(0, Math.min(100, this.cheerLevel + delta));
        // Natural decay
        clearTimeout(this._cheerDecay);
        this._cheerDecay = setTimeout(() => {
            const decay = () => {
                if (this.cheerLevel > 0) {
                    this.cheerLevel = Math.max(0, this.cheerLevel - 0.5);
                    this._renderCheerMeter();
                    if (this.cheerLevel > 0) requestAnimationFrame(decay);
                }
            };
            decay();
        }, 2000);

        this._renderCheerMeter();

        // Chaos effect based on cheer level
        if (this.engine) {
            this.engine.setChaos(this.cheerLevel / 150); // Subtle chaos
        }
    },

    _renderCheerMeter() {
        document.getElementById('cheer-bar').style.height = `${this.cheerLevel}%`;
        document.getElementById('cheer-value').textContent = `${Math.round(this.cheerLevel)}%`;

        // Color transition
        const bar = document.getElementById('cheer-bar');
        if (this.cheerLevel > 80) {
            bar.style.background = 'linear-gradient(to top, #ff3355, #ff00aa)';
        } else if (this.cheerLevel > 50) {
            bar.style.background = 'linear-gradient(to top, #ffaa00, #ff3355)';
        } else {
            bar.style.background = 'linear-gradient(to top, #ffaa00, #ff8844)';
        }
    },

    _handleCheerBurst(data) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');
        const cx = container.offsetWidth / 2;
        const cy = container.offsetHeight / 2;

        // Explosion effect
        this.engine.spawnExplosionParticles(
            cx + window.scrollX,
            cy + 60 + window.scrollY,
            20,
            [data.avatar_color || '#ffaa00', '#ff00aa', '#00f0ff']
        );

        // Screen shake
        this.engine.triggerScreenShake(5, 300);
    },

    // ── MATCH EVENTS (CHAOS MODE TRIGGERS) ───────────────────

    _setupEvents() {
        document.querySelectorAll('.event-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const event = btn.dataset.event;
                if (!this.currentRoom) return;

                this._sendWS({
                    type: 'match_event',
                    event,
                    description: `${APP.user.username} triggered ${event.toUpperCase()}!`,
                });

                // Also trigger locally immediately for responsiveness
                this._handleMatchEvent({ event, username: APP.user.username });
                soundFX.click();
            });
        });
    },

    _handleMatchEvent(data) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');
        const cx = container.offsetWidth / 2;
        const cy = container.offsetHeight / 2;

        switch (data.event) {
            case 'six':
                // MASSIVE EXPLOSION
                this.engine.triggerExplosion(cx, cy, 0.12);
                this.engine.triggerScreenShake(15, 800);
                this.engine.spawnExplosionParticles(
                    cx + window.scrollX, cy + 60 + window.scrollY,
                    50, ['#ff00aa', '#ffaa00', '#ff3355', '#aa44ff']
                );
                // Spawn flying emojis
                for (let i = 0; i < 15; i++) {
                    setTimeout(() => {
                        this.engine.spawnEmoji('💥',
                            cx + (Math.random() - 0.5) * 400,
                            cy + (Math.random() - 0.5) * 300
                        );
                    }, i * 50);
                }
                soundFX.explosion();
                this._updateCheerMeter(25);
                APP._toast('💥 SIX! MASSIVE HIT!', 'success');
                break;

            case 'four':
                this.engine.triggerExplosion(cx, cy, 0.06);
                this.engine.triggerScreenShake(8, 500);
                this.engine.spawnExplosionParticles(
                    cx + window.scrollX, cy + 60 + window.scrollY,
                    25, ['#00ff88', '#00f0ff', '#4488ff']
                );
                for (let i = 0; i < 8; i++) {
                    setTimeout(() => {
                        this.engine.spawnEmoji('🏏',
                            cx + (Math.random() - 0.5) * 300,
                            cy + (Math.random() - 0.5) * 200
                        );
                    }, i * 70);
                }
                soundFX.cheer();
                this._updateCheerMeter(15);
                APP._toast('🏏 FOUR! Beautiful shot!', 'success');
                break;

            case 'wicket':
                this.engine.triggerExplosion(cx, cy, 0.1);
                this.engine.triggerScreenShake(12, 600);
                this.engine.spawnExplosionParticles(
                    cx + window.scrollX, cy + 60 + window.scrollY,
                    40, ['#ff3355', '#ff0000', '#ffaa00']
                );
                for (let i = 0; i < 10; i++) {
                    setTimeout(() => {
                        this.engine.spawnEmoji('⚡',
                            cx + (Math.random() - 0.5) * 350,
                            cy + (Math.random() - 0.5) * 250
                        );
                    }, i * 60);
                }
                soundFX.alert();
                this._updateCheerMeter(20);
                APP._toast('⚡ WICKET! What a delivery!', 'info');
                break;

            case 'catch':
                this.engine.triggerExplosion(cx, cy, 0.07);
                this.engine.triggerScreenShake(6, 400);
                this.engine.spawnExplosionParticles(
                    cx + window.scrollX, cy + 60 + window.scrollY,
                    20, ['#4488ff', '#00f0ff', '#aa44ff']
                );
                for (let i = 0; i < 6; i++) {
                    setTimeout(() => {
                        this.engine.spawnEmoji('🤲',
                            cx + (Math.random() - 0.5) * 250,
                            cy + (Math.random() - 0.5) * 200
                        );
                    }, i * 80);
                }
                soundFX.cheer();
                this._updateCheerMeter(18);
                APP._toast('🤲 CAUGHT! Stunning grab!', 'info');
                break;
        }

        // Render system message
        this._renderSystemMessage(
            `${data.event?.toUpperCase()} by ${data.username || 'Unknown'}!`,
            data.event === 'six' ? '#ff00aa' : data.event === 'wicket' ? '#ff3355' : '#00ff88'
        );

        // Fetch AI commentary for the event
        this._fetchAICommentary(data.event);
    },

    // ── AI COACH ─────────────────────────────────────────────

    _setupAICoach() {
        document.getElementById('ai-coach-btn').addEventListener('click', () => {
            this._fetchAIInsights();
            soundFX.notify();
        });
    },

    async _fetchAIInsights() {
        if (!this.currentMatch) return;
        APP._toast('🧠 AI Coach analyzing...', 'info');

        try {
            const context = `${this.currentMatch.name} | ${this.currentMatch.matchType} | Score: ${this.currentMatch.scoreText} | Venue: ${this.currentMatch.venue}`;
            const res = await APP._fetch('/ai/insights/', 'POST', { match_context: context });

            if (res.insights) {
                res.insights.forEach((insight, i) => {
                    setTimeout(() => this._spawnAIHologram(insight), i * 800);
                });
            }
        } catch (err) {
            APP._toast('AI Coach unavailable', 'error');
        }
    },

    async _fetchAICommentary(event) {
        try {
            const context = `${this.currentMatch?.name || 'Match'} | ${this.currentMatch?.scoreText || ''}`;
            const res = await APP._fetch('/ai/commentary/', 'POST', { event, match_context: context });

            if (res.commentary) {
                this._renderSystemMessage(`🎙️ ${res.commentary}`, '#aa44ff');
                this._spawnAIHologram(res.commentary);
            }
        } catch (err) {
            // Silently fail
        }
    },

    _spawnAIHologram(insightText) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');

        const hologram = document.createElement('div');
        hologram.className = 'ai-hologram';
        hologram.innerHTML = `<div class="insight-text">${this._escapeHtml(insightText)}</div>`;
        container.appendChild(hologram);

        setTimeout(() => {
            const bodyId = this.engine.addBody(hologram, {
                width: 280, height: 100,
                bounce: 0.3,
                airFriction: 0.04,
                density: 0.0004,
                label: 'ai-hologram',
                initialSpeed: 0.5,
                y: 200 + Math.random() * 200,
            });

            // Auto-remove after 20 seconds
            setTimeout(() => {
                this.engine.removeBody(bodyId);
                hologram.style.transition = 'opacity 1s';
                hologram.style.opacity = '0';
                setTimeout(() => hologram.remove(), 1000);
            }, 20000);
        }, 50);
    },

    // ── POLLS ────────────────────────────────────────────────

    async _loadPolls(roomId) {
        try {
            const res = await APP._fetch(`/fanzone/rooms/${roomId}/polls/`, 'GET');
            const polls = Array.isArray(res) ? res : (res.results || []);
            polls.forEach(poll => this._spawnPollCard(poll));
        } catch (err) {
            // No polls yet
        }

        // Setup poll creation
        this._setupPollCreation();
    },

    _setupPollCreation() {
        // We'll add a "Create Poll" option in the emoji bar area
        const pollModal = document.getElementById('create-poll-modal');
        const pollForm = document.getElementById('create-poll-form');

        // Remove old listeners by cloning
        const newCancelBtn = document.getElementById('cancel-poll-btn');
        newCancelBtn.addEventListener('click', () => pollModal.classList.add('hidden'));

        // Add poll button next to create room
        const createRoomBtn = document.getElementById('create-room-btn');
        if (!document.getElementById('create-poll-btn-trigger')) {
            const pollBtn = document.createElement('button');
            pollBtn.id = 'create-poll-btn-trigger';
            pollBtn.className = 'btn-small';
            pollBtn.textContent = '📊 Poll';
            pollBtn.addEventListener('click', () => {
                pollModal.classList.remove('hidden');
                soundFX.click();
            });
            createRoomBtn.parentElement.insertBefore(pollBtn, createRoomBtn.nextSibling);
        }

        pollForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const question = document.getElementById('poll-question-input').value.trim();
            const optionsText = document.getElementById('poll-options-input').value.trim();
            const options = optionsText.split('\n').map(o => o.trim()).filter(o => o);

            if (!question || options.length < 2 || !this.currentRoom) return;

            try {
                const res = await APP._fetch(`/fanzone/rooms/${this.currentRoom.id}/polls/`, 'POST', {
                    room: this.currentRoom.id,
                    question,
                    options,
                });

                if (res.id) {
                    this._spawnPollCard(res);
                    pollModal.classList.add('hidden');
                    pollForm.reset();
                    APP._toast('Poll created!', 'success');
                }
            } catch (err) {
                APP._toast('Failed to create poll', 'error');
            }
        });
    },

    _spawnPollCard(poll) {
        if (!this.engine) return;
        const container = document.getElementById('fanzone-container');

        const card = document.createElement('div');
        card.className = 'poll-card-float';
        card.dataset.pollId = poll.id;

        const results = poll.results || {};
        const totalVotes = Object.values(results).reduce((a, b) => a + b, 0) || 0;

        let optionsHTML = '';
        (poll.options || []).forEach((opt, i) => {
            const votes = results[i] || 0;
            const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
            optionsHTML += `
                <div class="poll-option" data-poll-id="${poll.id}" data-option="${i}">
                    <div class="vote-bar" style="width: ${pct}%"></div>
                    <span style="position:relative;z-index:1">${opt} (${pct}%)</span>
                </div>`;
        });

        card.innerHTML = `
            <div class="poll-question">📊 ${this._escapeHtml(poll.question)}</div>
            ${optionsHTML}
        `;

        // Add click handlers for voting
        card.querySelectorAll('.poll-option').forEach(optEl => {
            optEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const pollId = parseInt(optEl.dataset.pollId);
                const option = parseInt(optEl.dataset.option);

                // Send via WebSocket if connected
                this._sendWS({ type: 'poll_vote', poll_id: pollId, option });

                // Also send via REST API
                APP._fetch(`/fanzone/polls/${pollId}/vote/`, 'POST', { option });
                soundFX.click();
            });
        });

        container.appendChild(card);
        this.pollElements.set(poll.id, card);

        setTimeout(() => {
            this.engine.addBody(card, {
                width: 240, height: 150,
                bounce: 0.4,
                airFriction: 0.04,
                density: 0.0008,
                label: 'poll',
                initialSpeed: 0.6,
            });
        }, 50);
    },

    _updatePoll(data) {
        const card = this.pollElements.get(data.poll_id);
        if (!card) return;

        const results = data.results || {};
        const totalVotes = Object.values(results).reduce((a, b) => a + b, 0) || 0;

        card.querySelectorAll('.poll-option').forEach(optEl => {
            const i = parseInt(optEl.dataset.option);
            const votes = results[i] || 0;
            const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
            const bar = optEl.querySelector('.vote-bar');
            if (bar) bar.style.width = `${pct}%`;
            const span = optEl.querySelector('span');
            if (span) {
                const optText = span.textContent.replace(/\s*\(\d+%\)$/, '');
                span.textContent = `${optText} (${pct}%)`;
            }
        });
    },

    // ── UTILITIES ────────────────────────────────────────────

    _escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str || '';
        return div.innerHTML;
    },
};

// Self-initialize: attach all DOM listeners as soon as this script loads.
// The DOM elements exist in index.html (loaded before scripts), so this is safe.
document.addEventListener('DOMContentLoaded', () => FANZONE.setup());
