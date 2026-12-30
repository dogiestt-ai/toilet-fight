// menu.js — Главное меню, авто-аккаунт (только имя), настройки, магазин, промокоды и общее древо познаний

export const bannedWords = [
    'хуй', 'пизда', 'ебать', 'сука', 'бля', 'гандон', 'чмо', 'пидор', 'хуесос',
    'ебанат', 'уебан', 'пиздец', 'ебало', 'блядь', 'мудак', 'пиздюк', 'хуйло',
    'пидорас', 'ебанутый', 'ебаный', 'хуево', 'хуевый', 'блядство'
];

export function isNameValid(name) {
    if (!name || name.trim().length < 2) return false;
    const lowerName = name.toLowerCase();
    return !bannedWords.some((word) => lowerName.includes(word));
}

export class MenuSystem {
    constructor(game) {
        this.game = game;
        this.audioContextInitialized = false;
        this.prevMenu = 'menu';

        this.musicVolume = parseFloat(localStorage.getItem('music_volume'));
        if (Number.isNaN(this.musicVolume)) this.musicVolume = 0.3;

        this.fxVolume = parseFloat(localStorage.getItem('fx_volume'));
        if (Number.isNaN(this.fxVolume)) this.fxVolume = 0.5;

        this.initAudio();
        this.bindEvents();
        this.initAuthOrMenu();
    }

    isInMenu() {
        const menu = document.getElementById('menu');
        return menu && menu.style.display === 'flex';
    }

    isInGameplayMode() {
        const activeScreens = [
            'menu', 'game-over', 'pause-menu', 'shop-menu', 'agents-menu',
            'reg-menu', 'settings-menu', 'mode-menu', 'tree-menu', 'mode-info-menu',
            'sim-menu'
        ];
        const anyOverlayOpen = activeScreens.some((id) => {
            const el = document.getElementById(id);
            return el && el.style.display === 'flex';
        });
        return !anyOverlayOpen && !!this.game.isPlaying && !this.game.isPaused;
    }

    shouldPlayBackgroundMusic() {
        const regMenu = document.getElementById('reg-menu');
        if (regMenu && regMenu.style.display === 'flex') return false;
        if (this.isInGameplayMode()) return false;
        return this.musicVolume > 0;
    }

    getEffectiveMusicVolume() {
        if (!this.shouldPlayBackgroundMusic()) return 0;
        return this.musicVolume;
    }

    initAudio() {
        if (!this.game.camera || !window.THREE) return;
        const THREE = window.THREE;
        this.listener = new THREE.AudioListener();
        this.game.camera.add(this.listener);
        const audioLoader = new THREE.AudioLoader();

        this.menuMusic = new THREE.Audio(this.listener);
        audioLoader.load('menu_sound.mp3', (buffer) => {
            this.menuMusic.setBuffer(buffer);
            this.menuMusic.setLoop(true);
            this.menuMusic.setVolume(this.getEffectiveMusicVolume());
            if (this.shouldPlayBackgroundMusic()) {
                this.startMenuMusic();
            }
        });

        const loadFx = (file, volMult = 1) => {
            const sound = new THREE.Audio(this.listener);
            audioLoader.load(file, (buffer) => {
                sound.setBuffer(buffer);
                sound.setVolume(this.fxVolume * volMult);
            });
            return sound;
        };

        this.clickSound = loadFx('button-click.mp3', 1);
        this.errorSound = loadFx('ohsibka.mp3', 1);
        this.paySuccessSound = loadFx('pay-true.mp3', 1);
        this.modeSelectSound = loadFx('reshim-knopka.mp3', 1);
        this.skibidiSound = loadFx('skibidi_sound.mp3', 0.8);
    }

