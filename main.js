// ==========================================
// 定数・デフォルトデータ
// ==========================================
const ICE_VOTES_KEY = 'barista_votes_ice';
const HOT_VOTES_KEY = 'barista_votes_hot';
const LEADERS_KEY   = 'barista_leaders';
const WORKSHOP_KEY  = 'barista_workshop';

const APP_KEYS = [
    ICE_VOTES_KEY, HOT_VOTES_KEY, LEADERS_KEY, WORKSHOP_KEY,
    'barista_timeline','barista_inventory','barista_concept',
    'barista_notices','barista_pending_users','barista_warned_users',
    'barista_vote_options_ice','barista_vote_options_hot',
    'barista_deadline_ice','barista_deadline_hot',
    'barista_cafe_archive','barista_app_url','barista_session',
    'barista_last_notif_check'
];

const DEFAULT_ICE_OPTIONS = ['エチオピア イルガチェフェ（浅煎り）','ケニア AA（中煎り）','グアテマラ アンティグア（中煎り）'];
const DEFAULT_HOT_OPTIONS = ['コロンビア スプレモ（中深煎り）','マンデリン（深煎り）','ブラジルサントス（中煎り）'];
const DEFAULT_CONCEPT     = { title:'初夏の爽やかブレンド', date:'6月15日', text:'暑い日にゴクゴク飲める、フルーティーで軽い口当たりのコーヒーを探しています！' };
const DEFAULT_NOTICES     = [
    { id:'n1', title:'6/14（土）飲み物講習会のお知らせ',
      content:'【日時】2026年6月14日（土）13:00〜16:00\n【場所】学生会館 カフェスペース\n\n【内容】\n・コーヒーメーカーの使い方\n・アイスコーヒーの淹れ方\n・紅茶の淹れ方\n・各種ドリンクのレシピ紹介\n\n参加希望の方はイベントページからお申し込みください！初心者・経験者問わず大歓迎です！',
      date:'2026-05-21', active:true }
];
const DEFAULT_INVENTORY   = {
    updatedAt:'2026-05-21',
    items:[
        {name:'エチオピア イルガチェフェ',category:'coffee',amount:'200g',expiry:'2026-08-01'},
        {name:'ケニア AA',                category:'coffee',amount:'150g',expiry:'2026-07-15'},
        {name:'コロンビア スプレモ',       category:'coffee',amount:'300g',expiry:'2026-09-01'},
        {name:'アールグレイ',             category:'tea',   amount:'50g', expiry:'2026-12-01'},
        {name:'カモミール',               category:'tea',   amount:'30g', expiry:'2026-10-15'},
        {name:'ほうじ茶',                 category:'tea',   amount:'100g',expiry:'2027-01-01'}
    ]
};
const DEFAULT_DEADLINE = '2026-06-15T23:59';

// ==========================================
// LocalStorage ヘルパー
// ==========================================
function ls(key, val) {
    if (val === undefined) {
        const r = localStorage.getItem(key);
        try { return r ? JSON.parse(r) : null; } catch(e) { return null; }
    }
    localStorage.setItem(key, JSON.stringify(val));
}

// ==========================================
// 初期データ投入
// ==========================================
function initDefaults() {
    if (!ls('barista_vote_options_ice')) ls('barista_vote_options_ice', DEFAULT_ICE_OPTIONS);
    if (!ls('barista_vote_options_hot')) ls('barista_vote_options_hot', DEFAULT_HOT_OPTIONS);
    if (!ls('barista_concept'))          ls('barista_concept',          DEFAULT_CONCEPT);
    if (!ls('barista_notices'))          ls('barista_notices',          DEFAULT_NOTICES);
    if (!ls('barista_inventory'))        ls('barista_inventory',        DEFAULT_INVENTORY);
    // 管理者アカウント（承認不要で初期作成）
    if (!ls('user_BARISTAR')) {
        ls('user_BARISTAR', {
            username: 'BARISTAR', lineName: 'BARISTAR',
            password: 'hok26barisup', icon: '☕',
            coffee: '', tea: '', bio: '管理者',
            registeredAt: new Date().toISOString()
        });
    }
}

// ==========================================
// ユーザーデータ操作
// ==========================================
let currentUser = null;

function getUserData(username)  { return ls('user_' + username); }
function saveUserData(u)         { ls('user_' + u.username, u); }
function getAllUsers() {
    const users = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key.startsWith('user_')) continue;
        const raw = localStorage.getItem(key);
        try { const d = JSON.parse(raw); if (d && d.username) users.push(d); } catch(e) {}
    }
    return users;
}
function getPending()  { return ls('barista_pending_users') || []; }
function savePending(arr) { ls('barista_pending_users', arr); }

// ==========================================
// セッション管理（ログイン保持）
// ==========================================
function persistSession(user) { ls('barista_session', { username: user.username }); }
function clearSession()        { localStorage.removeItem('barista_session'); }
function loadSession() {
    const s = ls('barista_session');
    if (!s) return false;
    const user = getUserData(s.username);
    if (user) { currentUser = user; return true; }
    clearSession();
    return false;
}

// ==========================================
// 画面管理
// ==========================================
const BOTTOM_NAV_SCREENS = new Set([
    'home','notifications','mypage','menu','chart','barista','event',
    'guide','guide-detail','manual','manual-detail','inventory','notice-detail','help'
]);

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    const el = document.getElementById(id + '-screen');
    if (el) el.classList.remove('hidden');
    window.scrollTo(0, 0);

    const nav = document.getElementById('bottom-nav');
    if (nav) {
        if (BOTTOM_NAV_SCREENS.has(id)) nav.classList.remove('hidden');
        else nav.classList.add('hidden');
    }
    updateNavActive(id);
}

function updateNavActive(screenId) {
    const targetScreen = screenId + '-screen';
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.target === targetScreen);
    });
}

function requireLogin(fn) {
    if (!currentUser) { alert('この機能はログインが必要です。'); showScreen('login'); return; }
    fn();
}

// ==========================================
// 通知バッジ
// ==========================================
function getUnreadCount() {
    const notices = ls('barista_notices') || DEFAULT_NOTICES;
    const lastCheck = ls('barista_last_notif_check') || 0;
    return notices.filter(n => n.active && new Date(n.date).getTime() > lastCheck).length;
}
function updateNotificationBadge() {
    const count = getUnreadCount();
    const badge = document.getElementById('notif-badge');
    if (!badge) return;
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
}
function markNoticesRead() {
    ls('barista_last_notif_check', Date.now());
    updateNotificationBadge();
}

// ==========================================
// ホーム画面
// ==========================================
function renderHome() {
    const greet = document.getElementById('home-greeting');
    if (greet) {
        if (currentUser) {
            greet.textContent = `☕  ${currentUser.username}さん、こんにちは！`;
            greet.classList.remove('hidden');
        } else {
            greet.classList.add('hidden');
        }
    }
    renderNoticeList();
    updateNotificationBadge();
}

function renderNoticeList() {
    const notices  = (ls('barista_notices') || DEFAULT_NOTICES).filter(n => n.active);
    const container = document.getElementById('notice-list');
    if (!container) return;
    container.innerHTML = notices.length === 0
        ? '<p class="empty-text">お知らせはありません。</p>'
        : notices.map(n => `
            <div class="notice-item" onclick="openNoticeDetail('${n.id}')">
                <div class="notice-dot"></div>
                <span class="notice-title-text">${n.title}</span>
                <span class="notice-chevron">›</span>
            </div>`).join('');
}

let currentNoticeId = null;

function openNoticeDetail(id) {
    const notices = ls('barista_notices') || DEFAULT_NOTICES;
    const n = notices.find(x => x.id === id);
    if (!n) return;
    currentNoticeId = id;
    const el = document.getElementById('notice-detail-content');
    if (el) el.innerHTML = `<h2 class="notice-detail-title">${n.title}</h2>
        <p class="notice-detail-date">📅 ${n.date}</p>
        <div class="notice-detail-body">${n.content.replace(/\n/g,'<br>')}</div>`;
    showScreen('notice-detail');
}

