const socket = io('http://localhost:3000');
let currentRoom = null;
let currentChallenge = null;
let currentLanguage = null;
let currentDifficulty = null;
let currentChallengeText = null;
let hasSubmitted = false;
let hasTested = false;
let timerInterval = null;
let playerScore = 0;
let opponentScore = 0;
let myPlayerId = null;
let nextRoundTimeout = null;
let lastTestResult = false;
let lastTimerSecond = 180;
let solutionModalTimeout = null;
let currentUser = null;
let isTyping = false;
let typingTimeout = null;
let currentMatchWinner = null;
let isSpectating = false;
let exitVictoryBtn = document.getElementById('exitVictoryBtn');
let closeVictoryX = document.getElementById('closeVictoryX');

// Audio elements
const winSound = document.getElementById('winSound');
const loseSound = document.getElementById('loseSound');
const submitSound = document.getElementById('submitSound');
const timerBeep = document.getElementById('timerBeep');
const clickSound = document.getElementById('clickSound');

// DOM Elements
const lobbyPage = document.getElementById('lobbyPage');
const battle = document.getElementById('battle');
const languageSelect = document.getElementById('language');
const difficultySelect = document.getElementById('difficulty');
const joinBtn = document.getElementById('joinBtn');
const exitBtn = document.getElementById('exitBtn');
const rematchBtn = document.getElementById('rematchBtn');
const skipRoundBtn = document.getElementById('skipRoundBtn');
const copyCodeBtn = document.getElementById('copyCodeBtn');
const waitingMsg = document.getElementById('waitingMsg');
const timerElement = document.getElementById('timer');
const challengeElement = document.getElementById('challenge');
const langBadge = document.getElementById('langBadge');
const diffBadge = document.getElementById('diffBadge');
const opponentNameSpan = document.getElementById('opponentName');
const yourNameSpan = document.getElementById('yourName');
const playerCode = document.getElementById('playerCode');
const opponentCodeDiv = document.getElementById('opponentCode');
const opponentStatus = document.getElementById('opponentStatus');
const opponentTyping = document.getElementById('opponentTyping');
const runBtn = document.getElementById('runBtn');
const submitBtn = document.getElementById('submitBtn');
const resultDiv = document.getElementById('result');
const testIndicator = document.getElementById('testIndicator');
const welcomeUser = document.getElementById('welcomeUser');

// Points display
const pointsValue = document.getElementById('pointsValue');
const rankDisplay = document.getElementById('rankDisplay');
const onlineValue = document.getElementById('onlineValue');

// Navbar elements
const navHomeBtn = document.getElementById('navHomeBtn');
const navLeaderboardBtn = document.getElementById('navLeaderboardBtn');
const navSpectateBtn = document.getElementById('navSpectateBtn');
const homePage = document.getElementById('homePage');
const leaderboardPage = document.getElementById('leaderboardPage');
const spectatePage = document.getElementById('spectatePage');
const themeToggleNav = document.getElementById('themeToggleNav');
const authBtn = document.getElementById('authBtn');

// Landing page buttons
const landingSignupBtn = document.getElementById('landingSignupBtn');
const landingSpectateBtn = document.getElementById('landingSpectateBtn');
const ctaSignupBtn = document.getElementById('ctaSignupBtn');

// Shop elements
const shopBtn = document.getElementById('shopBtn');
const shopModal = document.getElementById('shopModal');
const closeShopModalBtn = document.getElementById('closeShopModalBtn');
const shopPoints = document.getElementById('shopPoints');

// Stats elements
const statsBtn = document.getElementById('statsBtn');
const statsModal = document.getElementById('statsModal');
const closeStatsModalBtn = document.getElementById('closeStatsModalBtn');
const statWins = document.getElementById('statWins');
const statLosses = document.getElementById('statLosses');
const statPoints = document.getElementById('statPoints');
const statWinRate = document.getElementById('statWinRate');
const statRank = document.getElementById('statRank');
const statTotalPoints = document.getElementById('statTotalPoints');

// Auth elements
const authModal = document.getElementById('authModal');
const signupTab = document.getElementById('signupTab');
const signinTab = document.getElementById('signinTab');
const signupForm = document.getElementById('signupForm');
const signinForm = document.getElementById('signinForm');
const signupBtn = document.getElementById('signupBtn');
const signinBtn = document.getElementById('signinBtn');
const signupName = document.getElementById('signupName');
const signupEmail = document.getElementById('signupEmail');
const signupPassword = document.getElementById('signupPassword');
const signupConfirmPassword = document.getElementById('signupConfirmPassword');
const signinEmail = document.getElementById('signinEmail');
const signinPassword = document.getElementById('signinPassword');
const authError = document.getElementById('authError');
const signinError = document.getElementById('signinError');
const googleSignupBtn = document.getElementById('googleSignupBtn');
const googleSigninBtn = document.getElementById('googleSigninBtn');
const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');

// User dropdown
const userMenu = document.getElementById('userMenu');
const userDropdown = document.getElementById('userDropdown');
const signOutBtn = document.getElementById('signOutBtn');
const deleteAccountBtn = document.getElementById('deleteAccountBtn');

// Chat elements
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const emojiPickerBtn = document.getElementById('emojiPickerBtn');
const emojiPicker = document.getElementById('emojiPicker');

// Score circles
const playerCircles = document.querySelectorAll('#playerCircles .circle');
const opponentCircles = document.querySelectorAll('#opponentCircles .circle');

// Dark mode state
let isDarkMode = true;

// Initialize
document.body.classList.add('dark-mode');
document.body.classList.remove('light-mode');

// ============== CHECK FOR SPECTATE MODE ==============
const urlParams = new URLSearchParams(window.location.search);
const spectateRoomId = urlParams.get('spectate');

if(spectateRoomId) {
    isSpectating = true;
    document.body.classList.add('spectating-mode');
    socket.emit('spectate', spectateRoomId);
}

// ============== HELPER FUNCTIONS ==============
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function playSound(soundElement) {
    if(soundElement) {
        soundElement.currentTime = 0;
        soundElement.play().catch(e => console.log('Sound error:', e));
    }
}

function showAuthModal() {
    if(authModal) authModal.style.display = 'flex';
    resetAuthForms();
}

