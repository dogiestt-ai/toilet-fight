// characters.js — Агенты, магазин со свайп-карточками, список агентов без описаний и способности

export class CharactersSystem {
    constructor(game) {
        this.game = game;

        this.AGENTS = {
            spy: {
                id: 'spy',
                name: 'Камера-Шпион',
                cost: 0,
                maxHP: 5,
                moveSpeedMultiplier: 1.15,
                targetY: 1.25,
                firstPersonY: 1.8,
                attackRange: 6,
                attackDamage: 1,
                knockback: 0,
                icon: 'start-camera.png',
                idle: 'start-camera.png',
                walk: ['Kamera-Men.png', 'Kamera-Left.png', 'Kamera-Right.png'],
                abilityType: 'none'
            },
            speaker: {
                id: 'speaker',
                name: 'Спикермен',
                cost: 100,
                maxHP: 6,
                moveSpeedMultiplier: 1.28,
                targetY: 1.35,
                firstPersonY: 1.9,
                attackRange: 7,
                attackDamage: 1.5,
                knockback: 2.0,
                icon: 'spiker.png',
                idle: 'spiker.png',
                walk: ['Spiker-Left.png', 'Spiker-Right.png'],
                abilityType: 'none'
            },
            big: {
                id: 'big',
                name: 'БИГ-КАМЕРА',
                cost: 500,
                maxHP: 12,
                moveSpeedMultiplier: 0.85,
                targetY: 1.8,
                firstPersonY: 2.5,
                attackRange: 8,
                attackDamage: 2.5,
                knockback: 0,
                icon: 'big_cam.png',
                idle: 'big_cam.png',
                walk: ['BigKam-Left.png', 'BigKam-Right.png'],
                abilityType: 'none'
            },
            big_speaker: {
                id: 'big_speaker',
                name: 'БИГ-СПИКЕР',
                cost: 650,
                maxHP: 15,
                moveSpeedMultiplier: 0.88,
                targetY: 1.85,
                firstPersonY: 2.6,
                attackRange: 8.5,
                attackDamage: 3.0,
                knockback: 3.5,
                icon: 'big-spiker.png',
                idle: 'big-spiker.png',
                walk: ['big-spiker-Left.png', 'big-spiker-Right.png'],
                abilityType: 'none'
            },
            tvman: {
                id: 'tvman',
                name: 'ТВ-МЭН',
                cost: 700,
                maxHP: 9,
                moveSpeedMultiplier: 1.4,
                targetY: 1.4,
                firstPersonY: 2.0,
                attackRange: 7.5,
                attackDamage: 2.0,
                knockback: 0,
                icon: 'TV-man.png',
                idle: 'TV-man.png',
                walk: ['TV-man-Left.png', 'TV-man-Right.png'],
                abilityType: 'force_field'
            },
            titan_cam: {
                id: 'titan_cam',
                name: 'ТИТАН-КАМЕРА',
                cost: 1500,
                maxHP: 30,
                moveSpeedMultiplier: 0.78,
                targetY: 2.8,
                firstPersonY: 3.8,
                attackRange: 10,
                attackDamage: 5.0,
                knockback: 0,
                icon: 'camera-titan.png',
                idle: 'camera-titan.png',
                walk: ['camera-titan-Left.png', 'camera-titan-Right.png'],
                abilityType: 'core_eruption'
            },
            titan_speaker: {
                id: 'titan_speaker',
                name: 'ТИТАН-СПИКЕР',
                cost: 2000,
                maxHP: 35,
                moveSpeedMultiplier: 0.82,
                targetY: 2.9,
                firstPersonY: 4.0,
                attackRange: 11,
                attackDamage: 6.0,
                knockback: 5.0,
                icon: 'spiker-titan.png',
                idle: 'spiker-titan.png',
                walk: ['spiker-titan-Left.png', 'spiker-titan-Right.png', 'spiker-titan-walk.png'],
                abilityType: 'dynamic_field'
            }
        };

        this.shopOrder = ['speaker', 'big', 'big_speaker', 'tvman', 'titan_cam', 'titan_speaker'];
        this.agentsOrder = ['spy', 'speaker', 'big', 'big_speaker', 'tvman', 'titan_cam', 'titan_speaker'];
        this.shopCardIndex = 0;
        this.swipeStartX = 0;
        this.swipeDeltaX = 0;
        this.isSwipingCards = false;

        this.forceFieldActive = false;
        this.forceFieldTimer = 0;
        this.forceFieldCooldown = false;
        this.forceFieldCooldownTimer = 0;
        this.forceFieldMesh = null;

        this.coreEruptionActive = false;
        this.coreEruptionTimer = 0;
        this.coreEruptionCooldown = false;
        this.coreEruptionCooldownTimer = 0;
        this.coreEruptionDamageTickTimer = 0;

        this.dynamicFieldActive = false;
        this.dynamicFieldTimer = 0;
        this.dynamicFieldCooldown = false;
        this.dynamicFieldCooldownTimer = 0;
        this.dynamicFieldMesh = null;

        this.bindEvents();
        this.bindShopSwipe();
    }