// ==========================================
// 通知画面
// ==========================================
function renderNotifications() {
    markNoticesRead();
    const notices  = (ls('barista_notices') || DEFAULT_NOTICES).filter(n => n.active).reverse();
    const el = document.getElementById('notifications-list');
    if (!el) return;
    el.innerHTML = notices.length === 0
        ? '<p class="empty-text">お知らせはありません。</p>'
        : notices.map(n => `
            <div class="notif-card" onclick="openNoticeDetail('${n.id}')">
                <div class="notif-card-date">${n.date}</div>
                <div class="notif-card-title">${n.title}</div>
                <div class="notif-card-preview">${n.content.substring(0,60).replace(/\n/g,' ')}…</div>
            </div>`).join('');
}

// ==========================================
// ナビゲーション設定
// ==========================================
function setupNav() {
    // Bottom nav: HTML uses data-target on .nav-btn elements
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const t = btn.dataset.target;
            if (t === 'home-screen')   { renderHome(); showScreen('home'); }
            else if (t === 'menu-screen')   requireLogin(() => { renderMenuScreen(); showScreen('menu'); });
            else if (t === 'event-screen')  requireLogin(() => { renderEventScreen(); showScreen('event'); });
            else if (t === 'manual-screen') { renderManualList(''); showScreen('manual'); }
            else if (t === 'mypage-screen') { if (currentUser) { updateMypageDisplay(); showScreen('mypage'); } else showScreen('login'); }
        });
    });

    // Home header
    document.getElementById('go-help-btn')?.addEventListener('click',         () => showScreen('help'));
    document.getElementById('go-notifications-btn')?.addEventListener('click',() => { renderNotifications(); showScreen('notifications'); });
    document.getElementById('go-qr-btn')?.addEventListener('click',           () => openQRModal());

    // Home tiles
    document.getElementById('go-menu-btn')?.addEventListener('click',      () => requireLogin(() => { renderMenuScreen(); showScreen('menu'); }));
    document.getElementById('go-guide-btn')?.addEventListener('click',     () => { renderGuideList(''); showScreen('guide'); });
    document.getElementById('go-event-btn')?.addEventListener('click',     () => requireLogin(() => { renderEventScreen(); showScreen('event'); }));
    document.getElementById('go-manual-btn')?.addEventListener('click',    () => { renderManualList(''); showScreen('manual'); });
    document.getElementById('go-barista-btn')?.addEventListener('click',   () => requireLogin(() => { renderMemberGrid(); showScreen('barista'); }));
    document.getElementById('go-inventory-btn')?.addEventListener('click', () => requireLogin(() => { renderInventory(); showScreen('inventory'); }));
    document.getElementById('go-mypage-btn')?.addEventListener('click',    () => { if (currentUser) { updateMypageDisplay(); showScreen('mypage'); } else showScreen('login'); });

    // Back buttons
    document.getElementById('notifications-back-btn')?.addEventListener('click',() => showScreen('home'));
    document.getElementById('help-back-btn')?.addEventListener('click',         () => showScreen('home'));
    document.getElementById('notice-detail-back-btn')?.addEventListener('click',() => showScreen('home'));
    document.getElementById('menu-back-btn')?.addEventListener('click',         () => showScreen('home'));
    document.getElementById('chart-back-btn')?.addEventListener('click',        () => showScreen('menu'));
    document.getElementById('barista-back-btn')?.addEventListener('click',      () => showScreen('home'));
    document.getElementById('event-back-btn')?.addEventListener('click',        () => showScreen('home'));
    document.getElementById('guide-back-btn')?.addEventListener('click',        () => showScreen('home'));
    document.getElementById('guide-detail-back-btn')?.addEventListener('click', () => showScreen('guide'));
    document.getElementById('manual-back-btn')?.addEventListener('click',       () => showScreen('home'));
    document.getElementById('manual-detail-back-btn')?.addEventListener('click',() => showScreen('manual'));
    document.getElementById('inventory-back-btn')?.addEventListener('click',    () => showScreen('home'));
    document.getElementById('admin-back-btn')?.addEventListener('click',        () => showScreen('mypage'));
    document.getElementById('archive-back-btn')?.addEventListener('click',      () => showScreen('admin'));

    // Login/register
    document.getElementById('login-back')?.addEventListener('click',    () => showScreen('home'));
    document.getElementById('login-to-admin')?.addEventListener('click', () => {
        const pass = prompt('管理者パスワードを入力してください:');
        if (pass === 'hok26barisup') { renderAdminPage(); showScreen('admin'); }
        else if (pass !== null) alert('パスワードが違います。');
    });
    document.getElementById('mypage-back')?.addEventListener('click',   () => showScreen('home'));
    document.getElementById('to-register')?.addEventListener('click',   () => showScreen('register'));
    document.getElementById('to-login')?.addEventListener('click',      () => showScreen('login'));

    // Go to chart
    document.getElementById('go-chart-btn')?.addEventListener('click',  () => showScreen('chart'));

    // Modals
    document.getElementById('close-profile-modal')?.addEventListener('click', () => document.getElementById('member-profile-modal')?.classList.add('hidden'));
    document.getElementById('close-expiry-modal')?.addEventListener('click',  () => document.getElementById('expiry-modal')?.classList.add('hidden'));
    document.getElementById('close-qr-modal')?.addEventListener('click',      () => document.getElementById('qr-modal')?.classList.add('hidden'));
}

// ==========================================
// 会員登録
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('register-submit')?.addEventListener('click', () => {
        const username = document.getElementById('reg-username').value.trim();
        const lineName = document.getElementById('reg-linename').value.trim();
        const password = document.getElementById('reg-password').value.trim();
        const coffee   = document.getElementById('reg-coffee').value.trim();
        const tea      = document.getElementById('reg-tea').value.trim();
        const bio      = document.getElementById('reg-bio').value.trim();
        const icon     = document.querySelector('input[name="reg-icon"]:checked')?.value || '☕';

        if (!username || !password || !lineName) { alert('ユーザー名・LINE登録名・パスワードは必須です！'); return; }
        if (getUserData(username)) { alert('そのユーザー名はすでに使われています。'); return; }
        const pending = getPending();
        if (pending.some(u => u.username === username)) { alert('そのユーザー名はすでに使われています。'); return; }

        pending.push({ username, lineName, password, icon, coffee, tea, bio, registeredAt: new Date().toISOString() });
        savePending(pending);
        alert('登録申請を送りました！\n管理者の承認をお待ちください。承認後にログインできます。');
        showScreen('login');
    });
});

// ==========================================
// ログイン・ログアウト
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('login-submit')?.addEventListener('click', () => {
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value.trim();
        const userData = getUserData(username);

        if (userData && userData.password === password) {
            const warned = ls('barista_warned_users') || [];
            if (warned.includes(username)) {
                alert('カフェプロジェクトの構成員であることが確認できませんでした。');
                return;
            }
            currentUser = userData;
            persistSession(currentUser);
            renderHome();
            showScreen('home');
            return;
        }
        const pending = getPending();
        if (pending.some(u => u.username === username && u.password === password)) {
            alert('ただいま承認待ちです。管理者の承認後にログインできます。');
            return;
        }
        alert('ユーザー名またはパスワードが正しくありません。');
    });

    document.getElementById('logout-btn')?.addEventListener('click', () => {
        currentUser = null;
        clearSession();
        renderHome();
        showScreen('home');
    });
});