function showLobbyAfterLogin() {
    homePage.classList.remove('active-page');
    lobbyPage.classList.add('active-page');
    navHomeBtn.classList.add('active');
}

// ============== SPECTATE MODE HANDLERS ==============
socket.on('spectateData', (data) => {
    if(!isSpectating) return;
    
    // Hide normal pages and show spectate view
    homePage.style.display = 'none';
    lobbyPage.style.display = 'none';
    leaderboardPage.style.display = 'none';
    spectatePage.style.display = 'block';
    spectatePage.classList.add('active-page');
    
    const container = document.getElementById('activeMatches');
    if(container) {
        container.innerHTML = `
            <div class="spectate-match">
                <h2>👁️ SPECTATING: ${escapeHtml(data.player1)} vs ${escapeHtml(data.player2)}</h2>
                <div class="spectate-arena">
                    <div class="spectate-player red">
                        <h3>🔥 ${escapeHtml(data.player1)}</h3>
                        <div class="spectate-code" id="spectateCode1">// Waiting for code...</div>
                        <div class="spectate-score" id="spectateScore1">Score: ${data.scores ? data.scores[Object.keys(data.scores)[0]] : 0}</div>
                    </div>
                    <div class="spectate-vs">VS</div>
                    <div class="spectate-player blue">
                        <h3>💙 ${escapeHtml(data.player2)}</h3>
                        <div class="spectate-code" id="spectateCode2">// Waiting for code...</div>
                        <div class="spectate-score" id="spectateScore2">Score: ${data.scores ? data.scores[Object.keys(data.scores)[1]] : 0}</div>
                    </div>
                </div>
                <div class="spectate-info">
                    <span>🎯 Challenge: ${escapeHtml(data.challenge.text)}</span><br>
                    <span>📊 Round ${data.currentRound} • Language: ${data.language} • Difficulty: ${data.difficulty}</span><br>
                    <span>⏱️ Timer: <span id="spectateTimer">03:00</span></span>
                </div>
            </div>
        `;
    }
});

socket.on('spectateCodeUpdate', (data) => {
    if(!isSpectating) return;
    const codeDiv = document.getElementById(data.player === 'player1' ? 'spectateCode1' : 'spectateCode2');
    if(codeDiv) {
        codeDiv.innerHTML = `<pre>${escapeHtml(data.code)}</pre>`;
    }
});

socket.on('spectateTimerUpdate', (seconds) => {
    if(!isSpectating) return;
    const timerSpan = document.getElementById('spectateTimer');
    if(timerSpan) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timerSpan.innerText = `${mins.toString().padStart(2,'0')}:${secs.toString().padStart(2,'0')}`;
    }
});

socket.on('spectateScoreUpdate', (data) => {
    if(!isSpectating) return;
    const score1 = document.getElementById('spectateScore1');
    const score2 = document.getElementById('spectateScore2');
    if(score1) score1.innerText = `Score: ${data.score1}`;
    if(score2) score2.innerText = `Score: ${data.score2}`;
});

socket.on('spectateError', (data) => {
    console.log('Spectate error:', data.error);
    alert('Cannot spectate: ' + data.error);
    window.location.href = '/';
});

// ============== POINTS & STATS ==============
async function loadUserPoints() {
    try {
        const response = await fetch('/api/user-points');
        const data = await response.json();
        if(pointsValue) pointsValue.innerText = data.points || 0;
        if(rankDisplay) rankDisplay.innerText = data.rank || '🥉 Bronze';
        if(shopPoints) shopPoints.innerText = data.points || 0;
    } catch(e) { console.log(e); }
}

async function loadUserStats() {
    try {
        const response = await fetch('/api/user-points');
        const data = await response.json();
        if(statWins) statWins.innerText = data.wins || 0;
        if(statLosses) statLosses.innerText = data.losses || 0;
        if(statPoints) statPoints.innerText = data.points || 0;
        if(statTotalPoints) statTotalPoints.innerText = data.totalPoints || 0;
        if(statRank) statRank.innerText = data.rank || '🥉 Bronze';
        const totalGames = (data.wins || 0) + (data.losses || 0);
        const winRate = totalGames > 0 ? Math.round((data.wins / totalGames) * 100) : 0;
        if(statWinRate) statWinRate.innerText = winRate + '%';
    } catch(e) { console.log(e); }
}

// ============== ONLINE COUNT ==============
socket.on('onlineCount', (count) => {
    if(onlineValue) onlineValue.innerText = count;
});

// ============== TOURNAMENT WINNERS ==============
async function updateTournamentWinners() {
    try {
        const response = await fetch('/api/leaderboard');
        const leaderboard = await response.json();
        const winnersContainer = document.getElementById('tournamentWinners');
        if(!winnersContainer) return;
        
        if(leaderboard.length >= 3) {
            const top3 = leaderboard.slice(0, 3);
            winnersContainer.innerHTML = '';
            const medals = ['gold', 'silver', 'bronze'];
            const medalIcons = ['🥇', '🥈', '🥉'];
            const medalNames = ['1st Place', '2nd Place', '3rd Place'];
            top3.forEach((player, index) => {
                winnersContainer.innerHTML += `
                    <div class="winner-card ${medals[index]}">
                        <div class="winner-rank">${medalIcons[index]} ${medalNames[index]}</div>
                        <div class="winner-name">${escapeHtml(player.name)}</div>
                        <div class="winner-stats">🏆 ${player.wins} Wins • 💰 ${player.winRate}% Win Rate</div>
                    </div>
                `;
            });
        } else if(leaderboard.length > 0) {
            winnersContainer.innerHTML = '';
            leaderboard.forEach((player, index) => {
                const medalLocal = index === 0 ? 'gold' : index === 1 ? 'silver' : 'bronze';
                const medalIcon = index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉';
                winnersContainer.innerHTML += `
                    <div class="winner-card ${medalLocal}">
                        <div class="winner-rank">${medalIcon} ${index === 0 ? '1st Place' : index === 1 ? '2nd Place' : '3rd Place'}</div>
                        <div class="winner-name">${escapeHtml(player.name)}</div>
                        <div class="winner-stats">🏆 ${player.wins} Wins • 💰 ${player.winRate}% Win Rate</div>
                    </div>
                `;
            });
        }
    } catch(e) { console.log(e); }
}