    initAudioContext() {
        if (this.listener?.context?.state === 'suspended') {
            this.listener.context.resume().then(() => {
                this.audioContextInitialized = true;
                if (this.shouldPlayBackgroundMusic()) this.startMenuMusic();
                else this.stopMenuMusic();
            }).catch(() => {});
        } else {
            this.audioContextInitialized = true;
            if (this.shouldPlayBackgroundMusic()) this.startMenuMusic();
            else this.stopMenuMusic();
        }
    }

    startMenuMusic() {
        if (!this.menuMusic) return;
        if (!this.shouldPlayBackgroundMusic()) {
            this.stopMenuMusic();
            return;
        }
        if (this.listener?.context?.state === 'suspended') {
            this.listener.context.resume().catch(() => {});
        }
        if (!this.menuMusic.buffer) {
            setTimeout(() => this.startMenuMusic(), 300);
            return;
        }
        this.menuMusic.setVolume(this.getEffectiveMusicVolume());
        if (!this.menuMusic.isPlaying) {
            try { this.menuMusic.play(); } catch (_) {}
        }
    }

    stopMenuMusic() {
        if (this.menuMusic && this.menuMusic.isPlaying) {
            this.menuMusic.pause();
        }
    }

    playFx(sound) {
        this.initAudioContext();
        if (!sound || this.fxVolume <= 0) return;
        if (this.listener?.context?.state === 'suspended') {
            this.listener.context.resume().catch(() => {});
        }
        sound.setVolume(sound === this.skibidiSound ? this.fxVolume * 0.8 : this.fxVolume);
        if (sound.isPlaying) sound.stop();
        try { sound.play(); } catch (_) {}
    }

    playClick() { this.playFx(this.clickSound); }
    playErrorSound() { this.playFx(this.errorSound); }
    playPaySuccessSound() { this.playFx(this.paySuccessSound); }
    playModeSelectSound() { this.playFx(this.modeSelectSound); }

    playSkibidiSound() {
        const now = performance.now() / 1000;
        if (now - (this.game.lastSkibidiSoundTime || 0) < 0.5) return;
        this.game.lastSkibidiSoundTime = now;
        this.playFx(this.skibidiSound);
    }

    getHpUpgradeCost() {
        return Math.round(50 * Math.pow(1.15, this.game.globalHpLvl));
    }

    getSpeedUpgradeCost() {
        return Math.round(75 * Math.pow(1.15, this.game.globalSpeedLvl));
    }

    upgradeGlobalStat(stat) {
        this.initAudioContext();
        if (stat === 'hp') {
            const cost = this.getHpUpgradeCost();
            if (this.game.chips >= cost) {
                this.game.chips -= cost;
                this.game.globalHpLvl += 1;
                this.game.characters.onGlobalStatsChanged(true);
                this.playPaySuccessSound();
                this.updateAllUI();
                this.game.saveAllData();
            } else {
                this.playErrorSound();
            }
        } else if (stat === 'speed') {
            const cost = this.getSpeedUpgradeCost();
            if (this.game.chips >= cost) {
                this.game.chips -= cost;
                this.game.globalSpeedLvl += 1;
                this.game.characters.onGlobalStatsChanged(false);
                this.playPaySuccessSound();
                this.updateAllUI();
                this.game.saveAllData();
            } else {
                this.playErrorSound();
            }
        }
    }

    updateTreeUI() {
        const treeChips = document.getElementById('tree-chips');
        if (treeChips) treeChips.textContent = 'Чипы: ' + this.game.chips;

        const hpLvlEl = document.getElementById('global-hp-level');
        const hpCostEl = document.getElementById('global-hp-cost');
        const hpBonusEl = document.getElementById('global-hp-bonus');
        if (hpLvlEl) hpLvlEl.textContent = `${this.game.globalHpLvl} (∞)`;
        if (hpCostEl) hpCostEl.textContent = `(${this.getHpUpgradeCost()})`;
        if (hpBonusEl) hpBonusEl.textContent = `+${this.game.globalHpLvl * 5} HP всем агентам`;

        const spdLvlEl = document.getElementById('global-speed-level');
        const spdCostEl = document.getElementById('global-speed-cost');
        const spdBonusEl = document.getElementById('global-speed-bonus');
        if (spdLvlEl) spdLvlEl.textContent = `${this.game.globalSpeedLvl} (∞)`;
        if (spdCostEl) spdCostEl.textContent = `(${this.getSpeedUpgradeCost()})`;
        if (spdBonusEl) spdBonusEl.textContent = `+${this.game.globalSpeedLvl * 10}% скорости всем агентам`;
    }