// ==========================================
// マイページ
// ==========================================
function updateMypageDisplay() {
    if (!currentUser) return;
    const el = (id) => document.getElementById(id);
    el('user-display-name')  && (el('user-display-name').textContent   = currentUser.username);
    el('user-display-icon')  && (el('user-display-icon').textContent   = currentUser.icon    || '☕');
    el('user-display-coffee')&& (el('user-display-coffee').textContent = currentUser.coffee  || '未設定');
    el('user-display-tea')   && (el('user-display-tea').textContent    = currentUser.tea     || '未設定');
    el('user-display-bio')   && (el('user-display-bio').textContent    = currentUser.bio     || '未設定');
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('edit-username-btn')?.addEventListener('click', () => {
        const newName = prompt('新しいユーザー名を入力してください:');
        if (!newName?.trim() || newName.trim() === currentUser.username) return;
        const trimmed = newName.trim();
        if (getUserData(trimmed)) { alert('そのユーザー名はすでに使われています。'); return; }
        localStorage.removeItem('user_' + currentUser.username);
        currentUser.username = trimmed;
        saveUserData(currentUser);
        persistSession(currentUser);
        updateMypageDisplay();
        alert('ユーザー名を変更しました！');
    });

    document.getElementById('edit-profile-btn')?.addEventListener('click', openEditProfileModal);

    document.getElementById('go-admin-btn')?.addEventListener('click', () => {
        const pass = prompt('管理者パスワードを入力してください:');
        if (pass === 'hok26barisup') { renderAdminPage(); showScreen('admin'); }
        else alert('パスワードが違います。');
    });
});

// プロフィール編集
function openEditProfileModal() {
    if (!currentUser) return;
    const el = (id) => document.getElementById(id);
    document.querySelectorAll('input[name="edit-icon"]').forEach(r => { r.checked = r.value === (currentUser.icon || '☕'); });
    if (el('edit-coffee')) el('edit-coffee').value = currentUser.coffee || '';
    if (el('edit-tea'))    el('edit-tea').value    = currentUser.tea    || '';
    if (el('edit-bio'))    el('edit-bio').value    = currentUser.bio    || '';
    el('edit-profile-modal')?.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('save-edit-profile')?.addEventListener('click', () => {
        const icon = document.querySelector('input[name="edit-icon"]:checked')?.value || currentUser.icon;
        currentUser.icon   = icon;
        currentUser.coffee = document.getElementById('edit-coffee')?.value.trim() || '';
        currentUser.tea    = document.getElementById('edit-tea')?.value.trim()    || '';
        currentUser.bio    = document.getElementById('edit-bio')?.value.trim()    || '';
        saveUserData(currentUser);
        persistSession(currentUser);
        updateMypageDisplay();
        document.getElementById('edit-profile-modal')?.classList.add('hidden');
        alert('プロフィールを更新しました！');
    });
    document.getElementById('cancel-edit-profile')?.addEventListener('click', () => {
        document.getElementById('edit-profile-modal')?.classList.add('hidden');
    });
});