    getConfig(agentId = this.game.activeAgent) {
        return this.AGENTS[agentId] || this.AGENTS.spy;
    }

    getMaxHP(agentId = this.game.activeAgent) {
        const cfg = this.getConfig(agentId);
        return cfg.maxHP + (this.game.globalHpLvl || 0) * 5;
    }

    getMoveSpeedMultiplier(agentId = this.game.activeAgent) {
        const cfg = this.getConfig(agentId);
        return cfg.moveSpeedMultiplier * (1 + (this.game.globalSpeedLvl || 0) * 0.1);
    }

    getAttackDamage(agentId = this.game.activeAgent) {
        const cfg = this.getConfig(agentId);
        return cfg.attackDamage;
    }

    onGlobalStatsChanged(isHp) {
        const newMaxHp = this.getMaxHP();
        this.game.moveSpeedMultiplier = this.getMoveSpeedMultiplier();
        if (isHp) {
            this.game.playerHP = Math.min(newMaxHp, this.game.playerHP + 5);
        }
        this.game.modes.updateHUD();
    }

    applyAgentToPlayer(agentId, resetHp = true) {
        const cfg = this.getConfig(agentId);
        this.game.activeAgent = cfg.id;
        this.game.targetY = cfg.targetY;
        this.game.moveSpeedMultiplier = this.getMoveSpeedMultiplier(cfg.id);
        if (resetHp) {
            this.game.playerHP = this.getMaxHP(cfg.id);
        }

        const THREE = window.THREE;
        if (this.game.player && THREE) {
            const h = cfg.id.startsWith('titan') ? 5.2 : (cfg.id.startsWith('big') ? 3.4 : 2.5);
            const w = h * 0.8;
            this.game.player.geometry.dispose();
            this.game.player.geometry = new THREE.PlaneGeometry(w, h);
            this.game.player.material.map = this.game.getTex(cfg.idle);
            this.game.player.material.needsUpdate = true;
            this.game.player.position.y = this.game.targetY;
        }

        this.clearActiveAbilitiesVisuals();
        this.updateAbilityButtonsVisibility();
        this.updateActiveAgentUI();
        this.game.modes.updateHUD();
    }

    updateActiveAgentUI() {
        const cfg = this.getConfig();
        const agentDisplay = document.getElementById('agent-display');
        const previewImg = document.getElementById('agent-preview-img');
        if (agentDisplay) agentDisplay.textContent = 'Агент: ' + cfg.name;
        if (previewImg) previewImg.src = cfg.icon;
    }

    buyAgent(agentId) {
        const cfg = this.getConfig(agentId);
        if (this.game.ownedAgents[agentId]) {
            this.game.menu.playClick();
            this.selectAgent(agentId);
            return;
        }
        if (this.game.chips >= cfg.cost) {
            this.game.chips -= cfg.cost;
            this.game.ownedAgents[agentId] = true;
            this.game.activeAgent = agentId;
            this.applyAgentToPlayer(agentId, true);
            this.game.menu.playPaySuccessSound();
            this.game.menu.updateAllUI();
            this.game.saveAllData();
        } else {
            this.game.menu.playErrorSound();
            alert('Недостаточно чипов!');
        }
    }

    selectAgent(agentId) {
        if (agentId !== 'spy' && !this.game.ownedAgents[agentId]) {
            this.game.menu.playErrorSound();
            return;
        }
        this.game.menu.playClick();
        this.applyAgentToPlayer(agentId, true);
        this.game.menu.updateAllUI();
        this.game.saveAllData();
    }

