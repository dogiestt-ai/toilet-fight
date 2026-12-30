// network.js — Сетевой кооп (режим СИМУЛЯЦИЯ) через PeerJS. До 3 игроков, хост считает мир.

export class NetworkSystem {
    constructor(game) {
        this.game = game;
        this.peer = null;
        this.isHost = false;
        this.roomCode = null;
        this.connections = []; // активные DataConnection (только у хоста, >1 может быть)
        this.hostConn = null;  // соединение клиента с хостом (только у клиента)
        this.myId = null;

        // players: Map<peerId, {name, x, z, ry, agentId, hp, maxHp, attackPulse}}
        this.players = new Map();
        this.localInput = { mx: 0, my: 0, attack: false };

        this.lastSentState = 0;
        this.STATE_SEND_INTERVAL = 50; // мс, ~20 раз/сек

        this.bindEvents();
    }

    // Несколько публичных signaling-серверов PeerJS — если один заблокирован
    // сетью/антивирусом по WebSocket, пробуем следующий.
    getPeerServerOptions() {
        return [
            null, // null = сервер по умолчанию (0.peerjs.com), берётся из самой библиотеки
            { host: '0.peerjs.com', port: 443, path: '/', secure: true },
            { host: 'peerjs-server.herokuapp.com', port: 443, path: '/', secure: true }
        ];
    }

    getIceConfig() {
        return {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        };
    }

    // Пытаемся создать Peer, перебирая несколько signaling-серверов —
    // если один заблокирован сетью/антивирусом, пробуем следующий.
    createPeerWithRetry(idOrNull, onOpen, onError, serverIndex = 0) {
        const servers = this.getPeerServerOptions();
        if (serverIndex >= servers.length) {
            onError({ type: 'network' });
            return null;
        }

        const serverOpt = servers[serverIndex];
        const cfg = { debug: 0, config: this.getIceConfig() };
        if (serverOpt) Object.assign(cfg, serverOpt);

        const peer = idOrNull ? new window.Peer(idOrNull, cfg) : new window.Peer(cfg);
        this.peer = peer;

        let settled = false;
        const retryTimeout = setTimeout(() => {
            if (settled) return;
            if (serverIndex + 1 < servers.length) {
                settled = true;
                try { peer.destroy(); } catch (_) {}
                this.setRoomStatus('Пробую другой сервер подключения... (' + (serverIndex + 2) + '/' + servers.length + ')');
                this.createPeerWithRetry(idOrNull, onOpen, onError, serverIndex + 1);
            } else {
                settled = true;
                onError({ type: 'network' });
            }
        }, 6000);

        peer.on('open', (id) => {
            if (settled) return;
            settled = true;
            clearTimeout(retryTimeout);
            onOpen(id);
        });

        peer.on('error', (err) => {
            if (settled) return;
            if (err?.type === 'unavailable-id' || err?.type === 'browser-incompatible') {
                settled = true;
                clearTimeout(retryTimeout);
                onError(err);
                return;
            }
            if (serverIndex + 1 < servers.length) {
                settled = true;
                clearTimeout(retryTimeout);
                try { peer.destroy(); } catch (_) {}
                this.setRoomStatus('Ошибка сети, пробую другой сервер... (' + (serverIndex + 2) + '/' + servers.length + ')');
                this.createPeerWithRetry(idOrNull, onOpen, onError, serverIndex + 1);
            } else {
                settled = true;
                clearTimeout(retryTimeout);
                onError(err);
            }
        });

        return peer;
    }

    isOnline() {
        return !!(this.isHost || this.hostConn);
    }

    isNetHost() {
        return this.isHost;
    }

    resetNetwork() {
        this.connections.forEach((c) => { try { c.close(); } catch (_) {} });
        this.connections = [];
        if (this.hostConn) { try { this.hostConn.close(); } catch (_) {} }
        this.hostConn = null;
        if (this.peer) { try { this.peer.destroy(); } catch (_) {} }
        this.peer = null;
        this.isHost = false;
        this.roomCode = null;
        this.players.clear();
    }