// ==========================================
// QRコード
// ==========================================
function openQRModal() {
    const url = ls('barista_app_url') || '';
    if (!url) {
        alert('管理者ページの「設定」タブでアプリURLを設定してください。');
        return;
    }
    const img = document.getElementById('qr-img');
    const display = document.getElementById('qr-url-display');
    if (img) img.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(url)}`;
    if (display) display.textContent = url;
    document.getElementById('qr-modal')?.classList.remove('hidden');
}

// ==========================================
// メニュー選定
// ==========================================
function getIceOptions()   { return ls('barista_vote_options_ice')  || DEFAULT_ICE_OPTIONS; }
function getHotOptions()   { return ls('barista_vote_options_hot')  || DEFAULT_HOT_OPTIONS; }
function getConcept()      { return ls('barista_concept')           || DEFAULT_CONCEPT; }
function getVotesIce()     { return ls(ICE_VOTES_KEY)               || {}; }
function getVotesHot()     { return ls(HOT_VOTES_KEY)               || {}; }
function getDeadline(type) { return ls(`barista_deadline_${type}`)  || DEFAULT_DEADLINE; }
function isEnded(type)     { return Date.now() > new Date(getDeadline(type)).getTime(); }

function getWinner(votes, options) {
    const counts = {};
    options.forEach(o => counts[o] = 0);
    Object.values(votes).forEach(v => { if (counts[v] !== undefined) counts[v]++; });
    const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]);
    return sorted[0]?.[1] > 0 ? sorted[0][0] : null;
}

function renderMenuScreen() {
    renderConceptBanner();
    renderVoteResults('ice');
    renderVoteResults('hot');
    renderTimeline();
}

function renderConceptBanner() {
    const c = getConcept();
    const el = document.getElementById('concept-banner');
    if (el) el.innerHTML = `<h3>☕ 次回カフェ: 「${c.title}」</h3><p>開催日: ${c.date}　|　${c.text}</p>`;
}

function renderVoteResults(type) {
    const votes   = type === 'ice' ? getVotesIce() : getVotesHot();
    const options = type === 'ice' ? getIceOptions() : getHotOptions();
    const ended   = isEnded(type);
    const winner  = ended ? getWinner(votes, options) : null;
    const total   = Object.keys(votes).length;
    const myVote  = currentUser ? votes[currentUser.username] : null;

    const container = document.getElementById(`vote-results-${type}`);
    const myVoteTag = document.getElementById(`my-vote-${type}`);
    const cancelBtn = document.getElementById(`cancel-vote-${type}-btn`);
    const finalEl   = document.getElementById(`final-result-${type}`);

    const counts = {};
    options.forEach(o => counts[o] = 0);
    Object.values(votes).forEach(v => { if (counts[v] !== undefined) counts[v]++; });

    if (container) {
        container.innerHTML = total === 0
            ? '<p class="empty-vote-text">まだ投票がありません。</p>'
            : options.map(opt => {
                const pct = Math.round((counts[opt] / total) * 100);
                const isWin = ended && opt === winner;
                return `<div class="vote-bar-container ${isWin ? 'winner-bar' : ''}">
                    <div class="vote-bar-label">
                        <span>${isWin ? '🏆 ' : ''}${opt}</span>
                        <span>${counts[opt]}票 (${pct}%)</span>
                    </div>
                    <div class="vote-bar-bg"><div class="vote-bar-fill ${isWin ? 'winner-fill' : ''}" style="width:${pct}%;"></div></div>
                </div>`;
            }).join('');
    }

    if (myVoteTag) {
        if (myVote) { myVoteTag.textContent = `あなたの投票: ${myVote}`; myVoteTag.style.display='block'; }
        else myVoteTag.style.display = 'none';
    }
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !myVote || ended);

    if (finalEl) {
        if (ended && winner) {
            finalEl.classList.remove('hidden');
            finalEl.innerHTML = `<div class="final-result-box">🏆 最終結果: <strong>${winner}</strong></div>`;
        } else { finalEl.classList.add('hidden'); }
    }

    // FABボタン表示制御
    const fab = document.getElementById(`fab-vote-${type}`);
    if (fab) fab.classList.toggle('hidden', ended);
}

function openVoteModal(type) {
    const options = type === 'ice' ? getIceOptions() : getHotOptions();
    const votes   = type === 'ice' ? getVotesIce() : getVotesHot();
    const myVote  = currentUser ? votes[currentUser.username] : null;
    const cid = `${type}-vote-options`;
    const mid = `vote-${type}-modal`;
    const optEl = document.getElementById(cid);
    if (optEl) optEl.innerHTML = options.map(opt =>
        `<label class="vote-option-label ${myVote===opt?'selected':''}">
            <input type="radio" name="vote-${type}" value="${opt}" ${myVote===opt?'checked':''}>
            <span>${opt}</span>
        </label>`
    ).join('');
    document.getElementById(mid)?.classList.remove('hidden');
}

function submitVote(type) {
    if (isEnded(type)) { alert('この投票は締め切られました。'); return; }
    const sel = document.querySelector(`input[name="vote-${type}"]:checked`);
    if (!sel) { alert('候補を選択してください！'); return; }
    const votes = type === 'ice' ? getVotesIce() : getVotesHot();
    votes[currentUser.username] = sel.value;
    ls(type === 'ice' ? ICE_VOTES_KEY : HOT_VOTES_KEY, votes);
    document.getElementById(`vote-${type}-modal`)?.classList.add('hidden');
    renderVoteResults(type);
    alert('投票しました！再投票でいつでも変更できます。');
}

function cancelVote(type) {
    const votes = type === 'ice' ? getVotesIce() : getVotesHot();
    delete votes[currentUser.username];
    ls(type === 'ice' ? ICE_VOTES_KEY : HOT_VOTES_KEY, votes);
    renderVoteResults(type);
}

// カウントダウン
function fmtCountdown(type) {
    const d = new Date(getDeadline(type)).getTime() - Date.now();
    if (d < 0) return '受付終了';
    return `${Math.floor(d/86400000)}日 ${Math.floor(d%86400000/3600000)}時間 ${Math.floor(d%3600000/60000)}分`;
}
setInterval(() => {
    const i = document.getElementById('time-left-ice');
    const h = document.getElementById('time-left-hot');
    if (i) i.textContent = fmtCountdown('ice');
    if (h) h.textContent = fmtCountdown('hot');
}, 1000);

// タイムライン投稿
let currentReplyPostIndex = null;

function renderTimeline() {
    const posts    = ls('barista_timeline') || [];
    const timeline = document.getElementById('timeline');
    if (!timeline) return;
    if (posts.length === 0) {
        timeline.innerHTML = '<p class="empty-text" style="text-align:center;margin-top:20px;">まだ投稿がありません。最初のアイデアを投稿しよう！</p>';
        return;
    }
    timeline.innerHTML = [...posts].reverse().map((post, i) => {
        const realIdx = posts.length - 1 - i;
        const isLiked = currentUser && post.likedBy.includes(currentUser.username);
        const titleHTML = post.title ? `<div class="post-title-tag">${post.title}</div>` : '';
        const date = new Date(post.timestamp).toLocaleDateString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
        const replies = post.replies || [];
        const repliesHTML = replies.length > 0
            ? `<div class="replies-section" id="replies-${realIdx}">
                ${replies.map(r=>`<div class="reply-card">
                    <span class="reply-icon">${r.icon||'☕'}</span>
                    <div class="reply-body"><span class="reply-author">${r.username}</span><span class="reply-text">${r.text.replace(/\n/g,'<br>')}</span></div>
                </div>`).join('')}
               </div>`
            : '';
        return `<div class="post-card">
            <div class="post-header">
                <div class="post-icon" onclick="showMemberProfile('${post.username}')" style="cursor:pointer;">${post.icon||'☕'}</div>
                <div class="post-meta"><div class="post-author">${post.username}</div><div class="post-date">${date}</div></div>
            </div>
            ${titleHTML}
            <div class="post-text">${post.text.replace(/\n/g,'<br>')}</div>
            ${repliesHTML}
            <div class="post-footer">
                <button class="reply-btn" onclick="openReplyModal(${realIdx})">💬 返信 (${replies.length})</button>
                <button class="like-btn ${isLiked?'liked':''}" onclick="toggleLike(${realIdx})">♥ ${post.likedBy.length}</button>
            </div>
        </div>`;
    }).join('');
}

window.toggleLike = function(index) {
    if (!currentUser) return;
    const posts = ls('barista_timeline') || [];
    const post  = posts[index];
    const idx   = post.likedBy.indexOf(currentUser.username);
    if (idx === -1) post.likedBy.push(currentUser.username); else post.likedBy.splice(idx, 1);
    ls('barista_timeline', posts);
    renderTimeline();
};

window.openReplyModal = function(index) {
    currentReplyPostIndex = index;
    const posts = ls('barista_timeline') || [];
    const post  = posts[index];
    const info  = document.getElementById('reply-to-info');
    if (info) info.innerHTML = `<span class="reply-to-icon">${post.icon||'☕'}</span> <strong>${post.username}</strong>への返信`;
    const ta = document.getElementById('reply-text');
    if (ta) ta.value = '';
    document.getElementById('reply-modal')?.classList.remove('hidden');
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('submit-reply')?.addEventListener('click', () => {
        const text = document.getElementById('reply-text')?.value.trim();
        if (!text || currentReplyPostIndex === null) return;
        const posts = ls('barista_timeline') || [];
        if (!posts[currentReplyPostIndex].replies) posts[currentReplyPostIndex].replies = [];
        posts[currentReplyPostIndex].replies.push({
            username: currentUser.username, icon: currentUser.icon, text, timestamp: Date.now()
        });
        ls('barista_timeline', posts);
        document.getElementById('reply-modal')?.classList.add('hidden');
        renderTimeline();
    });
    document.getElementById('cancel-reply')?.addEventListener('click', () => {
        document.getElementById('reply-modal')?.classList.add('hidden');
    });

    // 投稿
    document.getElementById('fab-post')?.addEventListener('click', () => document.getElementById('post-modal')?.classList.remove('hidden'));
    document.getElementById('cancel-post')?.addEventListener('click', () => document.getElementById('post-modal')?.classList.add('hidden'));
    document.getElementById('submit-post')?.addEventListener('click', () => {
        const title = document.getElementById('post-title')?.value.trim();
        const text  = document.getElementById('post-text')?.value.trim();
        if (!text) { alert('内容を入力してください！'); return; }
        const posts = ls('barista_timeline') || [];
        posts.push({ id:Date.now().toString(), username:currentUser.username, icon:currentUser.icon,
                     title:title||null, text, likedBy:[], replies:[], timestamp:Date.now() });
        ls('barista_timeline', posts);
        document.getElementById('post-title').value = '';
        document.getElementById('post-text').value  = '';
        document.getElementById('post-modal')?.classList.add('hidden');
        renderTimeline();
    });

    // 投票FAB
    document.getElementById('fab-vote-ice')?.addEventListener('click', () => openVoteModal('ice'));
    document.getElementById('fab-vote-hot')?.addEventListener('click', () => openVoteModal('hot'));
    document.getElementById('cancel-vote-ice')?.addEventListener('click', () => document.getElementById('vote-ice-modal')?.classList.add('hidden'));
    document.getElementById('cancel-vote-hot')?.addEventListener('click', () => document.getElementById('vote-hot-modal')?.classList.add('hidden'));
    document.getElementById('submit-vote-ice')?.addEventListener('click', () => submitVote('ice'));
    document.getElementById('submit-vote-hot')?.addEventListener('click', () => submitVote('hot'));
    document.getElementById('cancel-vote-ice-btn')?.addEventListener('click', () => cancelVote('ice'));
    document.getElementById('cancel-vote-hot-btn')?.addEventListener('click', () => cancelVote('hot'));
});

// ==========================================
// バリスタ（メンバー名鑑）
// ==========================================
function renderMemberGrid() {
    const users = getAllUsers();
    const grid  = document.getElementById('member-grid');
    if (!grid) return;
    grid.innerHTML = users.length === 0
        ? '<p class="empty-text">まだメンバーがいません。</p>'
        : users.map(u => `<div class="member-card" onclick="showMemberProfile('${u.username}')">
            <div class="member-avatar">${u.icon||'☕'}</div>
            <div class="member-name">${u.username}</div>
          </div>`).join('');
}

window.showMemberProfile = function(username) {
    const d = getUserData(username);
    if (!d) return;
    document.getElementById('modal-member-icon').textContent   = d.icon    || '☕';
    document.getElementById('modal-member-name').textContent   = d.username;
    document.getElementById('modal-member-coffee').textContent = d.coffee  || '未設定';
    document.getElementById('modal-member-tea').textContent    = d.tea     || '未設定';
    document.getElementById('modal-member-bio').textContent    = d.bio     || '未設定';
    document.getElementById('member-profile-modal')?.classList.remove('hidden');
};

// ==========================================
// イベント参加
// ==========================================
function getLeaders()  { return ls(LEADERS_KEY)  || []; }
function getWorkshop() { return ls(WORKSHOP_KEY) || []; }

function renderEventScreen() {
    const leaders    = getLeaders();
    const workshop   = getWorkshop();
    const inLeaders  = currentUser && leaders.some(l => l.username === currentUser.username);
    const myWorkshop = currentUser && workshop.find(w => w.username === currentUser.username);

    renderParticipantList('leaders-participant-list', leaders, null);
    const jlBtn = document.getElementById('join-leaders-btn');
    const clBtn = document.getElementById('cancel-leaders-btn');
    if (jlBtn) { jlBtn.textContent = inLeaders ? '✅ 参加中' : 'リーダーズに立候補する'; jlBtn.disabled = !!inLeaders; }
    if (clBtn) clBtn.classList.toggle('hidden', !inLeaders);

    renderParticipantList('workshop-participant-list', workshop, 'role');
    const jwBtn = document.getElementById('join-workshop-btn');
    const cwBtn = document.getElementById('cancel-workshop-btn');
    if (jwBtn) { jwBtn.textContent = myWorkshop ? `✅ 参加中（${myWorkshop.role}）` : '講習会に申し込む'; jwBtn.disabled = !!myWorkshop; }
    if (cwBtn) cwBtn.classList.toggle('hidden', !myWorkshop);
}

function renderParticipantList(id, participants, roleField) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = participants.length === 0
        ? '<p class="participant-empty">まだ参加者がいません。</p>'
        : `<p class="participant-label">参加者 ${participants.length}名</p>
           <div class="participant-chips">${participants.map(p=>
               `<span class="participant-chip">${p.icon||'☕'} ${p.username}${roleField?' ('+p[roleField]+')':''}</span>`
           ).join('')}</div>`;
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('join-leaders-btn')?.addEventListener('click', () => {
        if (!confirm('リーダーズに立候補しますか？')) return;
        const arr = getLeaders();
        if (arr.some(l=>l.username===currentUser.username)) return;
        arr.push({username:currentUser.username,icon:currentUser.icon,lineName:currentUser.lineName,joinedAt:new Date().toLocaleDateString('ja-JP')});
        ls(LEADERS_KEY, arr);
        renderEventScreen();
        alert('立候補しました！');
    });
    document.getElementById('cancel-leaders-btn')?.addEventListener('click', () => {
        if (!confirm('参加を取り消しますか？')) return;
        ls(LEADERS_KEY, getLeaders().filter(l=>l.username!==currentUser.username));
        renderEventScreen();
    });
    document.getElementById('join-workshop-btn')?.addEventListener('click', () => {
        const role = document.querySelector('input[name="workshop-role"]:checked')?.value || '参加者';
        if (!confirm(`「${role}」枠で申し込みますか？`)) return;
        const arr = getWorkshop().filter(w=>w.username!==currentUser.username);
        arr.push({username:currentUser.username,icon:currentUser.icon,lineName:currentUser.lineName,role,joinedAt:new Date().toLocaleDateString('ja-JP')});
        ls(WORKSHOP_KEY, arr);
        renderEventScreen();
        alert(`「${role}」枠で申し込みました！`);
    });
    document.getElementById('cancel-workshop-btn')?.addEventListener('click', () => {
        if (!confirm('参加を取り消しますか？')) return;
        ls(WORKSHOP_KEY, getWorkshop().filter(w=>w.username!==currentUser.username));
        renderEventScreen();
    });
});

// ==========================================
// 講習会ガイド
// ==========================================
const GUIDES = [
    { id:'coffee-maker', title:'コーヒーメーカーの使い方', icon:'☕',
      keywords:['コーヒー','メーカー','使い方','機械'],
      content:`<div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>フィルターをセット</h4><p>ペーパーフィルターをドリッパーにセットし、一度お湯で湿らせて紙の匂いを取ります。</p></div></div>