// ============== SHOP SYSTEM ==============
if(shopBtn) {
    shopBtn.onclick = () => {
        shopModal.style.display = 'flex';
        loadUserPoints();
    };
}
if(closeShopModalBtn) closeShopModalBtn.onclick = () => shopModal.style.display = 'none';

document.querySelectorAll('.shop-item').forEach(item => {
    const buyBtn = item.querySelector('.shop-buy-btn');
    const action = item.dataset.action;
    const cost = parseInt(item.dataset.cost);
    
    buyBtn.onclick = async () => {
        const response = await fetch('/api/spend-points', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, cost })
        });
        const data = await response.json();
        if(data.success) {
            alert(`✅ Purchased ${action}! Points remaining: ${data.newPoints}`);
            loadUserPoints();
            if(action === 'copyCode') {
                copyCodeBtn.style.display = 'block';
                copyCodeBtn.disabled = false;
            } else if(action === 'skipRound') {
                skipRoundBtn.style.display = 'block';
                skipRoundBtn.disabled = false;
            } else if(action === 'rematch') {
                rematchBtn.style.display = 'block';
                rematchBtn.disabled = false;
            }
        } else {
            alert('❌ ' + data.error);
        }
    };
});

// ============== LANDING PAGE BUTTONS ==============
if(landingSignupBtn) landingSignupBtn.onclick = () => showAuthModal();
if(landingSpectateBtn) landingSpectateBtn.onclick = () => navSpectateBtn.click();
if(ctaSignupBtn) ctaSignupBtn.onclick = () => showAuthModal();

// ============== THEME TOGGLE ==============
if(themeToggleNav) {
    themeToggleNav.onclick = () => {
        isDarkMode = !isDarkMode;
        if(isDarkMode) {
            document.body.classList.remove('light-mode');
            document.body.classList.add('dark-mode');
            themeToggleNav.innerHTML = '☀️ Light';
        } else {
            document.body.classList.remove('dark-mode');
            document.body.classList.add('light-mode');
            themeToggleNav.innerHTML = '🌙 Dark';
        }
    };
}

// ============== AUTH MODAL ==============
if(authBtn) authBtn.onclick = () => showAuthModal();

function resetAuthForms() {
    if(signupForm) signupForm.classList.add('active');
    if(signinForm) signinForm.classList.remove('active');
    if(signupTab) signupTab.classList.add('active');
    if(signinTab) signinTab.classList.remove('active');
    if(authError) authError.innerHTML = '';
    if(signinError) signinError.innerHTML = '';
    if(signupName) signupName.value = '';
    if(signupEmail) signupEmail.value = '';
    if(signupPassword) signupPassword.value = '';
    if(signupConfirmPassword) signupConfirmPassword.value = '';
    if(signinEmail) signinEmail.value = '';
    if(signinPassword) signinPassword.value = '';
}

if(signupTab) {
    signupTab.onclick = () => {
        signupTab.classList.add('active');
        signinTab.classList.remove('active');
        signupForm.classList.add('active');
        signinForm.classList.remove('active');
        if(authError) authError.innerHTML = '';
        if(signinError) signinError.innerHTML = '';
    };
}

if(signinTab) {
    signinTab.onclick = () => {
        signinTab.classList.add('active');
        signupTab.classList.remove('active');
        signinForm.classList.add('active');
        signupForm.classList.remove('active');
        if(authError) authError.innerHTML = '';
        if(signinError) signinError.innerHTML = '';
    };
}