    updateShopUI() {
        const container = document.getElementById('shop-items-container');
        if (!container) return;

        if (this.shopCardIndex < 0) this.shopCardIndex = 0;
        if (this.shopCardIndex >= this.shopOrder.length) this.shopCardIndex = this.shopOrder.length - 1;

        const prevId = this.shopOrder[(this.shopCardIndex - 1 + this.shopOrder.length) % this.shopOrder.length];
        const currId = this.shopOrder[this.shopCardIndex];
        const nextId = this.shopOrder[(this.shopCardIndex + 1) % this.shopOrder.length];

        const renderCard = (agentId, roleClass) => {
            const cfg = this.getConfig(agentId);
            const owned = !!this.game.ownedAgents[agentId];
            const btnLabel = owned ? 'КУПЛЕНО' : `КУПИТЬ ${cfg.cost}`;
            const disabledAttr = owned ? 'disabled' : '';
            const extraClick = roleClass === 'center' ? `onclick="window.buyAgent('${agentId}')"` : '';
            return `
                <div class="agent-card ${roleClass}">
                    <img class="agent-card-img" src="${cfg.icon}" alt="${cfg.name}">
                    <button class="agent-card-buy-btn" ${disabledAttr} ${extraClick}>${btnLabel}</button>
                </div>
            `;
        };

        container.innerHTML =
            renderCard(prevId, 'side left') +
            renderCard(currId, 'center') +
            renderCard(nextId, 'side right');
    }