<div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>コーヒー粉を入れる</h4><p>1杯(150ml)あたり約10〜12gの粉を入れ、表面を均します。</p></div></div>
<div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>水をタンクに入れる</h4><p>必要杯数分の水を水タンクに入れます。</p></div></div>
<div class="guide-step"><div class="step-num">4</div><div class="step-content"><h4>スイッチON！</h4><p>電源を入れてスタートを押します。抽出完了まで約5〜8分待ちます。</p></div></div>
<div class="guide-step"><div class="step-num">5</div><div class="step-content"><h4>後片付け</h4><p>抽出後はすぐにフィルターと粉を捨て、ドリッパーをすすいで清潔に保ちます。</p></div></div>
<div class="guide-tip">💡 蒸らし(20〜30秒)をしっかり行うと、より豊かな風味になります！</div>` },
    { id:'ice-coffee', title:'アイスコーヒーの作り方', icon:'🧊',
      keywords:['アイス','コーヒー','冷たい'],
      content:`<div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>コーヒーを濃く淹れる</h4><p>通常の2倍の濃度で抽出します（水の量を半分にして、粉の量は同じ）。</p></div></div>
<div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>氷を入れたピッチャーへ注ぐ</h4><p>大量の氷を入れたピッチャーに直接注ぎます。急冷することで風味が逃げません。</p></div></div>
<div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>よくかき混ぜて完成</h4><p>全体が均一に冷えるようにかき混ぜたらグラスに注いでご提供ください。</p></div></div>
<div class="guide-tip">💡 浅煎り豆（エチオピアなど）はアイスにするとフルーティーさが際立ちます！</div>` },
    { id:'tea-brewing', title:'紅茶の淹れ方', icon:'🫖',
      keywords:['紅茶','ティー','お茶','淹れ方'],
      content:`<div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>ポットを温める</h4><p>急須やティーポットに熱湯を入れて温め、水気を捨てます。</p></div></div>
<div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>茶葉を計る</h4><p>1カップ(150ml)あたりティースプーン1杯（約2.5g）の茶葉を使います。</p></div></div>
<div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>熱湯を注いで蒸らす</h4><p>沸騰したばかりの熱湯（100℃）を静かに注ぎ、ふたをして3〜5分蒸らします。</p></div></div>
<div class="guide-step"><div class="step-num">4</div><div class="step-content"><h4>注ぐ</h4><p>茶こしを使いながら均等にカップへ注ぎます。</p></div></div>
<div class="guide-tip">💡 アールグレイにはレモンをひとしぼり！ミルクティーはミルクを先に入れると馴染みやすい。</div>` },
    { id:'cleaning', title:'機器のお手入れ方法', icon:'🧼',
      keywords:['掃除','洗浄','クリーニング','お手入れ','メンテナンス'],
      content:`<div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>使用後すぐに洗う</h4><p>コーヒーの成分は時間が経つと固まります。使用後はできるだけ早く洗いましょう。</p></div></div>
