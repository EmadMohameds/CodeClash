const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Session middleware
app.use(session({
    secret: 'code_arena_secret_key_2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// Email transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'your_email@gmail.com',
        pass: 'your_app_password'
    }
});

// Users database
const usersFile = path.join(__dirname, 'users.json');
let users = {};

if(fs.existsSync(usersFile)) {
    users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
}

function saveUsers() {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

// Stats file
const statsFile = path.join(__dirname, 'stats.json');
let globalStats = {};

if(fs.existsSync(statsFile)) {
    globalStats = JSON.parse(fs.readFileSync(statsFile, 'utf8'));
}

function saveStats() {
    fs.writeFileSync(statsFile, JSON.stringify(globalStats, null, 2));
}

function updateStats(playerName, won) {
    if(!globalStats[playerName]) {
        globalStats[playerName] = { wins: 0, losses: 0, totalGames: 0, points: 0, totalPoints: 0, rank: 'Bronze 🥉' };
    }
    if(won) {
        globalStats[playerName].wins++;
        globalStats[playerName].points = (globalStats[playerName].points || 0) + 3;
        globalStats[playerName].totalPoints = (globalStats[playerName].totalPoints || 0) + 3;
    } else {
        globalStats[playerName].losses++;
        globalStats[playerName].points = (globalStats[playerName].points || 0) + 1;
        globalStats[playerName].totalPoints = (globalStats[playerName].totalPoints || 0) + 1;
    }
    globalStats[playerName].totalGames++;
    
    const totalPoints = globalStats[playerName].totalPoints || 0;
    if(totalPoints >= 500) globalStats[playerName].rank = 'Diamond 💎';
    else if(totalPoints >= 200) globalStats[playerName].rank = 'Platinum 🏆';
    else if(totalPoints >= 100) globalStats[playerName].rank = 'Gold 🥇';
    else if(totalPoints >= 50) globalStats[playerName].rank = 'Silver 🥈';
    else globalStats[playerName].rank = 'Bronze 🥉';
    
    saveStats();
}

function getLeaderboard() {
    const list = Object.keys(globalStats).map(name => ({
        name: name,
        wins: globalStats[name].wins,
        losses: globalStats[name].losses,
        points: globalStats[name].points || 0,
        totalPoints: globalStats[name].totalPoints || 0,
        rank: globalStats[name].rank || 'Bronze 🥉',
        winRate: globalStats[name].totalGames > 0 ? 
            Math.round((globalStats[name].wins / globalStats[name].totalGames) * 100) : 0
    }));
    list.sort((a, b) => b.wins - a.wins);
    return list.slice(0, 50);
}

// API Routes
app.post('/api/signup', async (req, res) => {
    const { name, email, password } = req.body;
    
    if(!name || !email || !password) {
        return res.json({ success: false, error: 'All fields required' });
    }
    if(password.length < 6) {
        return res.json({ success: false, error: 'Password must be at least 6 characters' });
    }
    
    const existingUser = Object.values(users).find(u => u.email === email);
    if(existingUser) {
        return res.json({ success: false, error: 'Email already registered' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = crypto.randomBytes(16).toString('hex');
    
    users[userId] = {
        id: userId,
        name: name,
        email: email,
        password: hashedPassword,
        createdAt: Date.now()
    };
    saveUsers();
    
    req.session.userId = userId;
    res.json({ success: true, user: { id: userId, name: name, email: email } });
});

app.post('/api/signin', async (req, res) => {
    const { email, password } = req.body;
    
    if(!email || !password) {
        return res.json({ success: false, error: 'All fields required' });
    }
    
    const user = Object.values(users).find(u => u.email === email);
    if(!user) {
        return res.json({ success: false, error: 'Invalid email or password' });
    }
    
    const validPassword = await bcrypt.compare(password, user.password);
    if(!validPassword) {
        return res.json({ success: false, error: 'Invalid email or password' });
    }
    
    req.session.userId = user.id;
    res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
});

app.get('/api/me', (req, res) => {
    if(req.session.userId && users[req.session.userId]) {
        const user = users[req.session.userId];
        res.json({ user: { id: user.id, name: user.name, email: user.email } });
    } else {
        res.json({ user: null });
    }
});

app.get('/api/user-points', (req, res) => {
    if(!req.session.userId) return res.json({ points: 0, totalPoints: 0, rank: 'Bronze 🥉', wins: 0, losses: 0 });
    const user = users[req.session.userId];
    if(user && globalStats[user.name]) {
        res.json({ 
            points: globalStats[user.name].points || 0,
            totalPoints: globalStats[user.name].totalPoints || 0,
            rank: globalStats[user.name].rank || 'Bronze 🥉',
            wins: globalStats[user.name].wins || 0,
            losses: globalStats[user.name].losses || 0
        });
    } else {
        res.json({ points: 0, totalPoints: 0, rank: 'Bronze 🥉', wins: 0, losses: 0 });
    }
});

app.post('/api/spend-points', (req, res) => {
    if(!req.session.userId) return res.json({ success: false, error: 'Not logged in' });
    const { action, cost } = req.body;
    const user = users[req.session.userId];
    
    if(!user || !globalStats[user.name]) {
        return res.json({ success: false, error: 'User not found' });
    }
    
    const currentPoints = globalStats[user.name].points || 0;
    if(currentPoints < cost) {
        return res.json({ success: false, error: 'Not enough points' });
    }
    
    globalStats[user.name].points = currentPoints - cost;
    saveStats();
    
    res.json({ success: true, newPoints: globalStats[user.name].points });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.delete('/api/delete-account', (req, res) => {
    if(!req.session.userId || !users[req.session.userId]) {
        return res.json({ success: false, error: 'Not logged in' });
    }
    
    const userId = req.session.userId;
    const userName = users[userId].name;
    
    delete users[userId];
    saveUsers();
    
    if(globalStats[userName]) {
        delete globalStats[userName];
        saveStats();
    }
    
    req.session.destroy();
    res.json({ success: true });
});

app.post('/api/forgot-password', async (req, res) => {
    const { email } = req.body;
    const user = Object.values(users).find(u => u.email === email);
    
    if(!user) {
        return res.json({ success: false, error: 'Email not found' });
    }
    
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetToken = resetToken;
    user.resetTokenExpiry = Date.now() + 3600000;
    saveUsers();
    
    try {
        await transporter.sendMail({
            from: 'Code Arena <noreply@codearena.com>',
            to: email,
            subject: 'Password Reset - Code Arena',
            html: `<h2>Password Reset</h2><p>Click <a href="http://localhost:3000/reset-password.html?token=${resetToken}">here</a> to reset your password. This link expires in 1 hour.</p>`
        });
        res.json({ success: true });
    } catch(e) {
        console.log('Email error:', e);
        res.json({ success: true });
    }
});

app.get('/api/leaderboard', (req, res) => {
    res.json(getLeaderboard());
});

app.get('/api/active-matches', (req, res) => {
    const matches = [];
    for(let [roomId, room] of activeRooms) {
        if(room && room.players && room.players.length === 2 && room.roundActive) {
            const player1Name = io.sockets.sockets.get(room.players[0])?.data?.playerName || 'Player1';
            const player2Name = io.sockets.sockets.get(room.players[1])?.data?.playerName || 'Player2';
            matches.push({
                roomId: roomId,
                player1: player1Name,
                player2: player2Name,
                round: room.currentRound,
                language: room.language,
                difficulty: room.difficulty
            });
        }
    }
    res.json(matches);
});

app.get('/api/online-players', (req, res) => {
    const onlineCount = io.engine.clientsCount;
    res.json({ count: onlineCount });
});

// Challenges
const challenges = {
    javascript: {
        easy: [
            { 
                text: "Write a function sumEven(n) that returns sum of even numbers from 1 to n", 
                testFunction: (code) => {
                    try {
                        const wrapped = `${code}\nif(typeof sumEven !== 'function') throw new Error('sumEven not defined');\nsumEven(10) === 30 && sumEven(5) === 6;`;
                        return eval(wrapped);
                    } catch(e) { return false; }
                },
                solution: "function sumEven(n) {\n    let sum = 0;\n    for(let i = 2; i <= n; i += 2) {\n        sum += i;\n    }\n    return sum;\n}"
            },
            { 
                text: "Write a function isPrime(n) that returns true if number is prime", 
                testFunction: (code) => {
                    try {
                        const wrapped = `${code}\nif(typeof isPrime !== 'function') throw new Error('isPrime not defined');\nisPrime(7) === true && isPrime(10) === false && isPrime(2) === true;`;
                        return eval(wrapped);
                    } catch(e) { return false; }
                },
                solution: "function isPrime(n) {\n    if(n < 2) return false;\n    for(let i = 2; i <= Math.sqrt(n); i++) {\n        if(n % i === 0) return false;\n    }\n    return true;\n}"
            }
        ],
        medium: [
            {
                text: "Write a function fibonacci(n) that returns array of first n Fibonacci numbers",
                testFunction: (code) => {
                    try {
                        const wrapped = `${code}\nif(typeof fibonacci !== 'function') throw new Error('fibonacci not defined');\nJSON.stringify(fibonacci(5)) === JSON.stringify([0,1,1,2,3]);`;
                        return eval(wrapped);
                    } catch(e) { return false; }
                },
                solution: "function fibonacci(n) {\n    if(n <= 0) return [];\n    if(n === 1) return [0];\n    let arr = [0, 1];\n    for(let i = 2; i < n; i++) {\n        arr.push(arr[i-1] + arr[i-2]);\n    }\n    return arr;\n}"
            }
        ],
        hard: [
            {
                text: "Write a function mergeSort(arr) that returns sorted array using merge sort",
                testFunction: (code) => {
                    try {
                        const wrapped = `${code}\nif(typeof mergeSort !== 'function') throw new Error('mergeSort not defined');\nJSON.stringify(mergeSort([3,1,4,1,5,9,2,6])) === JSON.stringify([1,1,2,3,4,5,6,9]);`;
                        return eval(wrapped);
                    } catch(e) { return false; }
                },
                solution: "function mergeSort(arr) {\n    if(arr.length <= 1) return arr;\n    const mid = Math.floor(arr.length / 2);\n    const left = mergeSort(arr.slice(0, mid));\n    const right = mergeSort(arr.slice(mid));\n    return merge(left, right);\n}\n\nfunction merge(left, right) {\n    let result = [];\n    while(left.length && right.length) {\n        if(left[0] <= right[0]) result.push(left.shift());\n        else result.push(right.shift());\n    }\n    return [...result, ...left, ...right];\n}"
            }
        ]
    },
    html: {
        easy: [
            {
                text: "Create a blue button that says 'Click Me'",
                testFunction: (code) => code.includes('<button') && code.includes('Click Me') && (code.includes('blue') || code.includes('color:blue')),
                solution: "<button style='color: blue;'>Click Me</button>"
            }
        ],
        medium: [
            {
                text: "Create a responsive card with image, title, and description",
                testFunction: (code) => code.includes('<div') && code.includes('class') && code.includes('img') && code.includes('h3'),
                solution: "<div class='card'>\n    <img src='https://via.placeholder.com/150' alt='image'>\n    <h3>Card Title</h3>\n    <p>Card description here</p>\n</div>"
            }
        ],
        hard: [
            {
                text: "Create a fully functional login form with email and password",
                testFunction: (code) => code.includes('<form') && code.includes('email') && code.includes('password') && code.includes('button'),
                solution: "<form>\n    <input type='email' placeholder='Email' required>\n    <input type='password' placeholder='Password' required>\n    <button type='submit'>Login</button>\n</form>"
            }
        ]
    },
    css: {
        easy: [
            {
                text: "Write CSS to make all paragraphs blue",
                testFunction: (code) => {
                    let openBraces = (code.match(/\{/g) || []).length;
                    let closeBraces = (code.match(/\}/g) || []).length;
                    return code.includes('color: blue') && code.includes('p') && openBraces === closeBraces;
                },
                solution: "p {\n    color: blue;\n}"
            }
        ],
        medium: [
            {
                text: "Create a CSS grid layout with 3 columns",
                testFunction: (code) => {
                    let openBraces = (code.match(/\{/g) || []).length;
                    let closeBraces = (code.match(/\}/g) || []).length;
                    return code.includes('display: grid') && code.includes('grid-template-columns') && openBraces === closeBraces;
                },
                solution: ".container {\n    display: grid;\n    grid-template-columns: repeat(3, 1fr);\n    gap: 20px;\n}"
            }
        ],
        hard: [
            {
                text: "Create a CSS animation that makes a div bounce",
                testFunction: (code) => {
                    let openBraces = (code.match(/\{/g) || []).length;
                    let closeBraces = (code.match(/\}/g) || []).length;
                    return code.includes('@keyframes') && code.includes('bounce') && openBraces === closeBraces;
                },
                solution: "@keyframes bounce {\n    0%, 100% { transform: translateY(0); }\n    50% { transform: translateY(-20px); }\n}\n\n.box {\n    animation: bounce 0.5s infinite;\n}"
            }
        ]
    }
};

let waitingPlayer = null;
let activeRooms = new Map();

// Tournament system
let tournaments = [];
let tournamentIdCounter = 1;

// Private rooms
let privateRooms = new Map();

// Friends system
const friendsFile = path.join(__dirname, 'friends.json');
let friends = {};

if(fs.existsSync(friendsFile)) {
    friends = JSON.parse(fs.readFileSync(friendsFile, 'utf8'));
}

function saveFriends() {
    fs.writeFileSync(friendsFile, JSON.stringify(friends, null, 2));
}

// Replay system
const replaysFile = path.join(__dirname, 'replays.json');
let replays = [];

if(fs.existsSync(replaysFile)) {
    replays = JSON.parse(fs.readFileSync(replaysFile, 'utf8'));
}

function saveReplay(matchData) {
    replays.push({
        id: crypto.randomBytes(8).toString('hex'),
        ...matchData,
        createdAt: Date.now()
    });
    if(replays.length > 50) replays.shift();
    fs.writeFileSync(replaysFile, JSON.stringify(replays, null, 2));
}

// ============== SOCKET.IO ==============
io.on('connection', (socket) => {
    console.log('Connected:', socket.id);
    
    io.emit('onlineCount', io.engine.clientsCount);
    
    // Spectate mode
    socket.on('spectate', (roomId) => {
        const room = activeRooms.get(roomId);
        if(room && room.roundActive) {
            socket.join(roomId);
            socket.data.spectating = true;
            
            const player1Socket = io.sockets.sockets.get(room.players[0]);
            const player2Socket = io.sockets.sockets.get(room.players[1]);
            
            socket.emit('spectateData', {
                roomId: roomId,
                player1: player1Socket?.data?.playerName || 'Player 1',
                player2: player2Socket?.data?.playerName || 'Player 2',
                challenge: room.challenge,
                language: room.language,
                difficulty: room.difficulty,
                scores: room.scores,
                currentRound: room.currentRound,
                timer: room.timer || 180
            });
            
            if(player1Socket) {
                socket.emit('spectateCodeUpdate', { player: 'player1', code: player1Socket.data.testedCode || '// No code yet' });
            }
            if(player2Socket) {
                socket.emit('spectateCodeUpdate', { player: 'player2', code: player2Socket.data.testedCode || '// No code yet' });
            }
            
            console.log(`Spectator joined room: ${roomId}`);
        } else {
            socket.emit('spectateError', { error: 'Room not found or match ended' });
        }
    });
    
    socket.on('joinArena', (data) => {
        socket.data.playerName = data?.playerName || `Fighter_${socket.id.slice(0,4)}`;
        socket.data.language = data?.language || 'javascript';
        socket.data.difficulty = data?.difficulty || 'easy';
        socket.data.userId = data?.userId;
        socket.data.score = 0;
        socket.data.hasTested = false;
        socket.data.submitted = false;
        
        if(waitingPlayer === null) {
            waitingPlayer = socket.id;
            socket.emit('waiting', { message: 'Looking for opponent...' });
        } else if(waitingPlayer !== socket.id) {
            const roomId = `${waitingPlayer}_${socket.id}`;
            const player1 = waitingPlayer;
            const player2 = socket.id;
            
            socket.join(roomId);
            const player1Socket = io.sockets.sockets.get(player1);
            if(player1Socket) {
                player1Socket.join(roomId);
                
                const langChallenges = challenges[socket.data.language]?.[socket.data.difficulty] || challenges.javascript.easy;
                const randomChallenge = langChallenges[Math.floor(Math.random() * langChallenges.length)];
                
                const roomData = {
                    players: [player1, player2],
                    scores: { [player1]: 0, [player2]: 0 },
                    challenge: randomChallenge,
                    currentRound: 1,
                    language: socket.data.language,
                    difficulty: socket.data.difficulty,
                    submissions: new Map(),
                    tested: new Map(),
                    roundActive: true,
                    roundWinnerDeclared: false,
                    chatMessages: [],
                    rematchRequested: new Map(),
                    skipRequested: new Map(),
                    timer: 180
                };
                activeRooms.set(roomId, roomData);
                
                player1Socket.data.hasTested = false;
                player1Socket.data.submitted = false;
                socket.data.hasTested = false;
                socket.data.submitted = false;
                
                io.to(roomId).emit('gameStart', {
                    roomId: roomId,
                    challenge: { text: randomChallenge.text },
                    opponentName: socket.data.playerName,
                    yourName: player1Socket.data.playerName,
                    language: socket.data.language,
                    difficulty: socket.data.difficulty
                });
                
                waitingPlayer = null;
                console.log('Match created:', roomId);
            } else {
                waitingPlayer = null;
                socket.emit('waiting', { message: 'Looking for opponent...' });
            }
        }
    });
    
    socket.on('testCode', ({ code, roomId, language, challengeText, difficulty }, callback) => {
        try {
            const langChallenges = challenges[language]?.[difficulty] || challenges.javascript.easy;
            const challenge = langChallenges.find(c => c.text === challengeText);
            
            if(!challenge) {
                callback({ isCorrect: false, error: "Challenge not found", syntaxError: null });
                return;
            }
            
            const isCorrect = challenge.testFunction(code);
            
            const room = activeRooms.get(roomId);
            if(room) {
                room.tested.set(socket.id, { isCorrect, code });
                socket.data.hasTested = true;
                socket.data.testedCode = code;
            }
            
            if(isCorrect) {
                callback({ isCorrect: true, error: null, syntaxError: null });
            } else {
                callback({ isCorrect: false, error: "Code is incorrect. Check your logic.", syntaxError: null });
            }
        } catch(e) {
            callback({ isCorrect: false, error: e.message, syntaxError: e.message.includes('SyntaxError') ? e.message : null });
        }
    });
    
    socket.on('submitSolution', ({ code, roomId }) => {
        const room = activeRooms.get(roomId);
        if(!room || !room.roundActive) return;
        
        if(!socket.data.hasTested) {
            socket.emit('mustTestFirst');
            return;
        }
        
        if(socket.data.submitted) return;
        if(room.roundWinnerDeclared) return;
        
        const finalCode = socket.data.testedCode || code;
        
        room.submissions.set(socket.id, { code: finalCode, isCorrect: true });
        socket.data.submitted = true;
        socket.to(roomId).emit('opponentSubmitted');
        
        if(room.submissions.size === 1) {
            const winner = socket.id;
            const loser = room.players.find(p => p !== socket.id);
            
            room.roundWinnerDeclared = true;
            room.roundActive = false;
            
            room.scores[winner]++;
            
            if(room.scores[winner] >= 3) {
                const winnerSocket = io.sockets.sockets.get(winner);
                const loserSocket = io.sockets.sockets.get(loser);
                if(winnerSocket) updateStats(winnerSocket.data.playerName, true);
                if(loserSocket) updateStats(loserSocket.data.playerName, false);
                io.to(roomId).emit('matchWinner', { winner: winner, scores: room.scores });
                activeRooms.delete(roomId);
            } else {
                io.to(roomId).emit('roundResult', {
                    winner: winner,
                    instantWin: true,
                    scores: room.scores,
                    correctSolution: null
                });
            }
        } else if(room.submissions.size === 2 && !room.roundWinnerDeclared) {
            evaluateRound(roomId);
        }
    });
    
    socket.on('chatMessage', ({ roomId, message }) => {
        const room = activeRooms.get(roomId);
        if(room) {
            const chatData = {
                playerName: socket.data.playerName,
                message: message,
                timestamp: Date.now(),
                emoji: !!message.match(/[\u{1F600}-\u{1F6FF}]/u)
            };
            room.chatMessages.push(chatData);
            if(room.chatMessages.length > 50) room.chatMessages.shift();
            io.to(roomId).emit('chatMessage', chatData);
        }
    });
    
    socket.on('codeUpdate', ({code, roomId}) => {
        socket.to(roomId).emit('opponentCode', code);
        const room = activeRooms.get(roomId);
        if(room) {
            const playerIndex = room.players.indexOf(socket.id);
            const player = playerIndex === 0 ? 'player1' : 'player2';
            socket.to(roomId).emit('spectateCodeUpdate', { player: player, code: code });
        }
    });
    
    socket.on('typing', ({ roomId, isTyping }) => {
        socket.to(roomId).emit('opponentTyping', { isTyping, playerName: socket.data.playerName });
    });
    
    socket.on('requestRematch', (roomId) => {
        const room = activeRooms.get(roomId);
        if(!room) return;
        
        room.rematchRequested.set(socket.id, true);
        io.to(roomId).emit('rematchRequested', { playerName: socket.data.playerName });
        
        if(room.rematchRequested.size === 2) {
            io.to(roomId).emit('rematchAccepted');
            room.scores = { [room.players[0]]: 0, [room.players[1]]: 0 };
            room.currentRound = 1;
            room.submissions.clear();
            room.roundActive = true;
            room.roundWinnerDeclared = false;
            room.rematchRequested.clear();
            
            const langChallenges = challenges[room.language]?.[room.difficulty] || challenges.javascript.easy;
            const newChallenge = langChallenges[Math.floor(Math.random() * langChallenges.length)];
            room.challenge = newChallenge;
            
            io.to(roomId).emit('rematchStart', { challenge: { text: newChallenge.text } });
        }
    });
    
    socket.on('requestSkip', (roomId) => {
        const room = activeRooms.get(roomId);
        if(!room || !room.roundActive) return;
        
        room.skipRequested.set(socket.id, true);
        io.to(roomId).emit('skipRequested', { playerName: socket.data.playerName });
        
        if(room.skipRequested.size === 2) {
            room.skipRequested.clear();
            const langChallenges = challenges[room.language]?.[room.difficulty] || challenges.javascript.easy;
            const newChallenge = langChallenges[Math.floor(Math.random() * langChallenges.length)];
            room.challenge = newChallenge;
            room.submissions.clear();
            room.roundActive = true;
            room.roundWinnerDeclared = false;
            
            io.to(roomId).emit('roundSkipped', { challenge: { text: newChallenge.text } });
        }
    });
    
    socket.on('nextRound', (roomId) => {
        const room = activeRooms.get(roomId);
        if(!room) return;
        
        room.skipRequested.clear();
        
        const langChallenges = challenges[room.language]?.[room.difficulty] || challenges.javascript.easy;
        const newChallenge = langChallenges[Math.floor(Math.random() * langChallenges.length)];
        room.challenge = newChallenge;
        room.submissions.clear();
        room.tested.clear();
        room.roundActive = true;
        room.roundWinnerDeclared = false;
        room.currentRound++;
        
        for(let playerId of room.players) {
            const playerSocket = io.sockets.sockets.get(playerId);
            if(playerSocket) {
                playerSocket.data.hasTested = false;
                playerSocket.data.submitted = false;
                playerSocket.data.testedCode = null;
            }
        }
        
        io.to(roomId).emit('newRound', {
            challenge: { text: newChallenge.text },
            round: room.currentRound,
            scores: room.scores
        });
    });
    
    socket.on('resetGame', (roomId) => {
        const room = activeRooms.get(roomId);
        if(room) activeRooms.delete(roomId);
        socket.emit('forceLobby');
    });
    
    socket.on('forceExit', (roomId) => {
        const room = activeRooms.get(roomId);
        if(room) {
            const otherPlayer = room.players.find(p => p !== socket.id);
            if(otherPlayer) {
                const otherSocket = io.sockets.sockets.get(otherPlayer);
                if(otherSocket) {
                    otherSocket.emit('forceExitFromOpponent');
                }
            }
            activeRooms.delete(roomId);
        }
        socket.emit('forceLobby');
    });
    
    socket.on('disconnect', () => {
        console.log('Disconnected:', socket.id);
        io.emit('onlineCount', io.engine.clientsCount);
        if(waitingPlayer === socket.id) waitingPlayer = null;
        for(let [roomId, room] of activeRooms) {
            if(room && room.players && room.players.includes(socket.id)) {
                io.to(roomId).emit('opponentDisconnected');
                activeRooms.delete(roomId);
            }
        }
    });
    
    // Tournament join
    socket.on('joinTournamentMatch', ({ tournamentId, matchId }) => {
        const tournament = tournaments.find(t => t.id === tournamentId);
        if(!tournament) return;
        
        const match = tournament.matches.find(m => m.id === matchId);
        if(!match) return;
        
        const roomId = `tournament_${tournamentId}_${matchId}`;
        socket.join(roomId);
    });
    
    // Private rooms
    socket.on('createPrivateRoom', (data, callback) => {
        const roomId = crypto.randomBytes(8).toString('hex');
        privateRooms.set(roomId, {
            owner: socket.id,
            ownerName: socket.data.playerName,
            players: [socket.id],
            language: data.language || 'javascript',
            difficulty: data.difficulty || 'easy',
            createdAt: Date.now()
        });
        socket.join(`private_${roomId}`);
        callback({ success: true, roomId: roomId, shareLink: `http://localhost:3000/?join=${roomId}` });
    });
    
    socket.on('joinPrivateRoom', (roomId, callback) => {
        const room = privateRooms.get(roomId);
        if(!room) {
            callback({ success: false, error: 'Room not found' });
            return;
        }
        if(room.players.length >= 2) {
            callback({ success: false, error: 'Room is full' });
            return;
        }
        
        room.players.push(socket.id);
        socket.join(`private_${roomId}`);
        
        if(room.players.length === 2) {
            const roomIdFull = `private_${roomId}`;
            const player1 = room.players[0];
            const player2 = room.players[1];
            const player1Socket = io.sockets.sockets.get(player1);
            
            const langChallenges = challenges[room.language]?.[room.difficulty] || challenges.javascript.easy;
            const randomChallenge = langChallenges[Math.floor(Math.random() * langChallenges.length)];
            
            const roomData = {
                players: [player1, player2],
                scores: { [player1]: 0, [player2]: 0 },
                challenge: randomChallenge,
                currentRound: 1,
                language: room.language,
                difficulty: room.difficulty,
                submissions: new Map(),
                roundActive: true,
                roundWinnerDeclared: false
            };
            activeRooms.set(roomIdFull, roomData);
            
            io.to(roomIdFull).emit('gameStart', {
                roomId: roomIdFull,
                challenge: { text: randomChallenge.text },
                opponentName: socket.data.playerName,
                yourName: player1Socket?.data?.playerName,
                language: room.language,
                difficulty: room.difficulty
            });
            
            privateRooms.delete(roomId);
        }
        
        callback({ success: true });
    });
    
    // Record replay action
    socket.on('recordAction', ({ roomId, action, data }) => {
        const room = activeRooms.get(roomId);
        if(room) {
            if(!room.replay) room.replay = { actions: [], startTime: Date.now() };
            room.replay.actions.push({ action, data, timestamp: Date.now() - room.replay.startTime });
        }
    });
});

function evaluateRound(roomId) {
    const room = activeRooms.get(roomId);
    if(!room || room.roundWinnerDeclared) return;
    
    room.roundActive = false;
    const [player1, player2] = room.players;
    const sub1 = room.submissions.get(player1);
    const sub2 = room.submissions.get(player2);
    
    const result1 = sub1?.isCorrect || false;
    const result2 = sub2?.isCorrect || false;
    
    let winner = null;
    if(result1 && !result2) winner = player1;
    else if(!result1 && result2) winner = player2;
    else if(result1 && result2) winner = 'tie';
    else winner = 'both_wrong';
    
    if(winner !== 'tie' && winner !== 'both_wrong') {
        room.scores[winner]++;
        
        if(room.scores[winner] >= 3) {
            const winnerSocket = io.sockets.sockets.get(winner);
            const loserSocket = io.sockets.sockets.get(room.players.find(p => p !== winner));
            if(winnerSocket) updateStats(winnerSocket.data.playerName, true);
            if(loserSocket) updateStats(loserSocket.data.playerName, false);
            io.to(roomId).emit('matchWinner', { winner: winner, scores: room.scores });
            activeRooms.delete(roomId);
        } else {
            io.to(roomId).emit('roundResult', {
                winner: winner,
                instantWin: false,
                scores: room.scores,
                correctSolution: null
            });
        }
    } else {
        io.to(roomId).emit('roundResult', {
            winner: winner,
            instantWin: false,
            scores: room.scores,
            correctSolution: winner === 'both_wrong' ? room.challenge.solution : null
        });
    }
}

// Tournament API routes
app.get('/api/tournaments', (req, res) => {
    res.json(tournaments.filter(t => t.status === 'waiting'));
});

app.post('/api/tournaments/join', (req, res) => {
    if(!req.session.userId) return res.json({ success: false, error: 'Not logged in' });
    const { tournamentId } = req.body;
    const tournament = tournaments.find(t => t.id === tournamentId);
    const user = users[req.session.userId];
    
    if(!tournament) return res.json({ success: false, error: 'Tournament not found' });
    if(tournament.players.length >= tournament.maxPlayers) return res.json({ success: false, error: 'Tournament full' });
    if(tournament.players.includes(user.name)) return res.json({ success: false, error: 'Already joined' });
    
    tournament.players.push(user.name);
    
    if(tournament.players.length === tournament.maxPlayers) {
        tournament.status = 'in_progress';
        for(let i = 0; i < tournament.players.length; i += 2) {
            tournament.matches.push({
                id: `${tournament.id}_${i}`,
                player1: tournament.players[i],
                player2: tournament.players[i+1],
                winner: null,
                round: 1
            });
        }
    }
    
    res.json({ success: true, tournament });
});

// Friends API routes
app.post('/api/friends/add', (req, res) => {
    if(!req.session.userId) return res.json({ success: false, error: 'Not logged in' });
    const { friendName } = req.body;
    const user = users[req.session.userId];
    
    if(!friends[user.name]) friends[user.name] = [];
    if(friends[user.name].includes(friendName)) {
        return res.json({ success: false, error: 'Already friends' });
    }
    
    friends[user.name].push(friendName);
    saveFriends();
    res.json({ success: true });
});

app.get('/api/friends', (req, res) => {
    if(!req.session.userId) return res.json([]);
    const user = users[req.session.userId];
    res.json(friends[user.name] || []);
});

// Replay API routes
app.get('/api/replays', (req, res) => {
    res.json(replays);
});

app.get('/api/replay/:id', (req, res) => {
    const replay = replays.find(r => r.id === req.params.id);
    res.json(replay);
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log('🚀 Server running on http://localhost:3000');
});