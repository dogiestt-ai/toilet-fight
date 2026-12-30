// characters.js — Агенты, магазин со свайп-карточками, список агентов в карточках и способности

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

        this.allShopOrder = ['speaker', 'big', 'big_speaker', 'tvman', 'titan_cam', 'titan_speaker'];
        this.agentsOrder = ['spy', 'speaker', 'big', 'big_speaker', 'tvman', 'titan_cam', 'titan_speaker'];

        this.shopCardIndex = 0;
        this.visualShopPos = 0;
        this.agentsCardIndex = 0;
        this.visualAgentsPos = 0;

        this.swipeStartX = 0;
        this.swipeDeltaX = 0;
        this.activeSwipeTarget = null;
        this.cardAnimFrameId = null;

        // Способность ТВ-МЭНА: 10с работы, 60с перезарядки
        this.forceFieldActive = false;
        this.forceFieldTimer = 0;
        this.forceFieldDuration = 10;
        this.forceFieldCooldown = false;
        this.forceFieldCooldownTimer = 0;
        this.forceFieldCooldownDuration = 60;
        this.forceFieldMesh = null;
        this.tvmanRippleOverlay = null;
        this.tvmanCameraOffset = { x: 0, y: 0 };
        this.tvmanEnemySlowFactor = 0.25; // замедление в 4 раза
        this.tvmanSpeedBoostFactor = 3;   // ускорение игрока в 3 раза

        // Ядро ТИТАН-КАМЕРЫ: 5с работы, 8с перезарядки
        this.coreEruptionActive = false;
        this.coreEruptionTimer = 0;
        this.coreEruptionDuration = 5;
        this.coreEruptionCooldown = false;
        this.coreEruptionCooldownTimer = 0;
        this.coreEruptionCooldownDuration = 8;
        this.coreConeParticles = null;
        this.coreConePhase = 0;
        this.coreFieldRing = null;
        this.coreFieldPulseRadius = 0.8;
        this.coreFieldPulseMaxRadius = 16;
        this.coreStrikeScheduleOffsets = [0, 2.0, 5.0, 5.5];
        this.coreNextStrikeIndex = 0;
        this.coreConeTickTimer = 0;

        // Динамическое поле ТИТАН-СПИКЕРА
        this.dynamicFieldActive = false;
        this.dynamicFieldRadius = 0.5;
        this.dynamicFieldMaxRadius = 22;
        this.dynamicFieldExpandSpeed = 16;
        this.dynamicFieldCooldown = false;
        this.dynamicFieldCooldownTimer = 0;
        this.dynamicFieldMesh = null;
        this.dynamicFieldOrigin = null;
        this.dynamicFieldHitEnemies = new Set();
        this.dynamicKnockbacks = [];

        this.bindEvents();
        this.ensureAgentsScreenLayout();
        this.bindCardSwipes();
    }

    ensureAgentsScreenLayout() {
        const listContainer = document.getElementById('agents-list-container');
        if (!listContainer) return;

        const screen = listContainer.closest('.screen, #agents-screen, #agents-menu') || listContainer.parentElement;
        if (screen) {
            screen.style.display = screen.style.display === 'none' ? 'none' : 'flex';
            screen.style.flexDirection = 'column';
            screen.style.alignItems = 'center';
            screen.style.justifyContent = 'flex-start';
            screen.style.paddingTop = '20px';

            let header = screen.querySelector('.agents-header');
            if (!header) {
                header = document.createElement('div');
                header.className = 'agents-header';
                screen.insertBefore(header, listContainer);
            }

            header.style.position = 'relative';
            header.style.display = 'flex';
            header.style.flexDirection = 'column';
            header.style.alignItems = 'center';
            header.style.gap = '10px';
            header.style.marginBottom = '22px';
            header.style.zIndex = '50';

            const titleEl = Array.from(screen.querySelectorAll('h1, h2, h3, .screen-title, .agents-title')).find((el) =>
                (el.textContent || '').trim().toUpperCase().includes('АГЕНТ')
            );
            const backBtn = Array.from(screen.querySelectorAll('button')).find((btn) =>
                (btn.textContent || '').trim().toUpperCase().includes('НАЗАД')
            );

            if (titleEl) {
                titleEl.style.position = 'static';
                titleEl.style.margin = '0';
                titleEl.style.zIndex = '51';
                if (titleEl.parentElement !== header) header.appendChild(titleEl);
            }
            if (backBtn) {
                backBtn.style.position = 'static';
                backBtn.style.margin = '0';
                backBtn.style.zIndex = '52';
                if (backBtn.parentElement !== header) header.appendChild(backBtn);
            }
        }

        listContainer.style.position = 'relative';
        listContainer.style.marginTop = '24px';
        listContainer.style.minHeight = '300px';
        listContainer.style.zIndex = '5';
    }

    getConfig(agentId = this.game.activeAgent) {
        return this.AGENTS[agentId] || this.AGENTS.spy;
    }

    isAgentOwned(agentId) {
        return agentId === 'spy' || !!this.game.ownedAgents?.[agentId];
    }

    getUnownedShopOrder() {
        return this.allShopOrder.filter((id) => !this.isAgentOwned(id));
    }

    getOwnedAgentsOrder() {
        return this.agentsOrder.filter((id) => this.isAgentOwned(id));
    }

    getMaxHP(agentId = this.game.activeAgent) {
        const cfg = this.getConfig(agentId);
        return cfg.maxHP + (this.game.globalHpLvl || 0) * 5;
    }

    getMoveSpeedMultiplier(agentId = this.game.activeAgent) {
        const cfg = this.getConfig(agentId);
        const baseMult = cfg.moveSpeedMultiplier * (1 + (this.game.globalSpeedLvl || 0) * 0.1);
        if (this.forceFieldActive && agentId === this.game.activeAgent) {
            return baseMult * this.tvmanSpeedBoostFactor;
        }
        return baseMult;
    }

    getEnemyTimeScale() {
        return this.forceFieldActive ? this.tvmanEnemySlowFactor : 1;
    }

    areEnemiesHarmless() {
        return !!this.forceFieldActive;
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
        if (this.isAgentOwned(agentId)) {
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
        if (!this.isAgentOwned(agentId)) {
            this.game.menu.playErrorSound();
            return;
        }
        this.game.menu.playClick();
        this.applyAgentToPlayer(agentId, true);
        this.game.menu.updateAllUI();
        this.game.saveAllData();
    }

    ensureCardsDom(container, orderList, mode) {
        const currentSignature = container.dataset.cardsSignature || '';
        const nextSignature = `${mode}:${orderList.join(',')}`;
        if (currentSignature === nextSignature && container.children.length === orderList.length) {
            return;
        }

        container.dataset.cardsSignature = nextSignature;
        container.innerHTML = '';

        orderList.forEach((agentId) => {
            const cfg = this.getConfig(agentId);
            const card = document.createElement('div');
            card.className = 'agent-card';
            card.dataset.agentId = agentId;

            const img = document.createElement('img');
            img.className = 'agent-card-img';
            img.src = cfg.icon;
            img.alt = cfg.name;

            const btn = document.createElement('button');
            btn.className = 'agent-card-buy-btn';

            if (mode === 'shop') {
                btn.onclick = () => this.buyAgent(agentId);
            } else {
                btn.onclick = () => this.selectAgent(agentId);
            }

            card.appendChild(img);
            card.appendChild(btn);
            container.appendChild(card);
        });
    }

    getWrappedOffset(index, targetPos, len) {
        if (len <= 1) return index - targetPos;
        let diff = index - targetPos;
        const half = len / 2;
        while (diff > half) diff -= len;
        while (diff < -half) diff += len;
        return diff;
    }

    renderDeckTransforms(container, orderList, cardIdx, visualPos, mode) {
        const len = orderList.length;
        if (len === 0) return;

        const isDraggingThis = this.activeSwipeTarget === mode;
        const dragFraction = isDraggingThis ? -this.swipeDeltaX / 150 : 0;
        const effectivePos = visualPos + dragFraction;
        const centerIdx = Math.round(effectivePos);

        const cards = Array.from(container.children);
        cards.forEach((card, idx) => {
            const agentId = orderList[idx];
            const cfg = this.getConfig(agentId);

            const rel = len === 1 ? idx - effectivePos : this.getWrappedOffset(idx, effectivePos, len);
            const absRel = Math.abs(rel);

            const clampedRel = Math.max(-1.6, Math.min(1.6, rel));
            const tCenter = Math.max(0, 1 - Math.min(1, absRel));

            const tx = clampedRel * 145;
            const scale = 0.78 + tCenter * 0.24;
            const opacity = len === 1 ? 1 : (absRel > 1.45 ? 0 : Math.max(0.35, 1 - Math.min(0.65, absRel * 0.55)));
            const zIndex = Math.max(1, Math.round(5 - absRel * 2));

            const wrappedCenter = ((centerIdx % len) + len) % len;
            const isCenter = len === 1 || (idx === wrappedCenter && absRel < 0.55);

            card.style.transform = `translateX(${tx.toFixed(1)}px) scale(${scale.toFixed(3)})`;
            card.style.opacity = opacity.toFixed(3);
            card.style.zIndex = String(zIndex);
            card.style.pointerEvents = isCenter ? 'auto' : 'none';

            const btn = card.querySelector('button');
            if (btn) {
                if (mode === 'shop') {
                    btn.textContent = `КУПИТЬ ${cfg.cost}`;
                    btn.disabled = false;
                } else {
                    const isSelected = this.game.activeAgent === agentId;
                    btn.textContent = isSelected ? 'ВЫБРАН' : 'ВЫБРАТЬ';
                    btn.disabled = isSelected;
                }
            }
        });
    }

    startCardsSmoothLoop() {
        if (this.cardAnimFrameId) return;
        const step = () => {
            const shopContainer = document.getElementById('shop-items-container');
            const agentsContainer = document.getElementById('agents-list-container');

            const shopVisible = shopContainer && shopContainer.offsetParent !== null;
            const agentsVisible = agentsContainer && agentsContainer.offsetParent !== null;

            if (!shopVisible && !agentsVisible) {
                this.cardAnimFrameId = null;
                return;
            }

            if (shopVisible) {
                const unowned = this.getUnownedShopOrder();
                if (unowned.length > 0) {
                    if (this.activeSwipeTarget !== 'shop') {
                        const diff = this.shopCardIndex - this.visualShopPos;
                        if (Math.abs(diff) > 0.001) {
                            this.visualShopPos += diff * 0.16;
                        } else {
                            this.visualShopPos = this.shopCardIndex;
                        }
                    }
                    this.renderDeckTransforms(shopContainer, unowned, this.shopCardIndex, this.visualShopPos, 'shop');
                }
            }

            if (agentsVisible) {
                const owned = this.getOwnedAgentsOrder();
                if (owned.length > 0) {
                    if (this.activeSwipeTarget !== 'agents') {
                        const diff = this.agentsCardIndex - this.visualAgentsPos;
                        if (Math.abs(diff) > 0.001) {
                            this.visualAgentsPos += diff * 0.16;
                        } else {
                            this.visualAgentsPos = this.agentsCardIndex;
                        }
                    }
                    this.renderDeckTransforms(agentsContainer, owned, this.agentsCardIndex, this.visualAgentsPos, 'agents');
                }
            }

            this.cardAnimFrameId = requestAnimationFrame(step);
        };
        this.cardAnimFrameId = requestAnimationFrame(step);
    }

    updateShopUI() {
        const container = document.getElementById('shop-items-container');
        if (!container) return;

        const unowned = this.getUnownedShopOrder();
        if (unowned.length === 0) {
            container.dataset.cardsSignature = 'empty';
            container.innerHTML = '<div class="shop-all-owned-text">ВСЕ АГЕНТЫ УЖЕ НА ШТАБЕ</div>';
            this.shopCardIndex = 0;
            this.visualShopPos = 0;
            return;
        }

        if (this.shopCardIndex < 0) this.shopCardIndex = 0;
        if (this.shopCardIndex >= unowned.length) {
            this.shopCardIndex = 0;
            this.visualShopPos = 0;
        }

        this.ensureCardsDom(container, unowned, 'shop');
        this.renderDeckTransforms(container, unowned, this.shopCardIndex, this.visualShopPos, 'shop');
        this.startCardsSmoothLoop();
    }

    updateAgentsListUI() {
        this.ensureAgentsScreenLayout();
        const listContainer = document.getElementById('agents-list-container');
        if (!listContainer) return;

        const owned = this.getOwnedAgentsOrder();
        if (owned.length === 0) {
            listContainer.dataset.cardsSignature = 'empty';
            listContainer.innerHTML = '';
            return;
        }

        const activeIdx = owned.indexOf(this.game.activeAgent);
        if (this.agentsCardIndex < 0 || this.agentsCardIndex >= owned.length) {
            this.agentsCardIndex = activeIdx >= 0 ? activeIdx : 0;
            this.visualAgentsPos = this.agentsCardIndex;
        }

        this.ensureCardsDom(listContainer, owned, 'agents');
        this.renderDeckTransforms(listContainer, owned, this.agentsCardIndex, this.visualAgentsPos, 'agents');
        this.startCardsSmoothLoop();
    }

    attachSwipeToContainer(container, mode) {
        if (!container) return;

        container.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button')) return;
            const list = mode === 'shop' ? this.getUnownedShopOrder() : this.getOwnedAgentsOrder();
            if (list.length <= 1) return;

            this.activeSwipeTarget = mode;
            this.swipeStartX = e.clientX;
            this.swipeDeltaX = 0;
            this.startCardsSmoothLoop();
        });
    }

    bindCardSwipes() {
        this.attachSwipeToContainer(document.getElementById('shop-items-container'), 'shop');
        this.attachSwipeToContainer(document.getElementById('agents-list-container'), 'agents');

        window.addEventListener('pointermove', (e) => {
            if (!this.activeSwipeTarget) return;
            this.swipeDeltaX = e.clientX - this.swipeStartX;
        });

        const finishSwipe = () => {
            if (!this.activeSwipeTarget) return;
            const mode = this.activeSwipeTarget;
            const deltaX = this.swipeDeltaX;
            this.activeSwipeTarget = null;
            this.swipeDeltaX = 0;

            if (mode === 'shop') {
                const unowned = this.getUnownedShopOrder();
                if (unowned.length > 1) {
                    if (deltaX < -35) {
                        this.shopCardIndex = (this.shopCardIndex + 1) % unowned.length;
                        this.visualShopPos = this.shopCardIndex - 1;
                        this.game.menu.playClick();
                    } else if (deltaX > 35) {
                        this.shopCardIndex = (this.shopCardIndex - 1 + unowned.length) % unowned.length;
                        this.visualShopPos = this.shopCardIndex + 1;
                        this.game.menu.playClick();
                    }
                }
            } else if (mode === 'agents') {
                const owned = this.getOwnedAgentsOrder();
                if (owned.length > 1) {
                    if (deltaX < -35) {
                        this.agentsCardIndex = (this.agentsCardIndex + 1) % owned.length;
                        this.visualAgentsPos = this.agentsCardIndex - 1;
                        this.game.menu.playClick();
                    } else if (deltaX > 35) {
                        this.agentsCardIndex = (this.agentsCardIndex - 1 + owned.length) % owned.length;
                        this.visualAgentsPos = this.agentsCardIndex + 1;
                        this.game.menu.playClick();
                    }
                }
            }

            this.startCardsSmoothLoop();
        };

        window.addEventListener('pointerup', finishSwipe);
        window.addEventListener('pointercancel', finishSwipe);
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

    ensureTvmanRippleOverlay() {
        if (this.tvmanRippleOverlay) return this.tvmanRippleOverlay;
        const overlay = document.createElement('div');
        overlay.id = 'tvman-ripple-overlay';
        overlay.style.position = 'fixed';
        overlay.style.inset = '0';
        overlay.style.pointerEvents = 'none';
        overlay.style.zIndex = '18';
        overlay.style.display = 'none';
        overlay.style.mixBlendMode = 'screen';
        document.body.appendChild(overlay);
        this.tvmanRippleOverlay = overlay;
        return overlay;
    }

    clearTvmanVisuals() {
        const THREE = window.THREE;
        if (this.forceFieldMesh && THREE && this.game.player) {
            this.game.player.remove(this.forceFieldMesh);
            if (this.forceFieldMesh.geometry) this.forceFieldMesh.geometry.dispose();
            if (this.forceFieldMesh.material) this.forceFieldMesh.material.dispose();
            this.forceFieldMesh = null;
        }
        if (this.tvmanRippleOverlay) {
            this.tvmanRippleOverlay.style.display = 'none';
            this.tvmanRippleOverlay.style.background = 'none';
            this.tvmanRippleOverlay.style.backgroundPosition = '0 0';
        }
        if (this.game.camera && (this.tvmanCameraOffset.x !== 0 || this.tvmanCameraOffset.y !== 0)) {
            this.game.camera.position.x -= this.tvmanCameraOffset.x;
            this.game.camera.position.y -= this.tvmanCameraOffset.y;
        }
        this.tvmanCameraOffset = { x: 0, y: 0 };
    }

    clearCoreEruptionVisuals() {
        if (this.coreConeParticles && this.game.scene) {
            this.game.scene.remove(this.coreConeParticles);
            if (this.coreConeParticles.geometry) this.coreConeParticles.geometry.dispose();
            if (this.coreConeParticles.material) this.coreConeParticles.material.dispose();
            this.coreConeParticles = null;
        }
        if (this.coreFieldRing && this.game.scene) {
            this.game.scene.remove(this.coreFieldRing);
            if (this.coreFieldRing.geometry) this.coreFieldRing.geometry.dispose();
            if (this.coreFieldRing.material) this.coreFieldRing.material.dispose();
            this.coreFieldRing = null;
        }
        const overlay = document.getElementById('core-eruption-overlay');
        if (overlay) {
            overlay.style.display = 'none';
            overlay.style.background = 'rgba(0,0,255,0)';
        }
    }

    clearActiveAbilitiesVisuals() {
        const THREE = window.THREE;
        if (this.dynamicFieldMesh && THREE && this.game.scene) {
            this.game.scene.remove(this.dynamicFieldMesh);
            this.dynamicFieldMesh = null;
        }
        this.clearTvmanVisuals();
        this.clearCoreEruptionVisuals();

        this.forceFieldActive = false;
        this.forceFieldTimer = 0;
        this.forceFieldCooldown = false;
        this.forceFieldCooldownTimer = 0;

        this.coreEruptionActive = false;
        this.coreEruptionTimer = 0;
        this.coreEruptionCooldown = false;
        this.coreEruptionCooldownTimer = 0;
        this.coreNextStrikeIndex = 0;
        this.coreConeTickTimer = 0;
        this.coreFieldPulseRadius = 0.8;

        this.dynamicFieldActive = false;
        this.dynamicFieldRadius = 0.5;
        this.dynamicFieldCooldown = false;
        this.dynamicFieldCooldownTimer = 0;
        this.dynamicFieldOrigin = null;
        this.dynamicFieldHitEnemies.clear();
        this.dynamicKnockbacks = [];
    }

    activateForceField() {
        if (!this.game.isPlaying || this.game.isPaused || this.forceFieldActive || this.forceFieldCooldown) return;
        const THREE = window.THREE;
        this.clearTvmanVisuals();

        this.forceFieldActive = true;
        this.forceFieldTimer = 0; // от 0 до 10 секунд
        this.game.moveSpeedMultiplier = this.getMoveSpeedMultiplier(this.game.activeAgent);
        this.game.menu.playClick();

        if (!this.forceFieldMesh && THREE && this.game.player) {
            const geo = new THREE.SphereGeometry(2.8, 20, 20);
            const mat = new THREE.MeshBasicMaterial({ color: 0x9933ff, transparent: true, opacity: 0.22, wireframe: true });
            this.forceFieldMesh = new THREE.Mesh(geo, mat);
            this.game.player.add(this.forceFieldMesh);
        }

        const overlay = this.ensureTvmanRippleOverlay();
        overlay.style.display = 'block';
        overlay.style.background =
            'repeating-linear-gradient(0deg, rgba(165, 85, 255, 0.14) 0px, rgba(165, 85, 255, 0.14) 2px, rgba(40, 190, 255, 0.08) 2px, rgba(40, 190, 255, 0.08) 5px, transparent 5px, transparent 9px)';
    }

    updateTvmanEffects(time, realDelta) {
        if (!this.forceFieldActive) return;

        // Ускорение игрока в 3 раза независимо от прокачки скорости
        this.game.moveSpeedMultiplier = this.getMoveSpeedMultiplier(this.game.activeAgent);

        // Лёгкая дрожь камеры
        if (this.game.camera) {
            this.game.camera.position.x -= this.tvmanCameraOffset.x;
            this.game.camera.position.y -= this.tvmanCameraOffset.y;

            const shakeAmp = 0.045;
            this.tvmanCameraOffset.x = (Math.random() - 0.5) * 2 * shakeAmp;
            this.tvmanCameraOffset.y = (Math.random() - 0.5) * 2 * shakeAmp;

            this.game.camera.position.x += this.tvmanCameraOffset.x;
            this.game.camera.position.y += this.tvmanCameraOffset.y;
        }

        // Рябь по камере/экрану
        if (this.tvmanRippleOverlay) {
            const jitterX = Math.sin(time * 28) * 14 + (Math.random() - 0.5) * 18;
            const jitterY = (time * 95) % 18;
            this.tvmanRippleOverlay.style.backgroundPosition = `${jitterX.toFixed(1)}px ${jitterY.toFixed(1)}px`;
            this.tvmanRippleOverlay.style.opacity = String(0.65 + Math.sin(time * 16) * 0.2);
        }

        if (this.forceFieldMesh) {
            this.forceFieldMesh.rotation.y += 1.2 * realDelta;
        }
    }

    getCoreForwardDirection() {
        const THREE = window.THREE;
        const dir = new THREE.Vector3(0, 0, -1);
        if (this.game.camera) {
            this.game.camera.getWorldDirection(dir);
            dir.y = 0;
        }
        if (dir.lengthSq() < 0.0001) {
            dir.set(0, 0, -1);
        }
        return dir.normalize();
    }

    createCoreConeParticles() {
        const THREE = window.THREE;
        if (!THREE || !this.game.scene) return;

        const count = 260;
        const positions = new Float32Array(count * 3);
        const seeds = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            seeds[i * 3] = Math.random();
            seeds[i * 3 + 1] = Math.random() * 2 - 1;
            seeds[i * 3 + 2] = Math.random() * 2 - 1;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

        const mat = new THREE.PointsMaterial({
            color: 0x1e90ff,
            size: 0.42,
            transparent: true,
            opacity: 0.9
        });

        this.coreConeParticles = new THREE.Points(geo, mat);
        this.coreConeParticles.frustumCulled = false;
        this.game.scene.add(this.coreConeParticles);
    }

    createCoreFieldRing() {
        const THREE = window.THREE;
        if (!THREE || !this.game.scene || !this.game.player) return;

        const geo = new THREE.RingGeometry(0.88, 1.0, 64);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x4da6ff,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide
        });

        this.coreFieldRing = new THREE.Mesh(geo, mat);
        this.coreFieldRing.rotation.x = -Math.PI / 2;
        this.coreFieldRing.position.set(this.game.player.position.x, 0.22, this.game.player.position.z);
        this.game.scene.add(this.coreFieldRing);
    }

    updateCoreConeVisuals(realDelta) {
        if (!this.coreConeParticles || !this.game.player) return;

        this.coreConePhase = (this.coreConePhase + realDelta * 1.8) % 1;
        const origin = this.game.player.position;
        const forward = this.getCoreForwardDirection();
        const right = new window.THREE.Vector3(-forward.z, 0, forward.x);

        const maxLen = 14.5;
        const maxHalfSpread = 6.2;
        const posAttr = this.coreConeParticles.geometry.getAttribute('position');
        const seedAttr = this.coreConeParticles.geometry.getAttribute('aSeed');

        for (let i = 0; i < posAttr.count; i++) {
            const rawDist = (seedAttr.getX(i) + this.coreConePhase) % 1;
            const dist = 0.6 + rawDist * maxLen;
            const spreadScale = 0.12 + rawDist * 0.88;
            const sideOffset = seedAttr.getY(i) * maxHalfSpread * spreadScale;
            const yOffset = seedAttr.getZ(i) * 1.4 * spreadScale;

            const px = origin.x + forward.x * dist + right.x * sideOffset;
            const py = Math.max(0.3, origin.y + yOffset);
            const pz = origin.z + forward.z * dist + right.z * sideOffset;

            posAttr.setXYZ(i, px, py, pz);
        }

        posAttr.needsUpdate = true;
    }

    applyCoreConeContinuousDamage(realDelta) {
        if (!this.game.player) return;
        const px = this.game.player.position.x;
        const pz = this.game.player.position.z;
        const forward = this.getCoreForwardDirection();
        const halfBox = 12.5;
        const dmgPerSec = 3.5;

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const e = this.game.enemies[i];
            if (!e?.mesh) continue;

            const dx = e.mesh.position.x - px;
            const dz = e.mesh.position.z - pz;
            if (Math.abs(dx) > halfBox || Math.abs(dz) > halfBox) continue;

            const dist = Math.hypot(dx, dz);
            if (dist > 0.001) {
                const dot = (dx / dist) * forward.x + (dz / dist) * forward.z;
                if (dot < 0.25) continue;
            }

            e.hp -= dmgPerSec * realDelta;
            if (e.isBoss) {
                this.game.modes.checkBossDefeat(e);
            } else {
                if (e.bar) e.bar.scale.x = Math.max(0.001, e.hp / e.maxHp);
                if (e.hp <= 0) {
                    this.game.modes.killEnemyAtIndex(i);
                    this.game.modes.scheduleEnemySpawn(1);
                }
            }
        }
    }

    triggerCoreFieldShockwave() {
        if (!this.game.player) return;
        const THREE = window.THREE;
        const px = this.game.player.position.x;
        const pz = this.game.player.position.z;
        const maxRadius = this.coreFieldPulseMaxRadius;

        this.coreFieldPulseRadius = 1.0;
        if (this.coreFieldRing) {
            this.coreFieldRing.scale.set(1, 1, 1);
            this.coreFieldRing.material.opacity = 0.95;
        }

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const e = this.game.enemies[i];
            if (!e?.mesh) continue;

            const dx = e.mesh.position.x - px;
            const dz = e.mesh.position.z - pz;
            const dist = Math.hypot(dx, dz);
            if (dist > maxRadius) continue;

            const proximity = Math.max(0, Math.min(1, 1 - dist / maxRadius));
            const speakerEquivalentDamage = 1.5 + proximity * 5.5;
            const halfDamage = speakerEquivalentDamage * 0.5;

            e.hp -= halfDamage;
            if (e.isBoss) {
                this.game.modes.checkBossDefeat(e);
            } else {
                if (e.bar) e.bar.scale.x = Math.max(0.001, e.hp / e.maxHp);
                if (e.hp <= 0) {
                    this.game.modes.killEnemyAtIndex(i);
                    this.game.modes.scheduleEnemySpawn(1);
                    continue;
                }
            }

            const dir = dist > 0.01
                ? new THREE.Vector3(dx / dist, 0, dz / dist)
                : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();

            const strongPushDist = 14 + proximity * 16;
            const duration = 0.65;
            this.dynamicKnockbacks.push({
                enemy: e,
                dir,
                initialSpeed: (2 * strongPushDist) / duration,
                duration,
                elapsed: 0
            });
        }
    }

    activateCoreEruption() {
        if (!this.game.isPlaying || this.game.isPaused || this.coreEruptionActive || this.coreEruptionCooldown) return;
        this.clearCoreEruptionVisuals();

        this.coreEruptionActive = true;
        this.coreEruptionTimer = 0;
        this.coreNextStrikeIndex = 0;
        this.coreConeTickTimer = 0;
        this.game.coreEruptionShake = 0.6;
        this.game.menu.playClick();

        this.createCoreConeParticles();
        this.createCoreFieldRing();
        this.triggerCoreFieldShockwave();
        this.coreNextStrikeIndex = 1;
    }

    activateDynamicField() {
        if (!this.game.isPlaying || this.game.isPaused || this.dynamicFieldActive || this.dynamicFieldCooldown) return;
        const THREE = window.THREE;
        if (!THREE || !this.game.scene || !this.game.player) return;

        this.dynamicFieldActive = true;
        this.dynamicFieldRadius = 0.8;
        this.dynamicFieldOrigin = this.game.player.position.clone();
        this.dynamicFieldHitEnemies.clear();
        this.game.menu.playClick();

        if (this.dynamicFieldMesh) {
            this.game.scene.remove(this.dynamicFieldMesh);
            this.dynamicFieldMesh = null;
        }

        const geo = new THREE.RingGeometry(0.88, 1.0, 64);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xff8800,
            transparent: true,
            opacity: 0.95,
            side: THREE.DoubleSide
        });
        this.dynamicFieldMesh = new THREE.Mesh(geo, mat);
        this.dynamicFieldMesh.rotation.x = -Math.PI / 2;
        this.dynamicFieldMesh.position.set(this.dynamicFieldOrigin.x, 0.2, this.dynamicFieldOrigin.z);
        this.dynamicFieldMesh.scale.set(this.dynamicFieldRadius, this.dynamicFieldRadius, 1);
        this.game.scene.add(this.dynamicFieldMesh);
    }

    updateDynamicKnockbacks(realDelta) {
        const ARENA_LIMIT = 45;
        for (let i = this.dynamicKnockbacks.length - 1; i >= 0; i--) {
            const kb = this.dynamicKnockbacks[i];
            if (!kb.enemy?.mesh || !this.game.enemies.includes(kb.enemy)) {
                this.dynamicKnockbacks.splice(i, 1);
                continue;
            }

            kb.elapsed += realDelta;
            const t = Math.min(1, kb.elapsed / kb.duration);
            const easedSpeed = kb.initialSpeed * (1 - t);
            const step = easedSpeed * realDelta;

            kb.enemy.mesh.position.x = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, kb.enemy.mesh.position.x + kb.dir.x * step));
            kb.enemy.mesh.position.z = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, kb.enemy.mesh.position.z + kb.dir.z * step));

            if (kb.elapsed >= kb.duration) {
                this.dynamicKnockbacks.splice(i, 1);
            }
        }
    }

    updateAbilities(time, delta) {
        const realDelta = delta / (this.game.TIME_SCALE || 1);

        // Способность ТВ-МЭНА: 10 секунд действия, затем 60 секунд перезарядки
        if (this.forceFieldActive) {
            this.forceFieldTimer += realDelta;
            this.updateTvmanEffects(time, realDelta);

            if (this.forceFieldTimer >= this.forceFieldDuration) {
                this.forceFieldActive = false;
                this.forceFieldTimer = 0;
                this.clearTvmanVisuals();
                this.game.moveSpeedMultiplier = this.getMoveSpeedMultiplier(this.game.activeAgent);
                this.forceFieldCooldown = true;
                this.forceFieldCooldownTimer = this.forceFieldCooldownDuration;
            }
        } else {
            if (this.tvmanCameraOffset.x !== 0 || this.tvmanCameraOffset.y !== 0) {
                if (this.game.camera) {
                    this.game.camera.position.x -= this.tvmanCameraOffset.x;
                    this.game.camera.position.y -= this.tvmanCameraOffset.y;
                }
                this.tvmanCameraOffset = { x: 0, y: 0 };
            }

            if (this.forceFieldCooldown) {
                this.forceFieldCooldownTimer -= realDelta;
                if (this.forceFieldCooldownTimer <= 0) {
                    this.forceFieldCooldown = false;
                    this.forceFieldCooldownTimer = 0;
                }
            }
        }

        // Плавное откидывание врагов от полей
        this.updateDynamicKnockbacks(realDelta);

        if (this.coreEruptionActive) {
            this.coreEruptionTimer += realDelta;
            this.coreConeTickTimer += realDelta;

            this.updateCoreConeVisuals(realDelta);
            this.applyCoreConeContinuousDamage(realDelta);

            while (
                this.coreNextStrikeIndex < this.coreStrikeScheduleOffsets.length &&
                this.coreEruptionTimer >= this.coreStrikeScheduleOffsets[this.coreNextStrikeIndex]
            ) {
                this.triggerCoreFieldShockwave();
                this.coreNextStrikeIndex += 1;
            }

            if (this.coreFieldRing && this.game.player) {
                this.coreFieldRing.position.set(this.game.player.position.x, 0.22, this.game.player.position.z);
                if (this.coreFieldPulseRadius < this.coreFieldPulseMaxRadius) {
                    this.coreFieldPulseRadius = Math.min(
                        this.coreFieldPulseMaxRadius,
                        this.coreFieldPulseRadius + 24 * realDelta
                    );
                    const p = this.coreFieldPulseRadius / this.coreFieldPulseMaxRadius;
                    this.coreFieldRing.scale.set(this.coreFieldPulseRadius, this.coreFieldPulseRadius, 1);
                    this.coreFieldRing.material.opacity = Math.max(0.08, 0.9 * (1 - p * 0.85));
                } else {
                    this.coreFieldRing.material.opacity = 0;
                }
            }

            if (this.coreEruptionTimer >= this.coreEruptionDuration) {
                this.coreEruptionActive = false;
                this.clearCoreEruptionVisuals();
                this.coreEruptionCooldown = true;
                this.coreEruptionCooldownTimer = this.coreEruptionCooldownDuration;
            }
        } else if (this.coreEruptionCooldown) {
            this.coreEruptionCooldownTimer -= realDelta;
            if (this.coreEruptionCooldownTimer <= 0) {
                this.coreEruptionCooldown = false;
                this.coreEruptionCooldownTimer = 0;
            }
        }

        if (this.dynamicFieldActive && this.dynamicFieldMesh && this.dynamicFieldOrigin) {
            this.dynamicFieldRadius += this.dynamicFieldExpandSpeed * realDelta;
            const progress = Math.min(1, this.dynamicFieldRadius / this.dynamicFieldMaxRadius);

            this.dynamicFieldMesh.scale.set(this.dynamicFieldRadius, this.dynamicFieldRadius, 1);
            this.dynamicFieldMesh.material.opacity = Math.max(0, 0.95 * (1 - progress * 0.75));

            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const e = this.game.enemies[i];
                if (!e?.mesh || this.dynamicFieldHitEnemies.has(e)) continue;

                const dx = e.mesh.position.x - this.dynamicFieldOrigin.x;
                const dz = e.mesh.position.z - this.dynamicFieldOrigin.z;
                const dist = Math.hypot(dx, dz);

                if (dist <= this.dynamicFieldRadius && dist <= this.dynamicFieldMaxRadius) {
                    this.dynamicFieldHitEnemies.add(e);

                    const proximity = Math.max(0, Math.min(1, 1 - dist / this.dynamicFieldMaxRadius));
                    const damage = 1.5 + proximity * 5.5;
                    e.hp -= damage;

                    if (e.isBoss) {
                        this.game.modes.checkBossDefeat(e);
                    } else {
                        if (e.bar) e.bar.scale.x = Math.max(0.001, e.hp / e.maxHp);
                        if (e.hp <= 0) {
                            this.game.modes.killEnemyAtIndex(i);
                            this.game.modes.scheduleEnemySpawn(1);
                            continue;
                        }
                    }

                    const THREE = window.THREE;
                    const dir = dist > 0.01
                        ? new THREE.Vector3(dx / dist, 0, dz / dist)
                        : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();

                    const totalPushDist = 3 + proximity * 14;
                    const duration = 0.55;
                    this.dynamicKnockbacks.push({
                        enemy: e,
                        dir,
                        initialSpeed: (2 * totalPushDist) / duration,
                        duration,
                        elapsed: 0
                    });
                }
            }

            if (this.dynamicFieldRadius >= this.dynamicFieldMaxRadius) {
                this.dynamicFieldActive = false;
                this.game.scene.remove(this.dynamicFieldMesh);
                this.dynamicFieldMesh = null;
                this.dynamicFieldOrigin = null;
                this.dynamicFieldHitEnemies.clear();
                this.dynamicFieldCooldown = true;
                this.dynamicFieldCooldownTimer = 10;
            }
        } else if (this.dynamicFieldCooldown) {
            this.dynamicFieldCooldownTimer -= realDelta;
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
            if (this.forceFieldActive) ffBtn.textContent = Math.max(0, Math.ceil(this.forceFieldDuration - this.forceFieldTimer)) + 'с';
            else if (this.forceFieldCooldown) ffBtn.textContent = Math.ceil(this.forceFieldCooldownTimer) + 'с';
            else ffBtn.textContent = 'ПОЛЕ';
        }

        const ceBtn = document.getElementById('core-eruption-btn');
        if (ceBtn && ceBtn.style.display !== 'none') {
            if (this.coreEruptionActive) ceBtn.textContent = Math.max(0, Math.ceil(this.coreEruptionDuration - this.coreEruptionTimer)) + 'с';
            else if (this.coreEruptionCooldown) ceBtn.textContent = Math.ceil(this.coreEruptionCooldownTimer) + 'с';
            else ceBtn.textContent = 'ЯДРО';
        }

        const dfBtn = document.getElementById('dynamic-field-btn');
        if (dfBtn && dfBtn.style.display !== 'none') {
            if (this.dynamicFieldActive) dfBtn.textContent = 'ВОЛНА';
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