<div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>中性洗剤で洗浄</h4><p>ドリッパー・カラフェなどは中性洗剤とスポンジで丁寧に洗います。</p></div></div>
<div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>乾燥させる</h4><p>水気を布巾で拭き取り、逆さにして自然乾燥させます。</p></div></div>
<div class="guide-tip">💡 週1回はクエン酸洗浄（コーヒーメーカーのタンク）を行うと衛生的です。</div>` }
];

function renderGuideList(query) {
    const filtered = query
        ? GUIDES.filter(g=>g.keywords.some(k=>k.includes(query))||g.title.includes(query))
        : GUIDES;
    const el = document.getElementById('guide-list');
    if (!el) return;
    el.innerHTML = filtered.length===0
        ? '<p class="empty-text">該当するガイドが見つかりませんでした。</p>'
        : filtered.map(g=>`<div class="list-item" onclick="openGuideDetail('${g.id}')">
            <span class="list-icon">${g.icon}</span>
            <span class="list-label">${g.title}</span>
            <span class="list-chevron">›</span>
          </div>`).join('');
}

window.openGuideDetail = function(id) {
    const g = GUIDES.find(g=>g.id===id);
    if (!g) return;
    document.getElementById('guide-detail-title').textContent = g.title;
    document.getElementById('guide-detail-content').innerHTML = g.content;
    showScreen('guide-detail');
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('guide-search')?.addEventListener('input', e=>renderGuideList(e.target.value.trim()));
});

// ==========================================
// ドリンクマニュアル
// ==========================================
const MANUALS = [
    { id:'espresso',   title:'エスプレッソ',     icon:'☕', keywords:['エスプレッソ','espresso','濃い'],
      content:`<div class="manual-hero">☕</div><div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>豆を細挽きにする</h4><p>エスプレッソ用の極細挽き（グラニュー糖より細かい）にします。</p></div></div><div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>タンピング</h4><p>ポルタフィルターに粉を入れ、タンパーで15〜20kgの力で均等に押し固めます。</p></div></div><div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>抽出</h4><p>マシンにセットして抽出ボタンを押します。約25〜30秒で30ml抽出されます。</p></div></div><div class="guide-tip">💡 クレマ（表面の泡）が均一にできていたら成功！</div>` },
    { id:'latte',      title:'カフェラテ',         icon:'🥛', keywords:['ラテ','ミルク','カフェラテ'],
      content:`<div class="manual-hero">🥛</div><div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>エスプレッソを抽出</h4><p>エスプレッソの手順で30mlを抽出します。</p></div></div><div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>ミルクをスチーム</h4><p>スチームワンドで牛乳を60〜65℃に温め、マイクロフォームを作ります。</p></div></div><div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>ミルクを注ぐ</h4><p>エスプレッソにミルクをゆっくり注ぎます。比率は1：3が目安。</p></div></div><div class="guide-tip">💡 ラテアートに挑戦するならミルクをきめ細かく！</div>` },
    { id:'ice-latte',  title:'アイスカフェラテ',   icon:'🧊', keywords:['アイス','ラテ','冷たい'],
      content:`<div class="manual-hero">🧊</div><div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>グラスに氷を入れる</h4><p>グラスに大きめの氷をたっぷり入れます。</p></div></div><div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>冷たいミルクを注ぐ</h4><p>冷蔵庫から出したての牛乳を120ml注ぎます。</p></div></div><div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>エスプレッソを上から注ぐ</h4><p>ダブルエスプレッソ(60ml)を氷の上からゆっくり注ぎます。</p></div></div><div class="guide-tip">💡 混ぜてから飲むと味が均一に。お好みで！</div>` },
    { id:'tea-latte',  title:'ティーラテ',         icon:'🫖', keywords:['ティー','ラテ','お茶','紅茶'],
      content:`<div class="manual-hero">🫖</div><div class="guide-step"><div class="step-num">1</div><div class="step-content"><h4>濃いめに紅茶を淹れる</h4><p>茶葉を1.5倍にして5分しっかり蒸らします。</p></div></div><div class="guide-step"><div class="step-num">2</div><div class="step-content"><h4>ミルクを温める</h4><p>牛乳を60℃程度に温めます。</p></div></div><div class="guide-step"><div class="step-num">3</div><div class="step-content"><h4>ブレンドして完成</h4><p>紅茶1：ミルク1の比率でブレンド。お好みでシロップを加えます。</p></div></div><div class="guide-tip">💡 アールグレイを使うと本格ティーラテに！</div>` }
];

let currentManualId = null;
function renderManualList(query) {
    const filtered = query
        ? MANUALS.filter(m=>m.keywords.some(k=>k.includes(query))||m.title.includes(query))
        : MANUALS;
    const el = document.getElementById('manual-list');
    if (!el) return;
    el.innerHTML = filtered.length===0
        ? '<p class="empty-text">該当するドリンクが見つかりませんでした。</p>'
        : filtered.map(m=>`<div class="list-item" onclick="openManualDetail('${m.id}')">
            <span class="list-icon">${m.icon}</span>
            <span class="list-label">${m.title}</span>
            <span class="list-chevron">›</span>
          </div>`).join('');
}

window.openManualDetail = function(id) {
    const m = MANUALS.find(m=>m.id===id);
    if (!m) return;
    currentManualId = id;
    document.getElementById('manual-detail-title').textContent = m.title;
    document.getElementById('manual-detail-content').innerHTML = m.content;
    showScreen('manual-detail');
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('manual-search')?.addEventListener('input', e=>renderManualList(e.target.value.trim()));
    document.getElementById('line-share-btn')?.addEventListener('click', () => {
        const m = MANUALS.find(m=>m.id===currentManualId);
        const text = encodeURIComponent(`【バリサポ】${m?m.title:'ドリンク'}の作り方をチェック！`);
        window.open(`https://line.me/R/msg/text/?${text}`, '_blank');
    });
    document.getElementById('notice-line-share-btn')?.addEventListener('click', () => {
        const notices = ls('barista_notices') || DEFAULT_NOTICES;
        const n = notices.find(x => x.id === currentNoticeId);
        const title = n ? n.title : 'お知らせ';
        const body  = n ? n.content.substring(0, 100).replace(/\n/g, ' ') : '';
        const text  = encodeURIComponent(`【バリサポ お知らせ】${title}\n${body}${body.length >= 100 ? '…' : ''}`);
        window.open(`https://line.me/R/msg/text/?${text}`, '_blank');
    });
});

// ==========================================
// 在庫
// ==========================================
function renderInventory() {
    const inv = ls('barista_inventory') || DEFAULT_INVENTORY;
    const el = document.getElementById('inventory-updated');
    if (el) el.textContent = inv.updatedAt || '-';
    function renderItems(items, cid) {
        const container = document.getElementById(cid);
        if (!container) return;
        container.innerHTML = items.map(item =>
            `<div class="inventory-item" onclick="showExpiry('${item.name}','${item.expiry}','${item.amount}')">
                <span class="inv-name">${item.name}</span>
                <span class="inv-amount">${item.amount}</span>
                <span class="inv-chevron">›</span>
            </div>`
        ).join('') || '<p class="empty-text">データなし</p>';
    }
    renderItems(inv.items.filter(i=>i.category==='coffee'), 'inventory-coffee');
    renderItems(inv.items.filter(i=>i.category==='tea'),    'inventory-tea');
}

window.showExpiry = function(name, expiry, amount) {
    document.getElementById('expiry-item-name').textContent = name;
    document.getElementById('expiry-date').textContent      = expiry;
    document.getElementById('expiry-amount').textContent    = amount;
    document.getElementById('expiry-modal')?.classList.remove('hidden');
};

// ==========================================
// 管理者ページ
// ==========================================
function renderAdminPage() {
    renderAdminMembers();
    renderAdminEvents();
    renderAdminContent();
    renderAdminSettings();
    renderAdminInventoryForm();
}