    genShortCode() {
        return 'SIM-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    }

    ensurePeerJsLoaded() {
        return new Promise((resolve, reject) => {
            if (window.Peer) { resolve(); return; }

            // Сначала пробуем локальную копию (рядом с index.html) — так Edge/браузер
            // не считает библиотеку "сторонним трекером" и не блокирует её Tracking Prevention.
            // Если локального файла нет — используем CDN как запасной вариант.
            const trySrc = (src, onFail) => {
                const script = document.createElement('script');
                script.src = src;
                script.onload = () => resolve();
                script.onerror = onFail;
                document.head.appendChild(script);
            };

            trySrc('peerjs.min.js', () => {
                trySrc('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', () => {
                    reject(new Error('peerjs-load-failed'));
                });
            });
        });
    }

    async createRoom() {
        this.setRoomStatus('Создание комнаты...');
        try {
            await this.ensurePeerJsLoaded();
        } catch (_) {
            this.setRoomStatus('Не удалось загрузить сетевой модуль. Проверьте интернет.');
            return;
        }

        this.resetNetwork();
        this.isHost = true;
        this.roomCode = this.genShortCode();

        const peer = this.createPeerWithRetry(
            this.roomCode,
            (id) => {
                this.myId = id;
                this.setRoomStatus('Комната создана! Код: ' + this.roomCode);
                this.showRoomCode(this.roomCode);
            },
            (err) => {
                this.setRoomStatus('Ошибка сети: ' + this.describePeerError(err));
            }
        );

        peer.on('connection', (conn) => {
            if (this.connections.length >= 2) {
                // максимум 3 игрока (хост + 2)
                conn.on('open', () => conn.close());
                return;
            }
            this.attachHostConnHandlers(conn);
        });
    }

    describePeerError(err) {
        const type = err?.type || 'неизвестная';
        if (type === 'network') return 'нет связи с сервером комнат. Проверьте интернет или попробуйте позже.';
        if (type === 'unavailable-id') return 'этот код уже занят, попробуйте создать комнату снова.';
        if (type === 'browser-incompatible') return 'браузер не поддерживает нужную технологию (WebRTC).';
        if (type === 'peer-unavailable') return 'комната с таким кодом не найдена.';
        return type;
    }

    attachHostConnHandlers(conn) {
        this.connections.push(conn);
        conn.on('open', () => {
            this.setRoomStatus('Игрок подключился! Игроков в комнате: ' + (this.connections.length + 1));
            this.updatePlayersCountUI();
        });
        conn.on('data', (data) => this.onHostReceiveData(conn, data));
        conn.on('close', () => {
            this.connections = this.connections.filter((c) => c !== conn);
            this.players.delete(conn.peer);
            this.updatePlayersCountUI();
        });
    }

    async joinRoom(code) {
        const trimmed = (code || '').trim().toUpperCase();
        if (!trimmed) {
            this.setRoomStatus('Введите код комнаты!');
            return;
        }
        this.setRoomStatus('Подключение...');
        try {
            await this.ensurePeerJsLoaded();
        } catch (_) {
            this.setRoomStatus('Не удалось загрузить сетевой модуль. Проверьте интернет.');
            return;
        }

        this.resetNetwork();
        this.isHost = false;

        this.createPeerWithRetry(
            null,
            (id) => {
                this.myId = id;
                const conn = this.peer.connect(trimmed, { reliable: true });
                this.hostConn = conn;

                conn.on('open', () => {
                    this.setRoomStatus('Подключено к комнате ' + trimmed + '!');
                    conn.send({
                        type: 'hello',
                        name: this.game.playerName || 'Гость',
                        agentId: this.game.activeAgent
                    });
                    this.startSimForClient();
                });
                conn.on('data', (data) => this.onClientReceiveData(data));
                conn.on('close', () => {
                    this.setRoomStatus('Соединение с хостом разорвано.');
                    this.hostConn = null;
                });
                conn.on('error', () => {
                    this.setRoomStatus('Не удалось подключиться. Проверьте код комнаты.');
                });
            },
            (err) => {
                this.setRoomStatus('Ошибка сети: ' + this.describePeerError(err));
            }
        );
    }

    // ===== ХОСТ: приём данных от клиента =====
    onHostReceiveData(conn, data) {
        if (!data || !data.type) return;

        if (data.type === 'hello') {
            this.players.set(conn.peer, {
                name: data.name || 'Гость',
                agentId: data.agentId || 'spy',
                x: 0, z: 0, ry: 0,
                hp: 5, maxHp: 5,
                attackPulse: 0
            });
            this.game.modes.onRemotePlayerJoined(conn.peer);
        } else if (data.type === 'input') {
            const p = this.players.get(conn.peer);
            if (p) {
                p.inputMx = data.mx;
                p.inputMy = data.my;
                p.camTheta = data.camTheta;
                if (data.attack) {
                    this.game.modes.performAttackFor(conn.peer);
                }
            }
        }
    }

    // ===== ХОСТ: рассылка состояния мира всем клиентам =====
    broadcastState(state) {
        const payload = { type: 'state', state };
        this.connections.forEach((c) => {
            if (c.open) { try { c.send(payload); } catch (_) {} }
        });
    }

    // ===== КЛИЕНТ: отправка своего ввода хосту =====
    sendInputToHost(mx, my, camTheta, attack) {
        if (!this.hostConn || !this.hostConn.open) return;
        try {
            this.hostConn.send({ type: 'input', mx, my, camTheta, attack: !!attack });
        } catch (_) {}
    }

    // ===== КЛИЕНТ: приём состояния мира =====
    onClientReceiveData(data) {
        if (!data || data.type !== 'state') return;
        this.game.modes.applyRemoteState(data.state);
    }

    startSimForClient() {
        this.game.modes.startSimClientMode();
    }

    // ===== UI helpers =====
    setRoomStatus(text) {
        const el = document.getElementById('sim-room-status');
        if (el) el.textContent = text;
    }

    showRoomCode(code) {
        const box = document.getElementById('sim-room-code-box');
        const codeEl = document.getElementById('sim-room-code-text');
        if (box) box.style.display = 'flex';
        if (codeEl) codeEl.textContent = code;
    }

    updatePlayersCountUI() {
        const el = document.getElementById('sim-players-count');
        if (el) el.textContent = 'Игроков: ' + (this.connections.length + 1) + '/3';
    }

    bindEvents() {
        window.openSimMenu = () => {
            this.game.menu.playClick();
            this.game.menu.showScreen('sim-menu');
            this.setRoomStatus('');
            const box = document.getElementById('sim-room-code-box');
            if (box) box.style.display = 'none';
        };

        window.simCreateRoom = () => {
            this.game.menu.playClick();
            this.createRoom();
        };

        window.simJoinRoom = () => {
            this.game.menu.playClick();
            const input = document.getElementById('simJoinCodeInput');
            this.joinRoom(input ? input.value : '');
        };

        window.simStartHostGame = () => {
            if (!this.isHost || !this.peer) return;
            this.game.menu.playClick();
            this.game.modes.startSimHostMode();
        };

        window.simLeaveRoom = () => {
            this.game.menu.playClick();
            this.resetNetwork();
            this.game.modes.leaveSimMode();
            this.game.menu.showScreen('mode-menu');
        };
    }
}