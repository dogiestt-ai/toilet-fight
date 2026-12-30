// modes.js — Режимы игры: Вылазки, Бой с боссом, Симуляция (онлайн-кооп до 3 игроков)

export class ModesSystem {
    constructor(game) {
        this.game = game;
        this.BOSS_REQUIRED_KILLS = 500;
        this.bossAlwaysLocked = true;

        this.currentMode = null;
        this.boss = null;
        this.bossIsActive = false;
        this.isTarran = false;
        this.isTerrorist = false;

        this.bossBullets = [];
        this.bossState = 'idle';
        this.bossShootTimer = 0;
        this.bossNextActionTime = 0;
        this.bossVolleyRemaining = 0;

        this.tarranMesh = null;
        this.tarranRedCircle = null;
        this.tarranExplosionSprite = null;
        this.tarranState = 'flying';
        this.tarranTimer = 110;
        this.tarranFallSpeed = 0;
        this.tarranExplosionRadius = 10;
        this.tarranExplosionTimer = 0;
        this.tarranExplosionDone = false;
        this.tarranSpeedX = 0;
        this.tarranSpeedZ = 0;
        this.tarranTargetPos = null;

        this.terroristTimer = 180;
        this.terroristShootTimer = 0;
        this.terroristSlideDir = null;
        this.terroristStopTimer = 0;
        this.terroristIsStopped = false;

        this.desperateExplosions = [];
        this.desperateBombs = [];
        this.medkitSpawnTimer = 0;
        this.raidSurvivalTime = 0;
        this.waveLevel = 1;

        // ===== СИМУЛЯЦИЯ (онлайн-кооп) =====
        this.simRole = null; // 'host' | 'client' | null
        this.simRemoteMeshes = new Map(); // peerId -> mesh (другие игроки, отрисовка у всех)
        this.simStateSendTimer = 0;
        this.simBossSpawnTimer = 0;

        this.bindEvents();
        this.updateBossLockUI();
    }

    isTvmanStunActive() {
        return !!(this.game.characters && this.game.characters.forceFieldActive);
    }

    getEnemyTimeScale() {
        if (!this.isTvmanStunActive()) return 1;
        return this.game.characters?.tvmanEnemySlowFactor ?? 0.25;
    }

    isBossUnlocked() {
        if (this.bossAlwaysLocked) return false;
        return this.game.killCount >= this.BOSS_REQUIRED_KILLS;
    }

    updateBossLockUI() {
        const bossBtn = document.getElementById('bossBtn');
        if (!bossBtn) return;

        const unlocked = this.isBossUnlocked();
        bossBtn.disabled = !unlocked;
        bossBtn.setAttribute('aria-disabled', String(!unlocked));
        bossBtn.textContent = 'БОЙ С БОССОМ';
        bossBtn.classList.toggle('boss-locked-state', !unlocked);
        bossBtn.style.pointerEvents = unlocked ? 'auto' : 'none';
        bossBtn.style.opacity = unlocked ? '1' : '0.5';
        bossBtn.style.cursor = unlocked ? 'pointer' : 'not-allowed';
    }

    shakeBossButton() {
        const bossBtn = document.getElementById('bossBtn');
        if (!bossBtn) return;
        bossBtn.classList.remove('shake-anim');
        void bossBtn.offsetWidth;
        bossBtn.classList.add('shake-anim');
    }

    getMaxEnemiesForWave() {
        return Math.min(18, 3 + (this.waveLevel - 1) * 2);
    }

    getSpawnBatchSizeForWave() {
        return Math.min(4, 1 + Math.floor((this.waveLevel - 1) / 2));
    }

    ensureWaveHudElement() {
        const statsHud = document.getElementById('stats-hud');
        if (!statsHud) return null;
        let waveEl = document.getElementById('wave-display');
        if (!waveEl) {
            waveEl = document.createElement('div');
            waveEl.id = 'wave-display';
            statsHud.appendChild(waveEl);
        }
        return waveEl;
    }

    updateHUD() {
        const maxHp = this.game.characters.getMaxHP();
        const hpBar = document.getElementById('hp-bar');
        const hpText = document.getElementById('hp-text');
        if (hpBar) hpBar.style.width = Math.max(0, Math.min(100, (this.game.playerHP / maxHp) * 100)) + '%';
        if (hpText) hpText.textContent = `HP: ${Math.max(0, Math.floor(this.game.playerHP))}/${maxHp}`;

        const chipsHud = document.getElementById('chips-display');
        const killsHud = document.getElementById('kill-display');
        if (chipsHud) chipsHud.textContent = 'Чипы: ' + this.game.chips;
        if (killsHud) killsHud.textContent = 'Убито: ' + this.game.killCount;

        const waveEl = this.ensureWaveHudElement();
        if (waveEl) {
            waveEl.style.display = (this.currentMode === 'raids' || this.currentMode === 'sim') ? 'block' : 'none';
            waveEl.textContent = 'Волна: ' + this.waveLevel;
        }

        const atkBtn = document.getElementById('attack-btn');
        if (atkBtn) {
            if (this.game.attackCooldown) {
                atkBtn.textContent = Math.ceil(this.game.attackCooldownTimer) + 'с';
                atkBtn.style.background = '#444';
                atkBtn.style.borderColor = '#666';
            } else {
                atkBtn.textContent = 'УДАР';
                atkBtn.style.background = '';
                atkBtn.style.borderColor = '#1ef2be';
            }
        }
    }

    clearArenaAndEntities() {
        const scene = this.game.scene;
        this.game.enemies.forEach((e) => {
            if (e.mesh) scene.remove(e.mesh);
            if (e.hpGroup) scene.remove(e.hpGroup);
            if (e.desperateExplosionSprite) scene.remove(e.desperateExplosionSprite);
        });
        this.game.enemies = [];

        this.desperateExplosions.forEach((exp) => {
            if (exp.sprite) scene.remove(exp.sprite);
        });
        this.desperateExplosions = [];

        this.desperateBombs.forEach((bomb) => {
            if (bomb.mesh) scene.remove(bomb.mesh);
            if (bomb.circle) scene.remove(bomb.circle);
        });
        this.desperateBombs = [];

        this.game.bullets.forEach((b) => scene.remove(b));
        this.game.bullets = [];

        this.bossBullets.forEach((b) => scene.remove(b));
        this.bossBullets = [];

        if (this.tarranMesh) { scene.remove(this.tarranMesh); this.tarranMesh = null; }
        if (this.tarranRedCircle) { scene.remove(this.tarranRedCircle); this.tarranRedCircle = null; }
        if (this.tarranExplosionSprite) { scene.remove(this.tarranExplosionSprite); this.tarranExplosionSprite = null; }
        if (this.game.medkit) { scene.remove(this.game.medkit); this.game.medkit = null; }

        this.game.trees.forEach((t) => scene.remove(t));
        this.game.trees = [];

        // Убираем меши других игроков (онлайн-режим)
        this.simRemoteMeshes.forEach((mesh) => scene.remove(mesh));
        this.simRemoteMeshes.clear();

        const removableNames = ['plitka.jpg', 'stenka.jpg', 'grass.png', 'walls.jpg', 'Tree.png'];
        const toRemove = [];
        scene.children.forEach((child) => {
            const imgSrc = child.material?.map?.image?.src || '';
            if (
                child !== this.game.player &&
                child.isMesh &&
                (removableNames.some((n) => imgSrc.includes(n)) || child.geometry?.type === 'PlaneGeometry')
            ) {
                toRemove.push(child);
            } else if (child.isLine) {
                toRemove.push(child);
            }
        });
        toRemove.forEach((obj) => scene.remove(obj));

        this.game.walls = [];
        this.game.wallData = [];
        this.game.enemySpawnQueue = [];
        this.medkitSpawnTimer = 0;
        this.raidSurvivalTime = 0;
        this.waveLevel = 1;
        this.boss = null;
        this.bossIsActive = false;
        this.isTarran = false;
        this.isTerrorist = false;
        this.bossVolleyRemaining = 0;
        this.simBossSpawnTimer = 0;

        scene.fog = null;

        if (window.enemyInterval) { clearInterval(window.enemyInterval); window.enemyInterval = null; }
        if (window.medkitInterval) { clearInterval(window.medkitInterval); window.medkitInterval = null; }

        const bossHpBox = document.getElementById('boss-hp-container');
        const bossWarn = document.getElementById('boss-warning');
        if (bossHpBox) bossHpBox.style.display = 'none';
        if (bossWarn) { bossWarn.style.display = 'none'; bossWarn.textContent = ''; }
    }