    updateAllUI() {
        const nameDisplay = document.getElementById('player-name-display');
        if (nameDisplay) nameDisplay.textContent = 'ИГРОК: ' + (this.game.playerName || 'ГОСТЬ');

        const chipsHud = document.getElementById('chips-display');
        const killsHud = document.getElementById('kill-display');
        const menuChips = document.getElementById('menu-chips-display');
        const shopChips = document.getElementById('shop-chips-display');

        if (chipsHud) chipsHud.textContent = 'Чипы: ' + this.game.chips;
        if (killsHud) killsHud.textContent = 'Убито: ' + this.game.killCount;
        if (menuChips) menuChips.textContent = 'Чипы: ' + this.game.chips;
        if (shopChips) shopChips.textContent = 'Чипы: ' + this.game.chips;

        this.game.characters.updateShopUI();
        this.game.characters.updateAgentsListUI();
        this.game.characters.updateActiveAgentUI();
        this.game.modes.updateBossLockUI();
        this.updateTreeUI();
    }

    showScreen(screenId) {
        const screens = [
            'menu', 'game-over', 'pause-menu', 'shop-menu', 'agents-menu',
            'reg-menu', 'settings-menu', 'mode-menu', 'tree-menu', 'mode-info-menu',
            'sim-menu'
        ];
        screens.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.style.display = id === screenId ? 'flex' : 'none';
        });
        if (this.shouldPlayBackgroundMusic()) this.startMenuMusic();
        else this.stopMenuMusic();
    }

    initAuthOrMenu() {
        if (this.game.playerName) this.showScreen('menu');
        else this.showScreen('reg-menu');
        this.updateAllUI();
    }

    bindEvents() {
        document.addEventListener('pointerdown', () => this.initAudioContext(), { once: true });
        document.addEventListener('keydown', () => this.initAudioContext(), { once: true });

        window.addEventListener('keydown', (e) => {
            if (e.key === '-' || e.code === 'Minus') {
                if (!this.game.playerName) return;
                this.game.usedPromos = {};
                localStorage.setItem(this.game.playerName + '_usedPromos', JSON.stringify({}));
                this.playClick();
                alert('Все промокоды сброшены!');
            }
        });

        const musicSlider = document.getElementById('music-volume-slider');
        const musicDisplay = document.getElementById('music-volume-display');
        if (musicSlider) {
            musicSlider.value = Math.round(this.musicVolume * 100);
            if (musicDisplay) musicDisplay.textContent = Math.round(this.musicVolume * 100);
            musicSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value) / 100;
                this.musicVolume = val;
                localStorage.setItem('music_volume', val.toString());
                if (musicDisplay) musicDisplay.textContent = Math.round(val * 100);
                if (this.menuMusic) {
                    this.menuMusic.setVolume(this.getEffectiveMusicVolume());
                    if (this.shouldPlayBackgroundMusic()) this.startMenuMusic();
                    else this.stopMenuMusic();
                }
            });
        }

        const fxSlider = document.getElementById('fx-volume-slider');
        const fxDisplay = document.getElementById('fx-volume-display');
        if (fxSlider) {
            fxSlider.value = Math.round(this.fxVolume * 100);
            if (fxDisplay) fxDisplay.textContent = Math.round(this.fxVolume * 100);
            fxSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value) / 100;
                this.fxVolume = val;
                localStorage.setItem('fx_volume', val.toString());
                if (fxDisplay) fxDisplay.textContent = Math.round(val * 100);
                [this.clickSound, this.errorSound, this.paySuccessSound, this.modeSelectSound].forEach((s) => {
                    if (s) s.setVolume(val);
                });
                if (this.skibidiSound) this.skibidiSound.setVolume(val * 0.8);
            });
        }

        const regForm = document.getElementById('regForm');
        if (regForm) {
            regForm.onsubmit = (e) => {
                e.preventDefault();
                const name = document.getElementById('regName').value.trim();
                if (!isNameValid(name)) {
                    alert('Недопустимое имя (минимум 2 символа, без нецензурных слов)!');
                    return;
                }

                this.game.playerName = name;
                localStorage.setItem('playerName', name);
                if (!localStorage.getItem('account_email_link')) {
                    localStorage.setItem('account_email_link', name.toLowerCase() + '@local.toilet-fight');
                }
                this.game.loadPlayerData();
                this.game.characters.applyAgentToPlayer(this.game.activeAgent, true);
                this.showScreen('menu');
                this.updateAllUI();
                this.game.saveAllData();
                this.playPaySuccessSound();
            };
        }

        document.getElementById('startBtn')?.addEventListener('click', () => {
            this.playClick();
            this.game.modes.updateBossLockUI();
            this.showScreen('mode-menu');
        });
        document.getElementById('shopBtn')?.addEventListener('click', () => {
            this.playClick();
            this.showScreen('shop-menu');
            this.updateAllUI();
        });
        document.getElementById('agentsBtn')?.addEventListener('click', () => {
            this.playClick();
            this.showScreen('agents-menu');
            this.updateAllUI();
        });
        document.getElementById('backFromSettings')?.addEventListener('click', () => {
            this.playClick();
            this.showScreen(this.prevMenu || 'menu');
        });

        window.playClick = () => this.playClick();
        window.playErrorSound = () => this.playErrorSound();
        window.playPaySuccessSound = () => this.playPaySuccessSound();
        window.openScreen = (id) => { this.playClick(); this.showScreen(id); };
        window.openSettings = (from) => { this.playClick(); this.prevMenu = from || 'menu'; this.showScreen('settings-menu'); };
        window.openTree = () => { this.playClick(); this.showScreen('tree-menu'); this.updateTreeUI(); };
        window.upgradeGlobalStat = (stat) => this.upgradeGlobalStat(stat);
        window.applyPromo = () => {
            this.playClick();
            const input = document.getElementById('promoInput');
            const code = (input ? input.value : '').trim().toUpperCase();
            if (code === 'SKIBIDI' && !this.game.usedPromos['SKIBIDI']) {
                this.game.chips += 600;
                this.game.usedPromos['SKIBIDI'] = true;
                this.playPaySuccessSound();
                this.updateAllUI();
                this.game.saveAllData();
                alert('Бонус +600 чипов!');
            } else if (code === 'AGENT' && !this.game.usedPromos['AGENT']) {
                this.game.chips += 500;
                this.game.ownedAgents.big = true;
                this.game.usedPromos['AGENT'] = true;
                this.playPaySuccessSound();
                this.updateAllUI();
                this.game.saveAllData();
                alert('Промокод AGENT активирован! +500 чипов и агент БИГ-КАМЕРА!');
            } else if (code === 'FASKEHLS294' && !this.game.usedPromos['FASKEHLS294']) {
                this.game.chips += 200000;
                this.game.killCount += 500;
                this.game.usedPromos['FASKEHLS294'] = true;
                this.playPaySuccessSound();
                this.updateAllUI();
                this.game.saveAllData();
                alert('Промокод FASKEHLS294 активирован! +200000 чипов и +500 убийств!');
            } else {
                this.playErrorSound();
                alert('Ошибка: неверный или уже использованный промокод');
            }
        };
    }
}