if(signupBtn) {
    signupBtn.onclick = async () => {
        const name = signupName.value.trim();
        const email = signupEmail.value.trim();
        const password = signupPassword.value;
        const confirm = signupConfirmPassword.value;
        
        if(!name || !email || !password) {
            if(authError) authError.innerHTML = 'Please fill all fields';
            return;
        }
        if(password !== confirm) {
            if(authError) authError.innerHTML = 'Passwords do not match';
            return;
        }
        if(password.length < 6) {
            if(authError) authError.innerHTML = 'Password must be at least 6 characters';
            return;
        }
        
        const response = await fetch('/api/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });
        const data = await response.json();
        
        if(data.success) {
            currentUser = data.user;
            if(authModal) authModal.style.display = 'none';
            if(authBtn) authBtn.innerHTML = `👤 ${currentUser.name}`;
            if(welcomeUser) welcomeUser.innerHTML = currentUser.name;
            showLobbyAfterLogin();
            loadUserPoints();
            loadLeaderboard();
            loadActiveMatches();
            updateTournamentWinners();
        } else {
            if(authError) authError.innerHTML = data.error;
        }
    };
}

if(signinBtn) {
    signinBtn.onclick = async () => {
        const email = signinEmail.value.trim();
        const password = signinPassword.value;
        
        if(!email || !password) {
            if(signinError) signinError.innerHTML = 'Please fill all fields';
            return;
        }
        
        const response = await fetch('/api/signin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await response.json();
        
        if(data.success) {
            currentUser = data.user;
            if(authModal) authModal.style.display = 'none';
            if(authBtn) authBtn.innerHTML = `👤 ${currentUser.name}`;
            if(welcomeUser) welcomeUser.innerHTML = currentUser.name;
            showLobbyAfterLogin();
            loadUserPoints();
            loadLeaderboard();
            loadActiveMatches();
            updateTournamentWinners();
        } else {
            if(signinError) signinError.innerHTML = data.error;
        }
    };
}

if(googleSignupBtn) googleSignupBtn.onclick = () => { alert('Google Sign Up - Demo mode. Use email/password instead.'); };
if(googleSigninBtn) googleSigninBtn.onclick = () => { alert('Google Sign In - Demo mode. Use email/password instead.'); };

if(forgotPasswordBtn) {
    forgotPasswordBtn.onclick = () => {
        if(authModal) authModal.style.display = 'none';
        alert('Password reset link would be sent to your email. (Demo mode)');
    };
}

async function checkAuth() {
    const response = await fetch('/api/me');
    const data = await response.json();
    if(data.user) {
        currentUser = data.user;
        if(authBtn) authBtn.innerHTML = `👤 ${currentUser.name}`;
        if(welcomeUser) welcomeUser.innerHTML = currentUser.name;
        showLobbyAfterLogin();
        loadUserPoints();
        updateTournamentWinners();
    }
}

// ============== USER DROPDOWN ==============
if(authBtn) {
    authBtn.onclick = (e) => {
        e.stopPropagation();
        if(currentUser) {
            userDropdown.style.display = userDropdown.style.display === 'none' ? 'block' : 'none';
        } else {
            showAuthModal();
        }
    };
}

window.onclick = (e) => {
    if(!e.target.closest('#userMenu')) {
        if(userDropdown) userDropdown.style.display = 'none';
    }
    if(e.target === authModal) authModal.style.display = 'none';
    if(e.target === shopModal) shopModal.style.display = 'none';
    if(e.target === statsModal) statsModal.style.display = 'none';
};

if(signOutBtn) {
    signOutBtn.onclick = async () => {
        const response = await fetch('/api/logout', { method: 'POST' });
        const data = await response.json();
        if(data.success) {
            currentUser = null;
            if(authBtn) authBtn.innerHTML = '🔑 Sign Up';
            if(welcomeUser) welcomeUser.innerHTML = 'Guest';
            userDropdown.style.display = 'none';
            homePage.classList.add('active-page');
            lobbyPage.classList.remove('active-page');
            navHomeBtn.classList.add('active');
            if(battle.style.display === 'block') exitToLobby();
            loadLeaderboard();
            updateTournamentWinners();
            loadUserPoints();
        }
    };
}

if(deleteAccountBtn) {
    deleteAccountBtn.onclick = async () => {
        const confirmed = confirm('⚠️ WARNING: This will permanently delete your account! Are you sure?');
        if(!confirmed) return;
        const response = await fetch('/api/delete-account', { method: 'DELETE' });
        const data = await response.json();
        if(data.success) {
            alert('Your account has been deleted.');
            currentUser = null;
            if(authBtn) authBtn.innerHTML = '🔑 Sign Up';
            if(welcomeUser) welcomeUser.innerHTML = 'Guest';
            userDropdown.style.display = 'none';
            homePage.classList.add('active-page');
            lobbyPage.classList.remove('active-page');
            if(battle.style.display === 'block') exitToLobby();
            loadLeaderboard();
            updateTournamentWinners();
        } else {
            alert('Error: ' + data.error);
        }
    };
}

if(statsBtn) {
    statsBtn.onclick = async () => {
        await loadUserStats();
        statsModal.style.display = 'flex';
    };
}
if(closeStatsModalBtn) closeStatsModalBtn.onclick = () => statsModal.style.display = 'none';

// ============== NAVIGATION ==============
if(navHomeBtn) {
    navHomeBtn.onclick = () => {
        navHomeBtn.classList.add('active');
        navLeaderboardBtn.classList.remove('active');
        navSpectateBtn.classList.remove('active');
        if(currentUser) {
            lobbyPage.classList.add('active-page');
            homePage.classList.remove('active-page');
        } else {
            homePage.classList.add('active-page');
            lobbyPage.classList.remove('active-page');
        }
        leaderboardPage.classList.remove('active-page');
        spectatePage.classList.remove('active-page');
        loadLeaderboard();
        updateTournamentWinners();
    };
}

if(navLeaderboardBtn) {
    navLeaderboardBtn.onclick = () => {
        navLeaderboardBtn.classList.add('active');
        navHomeBtn.classList.remove('active');
        navSpectateBtn.classList.remove('active');
        leaderboardPage.classList.add('active-page');
        homePage.classList.remove('active-page');
        lobbyPage.classList.remove('active-page');
        spectatePage.classList.remove('active-page');
        loadFullLeaderboard();
    };
}

if(navSpectateBtn) {
    navSpectateBtn.onclick = () => {
        navSpectateBtn.classList.add('active');
        navHomeBtn.classList.remove('active');
        navLeaderboardBtn.classList.remove('active');
        spectatePage.classList.add('active-page');
        homePage.classList.remove('active-page');
        lobbyPage.classList.remove('active-page');
        leaderboardPage.classList.remove('active-page');
        loadActiveMatches();
    };
}

// ============== BATTLE FUNCTIONS ==============
function closeAllModals() {
    const modals = document.querySelectorAll('.modal-overlay');
    modals.forEach(modal => modal.style.display = 'none');
    if(solutionModalTimeout) clearTimeout(solutionModalTimeout);
}

function updateTestStatus(passed) {
    if(passed) {
        testIndicator.innerHTML = '✅ Test passed! Ready to submit';
        testIndicator.className = 'test-passed';
        submitBtn.disabled = false;
        hasTested = true;
        lastTestResult = true;
        playSound(submitSound);
    } else {
        testIndicator.innerHTML = '❌ Test failed - fix your code';
        testIndicator.className = 'test-not-done';
        submitBtn.disabled = true;
        hasTested = false;
        lastTestResult = false;
    }
}

function resetTestStatus() {
    testIndicator.innerHTML = '⚪ Not tested yet';
    testIndicator.className = 'test-not-done';
    submitBtn.disabled = true;
    hasTested = false;
    lastTestResult = false;
}

function showTestResult(isCorrect, errorMessage = null, syntaxError = null) {
    const testModal = document.getElementById('testModal');
    const testModalTitle = document.getElementById('testModalTitle');
    const testModalMessage = document.getElementById('testModalMessage');
    const testErrorDetails = document.getElementById('testErrorDetails');
    
    if(syntaxError || (errorMessage && errorMessage.includes('SyntaxError'))) {
        testModalTitle.innerHTML = '❌ SYNTAX ERROR';
        testModalMessage.innerHTML = '<div class="test-message error">Syntax Error in your code!</div>';
        testErrorDetails.innerHTML = `<strong>Details:</strong><br>${escapeHtml(errorMessage || syntaxError)}`;
        testErrorDetails.style.display = 'block';
        updateTestStatus(false);
        playSound(loseSound);
    } else if(isCorrect) {
        testModalTitle.innerHTML = '✅ TEST PASSED';
        testModalMessage.innerHTML = '<div class="test-message correct">Your code is correct! You can now submit.</div>';
        testErrorDetails.style.display = 'none';
        updateTestStatus(true);
    } else {
        testModalTitle.innerHTML = '❌ TEST FAILED';
        testModalMessage.innerHTML = '<div class="test-message wrong">Your code is incorrect. Check your logic and try again!</div>';
        testErrorDetails.innerHTML = `<strong>Error:</strong><br>${escapeHtml(errorMessage || 'Code did not pass the test cases')}`;
        testErrorDetails.style.display = 'block';
        updateTestStatus(false);
        playSound(loseSound);
    }
    testModal.style.display = 'flex';
}

function showMustTestFirst() {
    const modal = document.getElementById('mustTestModal');
    modal.style.display = 'flex';
    playSound(loseSound);
}

function showRoundResult(winner, isPlayerWinner, playerScoreVal, opponentScoreVal, opponentName, isInstantWin) {
    const roundModal = document.getElementById('roundModal');
    const roundModalTitle = document.getElementById('roundModalTitle');
    const roundModalMessage = document.getElementById('roundModalMessage');
    
    if(isPlayerWinner) {
        roundModalTitle.innerHTML = isInstantWin ? '⚡ YOU WIN THE ROUND! ⚡' : '🏆 YOU WIN THE ROUND! 🏆';
        roundModalMessage.innerHTML = `✅ ${isInstantWin ? 'You tested and submitted first!' : 'Your code was correct!'}<br>Score: ${playerScoreVal} - ${opponentScoreVal}`;
        playSound(winSound);
    } else if(winner === 'tie') {
        roundModalTitle.innerHTML = '🤝 TIE!';
        roundModalMessage.innerHTML = `Both players solved correctly!<br>Score: ${playerScoreVal} - ${opponentScoreVal}`;
    } else if(winner === 'both_wrong') {
        roundModalTitle.innerHTML = '❌ BOTH WRONG';
        roundModalMessage.innerHTML = `Neither player solved correctly.<br>Score: ${playerScoreVal} - ${opponentScoreVal}`;
        playSound(loseSound);
    } else {
        roundModalTitle.innerHTML = '💔 YOU LOST THE ROUND';
        roundModalMessage.innerHTML = `${opponentName} ${isInstantWin ? 'tested and submitted first!' : 'solved correctly!'}<br>Score: ${playerScoreVal} - ${opponentScoreVal}`;
        playSound(loseSound);
    }
    roundModal.style.display = 'flex';
    
    setTimeout(() => {
        if(roundModal.style.display === 'flex') roundModal.style.display = 'none';
    }, 3000);
}

function showSolutionModal(solution) {
    const solutionModal = document.getElementById('solutionModal');
    const solutionCodeDisplay = document.getElementById('solutionCodeDisplay');
    
    let formattedSolution = solution;
    if(currentLanguage === 'javascript') {
        formattedSolution = solution
            .replace(/(function|return|if|else|for|while|let|const|var)/g, '<span style="color:#ffaa44;">$1</span>')
            .replace(/\/\/(.*)/g, '<span style="color:#66cc66;">//$1</span>');
    } else if(currentLanguage === 'html') {
        formattedSolution = solution
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/(&lt;\/?[a-z]+)/g, '<span style="color:#ff66cc;">$1</span>');
    } else if(currentLanguage === 'css') {
        formattedSolution = solution
            .replace(/([a-z-]+):/g, '<span style="color:#66ccff;">$1</span>:')
            .replace(/(\{|\})/g, '<span style="color:#ffaa44;">$1</span>');
    }
    
    solutionCodeDisplay.innerHTML = formattedSolution;
    solutionModal.style.display = 'flex';
    
    const timerBar = document.createElement('div');
    timerBar.className = 'timer-bar';
    const container = document.querySelector('#solutionModal .timer-bar-container');
    if(container) {
        container.innerHTML = '';
        container.appendChild(timerBar);
    }
    
    solutionModalTimeout = setTimeout(() => {
        solutionModal.style.display = 'none';
        socket.emit('nextRound', currentRoom);
    }, 10000);
}

function updateScoreCircles() {
    playerCircles.forEach((circle, i) => {
        if(i < playerScore) circle.classList.add('blue-win');
        else circle.classList.remove('blue-win');
    });
    opponentCircles.forEach((circle, i) => {
        if(i < opponentScore) circle.classList.add('red-win');
        else circle.classList.remove('red-win');
    });
}

function startTimer(seconds) {
    lastTimerSecond = seconds;
    if(timerInterval) clearInterval(timerInterval);
    updateTimerDisplay(seconds);
    
    timerInterval = setInterval(() => {
        seconds--;
        lastTimerSecond = seconds;
        updateTimerDisplay(seconds);
        
        if(seconds <= 10 && seconds > 0) {
            timerElement.classList.add('timer-warning');
            if(seconds <= 5 && seconds > 0) playSound(timerBeep);
        } else {
            timerElement.classList.remove('timer-warning');
        }
        
        if(seconds <= 0) {
            clearInterval(timerInterval);
            playerCode.disabled = true;
            submitBtn.disabled = true;
            resultDiv.innerHTML = '⏰ TIME\'S UP! You lose this round! ⏰';
            timerElement.classList.remove('timer-warning');
            playSound(loseSound);
            if(currentRoom && !hasSubmitted && !hasTested) {
                hasSubmitted = true;
                socket.emit('submitSolution', { code: playerCode.value || '// No code', roomId: currentRoom });
            }
        }
    }, 1000);
}

function updateTimerDisplay(sec) {
    const mins = Math.floor(sec / 60);
    const remainSec = sec % 60;
    timerElement.innerText = `${mins.toString().padStart(2,'0')}:${remainSec.toString().padStart(2,'0')}`;
}

function exitToLobby() {
    clearInterval(timerInterval);
    if(nextRoundTimeout) clearTimeout(nextRoundTimeout);
    if(solutionModalTimeout) clearTimeout(solutionModalTimeout);
    document.body.classList.remove('battle-active');
    
    lobbyPage.style.display = 'block';
    battle.style.display = 'none';
    joinBtn.disabled = false;
    waitingMsg.innerHTML = '';
    closeAllModals();
    currentRoom = null;
    resetTestStatus();
    hasSubmitted = false;
    stopConfetti();
    loadLeaderboard();
    loadActiveMatches();
    updateTournamentWinners();
    loadUserPoints();
    
    if(rematchBtn) rematchBtn.style.display = 'none';
    if(skipRoundBtn) skipRoundBtn.style.display = 'none';
    if(copyCodeBtn) copyCodeBtn.style.display = 'none';
    
    // Force remove battle-active class
    document.body.classList.remove('battle-active');
    
    // Go to home page
    if(currentUser) {
        lobbyPage.classList.add('active-page');
        homePage.classList.remove('active-page');
        navHomeBtn.classList.add('active');
    } else {
        homePage.classList.add('active-page');
        lobbyPage.classList.remove('active-page');
        navHomeBtn.classList.add('active');
    }
}

function startConfetti() {
    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    let particles = [];
    for(let i = 0; i < 200; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            size: Math.random() * 10 + 5,
            speedY: Math.random() * 5 + 3,
            speedX: Math.random() * 2 - 1,
            color: `hsl(${Math.random() * 360}, 100%, 50%)`
        });
    }
    function animate() {
        const victoryModal = document.getElementById('victoryModal');
        if(victoryModal.style.display !== 'flex') return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            if(p.y > canvas.height) p.y = -20;
            if(p.x > canvas.width) p.x = 0;
            if(p.x < 0) p.x = canvas.width;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        requestAnimationFrame(animate);
    }
    animate();
}