    buildBoundaryWalls(wallTexKey, repeatX, h, thickness) {
        const THREE = window.THREE;
        const tex = this.game.getTex(wallTexKey);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, 1);
        const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff });

        const defs = [
            { x: 0, z: 50, w: 100, h, d: thickness },
            { x: 0, z: -50, w: 100, h, d: thickness },
            { x: 50, z: 0, w: thickness, h, d: 100 },
            { x: -50, z: 0, w: thickness, h, d: 100 }
        ];
        defs.forEach((d) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, d.d), mat);
            mesh.position.set(d.x, d.h / 2, d.z);
            this.game.scene.add(mesh);
            this.game.walls.push(new THREE.Box3().setFromObject(mesh));
            this.game.wallData.push({ x: d.x, z: d.z, w: d.w, d: d.d });
        });
    }

    spawnTrees() {
        const THREE = window.THREE;
        const treeTex = this.game.getTex('Tree.png');
        const treeH = 8;
        const treeW = 6;
        for (let i = 0; i < 5; i++) {
            const pos = new THREE.Vector3((Math.random() - 0.5) * 70, treeH / 2, (Math.random() - 0.5) * 70);
            if (pos.distanceTo(this.game.player.position) < 6) continue;
            const tree = new THREE.Mesh(
                new THREE.PlaneGeometry(treeW, treeH),
                new THREE.MeshBasicMaterial({ map: treeTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );
            tree.position.copy(pos);
            this.game.scene.add(tree);
            this.game.trees.push(tree);
        }
    }

    startRaidsMode() {
        this.game.menu.playModeSelectSound();
        this.clearArenaAndEntities();
        this.game.characters.clearActiveAbilitiesVisuals();

        this.currentMode = 'raids';
        this.raidSurvivalTime = 0;
        this.waveLevel = 1;

        const THREE = window.THREE;
        this.game.scene.background = new THREE.Color(0x87ceeb);

        const grassTex = this.game.getTex('grass.png');
        grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
        grassTex.repeat.set(20, 20);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ map: grassTex }));
        floor.rotation.x = -Math.PI / 2;
        this.game.scene.add(floor);

        this.buildBoundaryWalls('walls.jpg', 20, 12, 2);
        this.game.player.position.set(0, this.game.targetY, 0);
        this.game.player.visible = true;

        const minimap = document.getElementById('minimap');
        if (minimap) minimap.style.display = 'block';

        this.game.playerHP = this.game.characters.getMaxHP();
        this.game.isPlaying = true;
        this.game.isPaused = false;
        this.game.menu.showScreen('');
        this.updateHUD();
        this.updateBossLockUI();

        this.spawnEnemy(3);

        window.enemyInterval = setInterval(() => {
            if (this.game.isPlaying && !this.game.isPaused && this.currentMode === 'raids') {
                this.scheduleEnemySpawn(this.getSpawnBatchSizeForWave());
            }
        }, 7000);
        window.medkitInterval = setInterval(() => {
            if (this.game.isPlaying && !this.game.isPaused && this.currentMode === 'raids') {
                this.spawnMedkit(false);
            }
        }, 22000);
    }

    startBossMode() {
        this.updateBossLockUI();
        if (!this.isBossUnlocked()) {
            this.game.menu.playErrorSound();
            this.shakeBossButton();
            return;
        }

        this.game.menu.playModeSelectSound();
        this.clearArenaAndEntities();
        this.game.characters.clearActiveAbilitiesVisuals();

        this.currentMode = 'boss';
        const THREE = window.THREE;
        this.game.scene.background = new THREE.Color(0x0a0a2a);

        const floorTex = this.game.getTex('plitka.jpg');
        floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
        floorTex.repeat.set(20, 20);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ map: floorTex }));
        floor.rotation.x = -Math.PI / 2;
        this.game.scene.add(floor);

        const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ map: floorTex }));
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.y = 20;
        this.game.scene.add(ceiling);

        this.buildBoundaryWalls('stenka.jpg', 10, 20, 1);
        this.game.player.position.set(0, this.game.targetY, 0);
        this.game.player.visible = true;

        const minimap = document.getElementById('minimap');
        if (minimap) minimap.style.display = 'none';

        const roll = Math.random();
        this.isTerrorist = roll >= 0.95;
        this.isTarran = !this.isTerrorist && roll >= 0.70;

        const bossHpBox = document.getElementById('boss-hp-container');
        const bossHpBar = document.getElementById('boss-hp-bar');
        const bossHpText = document.getElementById('boss-hp-text');
        if (bossHpBox) bossHpBox.style.display = 'flex';

        if (this.isTerrorist) {
            const h = 14;
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(h * 0.8, h),
                new THREE.MeshBasicMaterial({ map: this.game.getTex('terror-skibidi.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );
            const angle = Math.random() * Math.PI * 2;
            mesh.position.set(Math.cos(angle) * 35, h / 2, Math.sin(angle) * 35);
            this.game.scene.add(mesh);

            this.terroristTimer = 180;
            this.terroristShootTimer = 0;
            this.terroristSlideDir = new THREE.Vector3();
            this.terroristIsStopped = false;
            this.terroristStopTimer = 0;

            if (bossHpBar) bossHpBar.style.display = 'none';
            if (bossHpText) { bossHpText.textContent = 'ТЕРРОРИСТ: 180с'; bossHpText.style.color = '#ff4400'; }
            this.boss = { mesh, hp: 180, maxHp: 180, damage: 2, isBoss: true, isTerrorist: true };
        } else if (this.isTarran) {
            const h = 12;
            this.tarranMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(h * 0.8, h),
                new THREE.MeshBasicMaterial({ map: this.game.getTex('crazy-skibidi-boss.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );
            this.tarranMesh.position.set(0, 10, -40);
            this.game.scene.add(this.tarranMesh);

            this.tarranState = 'flying';
            this.tarranTimer = 110;
            this.tarranFallSpeed = 0;
            this.tarranExplosionDone = false;
            this.tarranSpeedX = 0.05;
            this.tarranSpeedZ = 0.05;
            this.tarranTargetPos = new THREE.Vector3();

            const circleGeo = new THREE.RingGeometry(0.5, this.tarranExplosionRadius, 32);
            const circleMat = new THREE.MeshBasicMaterial({ color: 0xff0044, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
            this.tarranRedCircle = new THREE.Mesh(circleGeo, circleMat);
            this.tarranRedCircle.rotation.x = -Math.PI / 2;
            this.tarranRedCircle.visible = false;
            this.game.scene.add(this.tarranRedCircle);

            if (bossHpBar) bossHpBar.style.display = 'none';
            if (bossHpText) { bossHpText.textContent = 'ТАРРАН: 110с'; bossHpText.style.color = '#00ccff'; }
            this.boss = { mesh: this.tarranMesh, hp: 9999, maxHp: 9999, damage: 3, isBoss: true, isTarran: true };
        } else {
            const h = 16;
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(h * 0.85, h),
                new THREE.MeshBasicMaterial({ map: this.game.getTex('G-man-Boss.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );
            mesh.position.set(0, h / 2, -40);
            this.game.scene.add(mesh);

            this.bossState = 'idle';
            this.bossShootTimer = 0;
            this.bossNextActionTime = 2.5;
            this.bossVolleyRemaining = 0;

            if (bossHpBar) { bossHpBar.style.display = 'block'; bossHpBar.style.width = '100%'; }
            if (bossHpText) { bossHpText.textContent = 'БОСС: 100%'; bossHpText.style.color = '#00ccff'; }
            this.boss = { mesh, hp: 100, maxHp: 100, damage: 3, isBoss: true };
        }

        this.game.enemies.push(this.boss);
        this.bossIsActive = true;
        this.game.playerHP = this.game.characters.getMaxHP();
        this.game.isPlaying = true;
        this.game.isPaused = false;
        this.game.menu.showScreen('');
        this.updateHUD();
    }

    // ================================================================
    // ===================  РЕЖИМ "СИМУЛЯЦИЯ" (ОНЛАЙН)  ===============
    // ================================================================

    buildSimLocation() {
        const THREE = window.THREE;
        this.game.scene.background = new THREE.Color(0x0a0a2a);

        // Пол как в режиме "БОЙ С БОССОМ", но бесконечный визуально (огромная плоскость) и без стен/потолка
        const floorTex = this.game.getTex('plitka.jpg');
        floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
        floorTex.repeat.set(400, 400);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ map: floorTex }));
        floor.rotation.x = -Math.PI / 2;
        this.game.scene.add(floor);

        // Туман — скрывает край локации, создаёт ощущение бесконечности
        this.game.scene.fog = new THREE.Fog(0x0a0a2a, 20, 70);

        const minimap = document.getElementById('minimap');
        if (minimap) minimap.style.display = 'none';

        this.game.player.position.set(0, this.game.targetY, 0);
        this.game.player.visible = true;
    }

    // ===== Запуск у ХОСТА =====
    startSimHostMode() {
        this.game.menu.playModeSelectSound();
        this.clearArenaAndEntities();
        this.game.characters.clearActiveAbilitiesVisuals();

        this.currentMode = 'sim';
        this.simRole = 'host';
        this.buildSimLocation();

        this.waveLevel = 1;
        this.raidSurvivalTime = 0;
        this.simBossSpawnTimer = 25 + Math.random() * 15;

        this.game.playerHP = this.game.characters.getMaxHP();
        this.game.isPlaying = true;
        this.game.isPaused = false;
        this.game.menu.showScreen('');
        this.updateHUD();

        this.spawnEnemy(4);
    }

    // ===== Запуск у КЛИЕНТА (только отрисовка) =====
    startSimClientMode() {
        this.game.menu.playModeSelectSound();
        this.clearArenaAndEntities();
        this.game.characters.clearActiveAbilitiesVisuals();

        this.currentMode = 'sim';
        this.simRole = 'client';
        this.buildSimLocation();

        this.game.playerHP = this.game.characters.getMaxHP();
        this.game.isPlaying = true;
        this.game.isPaused = false;
        this.game.menu.showScreen('');
        this.updateHUD();
    }

    leaveSimMode() {
        this.game.isPlaying = false;
        this.clearArenaAndEntities();
        this.simRole = null;
        this.currentMode = null;
    }

    onRemotePlayerJoined(peerId) {
        // Хост узнал о новом игроке — ничего спец. делать не нужно,
        // меш создастся автоматически при первой рассылке state.
    }

    // Хост выполняет удар за игрока-клиента (по его id)
    performAttackFor(peerId) {
        if (!this.game.isPlaying || this.game.isPaused) return;
        const p = this.game.net.players.get(peerId);
        if (!p) return;

        const THREE = window.THREE;
        const originPos = new THREE.Vector3(p.x, this.game.targetY, p.z);
        const attackRange = 7;
        const damage = 1.5;

        let closest = null;
        let closestDist = Infinity;
        for (const e of this.game.enemies) {
            if (e.isDesperate || e.isTerrorist) continue;
            const dist = e.mesh.position.distanceTo(originPos);
            if (dist <= attackRange && dist < closestDist) {
                closestDist = dist;
                closest = e;
            }
        }
        if (!closest) return;

        closest.hp -= damage;
        p.attackPulse = 0.15;

        if (closest.isBoss) {
            this.checkBossDefeat(closest);
        } else {
            if (closest.bar) closest.bar.scale.x = Math.max(0.001, closest.hp / closest.maxHp);
            if (closest.hp <= 0) {
                const idx = this.game.enemies.indexOf(closest);
                if (idx !== -1) {
                    this.killEnemyAtIndex(idx);
                    this.scheduleEnemySpawn(1);
                }
            }
        }
    }

    // Хост собирает снимок мира и рассылает клиентам
    buildAndBroadcastSimState() {
        const net = this.game.net;
        if (!net || !net.isHost) return;

        const enemiesSnapshot = this.game.enemies.map((e) => ({
            x: e.mesh.position.x,
            z: e.mesh.position.z,
            y: e.mesh.position.y,
            hp: e.hp,
            maxHp: e.maxHp,
            isBoss: !!e.isBoss,
            isDesperate: !!e.isDesperate,
            isUpg: !!e.isUpg,
            isTerrorist: !!e.isTerrorist,
            isTarran: !!e.isTarran,
            tex: e.texName || null
        }));

        const playersSnapshot = [];
        // хост-игрок тоже включается в снимок (как "удалённый" для клиентов)
        playersSnapshot.push({
            id: net.myId,
            name: this.game.playerName || 'Хост',
            x: this.game.player.position.x,
            z: this.game.player.position.z,
            agentId: this.game.activeAgent,
            hp: this.game.playerHP,
            maxHp: this.game.characters.getMaxHP()
        });
        net.players.forEach((p, id) => {
            playersSnapshot.push({
                id,
                name: p.name,
                x: p.x,
                z: p.z,
                agentId: p.agentId,
                hp: p.hp,
                maxHp: p.maxHp
            });
        });

        net.broadcastState({
            enemies: enemiesSnapshot,
            players: playersSnapshot,
            waveLevel: this.waveLevel,
            boss: this.boss ? {
                hp: this.boss.hp,
                maxHp: this.boss.maxHp,
                x: this.boss.mesh.position.x,
                z: this.boss.mesh.position.z
            } : null
        });
    }

    // Клиент: обновление отображаемых игроков/врагов по присланному снимку
    applyRemoteState(state) {
        if (!state) return;
        const THREE = window.THREE;
        const scene = this.game.scene;
        const net = this.game.net;

        // Враги — пересоздаём лёгкие визуальные меши-заглушки по снимку
        const incomingCount = state.enemies.length;
        while (this.game.enemies.length < incomingCount) {
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(3.5, 3.5),
                new THREE.MeshBasicMaterial({ map: this.game.getTex('Skibidi.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );
            scene.add(mesh);
            this.game.enemies.push({ mesh, hp: 1, maxHp: 1 });
        }
        while (this.game.enemies.length > incomingCount) {
            const e = this.game.enemies.pop();
            if (e.mesh) scene.remove(e.mesh);
        }
        state.enemies.forEach((data, i) => {
            const e = this.game.enemies[i];
            e.mesh.position.set(data.x, data.y, data.z);
            e.mesh.lookAt(this.game.camera.position.x, e.mesh.position.y, this.game.camera.position.z);
            e.hp = data.hp;
            e.maxHp = data.maxHp;
            e.isBoss = data.isBoss;
            const texName = data.isBoss ? 'G-man-Boss.png'
                : data.isTerrorist ? 'terror-skibidi.png'
                : data.isTarran ? 'crazy-skibidi-boss.png'
                : data.isDesperate ? 'othaianii-skibidi.png'
                : data.isUpg ? 'Upg_Skibidi.png' : 'Skibidi.png';
            if (e.mesh.material.map !== this.game.getTex(texName)) {
                e.mesh.material.map = this.game.getTex(texName);
                e.mesh.material.needsUpdate = true;
            }
        });

        this.waveLevel = state.waveLevel || this.waveLevel;
        this.updateHUD();

        // Боссовский HP-бар (на клиенте показываем по состоянию хоста)
        const bossHpBox = document.getElementById('boss-hp-container');
        const bossHpBar = document.getElementById('boss-hp-bar');
        const bossHpText = document.getElementById('boss-hp-text');
        if (state.boss) {
            if (bossHpBox) bossHpBox.style.display = 'flex';
            const pct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
            if (bossHpBar) { bossHpBar.style.display = 'block'; bossHpBar.style.width = pct + '%'; }
            if (bossHpText) bossHpText.textContent = 'БОСС: ' + Math.round(pct) + '%';
        } else if (bossHpBox) {
            bossHpBox.style.display = 'none';
        }

        // Другие игроки
        const seenIds = new Set();
        state.players.forEach((p) => {
            if (p.id === net.myId) return; // себя не рисуем отдельным мешем
            seenIds.add(p.id);
            let mesh = this.simRemoteMeshes.get(p.id);
            if (!mesh) {
                mesh = new THREE.Mesh(
                    new THREE.PlaneGeometry(2.2, 2.6),
                    new THREE.MeshBasicMaterial({ map: this.game.getTex('start-camera.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
                );
                scene.add(mesh);
                this.simRemoteMeshes.set(p.id, mesh);
            }
            mesh.position.set(p.x, this.game.targetY, p.z);
            mesh.lookAt(this.game.camera.position.x, mesh.position.y, this.game.camera.position.z);
        });
        this.simRemoteMeshes.forEach((mesh, id) => {
            if (!seenIds.has(id)) {
                scene.remove(mesh);
                this.simRemoteMeshes.delete(id);
            }
        });
    }

    // Хост обновляет позиции удалённых игроков по их input и двигает мир так же, как в "Вылазках"
    updateSimHostRemotePlayers(delta) {
        const net = this.game.net;
        if (!net) return;
        const MOVE_SPEED = 0.26;
        net.players.forEach((p) => {
            const mx = p.inputMx || 0;
            const my = p.inputMy || 0;
            if (Math.abs(mx) > 0.1 || Math.abs(my) > 0.1) {
                const THREE = window.THREE;
                const theta = p.camTheta || 0;
                const moveVec = new THREE.Vector3(
                    mx * MOVE_SPEED * delta * 10,
                    0,
                    my * MOVE_SPEED * delta * 10
                ).applyAxisAngle(new THREE.Vector3(0, 1, 0), theta);
                p.x += moveVec.x;
                p.z += moveVec.z;
            }
            if (p.attackPulse > 0) p.attackPulse -= delta / (this.game.TIME_SCALE || 1);
        });
    }

    checkBossDefeat(enemyObj) {
        if (!enemyObj || !enemyObj.isBoss || enemyObj.isTarran || enemyObj.isTerrorist) return false;
        const bossHpBar = document.getElementById('boss-hp-bar');
        const bossHpText = document.getElementById('boss-hp-text');
        const pct = Math.max(0, (enemyObj.hp / enemyObj.maxHp) * 100);
        if (bossHpBar) bossHpBar.style.width = pct + '%';
        if (bossHpText) bossHpText.textContent = 'БОСС: ' + Math.round(pct) + '%';
        if (enemyObj.hp <= 0) {
            if (this.currentMode === 'sim') {
                this.game.chips += 500;
                this.game.killCount += 10;
                const idx = this.game.enemies.indexOf(enemyObj);
                if (idx !== -1) this.killEnemyAtIndex(idx);
                this.boss = null;
                this.bossIsActive = false;
                this.game.saveAllData();
                return true;
            }
            this.finishBossFight('Босс побеждён! +500 чипов и +10 убийств!', 500, 10);
            return true;
        }
        return false;
    }

    finishBossFight(message, rewardChips, rewardKills) {
        this.game.chips += rewardChips;
        this.game.killCount += rewardKills;
        this.game.isPlaying = false;
        this.clearArenaAndEntities();
        this.game.saveAllData();
        alert(message);
        this.game.menu.showScreen('menu');
        this.game.menu.updateAllUI();
    }

    spawnMedkit(force = false) {
        if (this.game.medkit) return;
        if (!force && Math.random() >= 0.35) return;
        const THREE = window.THREE;
        this.game.medkit = new THREE.Mesh(
            new THREE.PlaneGeometry(3.2, 3.2),
            new THREE.MeshBasicMaterial({ map: this.game.getTex('aptechka.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
        );
        const angle = Math.random() * Math.PI * 2;
        const dist = 10 + Math.random() * 26;
        const mx = Math.max(-42, Math.min(42, this.game.player.position.x + Math.cos(angle) * dist));
        const mz = Math.max(-42, Math.min(42, this.game.player.position.z + Math.sin(angle) * dist));
        this.game.medkit.position.set(mx, 1.6, mz);
        this.game.scene.add(this.game.medkit);
    }

    spawnDesperateExplosionAt(pos, scaleBase = 4, scaleGrowth = 9) {
        const THREE = window.THREE;
        const expSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: this.game.getTex('explosion.png'), transparent: true, opacity: 1 })
        );
        expSprite.position.set(pos.x, 2.5, pos.z);
        expSprite.scale.set(scaleBase, scaleBase, 1);
        this.game.scene.add(expSprite);
        this.desperateExplosions.push({
            sprite: expSprite,
            timer: 1.2,
            maxTimer: 1.2,
            scaleBase,
            scaleGrowth
        });
    }

    pickFastBurstVector() {
        const THREE = window.THREE;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.22 + Math.random() * 0.12;
        return new THREE.Vector3(Math.cos(angle) * speed, 0, Math.sin(angle) * speed);
    }

    dropDesperateBomb(fromPos, blastRadius = 4.2, damage = 5) {
        const THREE = window.THREE;
        const playerPos = this.game.player.position;
        const tx = this.currentMode === 'sim' ? playerPos.x : Math.max(-45, Math.min(45, playerPos.x));
        const tz = this.currentMode === 'sim' ? playerPos.z : Math.max(-45, Math.min(45, playerPos.z));

        const startPos = new THREE.Vector3(fromPos.x, Math.max(2.0, fromPos.y - 0.5), fromPos.z);
        const endPos = new THREE.Vector3(tx, 0.65, tz);

        const bombMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.65, 12, 12),
            new THREE.MeshBasicMaterial({ color: 0x222222 })
        );
        bombMesh.position.copy(startPos);
        this.game.scene.add(bombMesh);

        const circleGeo = new THREE.RingGeometry(0.25, blastRadius, 32);
        const circleMat = new THREE.MeshBasicMaterial({
            color: 0xff0044,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide
        });
        const circleMesh = new THREE.Mesh(circleGeo, circleMat);
        circleMesh.rotation.x = -Math.PI / 2;
        circleMesh.position.set(tx, 0.12, tz);
        this.game.scene.add(circleMesh);

        this.desperateBombs.push({
            mesh: bombMesh,
            circle: circleMesh,
            startPos,
            endPos,
            targetX: tx,
            targetZ: tz,
            progress: 0,
            flightDuration: 1.15,
            blastRadius,
            damage
        });
    }

    scheduleEnemySpawn(count = 1) {
        const batch = Math.max(1, count);
        this.game.enemySpawnQueue.push({ delay: 3 + Math.random() * 5, timer: 0, count: batch });
    }

    processEnemySpawnQueue(delta) {
        if (this.currentMode !== 'raids' && this.currentMode !== 'sim') return;
        const maxEnemies = this.getMaxEnemiesForWave();
        for (let i = this.game.enemySpawnQueue.length - 1; i >= 0; i--) {
            const item = this.game.enemySpawnQueue[i];
            item.timer += delta;
            if (item.timer >= item.delay) {
                if (this.game.enemies.length < maxEnemies) {
                    this.spawnEnemy(item.count || 1);
                }
                this.game.enemySpawnQueue.splice(i, 1);
            }
        }
    }

    getSpawnOrigin() {
        // В "Симуляции" локация бесконечная — спавним вокруг хост-игрока, а не вокруг (0,0)
        if (this.currentMode === 'sim') {
            return this.game.player.position;
        }
        return null;
    }

    spawnEnemy(count = 1) {
        if (this.currentMode !== 'raids' && this.currentMode !== 'sim') return;
        const THREE = window.THREE;
        const maxEnemies = this.getMaxEnemiesForWave();
        const origin = this.getSpawnOrigin();

        for (let i = 0; i < count; i++) {
            if (this.game.enemies.length >= maxEnemies) break;
            const waveBonus = Math.min(0.35, (this.waveLevel - 1) * 0.04);
            const isDesperate = Math.random() < 0.25 + waveBonus * 0.5;
            const isUpg = !isDesperate && Math.random() < 0.35 + waveBonus;
            const texName = isDesperate ? 'othaianii-skibidi.png' : (isUpg ? 'Upg_Skibidi.png' : 'Skibidi.png');

            const size = isUpg ? 5.4 : 3.5;

            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(size, size),
                new THREE.MeshBasicMaterial({ map: this.game.getTex(texName), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
            );

            const baseX = origin ? origin.x : 0;
            const baseZ = origin ? origin.z : 0;
            mesh.position.set(
                baseX + (Math.random() - 0.5) * 80,
                isDesperate ? 9.0 + Math.random() * 2.0 : size / 2,
                baseZ + (Math.random() - 0.5) * 80
            );
            this.game.scene.add(mesh);
            this.game.menu.playSkibidiSound();

            const hpGroup = new THREE.Group();
            const bg = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.3), new THREE.MeshBasicMaterial({ color: 0x333333 }));
            const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.3), new THREE.MeshBasicMaterial({ color: 0xff0044 }));
            bg.position.y = size * 0.65;
            bar.position.set(0, size * 0.65, 0.01);
            hpGroup.add(bg, bar);
            this.game.scene.add(hpGroup);

            const hp = isUpg ? 5 : isDesperate ? 4 : 3;
            this.game.enemies.push({
                mesh,
                hp,
                maxHp: hp,
                hpGroup,
                bar,
                texName,
                damage: isUpg ? 3 : isDesperate ? 2 : 1,
                rewardChips: isDesperate ? 15 : 10,
                speed: isUpg ? 0.032 + Math.random() * 0.025 : 0.04 + Math.random() * 0.03,
                shotTimer: Math.random() * 2.0,
                shotDelay: isUpg ? 3.8 : 4.2,
                isDesperate,
                isUpg,
                desperateState: 'flying',
                desperateHoverHeight: mesh.position.y,
                desperateFlightTimer: 10 + Math.random() * 2,
                desperateBurstTimer: 0.4 + Math.random() * 0.5,
                desperateBurstDir: this.pickFastBurstVector(),
                desperateBombsDropped: 0,
                desperateMaxBombs: 3,
                desperateFallSpeed: 0,
                desperateTarget: new THREE.Vector3(),
                desperateExplosionRadius: 6.5
            });
        }
    }

    // В "Симуляции" изредка спавним полноценного G-man-босса прямо в мире вылазок
    spawnSimBoss() {
        if (this.currentMode !== 'sim' || this.bossIsActive) return;
        const THREE = window.THREE;
        const origin = this.getSpawnOrigin();
        const h = 16;
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(h * 0.85, h),
            new THREE.MeshBasicMaterial({ map: this.game.getTex('G-man-Boss.png'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
        );
        const angle = Math.random() * Math.PI * 2;
        mesh.position.set(origin.x + Math.cos(angle) * 30, h / 2, origin.z + Math.sin(angle) * 30);
        this.game.scene.add(mesh);

        this.bossState = 'idle';
        this.bossShootTimer = 0;
        this.bossNextActionTime = 2.5;
        this.bossVolleyRemaining = 0;

        this.boss = { mesh, hp: 100, maxHp: 100, damage: 3, isBoss: true };
        this.game.enemies.push(this.boss);
        this.bossIsActive = true;

        const bossWarn = document.getElementById('boss-warning');
        if (bossWarn) {
            bossWarn.textContent = 'ПОЯВИЛСЯ БОСС!';
            bossWarn.style.display = 'block';
            setTimeout(() => { if (bossWarn) bossWarn.style.display = 'none'; }, 1800);
        }
    }

    killEnemyAtIndex(index) {
        const e = this.game.enemies[index];
        if (!e) return;
        this.game.scene.remove(e.mesh);
        if (e.hpGroup) this.game.scene.remove(e.hpGroup);
        this.game.enemies.splice(index, 1);
        this.game.chips += e.rewardChips || 10;
        this.game.killCount += 1;
        this.game.menu.playSkibidiSound();
        this.updateHUD();
        this.updateBossLockUI();
    }

    performAttack() {
        if (!this.game.isPlaying || this.game.isPaused || this.game.attackCooldown) return;

        // В "Симуляции" клиент не считает удар сам — только отправляет хосту
        if (this.currentMode === 'sim' && this.simRole === 'client') {
            this.game.net.sendInputToHost(0, 0, 0, true); // атака шлётся отдельным событием в основном input-потоке
            this.game.attackCooldown = true;
            this.game.attackCooldownTimer = 0.8;
            this.updateHUD();
            return;
        }

        const cfg = this.game.characters.getConfig();
        const damage = this.game.characters.getAttackDamage();

        let closest = null;
        let closestDist = Infinity;
        for (const e of this.game.enemies) {
            if (e.isDesperate || e.isTerrorist) continue;
            const dist = e.mesh.position.distanceTo(this.game.player.position);
            if (dist <= cfg.attackRange && dist < closestDist) {
                closestDist = dist;
                closest = e;
            }
        }

        if (!closest) {
            this.game.menu.playErrorSound();
            return;
        }

        closest.hp -= damage;
        if (cfg.knockback && !closest.isBoss) {
            const push = closest.mesh.position.clone().sub(this.game.player.position);
            push.y = 0;
            if (push.lengthSq() > 0.001) {
                closest.mesh.position.add(push.normalize().multiplyScalar(cfg.knockback * 0.25));
            }
        }

        if (closest.isBoss) {
            this.checkBossDefeat(closest);
        } else {
            if (closest.bar) closest.bar.scale.x = Math.max(0.001, closest.hp / closest.maxHp);
            closest.mesh.material.color.set(0xff0044);
            setTimeout(() => {
                if (closest?.mesh) closest.mesh.material.color.set(0xffffff);
            }, 120);

            if (closest.hp <= 0) {
                const idx = this.game.enemies.indexOf(closest);
                if (idx !== -1) {
                    this.killEnemyAtIndex(idx);
                    this.scheduleEnemySpawn(1);
                }
            }
        }

        this.game.attackCooldown = true;
        this.game.attackCooldownTimer = 0.8;
        this.updateHUD();
    }

    damagePlayer(amount) {
        if (this.isTvmanStunActive()) return;
        this.game.playerHP = Math.max(0, this.game.playerHP - amount);
        this.updateHUD();
        if (this.game.playerHP <= 0) {
            this.game.isPlaying = false;
            this.clearArenaAndEntities();
            this.game.saveAllData();
            this.game.menu.showScreen('game-over');
        }
    }

    spawnBossProjectile(originOffsetY = 1.2, speedScale = 0.55, spreadAngle = 0) {
        if (this.isTvmanStunActive()) return;
        const THREE = window.THREE;
        if (!this.boss?.mesh) return;
        const b = new THREE.Mesh(
            new THREE.SphereGeometry(0.38, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xff0044 })
        );
        b.position.copy(this.boss.mesh.position).add(new THREE.Vector3(0, originOffsetY, 0));
        const baseDir = this.game.player.position.clone().sub(b.position);
        baseDir.y = 0;
        if (baseDir.lengthSq() < 0.0001) baseDir.set(0, 0, 1);
        baseDir.normalize();
        if (spreadAngle !== 0) {
            baseDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle);
        }
        b.userData.dir = baseDir;
        b.userData.speed = 0.14 * speedScale;
        b.userData.life = 0;
        this.game.scene.add(b);
        this.bossBullets.push(b);
    }

    updateBoss(time, delta) {
        if (!this.boss || !this.bossIsActive) return;
        const THREE = window.THREE;
        const stunActive = this.isTvmanStunActive();
        const bossDelta = delta * this.getEnemyTimeScale();
        const bossHpText = document.getElementById('boss-hp-text');
        const bossWarn = document.getElementById('boss-warning');

        if (this.isTerrorist) {
            this.boss.mesh.lookAt(this.game.camera.position.x, this.boss.mesh.position.y, this.game.camera.position.z);
            this.terroristTimer -= bossDelta;
            if (bossHpText) bossHpText.textContent = `ТЕРРОРИСТ: ${Math.max(0, Math.ceil(this.terroristTimer))}с`;
            if (this.terroristTimer <= 0) {
                this.finishBossFight('СКИБИДИ-ТЕРРОРИСТ повержен! +800 чипов и +15 убийств!', 800, 15);
                return;
            }

            if (!this.terroristIsStopped) {
                const dir = this.game.player.position.clone().sub(this.boss.mesh.position);
                dir.y = 0;
                if (dir.length() > 2) {
                    dir.normalize();
                    this.terroristSlideDir.lerp(dir, 0.04 * bossDelta * 10).normalize();
                    this.boss.mesh.position.add(this.terroristSlideDir.clone().multiplyScalar(0.15 * bossDelta * 10));
                }
                if (!stunActive && Math.random() < 0.005 * bossDelta * 10) {
                    this.terroristIsStopped = true;
                    this.terroristStopTimer = 2.5;
                }
            } else {
                this.terroristStopTimer -= bossDelta;
                if (this.terroristStopTimer <= 0) this.terroristIsStopped = false;
            }

            this.terroristShootTimer += bossDelta;
            if (!stunActive && this.terroristShootTimer >= 3.4) {
                this.terroristShootTimer = 0;
                const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4400 }));
                b.position.copy(this.boss.mesh.position).add(new THREE.Vector3(0, 2, 0));
                b.userData.dir = this.game.player.position.clone().sub(b.position).normalize();
                b.userData.speed = 0.085;
                b.userData.life = 0;
                this.game.scene.add(b);
                this.bossBullets.push(b);
            }
        } else if (this.isTarran) {
            if (this.tarranMesh) {
                this.tarranMesh.lookAt(this.game.camera.position.x, this.tarranMesh.position.y, this.game.camera.position.z);
            }
            if (this.tarranState === 'flying' && this.tarranMesh) {
                this.tarranMesh.position.x += this.tarranSpeedX * bossDelta * 10;
                this.tarranMesh.position.z += this.tarranSpeedZ * bossDelta * 10;
                if (Math.abs(this.tarranMesh.position.x) > 42) this.tarranSpeedX *= -1;
                if (Math.abs(this.tarranMesh.position.z) > 42) this.tarranSpeedZ *= -1;

                this.tarranTimer -= bossDelta;
                if (bossHpText) bossHpText.textContent = `ТАРРАН: ${Math.max(0, Math.ceil(this.tarranTimer))}с`;
                if (!stunActive && this.tarranTimer <= 0) {
                    this.tarranState = 'falling';
                    this.tarranFallSpeed = 0;
                    this.tarranTargetPos.copy(this.game.player.position);
                    if (this.tarranRedCircle) {
                        this.tarranRedCircle.position.set(this.tarranTargetPos.x, 0.1, this.tarranTargetPos.z);
                        this.tarranRedCircle.visible = true;
                    }
                }
            } else if (this.tarranState === 'falling' && this.tarranMesh) {
                this.tarranFallSpeed = Math.min(0.08, this.tarranFallSpeed + 0.003 * bossDelta * 10);
                this.tarranMesh.position.y -= this.tarranFallSpeed * bossDelta * 10;
                if (this.tarranMesh.position.y <= 1.5) {
                    this.tarranState = 'exploding';
                    this.tarranExplosionTimer = 2.5;
                    if (this.tarranRedCircle) this.tarranRedCircle.visible = false;
                    const expSprite = new THREE.Sprite(
                        new THREE.SpriteMaterial({ map: this.game.getTex('explosion.png'), transparent: true })
                    );
                    expSprite.position.set(this.tarranTargetPos.x, 3, this.tarranTargetPos.z);
                    expSprite.scale.set(14, 14, 1);
                    this.game.scene.add(expSprite);
                    this.tarranExplosionSprite = expSprite;
                    this.game.scene.remove(this.tarranMesh);
                    this.tarranMesh = null;
                }
            } else if (this.tarranState === 'exploding' && !this.tarranExplosionDone) {
                this.tarranExplosionTimer -= bossDelta;
                if (this.tarranExplosionTimer <= 0) {
                    this.tarranExplosionDone = true;
                    const dist = this.game.player.position.distanceTo(
                        new THREE.Vector3(this.tarranTargetPos.x, this.game.player.position.y, this.tarranTargetPos.z)
                    );
                    if (!stunActive && dist < this.tarranExplosionRadius) {
                        this.damagePlayer(999);
                    } else {
                        this.finishBossFight('Вы увернулись от падения Таррана! +300 чипов и +10 убийств!', 300, 10);
                    }
                }
            }
        } else {
            this.boss.mesh.lookAt(this.game.camera.position.x, this.boss.mesh.position.y, this.game.camera.position.z);
            this.bossNextActionTime -= bossDelta;

            if (!stunActive && this.bossNextActionTime <= 0) {
                if (this.bossState === 'shooting') {
                    this.bossState = 'idle';
                    this.bossNextActionTime = 3.2;
                } else {
                    this.bossState = 'shooting';
                    this.bossNextActionTime = 2.4;
                    this.bossVolleyRemaining = 5;
                    this.bossShootTimer = 0.45;
                    if (bossWarn) {
                        bossWarn.textContent = 'БОСС АТАКУЕТ!';
                        bossWarn.style.display = 'block';
                        setTimeout(() => { if (bossWarn) bossWarn.style.display = 'none'; }, 1200);
                    }
                }
            }

            if (!stunActive && this.bossState === 'shooting') {
                this.bossShootTimer += bossDelta;
                if (this.bossShootTimer >= 0.48 && this.bossVolleyRemaining > 0) {
                    this.bossShootTimer = 0;
                    this.bossVolleyRemaining -= 1;
                    const spread = ((this.bossVolleyRemaining % 3) - 1) * 0.14;
                    this.spawnBossProjectile(1.2, 0.58, spread);
                }
            }
        }

        for (let i = this.bossBullets.length - 1; i >= 0; i--) {
            const b = this.bossBullets[i];
            if (stunActive) {
                this.game.scene.remove(b);
                this.bossBullets.splice(i, 1);
                continue;
            }
            const stepSpeed = (b.userData.speed || 0.08) * delta * 10;
            b.position.add(b.userData.dir.clone().multiplyScalar(stepSpeed));
            b.userData.life = (b.userData.life || 0) + delta;

            if (b.position.distanceTo(this.game.player.position) < 1.35) {
                this.game.scene.remove(b);
                this.bossBullets.splice(i, 1);
                this.damagePlayer(this.boss.damage);
            } else if (b.position.length() > 65 || b.userData.life > 12) {
                this.game.scene.remove(b);
                this.bossBullets.splice(i, 1);
            }
        }
    }

    updateWorld(time, delta) {
        // В "Симуляции" у клиента мир не считается — только отрисовка по сети
        if (this.currentMode === 'sim' && this.simRole === 'client') return;

        const THREE = window.THREE;
        const stunActive = this.isTvmanStunActive();
        const enemyScale = this.getEnemyTimeScale();

        // Спавн врагов продолжается в обычном темпе
        this.processEnemySpawnQueue(delta);

        if (this.currentMode === 'raids' || this.currentMode === 'sim') {
            const realDelta = delta / (this.game.TIME_SCALE || 1);
            this.raidSurvivalTime += realDelta;
            const nextWave = 1 + Math.floor(this.raidSurvivalTime / 20);
            if (nextWave !== this.waveLevel) {
                this.waveLevel = nextWave;
                this.updateHUD();
                this.spawnEnemy(this.getSpawnBatchSizeForWave());
            }

            if (!this.game.medkit) {
                this.medkitSpawnTimer += realDelta;
                if (this.medkitSpawnTimer >= 22) {
                    this.medkitSpawnTimer = 0;
                    this.spawnMedkit(false);
                }
            } else {
                this.medkitSpawnTimer = 0;
            }

            if (this.currentMode === 'sim') {
                this.simBossSpawnTimer -= realDelta;
                if (this.simBossSpawnTimer <= 0 && !this.bossIsActive) {
                    this.spawnSimBoss();
                    this.simBossSpawnTimer = 60 + Math.random() * 30;
                }
                this.updateSimHostRemotePlayers(delta);
            }
        }

        for (let i = this.desperateBombs.length - 1; i >= 0; i--) {
            const bomb = this.desperateBombs[i];
            const realDelta = delta / (this.game.TIME_SCALE || 1);
            bomb.progress = Math.min(1, bomb.progress + (realDelta * enemyScale) / bomb.flightDuration);

            bomb.mesh.position.lerpVectors(bomb.startPos, bomb.endPos, bomb.progress);

            if (bomb.progress >= 1) {
                const impactPos = new THREE.Vector3(bomb.targetX, 0.65, bomb.targetZ);
                this.spawnDesperateExplosionAt(impactPos, 3.2, 6.5);

                const distToPlayer = this.game.player.position.distanceTo(
                    new THREE.Vector3(bomb.targetX, this.game.player.position.y, bomb.targetZ)
                );
                if (!stunActive && distToPlayer <= bomb.blastRadius) {
                    this.damagePlayer(bomb.damage);
                }

                this.game.scene.remove(bomb.mesh);
                this.game.scene.remove(bomb.circle);
                this.desperateBombs.splice(i, 1);
            }
        }

        for (let i = this.desperateExplosions.length - 1; i >= 0; i--) {
            const exp = this.desperateExplosions[i];
            exp.timer -= delta;
            const progress = Math.max(0, Math.min(1, 1 - exp.timer / exp.maxTimer));
            const base = exp.scaleBase ?? 4;
            const growth = exp.scaleGrowth ?? 9;
            const scale = base + progress * growth;
            exp.sprite.scale.set(scale, scale, 1);
            exp.sprite.material.opacity = Math.max(0, 1 - progress);
            if (exp.timer <= 0) {
                this.game.scene.remove(exp.sprite);
                this.desperateExplosions.splice(i, 1);
            }
        }

        if ((this.currentMode === 'boss' || this.currentMode === 'sim') && this.bossIsActive) {
            this.updateBoss(time, delta);
        }

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const e = this.game.enemies[i];
            if (e.isBoss) continue;
            e.mesh.lookAt(this.game.camera.position.x, e.mesh.position.y, this.game.camera.position.z);
            if (e.hpGroup) {
                e.hpGroup.position.copy(e.mesh.position).add(new THREE.Vector3(0, 1, 0));
                e.hpGroup.lookAt(this.game.camera.position);
            }

            const enemyDelta = delta * enemyScale;

            if (e.isDesperate) {
                const realEnemyDelta = enemyDelta / (this.game.TIME_SCALE || 1);

                if (e.desperateState === 'flying') {
                    e.desperateBurstTimer -= realEnemyDelta;
                    if (e.desperateBurstTimer <= 0) {
                        e.desperateBurstTimer = 0.35 + Math.random() * 0.45;
                        e.desperateBurstDir = this.pickFastBurstVector();
                    }

                    e.mesh.position.x += e.desperateBurstDir.x * enemyDelta * 10;
                    e.mesh.position.z += e.desperateBurstDir.z * enemyDelta * 10;
                    e.mesh.position.y = e.desperateHoverHeight || 9.5;

                    if (this.currentMode !== 'sim') {
                        if (e.mesh.position.x > 42 || e.mesh.position.x < -42) {
                            e.mesh.position.x = Math.max(-42, Math.min(42, e.mesh.position.x));
                            e.desperateBurstDir.x *= -1;
                        }
                        if (e.mesh.position.z > 42 || e.mesh.position.z < -42) {
                            e.mesh.position.z = Math.max(-42, Math.min(42, e.mesh.position.z));
                            e.desperateBurstDir.z *= -1;
                        }
                    }

                    e.desperateFlightTimer -= realEnemyDelta;
                    if (!stunActive && e.desperateFlightTimer <= 0) {
                        if (e.desperateBombsDropped < (e.desperateMaxBombs ?? 3)) {
                            e.desperateState = 'dropping_bomb';
                            e.desperateTarget.copy(this.game.player.position);
                        } else {
                            e.desperateState = 'falling';
                            e.desperateFallSpeed = 0.02;
                        }
                    }
                } else if (e.desperateState === 'dropping_bomb') {
                    const aimPos = this.game.player.position.clone();
                    const toTarget = new THREE.Vector3(
                        aimPos.x - e.mesh.position.x,
                        0,
                        aimPos.z - e.mesh.position.z
                    );
                    const horizDist = toTarget.length();
                    if (horizDist > 1.5) {
                        toTarget.normalize();
                        e.mesh.position.add(toTarget.multiplyScalar(0.32 * enemyDelta * 10));
                    } else {
                        this.dropDesperateBomb(e.mesh.position, 4.2, 5);
                        e.desperateBombsDropped = (e.desperateBombsDropped || 0) + 1;
                        e.desperateState = 'flying';
                        e.desperateFlightTimer = 10 + Math.random() * 2;
                        e.desperateBurstTimer = 0.25;
                        e.desperateBurstDir = this.pickFastBurstVector();
                    }
                } else if (e.desperateState === 'falling') {
                    e.desperateFallSpeed = Math.min(0.18, e.desperateFallSpeed + 0.018 * enemyDelta * 10);
                    e.mesh.position.y -= e.desperateFallSpeed * enemyDelta * 10;
                    if (e.mesh.position.y <= 1.2) {
                        const impactPos = e.mesh.position.clone();
                        this.spawnDesperateExplosionAt(impactPos, 4, 9);
                        const dist = this.game.player.position.distanceTo(
                            new THREE.Vector3(impactPos.x, this.game.player.position.y, impactPos.z)
                        );
                        if (!stunActive && dist < e.desperateExplosionRadius) this.damagePlayer(3);
                        this.killEnemyAtIndex(i);
                        this.scheduleEnemySpawn(1);
                    }
                }
                continue;
            }

            const dist = e.mesh.position.distanceTo(this.game.player.position);
            if (dist < 28) {
                if (dist > 3.5) {
                    const dir = this.game.player.position.clone().sub(e.mesh.position);
                    dir.y = 0;
                    dir.normalize();
                    e.mesh.position.add(dir.multiplyScalar(e.speed * enemyDelta * 10));
                }

                e.shotTimer = (e.shotTimer ?? 0) + enemyDelta;
                if (!stunActive && e.shotTimer >= (e.shotDelay ?? 4.2)) {
                    e.shotTimer = 0;
                    const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff0044 }));
                    b.position.copy(e.mesh.position).add(new THREE.Vector3(0, 1, 0));
                    b.userData.dir = this.game.player.position.clone().sub(b.position).normalize();
                    b.userData.damage = e.damage;
                    b.userData.life = 0;
                    this.game.scene.add(b);
                    this.game.bullets.push(b);
                    this.game.menu.playSkibidiSound();
                }
            }
        }

        for (let i = this.game.bullets.length - 1; i >= 0; i--) {
            const b = this.game.bullets[i];
            if (stunActive) {
                this.game.scene.remove(b);
                this.game.bullets.splice(i, 1);
                continue;
            }
            b.position.add(b.userData.dir.clone().multiplyScalar(0.08 * delta * 10));
            b.userData.life = (b.userData.life || 0) + delta;
            if (b.position.distanceTo(this.game.player.position) < 1.5) {
                this.game.scene.remove(b);
                this.game.bullets.splice(i, 1);
                this.damagePlayer(b.userData.damage || 1);
            } else if (b.userData.life > 10) {
                this.game.scene.remove(b);
                this.game.bullets.splice(i, 1);
            }
        }

        if (this.game.medkit) {
            this.game.medkit.lookAt(this.game.camera.position.x, this.game.medkit.position.y, this.game.camera.position.z);
            if (this.game.player.position.distanceTo(this.game.medkit.position) < 4.2) {
                this.game.scene.remove(this.game.medkit);
                this.game.medkit = null;
                this.game.playerHP = Math.min(this.game.characters.getMaxHP(), this.game.playerHP + 3);
                this.game.menu.playPaySuccessSound();
                this.updateHUD();
            }
        }

        // Хост регулярно рассылает состояние мира всем клиентам
        if (this.currentMode === 'sim' && this.simRole === 'host' && this.game.net) {
            const realDelta = delta / (this.game.TIME_SCALE || 1);
            this.simStateSendTimer += realDelta * 1000;
            if (this.simStateSendTimer >= 50) {
                this.simStateSendTimer = 0;
                this.buildAndBroadcastSimState();
            }
        }
    }

    bindEvents() {
        window.startMode = () => this.startRaidsMode();
        window.startBossMode = () => {
            if (!this.isBossUnlocked()) return;
            this.startBossMode();
        };
        window.triggerAttack = () => this.performAttack();

        window.pauseGame = () => {
            this.game.menu.playClick();
            this.game.isPaused = true;
            this.game.menu.showScreen('pause-menu');
        };

        window.resumeGame = () => {
            this.game.menu.playClick();
            this.game.isPaused = false;
            this.game.menu.showScreen('');
        };

        window.goToMenuFromPause = () => {
            this.game.menu.playClick();
            this.game.isPlaying = false;
            this.game.isPaused = false;
            this.clearArenaAndEntities();
            this.game.characters.clearActiveAbilitiesVisuals();
            if (this.currentMode === 'sim' && this.game.net) {
                this.game.net.resetNetwork();
            }
            this.simRole = null;
            this.game.saveAllData();
            this.game.menu.showScreen('menu');
            this.game.menu.updateAllUI();
        };

        window.goToMenuFromGameOver = () => {
            this.game.menu.playClick();
            this.game.isPlaying = false;
            this.clearArenaAndEntities();
            this.game.characters.clearActiveAbilitiesVisuals();
            if (this.currentMode === 'sim' && this.game.net) {
                this.game.net.resetNetwork();
            }
            this.simRole = null;
            this.game.saveAllData();
            this.game.menu.showScreen('menu');
            this.game.menu.updateAllUI();
        };
    }
}