function renderAdminMembers() {
    // 承認待ちユーザー
    const pending = getPending();
    const pendingEl = document.getElementById('admin-pending-list');
    if (pendingEl) {
        pendingEl.innerHTML = pending.length===0
            ? '<p class="empty-text">承認待ちのユーザーはいません。</p>'
            : pending.map((u,i)=>`<div class="pending-item">
                <div>
                    <strong>${u.icon||'☕'} ${u.username}</strong>
                    <span class="pending-line">LINE: ${u.lineName||'-'}</span>
                </div>
                <div class="pending-actions">
                    <button class="approve-btn" onclick="approveUser(${i})">承認</button>
                    <button class="reject-btn" onclick="rejectUser(${i})">却下</button>
                </div>
              </div>`).join('');
    }

    // 既存会員
    const users  = getAllUsers();
    const warned = ls('barista_warned_users') || [];
    const listEl = document.getElementById('admin-user-list');
    if (listEl) {
        listEl.innerHTML = users.length===0
            ? '<p class="empty-text">会員が登録されていません。</p>'
            : `<table class="admin-table">
                <tr><th>アイコン</th><th>ユーザー名</th><th>LINE名</th><th>操作</th></tr>
                ${users.map(u=>`<tr ${warned.includes(u.username)?'style="background:#fff0f0;"':''}>
                    <td>${u.icon||'☕'}</td>
                    <td>${u.username}${warned.includes(u.username)?' ⚠️':''}</td>
                    <td>${u.lineName||'-'}</td>
                    <td><button class="admin-action-btn danger" onclick="warnUser('${u.username}')">警告</button></td>
                </tr>`).join('')}
               </table>`;
    }
}

window.approveUser = function(index) {
    const pending = getPending();
    const user    = pending[index];
    if (!user) return;
    if (getUserData(user.username)) {
        alert('同名のユーザーが既に存在します。');
        pending.splice(index,1);
        savePending(pending);
        renderAdminMembers();
        return;
    }
    saveUserData(user);
    pending.splice(index,1);
    savePending(pending);
    renderAdminMembers();
    alert(`「${user.username}」を承認しました！`);
};

window.rejectUser = function(index) {
    const pending = getPending();
    if (!confirm(`「${pending[index]?.username}」の申請を却下しますか？`)) return;
    pending.splice(index,1);
    savePending(pending);
    renderAdminMembers();
};

window.warnUser = function(username) {
    if (!confirm(`「${username}」に警告を送り、アクセスを制限しますか？`)) return;
    const warned = ls('barista_warned_users') || [];
    if (!warned.includes(username)) warned.push(username);
    ls('barista_warned_users', warned);
    renderAdminMembers();
    alert(`「${username}」への警告を設定しました。`);
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('admin-warn-btn')?.addEventListener('click', () => {
        const u = document.getElementById('admin-warn-username')?.value.trim();
        if (!u) { alert('ユーザー名を入力してください。'); return; }
        warnUser(u);
    });
});

function renderAdminEvents() {
    const leaders  = getLeaders();
    const workshop = getWorkshop();
    const leaderEl = document.getElementById('admin-leaders-list');
    const workshopEl = document.getElementById('admin-workshop-list');
    if (leaderEl) leaderEl.innerHTML = leaders.length===0 ? '<p class="empty-text">参加者なし</p>'
        : `<table class="admin-table"><tr><th>ユーザー</th><th>LINE名</th><th>参加日</th></tr>
           ${leaders.map(l=>`<tr><td>${l.icon||'☕'} ${l.username}</td><td>${l.lineName||'-'}</td><td>${l.joinedAt}</td></tr>`).join('')}</table>`;
    if (workshopEl) workshopEl.innerHTML = workshop.length===0 ? '<p class="empty-text">参加者なし</p>'
        : `<table class="admin-table"><tr><th>ユーザー</th><th>LINE名</th><th>枠</th><th>参加日</th></tr>
           ${workshop.map(w=>`<tr><td>${w.icon||'☕'} ${w.username}</td><td>${w.lineName||'-'}</td><td>${w.role}</td><td>${w.joinedAt}</td></tr>`).join('')}</table>`;
}

function renderAdminContent() {
    const concept = getConcept();
    const setVal = (id, val) => { const el=document.getElementById(id); if(el) el.value=val; };
    setVal('admin-concept-title', concept.title);
    setVal('admin-concept-date',  concept.date);
    setVal('admin-concept-text',  concept.text);
    setVal('admin-ice-options', getIceOptions().join('\n'));
    setVal('admin-hot-options', getHotOptions().join('\n'));

    // お知らせ一覧を動的挿入（HTMLに専用divがないため）
    const notices = ls('barista_notices') || DEFAULT_NOTICES;
    const noticeTitleEl = document.getElementById('admin-notice-title');
    if (noticeTitleEl) {
        let listWrapper = document.getElementById('admin-notices-dynamic-list');
        if (!listWrapper) {
            listWrapper = document.createElement('div');
            listWrapper.id = 'admin-notices-dynamic-list';
            noticeTitleEl.closest('.admin-section')?.prepend(listWrapper);
        }
        listWrapper.innerHTML = `<p style="font-weight:bold;color:#502200;margin-bottom:8px;">現在のお知らせ</p>`
            + (notices.map((n,i)=>`<div class="admin-post-item">
                <div style="flex:1;min-width:0;"><strong>${n.title}</strong><br><small>${n.date}</small></div>
                <button class="admin-action-btn danger" onclick="deleteNotice(${i})">削除</button>
              </div>`).join('') || '<p class="empty-text">お知らせなし</p>');
    }

    // アーカイブ保存ボタンを動的挿入
    const goArchiveBtn = document.getElementById('go-archive-btn');
    if (goArchiveBtn && !document.getElementById('admin-archive-save-btn')) {
        const saveBtn = document.createElement('button');
        saveBtn.id = 'admin-archive-save-btn';
        saveBtn.className = 'main-btn';
        saveBtn.style.marginBottom = '8px';
        saveBtn.textContent = '💾 現在のデータをアーカイブ保存';
        goArchiveBtn.parentNode?.insertBefore(saveBtn, goArchiveBtn);
        saveBtn.addEventListener('click', () => {
            if (!confirm('現在の投票・コンセプト・投稿数をアーカイブに保存しますか？')) return;
            archiveCafe();
            alert('アーカイブに保存しました！');
        });
    }

    // 投稿一覧（削除用）
    const posts = ls('barista_timeline') || [];
    const postListEl = document.getElementById('admin-post-list');
    if (postListEl) {
        postListEl.innerHTML = posts.length===0 ? '<p class="empty-text">投稿なし</p>'
            : posts.map((p,i)=>`<div class="admin-post-item">
                <div style="flex:1;min-width:0;">${p.icon||'☕'} <strong>${p.username}</strong>: ${(p.title?'['+p.title+'] ':'')}${p.text.substring(0,40)}${p.text.length>40?'...':''}</div>
                <button class="admin-action-btn danger" onclick="deletePost(${i})">削除</button>
              </div>`).join('');
    }
}

window.deleteNotice = function(i) {
    if (!confirm('このお知らせを削除しますか？')) return;
    const notices = ls('barista_notices') || DEFAULT_NOTICES;
    notices.splice(i,1);
    ls('barista_notices', notices);
    renderAdminContent();
};

window.deletePost = function(i) {
    if (!confirm('この投稿を削除しますか？')) return;
    const posts = ls('barista_timeline') || [];
    posts.splice(i,1);
    ls('barista_timeline', posts);
    renderAdminContent();
};

function renderAdminSettings() {
    const setVal = (id, val) => { const el=document.getElementById(id); if(el) el.value=val; };
    setVal('admin-deadline-ice', (getDeadline('ice')||DEFAULT_DEADLINE).substring(0,16));
    setVal('admin-deadline-hot', (getDeadline('hot')||DEFAULT_DEADLINE).substring(0,16));
    setVal('admin-app-url', ls('barista_app_url')||'');
}