function stopConfetti() {
    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ============== LOAD DATA ==============
async function loadLeaderboard() {
    try {
        const response = await fetch('/api/leaderboard');
        const leaderboard = await response.json();
        const container = document.getElementById('leaderboardList');
        if(container) {
            container.innerHTML = '';
            leaderboard.slice(0, 5).forEach(entry => {
                container.innerHTML += `<div class="leaderboard-entry"><span class="name">${escapeHtml(entry.name)}</span><span class="wins">🏆 ${entry.wins}</span><span class="winrate">💰 ${entry.winRate}%</span></div>`;
            });
            if(leaderboard.length === 0) container.innerHTML = '<div class="leaderboard-entry">No players yet</div>';
        }
        await updateTournamentWinners();
    } catch(e) { console.log(e); }
}

async function loadFullLeaderboard() {
    try {
        const response = await fetch('/api/leaderboard');
        const leaderboard = await response.json();
        const container = document.getElementById('leaderboardFullList');
        if(container) {
            container.innerHTML = '';
            leaderboard.forEach((entry, index) => {
                container.innerHTML += `<div class="leaderboard-full-entry"><span class="rank">#${index+1}</span><span class="name">${escapeHtml(entry.name)}</span><span class="wins">🏆 ${entry.wins}</span><span class="losses">💔 ${entry.losses}</span><span class="winrate">💰 ${entry.winRate}%</span></div>`;
            });
            if(leaderboard.length === 0) container.innerHTML = '<div class="leaderboard-full-entry">No players yet. Sign up to play!</div>';
        }
        await updateTournamentWinners();
    } catch(e) { console.log(e); }
}

async function loadActiveMatches() {
    try {
        const response = await fetch('/api/active-matches');
        const matches = await response.json();
        const container = document.getElementById('activeMatches');
        if(container) {
            if(matches.length === 0) {
                container.innerHTML = '<div class="no-matches">👁️ No active matches. Sign up and start playing!</div>';
                return;
            }
            container.innerHTML = '';
            matches.forEach(match => {
                const div = document.createElement('div');
                div.className = 'match-card';
                div.innerHTML = `<div class="players"><span>🔥 ${escapeHtml(match.player1)}</span><span class="vs">VS</span><span>💙 ${escapeHtml(match.player2)}</span></div><div class="round">Round ${match.round} • ${match.language} • ${match.difficulty}</div>`;
                div.onclick = () => spectateMatch(match.roomId);
                container.appendChild(div);
            });
        }
    } catch(e) { console.log(e); }
}

function spectateMatch(roomId) { 
    window.location.href = `/?spectate=${roomId}`;
}

// ============== CHAT FUNCTIONS ==============
function addChatMessage(playerName, message, isEmoji = false) {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'chat-message';
    msgDiv.innerHTML = `<span class="name">${escapeHtml(playerName)}:</span><span class="text">${isEmoji ? message : escapeHtml(message)}</span>`;
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    while(chatMessages.children.length > 50) chatMessages.removeChild(chatMessages.firstChild);
}

if(emojiPickerBtn) {
    emojiPickerBtn.onclick = () => { emojiPicker.style.display = emojiPicker.style.display === 'none' ? 'grid' : 'none'; };
}
document.querySelectorAll('#emojiPicker span').forEach(emoji => {
    emoji.onclick = () => {
        chatInput.value += emoji.innerText;
        emojiPicker.style.display = 'none';
        chatInput.focus();
    };
});

function sendChatMessage() {
    const message = chatInput.value.trim();
    if(message && currentRoom) {
        socket.emit('chatMessage', { roomId: currentRoom, message: message });
        chatInput.value = '';
    }
}
if(sendChatBtn) sendChatBtn.onclick = sendChatMessage;
if(chatInput) chatInput.onkeypress = (e) => { if(e.key === 'Enter') sendChatMessage(); };

// Typing indicator
if(playerCode) {
    playerCode.onkeypress = () => {
        if(!isTyping && currentRoom) {
            isTyping = true;
            socket.emit('typing', { roomId: currentRoom, isTyping: true });
            if(typingTimeout) clearTimeout(typingTimeout);
            typingTimeout = setTimeout(() => {
                isTyping = false;
                if(currentRoom) socket.emit('typing', { roomId: currentRoom, isTyping: false });
            }, 1000);
        }
    };
}

socket.on('opponentTyping', (data) => {
    if(opponentTyping) {
        if(data.isTyping) opponentTyping.innerHTML = '✏️ Opponent is typing...';
        else opponentTyping.innerHTML = '';
        setTimeout(() => { if(opponentTyping) opponentTyping.innerHTML = ''; }, 1500);
    }
});

// ============== SOCKET EVENTS ==============
socket.on('connect', () => {
    myPlayerId = socket.id;
    if(!isSpectating) {
        checkAuth();
        loadLeaderboard();
        loadFullLeaderboard();
        loadActiveMatches();
        updateTournamentWinners();
    }
});

if(joinBtn && !isSpectating) {
    joinBtn.onclick = () => {
        if(!currentUser) {
            showAuthModal();
            return;
        }
        const language = languageSelect.value;
        const difficulty = difficultySelect.value;
        socket.emit('joinArena', {
            playerName: currentUser.name,
            language: language,
            difficulty: difficulty,
            userId: currentUser.id
        });
        joinBtn.disabled = true;
        waitingMsg.innerHTML = '🔍 Looking for opponent...';
    };
}

socket.on('waiting', (data) => { if(waitingMsg) waitingMsg.innerHTML = '⏳ ' + data.message; });

socket.on('gameStart', (data) => {
    if(isSpectating) return;
    
    currentRoom = data.roomId;
    currentChallenge = data.challenge;
    currentLanguage = data.language;
    currentDifficulty = data.difficulty;
    currentChallengeText = data.challenge.text;
    
    challengeElement.innerText = data.challenge.text;
    langBadge.innerText = data.language.toUpperCase();
    diffBadge.innerText = data.difficulty.toUpperCase();
    opponentNameSpan.innerText = data.opponentName;
    yourNameSpan.innerText = data.yourName;
    
    document.body.classList.add('battle-active');
    
    lobbyPage.style.display = 'none';
    battle.style.display = 'block';
    startTimer(180);
    playerCode.value = '';
    opponentCodeDiv.innerHTML = '// Opponent code will appear here';
    opponentStatus.innerHTML = '⚔️ Fighting...';
    resultDiv.innerHTML = '⚔️ FIGHT! First to TEST and SUBMIT wins! ⚔️';
    hasSubmitted = false;
    playerScore = 0;
    opponentScore = 0;
    playerCode.disabled = false;
    updateScoreCircles();
    resetTestStatus();
    closeAllModals();
    chatMessages.innerHTML = '';
    
    if(opponentTyping) opponentTyping.innerHTML = '';
    
    playerCode.oninput = () => {
        if(currentRoom && !hasSubmitted) {
            socket.emit('codeUpdate', { code: playerCode.value, roomId: currentRoom });
            if(hasTested) resetTestStatus();
        }
    };
});

socket.on('opponentCode', (code) => { if(opponentCodeDiv) opponentCodeDiv.innerHTML = escapeHtml(code); });
socket.on('opponentSubmitted', () => { if(opponentStatus) opponentStatus.innerHTML = '⏳ Opponent submitted! Waiting...'; });

socket.on('chatMessage', (data) => { addChatMessage(data.playerName, data.message, data.emoji); });

socket.on('rematchRequested', (data) => {
    if(isSpectating) return;
    resultDiv.innerHTML = `🔄 ${data.playerName} wants a rematch! Click "Rematch" to accept.`;
});

socket.on('rematchAccepted', () => {
    if(isSpectating) return;
    resultDiv.innerHTML = '🔄 Rematch accepted! Starting new match...';
});

socket.on('rematchStart', (data) => {
    if(isSpectating) return;
    currentChallenge = data.challenge;
    currentChallengeText = data.challenge.text;
    challengeElement.innerText = data.challenge.text;
    resultDiv.innerHTML = '⚔️ REMATCH! First to TEST and SUBMIT wins! ⚔️';
    hasSubmitted = false;
    playerScore = 0;
    opponentScore = 0;
    playerCode.disabled = false;
    playerCode.value = '';
    opponentCodeDiv.innerHTML = '// Opponent code will appear here';
    opponentStatus.innerHTML = '⚔️ Fighting...';
    startTimer(180);
    resetTestStatus();
    updateScoreCircles();
    if(rematchBtn) rematchBtn.disabled = false;
});

socket.on('skipRequested', (data) => {
    if(isSpectating) return;
    resultDiv.innerHTML = `⏭️ ${data.playerName} wants to skip this round! Waiting for opponent...`;
});

socket.on('roundSkipped', (data) => {
    if(isSpectating) return;
    currentChallenge = data.challenge;
    currentChallengeText = data.challenge.text;
    challengeElement.innerText = data.challenge.text;
    resultDiv.innerHTML = '⏭️ Round skipped! New challenge starting...';
    hasSubmitted = false;
    playerCode.disabled = false;
    playerCode.value = '';
    opponentCodeDiv.innerHTML = '// Opponent code will appear here';
    opponentStatus.innerHTML = '⚔️ Fighting...';
    startTimer(180);
    resetTestStatus();
});

if(rematchBtn && !isSpectating) {
    rematchBtn.onclick = () => {
        socket.emit('requestRematch', currentRoom);
        rematchBtn.disabled = true;
        resultDiv.innerHTML = '🔄 Rematch requested! Waiting for opponent...';
    };
}

if(skipRoundBtn && !isSpectating) {
    skipRoundBtn.onclick = () => {
        socket.emit('requestSkip', currentRoom);
        skipRoundBtn.disabled = true;
        resultDiv.innerHTML = '⏭️ Skip requested! Waiting for opponent...';
    };
}

if(copyCodeBtn && !isSpectating) {
    copyCodeBtn.onclick = () => {
        const code = opponentCodeDiv.innerText;
        if(code && code !== '// Opponent code will appear here') {
            navigator.clipboard.writeText(code);
            resultDiv.innerHTML = '📋 Code copied to clipboard!';
            playSound(clickSound);
        } else {
            resultDiv.innerHTML = '❌ No code to copy yet!';
        }
    };
}

socket.on('roundResult', (data) => {
    if(isSpectating) return;
    clearInterval(timerInterval);
    playerCode.disabled = true;
    submitBtn.disabled = true;
    if(nextRoundTimeout) clearTimeout(nextRoundTimeout);
    
    const isPlayerWinner = (data.winner === myPlayerId);
    playerScore = data.scores[myPlayerId];
    opponentScore = data.scores[Object.keys(data.scores).find(id => id !== myPlayerId)];
    updateScoreCircles();
    
    if(data.winner === 'both_wrong' && data.correctSolution) {
        resultDiv.innerHTML = '❌ Both codes wrong! Showing correct solution... ❌';
        showSolutionModal(data.correctSolution);
    } else {
        showRoundResult(data.winner, isPlayerWinner, playerScore, opponentScore, opponentNameSpan.innerText, data.instantWin || false);
        nextRoundTimeout = setTimeout(() => { socket.emit('nextRound', currentRoom); }, 3000);
    }
});

socket.on('mustTestFirst', () => { showMustTestFirst(); });

socket.on('newRound', (data) => {
    if(isSpectating) return;
    currentChallenge = data.challenge;
    currentChallengeText = data.challenge.text;
    challengeElement.innerText = data.challenge.text;
    resultDiv.innerHTML = `⚔️ ROUND ${data.round} - First to TEST and SUBMIT wins! ⚔️`;
    hasSubmitted = false;
    playerCode.disabled = false;
    playerCode.value = '';
    opponentCodeDiv.innerHTML = '// Opponent code will appear here';
    opponentStatus.innerHTML = '⚔️ Fighting...';
    startTimer(180);
    resetTestStatus();
    closeAllModals();
    if(skipRoundBtn) skipRoundBtn.disabled = false;
    if(rematchBtn) rematchBtn.disabled = false;
    playSound(submitSound);
});

socket.on('matchWinner', (data) => {
    if(isSpectating) return;
    clearInterval(timerInterval);
    const isWinner = (data.winner === myPlayerId);
    const victoryModal = document.getElementById('victoryModal');
    const victoryText = document.getElementById('victoryText');
    const victoryMessage = document.getElementById('victoryMessage');
    
    currentMatchWinner = data.winner;
    
    if(isWinner) {
        victoryText.innerHTML = '🏆 YOU WIN THE MATCH! 🏆';
        victoryMessage.innerHTML = `You defeated ${opponentNameSpan.innerText} ${data.scores[myPlayerId]} - ${data.scores[Object.keys(data.scores).find(id => id !== myPlayerId)]}`;
        playSound(winSound);
        startConfetti();
    } else {
        victoryText.innerHTML = '💔 YOU LOSE THE MATCH! 💔';
        victoryMessage.innerHTML = `${opponentNameSpan.innerText} defeated you ${data.scores[Object.keys(data.scores).find(id => id !== myPlayerId)]} - ${data.scores[myPlayerId]}`;
        playSound(loseSound);
    }
    victoryModal.style.display = 'flex';
    
    loadLeaderboard();
    loadFullLeaderboard();
    updateTournamentWinners();
    loadUserPoints();
    
    if(rematchBtn) rematchBtn.style.display = 'block';
});

socket.on('forceLobby', () => exitToLobby());
socket.on('forceExitFromOpponent', () => {
    exitToLobby();
});

socket.on('opponentDisconnected', () => {
    if(isSpectating) return;
    resultDiv.innerHTML = '⚠️ Opponent disconnected! You win! ⚠️';
    playerCode.disabled = true;
    submitBtn.disabled = true;
    playSound(winSound);
    setTimeout(() => exitToLobby(), 3000);
});

// ============== TEST CODE ==============
if(runBtn && !isSpectating) {
    runBtn.onclick = () => {
        const code = playerCode.value;
        if(!code.trim()) {
            showTestResult(false, 'Please write some code first');
            return;
        }
        socket.emit('testCode', {
            code,
            roomId: currentRoom,
            language: currentLanguage,
            challengeText: currentChallengeText,
            difficulty: currentDifficulty
        }, (response) => {
            if(response.syntaxError) showTestResult(false, response.error, response.syntaxError);
            else if(response.error) showTestResult(false, response.error, null);
            else showTestResult(response.isCorrect, null, null);
        });
    };
}

// ============== SUBMIT ==============
if(submitBtn && !isSpectating) {
    submitBtn.onclick = () => {
        if(hasSubmitted) {
            resultDiv.innerHTML = '⚠️ Already submitted! Waiting for result ⚠️';
            return;
        }
        if(!hasTested || !lastTestResult) {
            showMustTestFirst();
            return;
        }
        const code = playerCode.value;
        if(!code.trim()) {
            resultDiv.innerHTML = '❌ Cannot submit empty code';
            return;
        }
        hasSubmitted = true;
        playerCode.disabled = true;
        submitBtn.disabled = true;
        opponentStatus.innerHTML = '✅ Submitted! Waiting for result...';
        socket.emit('submitSolution', { code: code, roomId: currentRoom });
        resultDiv.innerHTML = '✅ Solution submitted! Waiting for result... ✅';
        playSound(submitSound);
    };
}

// ============== EXIT ==============
if(exitBtn) {
    exitBtn.onclick = () => {
        if(currentRoom) {
            // Tell opponent to exit too
            socket.emit('forceExit', currentRoom);
            socket.emit('resetGame', currentRoom);
        }
        exitToLobby();
    };
}

// ============== PLAY AGAIN ==============
const playAgainBtn = document.getElementById('playAgainBtn');
if(playAgainBtn && !isSpectating) {
    playAgainBtn.onclick = () => {
        document.getElementById('victoryModal').style.display = 'none';
        stopConfetti();
        if(currentMatchWinner === myPlayerId && rematchBtn) rematchBtn.style.display = 'block';
        else exitToLobby();
    };
}

// ============== CLOSE MODAL BUTTONS ==============
const closeTestModalBtn = document.getElementById('closeTestModalBtn');
const closeMustTestModalBtn = document.getElementById('closeMustTestModalBtn');
const closeRoundModalBtn = document.getElementById('closeRoundModalBtn');

if(closeTestModalBtn) closeTestModalBtn.onclick = () => { document.getElementById('testModal').style.display = 'none'; };
if(closeMustTestModalBtn) closeMustTestModalBtn.onclick = () => { document.getElementById('mustTestModal').style.display = 'none'; };
if(closeRoundModalBtn) closeRoundModalBtn.onclick = () => { document.getElementById('roundModal').style.display = 'none'; };

// ============== INITIAL LOAD ==============
if(!isSpectating) {
    loadLeaderboard();
    loadActiveMatches();
    updateTournamentWinners();
    loadUserPoints();
}