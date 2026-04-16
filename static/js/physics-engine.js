/**
 * ═══════════════════════════════════════════════════════════
 * 🌀 ANTI-GRAVITY PHYSICS ENGINE
 * Matter.js wrapper for the Cricket Fan-Grid
 * Handles gravity modes, collision, drag, and chaos effects
 * ═══════════════════════════════════════════════════════════
 */

class AntiGravityEngine {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) return;

        this.engine = Matter.Engine.create({
            gravity: { x: 0, y: 0, scale: 0.001 },
        });

        this.world = this.engine.world;
        this.runner = Matter.Runner.create({ delta: 1000 / 60 });
        this.bodies = new Map(); // bodyId -> { body, element, options }
        this.walls = [];
        this.mouseConstraint = null;
        this.gravityMode = 'zero';
        this.chaosLevel = 0;
        this.isRunning = false;
        this.animFrame = null;

        this._initWalls();
        this._initMouse();
        this._handleResize();
    }

    /** Start the engine */
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        Matter.Runner.run(this.runner, this.engine);
        this._renderLoop();
    }

    /** Stop the engine */
    stop() {
        this.isRunning = false;
        Matter.Runner.stop(this.runner);
        if (this.animFrame) cancelAnimationFrame(this.animFrame);
    }

    /** Add an HTML element as a physics body */
    addBody(element, options = {}) {
        const rect = element.getBoundingClientRect();
        const containerRect = this.container.getBoundingClientRect();

        // Determine spawn position
        let x = options.x ?? (containerRect.width * (0.15 + Math.random() * 0.7));
        let y = options.y ?? (containerRect.height * (0.15 + Math.random() * 0.7));
        const w = options.width ?? (rect.width || 200);
        const h = options.height ?? (rect.height || 100);

        const bodyOptions = {
            restitution: options.bounce ?? 0.5,
            friction: options.friction ?? 0.05,
            frictionAir: options.airFriction ?? 0.02,
            density: options.density ?? 0.001,
            angle: options.angle ?? (Math.random() - 0.5) * 0.15,
            chamfer: { radius: options.chamfer ?? 10 },
            isStatic: options.isStatic ?? false,
            label: options.label ?? 'element',
            collisionFilter: {
                group: options.collisionGroup ?? 0,
                category: options.collisionCategory ?? 0x0001,
                mask: options.collisionMask ?? 0xFFFFFFFF,
            },
        };

        let body;
        if (options.isCircle) {
            const radius = options.radius ?? Math.max(w, h) / 2;
            body = Matter.Bodies.circle(x, y, radius, bodyOptions);
        } else {
            body = Matter.Bodies.rectangle(x, y, w, h, bodyOptions);
        }

        Matter.Composite.add(this.world, body);

        // Give initial velocity for floating feel
        if (!options.isStatic) {
            Matter.Body.setVelocity(body, {
                x: (Math.random() - 0.5) * (options.initialSpeed ?? 1.5),
                y: (Math.random() - 0.5) * (options.initialSpeed ?? 1.5),
            });
        }

        const entry = { body, element, options };
        this.bodies.set(body.id, entry);

        // Mark element for physics tracking
        element.dataset.physicsId = body.id;
        element.style.position = 'absolute';
        element.style.left = '0';
        element.style.top = '0';

        return body.id;
    }

    /** Remove a body by ID */
    removeBody(bodyId) {
        const entry = this.bodies.get(bodyId);
        if (!entry) return;
        Matter.Composite.remove(this.world, entry.body);
        this.bodies.delete(bodyId);
    }

    /** Remove body by element */
    removeElement(element) {
        const id = parseInt(element.dataset.physicsId);
        if (id) this.removeBody(id);
    }

    /** Set gravity mode */
    setGravity(mode) {
        this.gravityMode = mode;
        const g = this.engine.gravity;
        switch (mode) {
            case 'normal':
                g.x = 0; g.y = 0.8; g.scale = 0.001;
                break;
            case 'anti':
                g.x = 0; g.y = -0.4; g.scale = 0.001;
                break;
            case 'zero':
                g.x = 0; g.y = 0; g.scale = 0;
                break;
        }
    }

    /** Set chaos level (0 - 1) */
    setChaos(level) {
        this.chaosLevel = Math.max(0, Math.min(1, level));
    }

    /** Apply force to a body */
    applyForce(bodyId, force) {
        const entry = this.bodies.get(bodyId);
        if (entry) {
            Matter.Body.applyForce(entry.body, entry.body.position, force);
        }
    }

    /** Apply force to ALL bodies (explosion from a point) */
    triggerExplosion(cx, cy, force = 0.08) {
        this.bodies.forEach(({ body }) => {
            if (body.isStatic) return;
            const dx = body.position.x - cx;
            const dy = body.position.y - cy;
            const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 50);
            const f = force / (dist * 0.02);
            Matter.Body.applyForce(body, body.position, {
                x: (dx / dist) * f,
                y: (dy / dist) * f,
            });
            // Also add angular velocity for spinning effect
            Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.3);
        });
    }

    /** Trigger screen shake (chaos event) */
    triggerScreenShake(intensity = 10, duration = 500) {
        const container = this.container;
        const start = Date.now();
        const shake = () => {
            const elapsed = Date.now() - start;
            if (elapsed > duration) {
                container.style.transform = '';
                return;
            }
            const decay = 1 - elapsed / duration;
            const x = (Math.random() - 0.5) * intensity * decay;
            const y = (Math.random() - 0.5) * intensity * decay;
            container.style.transform = `translate(${x}px, ${y}px)`;
            requestAnimationFrame(shake);
        };
        shake();
    }

    /** Spawn a temporary emoji particle with physics */
    spawnEmoji(emoji, x, y, velocity = null) {
        const el = document.createElement('div');
        el.className = 'floating-emoji';
        el.textContent = emoji;
        this.container.appendChild(el);

        const bodyId = this.addBody(el, {
            x, y,
            width: 40, height: 40,
            isCircle: true,
            radius: 20,
            bounce: 0.8,
            airFriction: 0.005,
            density: 0.0005,
            label: 'emoji',
            initialSpeed: 0,
        });

        if (velocity) {
            this.applyForce(bodyId, velocity);
        } else {
            this.applyForce(bodyId, {
                x: (Math.random() - 0.5) * 0.02,
                y: -(0.01 + Math.random() * 0.02),
            });
        }

        // Auto-remove after lifetime
        setTimeout(() => {
            this.removeBody(bodyId);
            el.remove();
        }, 4000);

        return bodyId;
    }

    /** Spawn explosion particles (pure visual, no physics) */
    spawnExplosionParticles(x, y, count = 30, colors = null) {
        const defaultColors = ['#00f0ff', '#ff00aa', '#00ff88', '#ffaa00', '#aa44ff', '#ff3355'];
        const palette = colors || defaultColors;
        const containerRect = this.container.getBoundingClientRect();

        for (let i = 0; i < count; i++) {
            const particle = document.createElement('div');
            particle.className = 'explosion-particle';
            const color = palette[Math.floor(Math.random() * palette.length)];
            particle.style.background = color;
            particle.style.boxShadow = `0 0 6px ${color}`;
            particle.style.left = `${x}px`;
            particle.style.top = `${y}px`;

            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const speed = 50 + Math.random() * 150;
            const tx = Math.cos(angle) * speed;
            const ty = Math.sin(angle) * speed;
            const size = 3 + Math.random() * 8;
            particle.style.width = `${size}px`;
            particle.style.height = `${size}px`;

            particle.style.transition = `all 1s cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
            document.body.appendChild(particle);

            requestAnimationFrame(() => {
                particle.style.left = `${x + tx}px`;
                particle.style.top = `${y + ty}px`;
                particle.style.opacity = '0';
                particle.style.transform = `scale(0.2) rotate(${Math.random() * 360}deg)`;
            });

            setTimeout(() => particle.remove(), 1200);
        }
    }

    /** Clear all bodies */
    clearAll() {
        this.bodies.forEach(({ body, element }) => {
            Matter.Composite.remove(this.world, body);
            element.remove();
        });
        this.bodies.clear();
    }

    // ── Private Methods ─────────────────────────────────────────

    _initWalls() {
        const w = this.container.offsetWidth || window.innerWidth;
        const h = this.container.offsetHeight || window.innerHeight;
        const t = 60;
        const wallOpts = { isStatic: true, restitution: 0.6, friction: 0.02, render: { visible: false } };

        this.walls = [
            Matter.Bodies.rectangle(w / 2, -t / 2, w + 200, t, wallOpts),       // top
            Matter.Bodies.rectangle(w / 2, h + t / 2, w + 200, t, wallOpts),     // bottom
            Matter.Bodies.rectangle(-t / 2, h / 2, t, h + 200, wallOpts),        // left
            Matter.Bodies.rectangle(w + t / 2, h / 2, t, h + 200, wallOpts),     // right
        ];

        Matter.Composite.add(this.world, this.walls);
    }

    _initMouse() {
        const mouse = Matter.Mouse.create(this.container);

        // Fix for high-DPI screens
        mouse.pixelRatio = window.devicePixelRatio || 1;

        this.mouseConstraint = Matter.MouseConstraint.create(this.engine, {
            mouse: mouse,
            constraint: {
                stiffness: 0.1,
                damping: 0.05,
                render: { visible: false },
            },
        });

        Matter.Composite.add(this.world, this.mouseConstraint);

        // Track click vs drag
        let mouseDownPos = null;
        Matter.Events.on(this.mouseConstraint, 'startdrag', (e) => {
            mouseDownPos = { ...e.body.position };
            const el = this._getElementForBody(e.body.id);
            if (el) el.style.cursor = 'grabbing';
        });

        Matter.Events.on(this.mouseConstraint, 'enddrag', (e) => {
            const el = this._getElementForBody(e.body.id);
            if (el) el.style.cursor = 'grab';
            mouseDownPos = null;
        });
    }

    _getElementForBody(bodyId) {
        const entry = this.bodies.get(bodyId);
        return entry ? entry.element : null;
    }

    _handleResize() {
        const resizeObserver = new ResizeObserver(() => {
            // Rebuild walls
            this.walls.forEach(w => Matter.Composite.remove(this.world, w));
            this._initWalls();
        });
        resizeObserver.observe(this.container);
    }

    _renderLoop() {
        if (!this.isRunning) return;

        // Update element positions from physics bodies
        this.bodies.forEach(({ body, element }) => {
            const x = body.position.x - element.offsetWidth / 2;
            const y = body.position.y - element.offsetHeight / 2;
            element.style.transform = `translate(${x}px, ${y}px) rotate(${body.angle}rad)`;
        });

        // Apply chaos forces
        if (this.chaosLevel > 0.01) {
            this.bodies.forEach(({ body }) => {
                if (body.isStatic) return;
                Matter.Body.applyForce(body, body.position, {
                    x: (Math.random() - 0.5) * 0.0008 * this.chaosLevel,
                    y: (Math.random() - 0.5) * 0.0008 * this.chaosLevel,
                });
            });
        }

        // Apply gentle floating drift in zero-g mode
        if (this.gravityMode === 'zero') {
            this.bodies.forEach(({ body }) => {
                if (body.isStatic) return;
                const speed = Math.sqrt(body.velocity.x ** 2 + body.velocity.y ** 2);
                if (speed < 0.3) {
                    Matter.Body.applyForce(body, body.position, {
                        x: (Math.random() - 0.5) * 0.0002,
                        y: (Math.random() - 0.5) * 0.0002,
                    });
                }
                // Dampen extreme velocities
                if (speed > 8) {
                    Matter.Body.setVelocity(body, {
                        x: body.velocity.x * 0.95,
                        y: body.velocity.y * 0.95,
                    });
                }
            });
        }

        this.animFrame = requestAnimationFrame(() => this._renderLoop());
    }
}

// Export globally
window.AntiGravityEngine = AntiGravityEngine;