function renderAdminInventoryForm() {
    const inv = ls('barista_inventory') || DEFAULT_INVENTORY;
    const el  = document.getElementById('inventory-form-items');
    if (!el) return;
    el.innerHTML = inv.items.map((item,i)=>`
        <div class="inv-form-row" data-index="${i}">
            <input class="inv-form-name"   value="${item.name}"     placeholder="品目名">
            <select class="inv-form-cat">
                <option value="coffee" ${item.category==='coffee'?'selected':''}>☕ 豆</option>
                <option value="tea"    ${item.category==='tea'   ?'selected':''}>🫖 茶葉</option>
            </select>
            <input class="inv-form-amount" value="${item.amount}"   placeholder="量">
            <input class="inv-form-expiry" value="${item.expiry}"   placeholder="賞味期限 YYYY-MM-DD">
            <button class="inv-del-btn" onclick="removeInventoryRow(${i})">✕</button>
        </div>`).join('');
}

window.removeInventoryRow = function(i) {
    const inv = ls('barista_inventory') || DEFAULT_INVENTORY;
    inv.items.splice(i,1);
    ls('barista_inventory', inv);
    renderAdminInventoryForm();
};

document.addEventListener('DOMContentLoaded', () => {
    // コンセプト更新
    document.getElementById('admin-update-concept')?.addEventListener('click', () => {
        const getVal = id => document.getElementById(id)?.value.trim()||'';
        ls('barista_concept', { title:getVal('admin-concept-title'), date:getVal('admin-concept-date'), text:getVal('admin-concept-text') });
        alert('コンセプトを更新しました！');
    });

    // 投票候補更新
    document.getElementById('admin-update-options')?.addEventListener('click', () => {
        const ice = document.getElementById('admin-ice-options')?.value.split('\n').map(s=>s.trim()).filter(Boolean)||[];
        const hot = document.getElementById('admin-hot-options')?.value.split('\n').map(s=>s.trim()).filter(Boolean)||[];
        if (!ice.length||!hot.length) { alert('候補を1つ以上入力してください。'); return; }
        ls('barista_vote_options_ice', ice);
        ls('barista_vote_options_hot', hot);
        alert('投票候補を更新しました！');
    });

    // リセット
    document.getElementById('admin-reset-votes')?.addEventListener('click', () => {
        if (!confirm('投票データをリセットしますか？')) return;
        localStorage.removeItem(ICE_VOTES_KEY);
        localStorage.removeItem(HOT_VOTES_KEY);
        alert('投票データをリセットしました。');
    });
    document.getElementById('admin-reset-timeline')?.addEventListener('click', () => {
        if (!confirm('タイムラインを全削除しますか？')) return;
        localStorage.removeItem('barista_timeline');
        alert('タイムラインをリセットしました。');
        renderAdminContent();
    });
    document.getElementById('admin-reset-events')?.addEventListener('click', () => {
        if (!confirm('イベント参加者データをリセットしますか？')) return;
        localStorage.removeItem(LEADERS_KEY);
        localStorage.removeItem(WORKSHOP_KEY);
        alert('イベント参加者データをリセットしました。');
        renderAdminEvents();
    });

    // お知らせ追加（HTML では admin-update-notice ボタンを流用）
    document.getElementById('admin-update-notice')?.addEventListener('click', () => {
        const title   = document.getElementById('admin-notice-title')?.value.trim();
        const content = document.getElementById('admin-notice-content')?.value.trim();
        if (!title||!content) { alert('タイトルと内容を入力してください。'); return; }
        const notices = ls('barista_notices') || DEFAULT_NOTICES;
        notices.push({ id:'n'+Date.now(), title, content, date:new Date().toLocaleDateString('ja-JP'), active:true });
        ls('barista_notices', notices);
        document.getElementById('admin-notice-title').value   = '';
        document.getElementById('admin-notice-content').value = '';
        renderAdminContent();
        alert('お知らせを追加しました！');
    });

    // 締切設定
    document.getElementById('admin-save-deadlines')?.addEventListener('click', () => {
        const ice = document.getElementById('admin-deadline-ice')?.value;
        const hot = document.getElementById('admin-deadline-hot')?.value;
        if (ice) ls('barista_deadline_ice', ice);
        if (hot) ls('barista_deadline_hot', hot);
        alert('締切日時を保存しました！');
    });

    // アプリURL
    document.getElementById('admin-save-url')?.addEventListener('click', () => {
        const url = document.getElementById('admin-app-url')?.value.trim();
        ls('barista_app_url', url);
        alert('アプリURLを保存しました！');
    });

    // 在庫フォーム
    document.getElementById('admin-add-inventory-item')?.addEventListener('click', () => {
        const inv = ls('barista_inventory') || DEFAULT_INVENTORY;
        inv.items.push({ name:'新しい品目', category:'coffee', amount:'', expiry:'' });
        ls('barista_inventory', inv);
        renderAdminInventoryForm();
    });
    document.getElementById('admin-save-inventory')?.addEventListener('click', () => {
        const rows = document.querySelectorAll('.inv-form-row');
        const items = [...rows].map(row=>({
            name:     row.querySelector('.inv-form-name')?.value.trim()||'',
            category: row.querySelector('.inv-form-cat')?.value||'coffee',
            amount:   row.querySelector('.inv-form-amount')?.value.trim()||'',
            expiry:   row.querySelector('.inv-form-expiry')?.value.trim()||''
        })).filter(i=>i.name);
        const inv = ls('barista_inventory') || DEFAULT_INVENTORY;
        inv.items      = items;
        inv.updatedAt  = new Date().toLocaleDateString('ja-JP');
        ls('barista_inventory', inv);
        alert('在庫を保存しました！');
        renderAdminInventoryForm();
    });

    // アーカイブ
    document.getElementById('admin-archive-btn')?.addEventListener('click', () => {
        if (!confirm('現在の投票・コンセプト・タイムラインをアーカイブに保存しますか？')) return;
        archiveCafe();
        alert('アーカイブに保存しました！');
    });
    document.getElementById('go-archive-btn')?.addEventListener('click', () => { renderArchive(); showScreen('archive'); });

    // 管理者タブ切り替え
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.admin-tab').forEach(t=>t.classList.remove('active'));
            document.querySelectorAll('.admin-tab-content').forEach(c=>c.classList.add('hidden'));
            tab.classList.add('active');
            document.getElementById(`admin-tab-${tab.dataset.tab}`)?.classList.remove('hidden');
        });
    });
});

// ==========================================
// アーカイブ
// ==========================================
function archiveCafe() {
    const archive = ls('barista_cafe_archive') || [];
    const concept  = getConcept();
    const iceVotes = getVotesIce();
    const hotVotes = getVotesHot();
    archive.unshift({
        date:       new Date().toLocaleDateString('ja-JP'),
        concept,
        iceWinner:  getWinner(iceVotes, getIceOptions()),
        hotWinner:  getWinner(hotVotes, getHotOptions()),
        iceTotal:   Object.keys(iceVotes).length,
        hotTotal:   Object.keys(hotVotes).length,
        postCount:  (ls('barista_timeline')||[]).length
    });
    ls('barista_cafe_archive', archive);
}

function renderArchive() {
    const archive = ls('barista_cafe_archive') || [];
    const el = document.getElementById('archive-list');
    if (!el) return;
    el.innerHTML = archive.length===0
        ? '<p class="empty-text">まだアーカイブがありません。</p>'
        : archive.map(a=>`<div class="archive-card">
            <div class="archive-date">${a.date}</div>
            <div class="archive-concept">「${a.concept?.title||'タイトルなし'}」</div>
            <div class="archive-meta">開催日: ${a.concept?.date||'-'}</div>
            <div class="archive-results">
                🧊 アイス優勝: <strong>${a.iceWinner||'未決定'}</strong>（${a.iceTotal}票）<br>
                ♨️ ホット優勝: <strong>${a.hotWinner||'未決定'}</strong>（${a.hotTotal}票）
            </div>
            <div class="archive-meta">投稿数: ${a.postCount}件</div>
          </div>`).join('');
}

// ==========================================
// 初期化
// ==========================================
initDefaults();
setupNav();
if (loadSession()) renderHome();
else renderHome();
showScreen('home');