    bindShopSwipe() {
        const container = document.getElementById('shop-items-container');
        if (!container) return;

        container.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button')) return;
            this.isSwipingCards = true;
            this.swipeStartX = e.clientX;
            this.swipeDeltaX = 0;
        });

        window.addEventListener('pointermove', (e) => {
            if (!this.isSwipingCards) return;
            this.swipeDeltaX = e.clientX - this.swipeStartX;
        });

        const finishSwipe = () => {
            if (!this.isSwipingCards) return;
            this.isSwipingCards = false;
            if (this.swipeDeltaX < -35) {
                this.shopCardIndex = (this.shopCardIndex + 1) % this.shopOrder.length;
                this.game.menu.playClick();
                this.updateShopUI();
            } else if (this.swipeDeltaX > 35) {
                this.shopCardIndex = (this.shopCardIndex - 1 + this.shopOrder.length) % this.shopOrder.length;
                this.game.menu.playClick();
                this.updateShopUI();
            }
            this.swipeDeltaX = 0;
        };

        window.addEventListener('pointerup', finishSwipe);
        window.addEventListener('pointercancel', finishSwipe);
    }

    updateAgentsListUI() {
        const listContainer = document.getElementById('agents-list-container');
        if (!listContainer) return;
        listContainer.innerHTML = '';

        this.agentsOrder.forEach((id) => {
            const cfg = this.getConfig(id);
            const unlocked = id === 'spy' || !!this.game.ownedAgents[id];
            if (!unlocked) return;

            const isSelected = this.game.activeAgent === id;
            const row = document.createElement('div');
            row.className = 'agent-list-row';

            const btn = document.createElement('button');
            btn.className = 'btn-select-agent' + (isSelected ? ' agent-selected' : '');
            btn.textContent = (isSelected ? '✓ ' : '') + cfg.name;
            btn.onclick = () => this.selectAgent(id);

            row.appendChild(btn);
            listContainer.appendChild(row);
        });
    }

    updateAbilityButtonsVisibility() {
        const cfg = this.getConfig();
        const ffBtn = document.getElementById('force-field-btn');
        const ceBtn = document.getElementById('core-eruption-btn');
        const dfBtn = document.getElementById('dynamic-field-btn');

        if (ffBtn) ffBtn.style.display = cfg.abilityType === 'force_field' ? 'flex' : 'none';
        if (ceBtn) ceBtn.style.display = cfg.abilityType === 'core_eruption' ? 'flex' : 'none';
        if (dfBtn) dfBtn.style.display = cfg.abilityType === 'dynamic_field' ? 'flex' : 'none';
    }

    clearActiveAbilitiesVisuals() {
        const THREE = window.THREE;
        if (this.forceFieldMesh && THREE) {
            this.game.player.remove(this.forceFieldMesh);
            this.forceFieldMesh = null;
        }
        if (this.dynamicFieldMesh && THREE) {
            this.game.player.remove(this.dynamicFieldMesh);
            this.dynamicFieldMesh = null;
        }
        const overlay = document.getElementById('core-eruption-overlay');
        if (overlay) {
            overlay.style.display = 'none';
            overlay.style.background = 'rgba(0,0,255,0)';
        }
        this.forceFieldActive = false;
        this.forceFieldTimer = 0;
        this.forceFieldCooldown = false;
        this.forceFieldCooldownTimer = 0;

        this.coreEruptionActive = false;
        this.coreEruptionTimer = 0;
        this.coreEruptionCooldown = false;
        this.coreEruptionCooldownTimer = 0;

        this.dynamicFieldActive = false;
        this.dynamicFieldTimer = 0;
        this.dynamicFieldCooldown = false;
        this.dynamicFieldCooldownTimer = 0;
    }

    activateForceField() {
        if (!this.game.isPlaying || this.game.isPaused || this.forceFieldActive || this.forceFieldCooldown) return;
        const THREE = window.THREE;
        this.forceFieldActive = true;
        this.forceFieldTimer = 5;
        this.game.menu.playClick();

        if (!this.forceFieldMesh && THREE) {
            const geo = new THREE.SphereGeometry(3.2, 24, 24);
            const mat = new THREE.MeshBasicMaterial({ color: 0x9933ff, transparent: true, opacity: 0.3, wireframe: true });
            this.forceFieldMesh = new THREE.Mesh(geo, mat);
            this.game.player.add(this.forceFieldMesh);
        }
    }

    activateCoreEruption() {
        if (!this.game.isPlaying || this.game.isPaused || this.coreEruptionActive || this.coreEruptionCooldown) return;
        this.coreEruptionActive = true;
        this.coreEruptionTimer = 5;
        this.coreEruptionDamageTickTimer = 0;
        this.game.coreEruptionShake = 0.8;
        this.game.menu.playClick();

        const overlay = document.getElementById('core-eruption-overlay');
        if (overlay) {
            overlay.style.display = 'block';
            overlay.style.background = 'rgba(0, 102, 255, 0.25)';
        }
    }

    activateDynamicField() {
        if (!this.game.isPlaying || this.game.isPaused || this.dynamicFieldActive || this.dynamicFieldCooldown) return;
        const THREE = window.THREE;
        this.dynamicFieldActive = true;
        this.dynamicFieldTimer = 8;
        this.game.menu.playClick();

        if (!this.dynamicFieldMesh && THREE) {
            const geo = new THREE.SphereGeometry(5.5, 24, 24);
            const mat = new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true, opacity: 0.25, wireframe: true });
            this.dynamicFieldMesh = new THREE.Mesh(geo, mat);
            this.game.player.add(this.dynamicFieldMesh);
        }
    }

    updateAbilities(time, delta) {
        if (this.forceFieldActive) {
            this.forceFieldTimer -= delta;
            for (let i = this.game.bullets.length - 1; i >= 0; i--) {
                const b = this.game.bullets[i];
                if (b.position.distanceTo(this.game.player.position) < 3.4) {
                    this.game.scene.remove(b);
                    this.game.bullets.splice(i, 1);
                }
            }
            if (this.forceFieldTimer <= 0) {
                this.forceFieldActive = false;
                if (this.forceFieldMesh) {
                    this.game.player.remove(this.forceFieldMesh);
                    this.forceFieldMesh = null;
                }
                this.forceFieldCooldown = true;
                this.forceFieldCooldownTimer = 15;
            }
        } else if (this.forceFieldCooldown) {
            this.forceFieldCooldownTimer -= delta;
            if (this.forceFieldCooldownTimer <= 0) {
                this.forceFieldCooldown = false;
                this.forceFieldCooldownTimer = 0;
            }
        }

        if (this.coreEruptionActive) {
            this.coreEruptionTimer -= delta;
            this.coreEruptionDamageTickTimer += delta;
            if (this.coreEruptionDamageTickTimer >= 1) {
                this.coreEruptionDamageTickTimer = 0;
                for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                    const e = this.game.enemies[i];
                    if (e.mesh.position.distanceTo(this.game.player.position) < 12) {
                        e.hp -= 2;
                        if (e.bar) e.bar.scale.x = Math.max(0.001, e.hp / e.maxHp);
                        if (e.hp <= 0 && !e.isBoss) {
                            this.game.modes.killEnemyAtIndex(i);
                            this.game.modes.scheduleEnemySpawn();
                        } else if (e.isBoss) {
                            this.game.modes.checkBossDefeat(e);
                        }
                    }
                }
            }
            if (this.coreEruptionTimer <= 0) {
                this.coreEruptionActive = false;
                const overlay = document.getElementById('core-eruption-overlay');
                if (overlay) {
                    overlay.style.display = 'none';
                    overlay.style.background = 'rgba(0,0,255,0)';
                }
                this.coreEruptionCooldown = true;
                this.coreEruptionCooldownTimer = 20;
            }
        } else if (this.coreEruptionCooldown) {
            this.coreEruptionCooldownTimer -= delta;
            if (this.coreEruptionCooldownTimer <= 0) {
                this.coreEruptionCooldown = false;
                this.coreEruptionCooldownTimer = 0;
            }
        }

        if (this.dynamicFieldActive) {
            this.dynamicFieldTimer -= delta;
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const e = this.game.enemies[i];
                if (!e.isBoss && e.mesh.position.distanceTo(this.game.player.position) < 5.5) {
                    this.game.modes.killEnemyAtIndex(i);
                    this.game.modes.scheduleEnemySpawn();
                }
            }
            if (this.dynamicFieldTimer <= 0) {
                this.dynamicFieldActive = false;
                if (this.dynamicFieldMesh) {
                    this.game.player.remove(this.dynamicFieldMesh);
                    this.dynamicFieldMesh = null;
                }
                this.dynamicFieldCooldown = true;
                this.dynamicFieldCooldownTimer = 18;
            }
        } else if (this.dynamicFieldCooldown) {
            this.dynamicFieldCooldownTimer -= delta;
            if (this.dynamicFieldCooldownTimer <= 0) {
                this.dynamicFieldCooldown = false;
                this.dynamicFieldCooldownTimer = 0;
            }
        }

        this.updateAbilityCooldownLabels();
    }

    updateAbilityCooldownLabels() {
        const ffBtn = document.getElementById('force-field-btn');
        if (ffBtn && ffBtn.style.display !== 'none') {
            if (this.forceFieldActive) ffBtn.textContent = Math.ceil(this.forceFieldTimer) + 'с';
            else if (this.forceFieldCooldown) ffBtn.textContent = Math.ceil(this.forceFieldCooldownTimer) + 'с';
            else ffBtn.textContent = 'ПОЛЕ';
        }

        const ceBtn = document.getElementById('core-eruption-btn');
        if (ceBtn && ceBtn.style.display !== 'none') {
            if (this.coreEruptionActive) ceBtn.textContent = Math.ceil(this.coreEruptionTimer) + 'с';
            else if (this.coreEruptionCooldown) ceBtn.textContent = Math.ceil(this.coreEruptionCooldownTimer) + 'с';
            else ceBtn.textContent = 'ЯДРО';
        }

        const dfBtn = document.getElementById('dynamic-field-btn');
        if (dfBtn && dfBtn.style.display !== 'none') {
            if (this.dynamicFieldActive) dfBtn.textContent = Math.ceil(this.dynamicFieldTimer) + 'с';
            else if (this.dynamicFieldCooldown) dfBtn.textContent = Math.ceil(this.dynamicFieldCooldownTimer) + 'с';
            else dfBtn.textContent = 'ДИН. ПОЛЕ';
        }
    }

    updateWalkSprite(isMoving, delta) {
        const cfg = this.getConfig();
        if (!this.game.player || !this.game.player.material) return;
        if (!isMoving) {
            this.game.animTimer = 0;
            this.game.player.material.map = this.game.getTex(cfg.idle);
            this.game.player.material.needsUpdate = true;
            return;
        }
        this.game.animTimer += delta;
        if (this.game.animTimer >= 1.35) {
            this.game.animTimer = 0;
            this.game.animFrame = (this.game.animFrame + 1) % cfg.walk.length;
            this.game.player.material.map = this.game.getTex(cfg.walk[this.game.animFrame]);
            this.game.player.material.needsUpdate = true;
        }
    }

    bindEvents() {
        window.buyAgent = (id) => this.buyAgent(id);
        window.selectAgent = (id) => this.selectAgent(id);
        window.activateForceField = () => this.activateForceField();
        window.activateCoreEruption = () => this.activateCoreEruption();
        window.activateDynamicField = () => this.activateDynamicField();
    }
}