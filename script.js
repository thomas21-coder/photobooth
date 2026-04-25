/* ============================================
   KONFIGURASI PHOTOSTRIP
   ============================================ */
const CONFIG = {
    CANVAS_WIDTH: 420,
    PADDING: 15,
    PHOTO_WIDTH: 390,
    PHOTO_HEIGHT: 480,
    PHOTO_GAP: 12,
};
CONFIG.CANVAS_HEIGHT = CONFIG.PADDING * 2 + CONFIG.PHOTO_HEIGHT * 3 + CONFIG.PHOTO_GAP * 2;

const THEME_TEXTS = {
    bucin:   ['I Love You', 'Forever Yours', 'Always'],
    stitch:  ['So Cute!', 'Ohana!', 'Best Day!'],
    minimal: ['01', '02', '03'],
};

const THEME_LABELS = {
    bucin:   'Bucin',
    stitch:  'Cute Stitch',
    minimal: 'Minimal',
};

/* Simbol particles per theme */
const THEME_PARTICLES = {
    bucin:   ['♥', '♡', '✦', '❋', '✧', '♥'],
    stitch:  ['★', '✦', '⋆', '✧', '☆', '★'],
    minimal: ['·', '◦', '∘', '·', '◦', '·'],
};

/* ============================================
   STATE APLIKASI
   ============================================ */
const state = {
    theme: 'bucin',
    stream: null,
    photos: [],
    isCapturing: false,
};

/* ============================================
   REFERENSI DOM
   ============================================ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
    floatingDecor:    $('#floatingDecor'),
    landingScreen:    $('#landingScreen'),
    cameraScreen:     $('#cameraScreen'),
    resultScreen:     $('#resultScreen'),
    startCameraBtn:   $('#startCameraBtn'),
    backBtn:          $('#backBtn'),
    themeBadge:       $('#themeBadge'),
    video:            $('#video'),
    countdownOverlay: $('#countdownOverlay'),
    countdownNum:     $('#countdownNum'),
    flashOverlay:     $('#flashOverlay'),
    captureOk:        $('#captureOk'),
    photoDots:        $('#photoDots'),
    captureBtn:       $('#captureBtn'),
    captureHint:      $('#captureHint'),
    photostripCanvas: $('#photostripCanvas'),
    downloadBtn:      $('#downloadBtn'),
    retryBtn:         $('#retryBtn'),
    toast:            $('#toast'),
};

/* ============================================
   INISIALISASI
   ============================================ */
document.addEventListener('DOMContentLoaded', () => {
    createFloatingDecor();
    setupEventListeners();
});

/* ============================================
   NAVIGASI LAYAR
   ============================================ */
function showScreen(id) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    $(`#${id}`).classList.add('active');
}

/* ============================================
   DEKORASI MENGAMBANG (PARTICLES)
   ============================================ */
function createFloatingDecor() {
    const container = DOM.floatingDecor;
    container.innerHTML = '';
    const symbols = THEME_PARTICLES[state.theme];
    const count = 24;

    for (let i = 0; i < count; i++) {
        const span = document.createElement('span');
        span.textContent = symbols[i % symbols.length];
        span.style.left = `${Math.random() * 100}%`;
        const baseSize = state.theme === 'minimal' ? (4 + Math.random() * 6) : (8 + Math.random() * 16);
        span.style.fontSize = `${baseSize}px`;
        span.style.animationDuration = `${7 + Math.random() * 15}s`;
        span.style.animationDelay = `${Math.random() * 12}s`;
        /* Opacity berbeda-beda untuk depth */
        span.style.opacity = '0'; /* diatur oleh animasi */
        container.appendChild(span);
    }
}

/* ============================================
   EVENT LISTENERS
   ============================================ */
function setupEventListeners() {
    /* Pilih theme */
    $$('.theme-card').forEach(card => {
        card.addEventListener('click', () => {
            $$('.theme-card').forEach(c => {
                c.classList.remove('selected');
                c.setAttribute('aria-checked', 'false');
            });
            card.classList.add('selected');
            card.setAttribute('aria-checked', 'true');
            state.theme = card.dataset.theme;

            /* Ubah class di body untuk CSS variables */
            document.body.className = '';
            if (state.theme !== 'bucin') {
                document.body.classList.add(`theme-${state.theme}`);
            }

            /* Re-create particles sesuai theme */
            createFloatingDecor();
        });
    });

    /* Mulai kamera */
    DOM.startCameraBtn.addEventListener('click', startCamera);

    /* Kembali */
    DOM.backBtn.addEventListener('click', () => {
        stopCamera();
        showScreen('landingScreen');
    });

    /* Ambil foto */
    DOM.captureBtn.addEventListener('click', startCaptureSequence);

    /* Download */
    DOM.downloadBtn.addEventListener('click', downloadPhotostrip);

    /* Ulangi */
    DOM.retryBtn.addEventListener('click', () => {
        state.photos = [];
        resetDots();
        DOM.captureBtn.disabled = false;
        DOM.captureHint.textContent = 'Tekan untuk ambil 3 foto';
        showScreen('cameraScreen');
    });

    /* Mouse parallax pada blobs (desktop) */
    if (window.matchMedia('(pointer: fine)').matches) {
        document.addEventListener('mousemove', handleMouseParallax);
    }
}

/* ============================================
   MOUSE PARALLAX (desktop enhancement)
   ============================================ */
function handleMouseParallax(e) {
    const mx = (e.clientX / window.innerWidth - 0.5) * 2;  // -1 to 1
    const my = (e.clientY / window.innerHeight - 0.5) * 2;

    const blobs = $$('.blob');
    const factors = [15, -10, 12, -8];
    blobs.forEach((blob, i) => {
        const f = factors[i] || 10;
        const tx = mx * f;
        const ty = my * f;
        blob.style.translate = `${tx}px ${ty}px`;
    });
}

/* ============================================
   KAMERA
   ============================================ */
async function startCamera() {
    try {
        DOM.startCameraBtn.disabled = true;
        DOM.startCameraBtn.textContent = 'Mengaktifkan kamera...';

        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'user',
                width: { ideal: 1280 },
                height: { ideal: 960 },
            },
            audio: false,
        });

        state.stream = stream;
        DOM.video.srcObject = stream;
        DOM.themeBadge.textContent = THEME_LABELS[state.theme];

        state.photos = [];
        resetDots();
        DOM.captureBtn.disabled = false;
        DOM.captureHint.textContent = 'Tekan untuk ambil 3 foto';

        showScreen('cameraScreen');

        resetStartBtn();
    } catch (err) {
        resetStartBtn();

        if (err.name === 'NotAllowedError') {
            showToast('Izin kamera ditolak. Aktifkan di pengaturan browser.');
        } else if (err.name === 'NotFoundError') {
            showToast('Tidak ada kamera yang terdeteksi.');
        } else {
            showToast('Gagal mengakses kamera: ' + err.message);
        }
    }
}

function resetStartBtn() {
    DOM.startCameraBtn.disabled = false;
    DOM.startCameraBtn.innerHTML = `
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        Mulai Kamera`;
}

function stopCamera() {
    if (state.stream) {
        state.stream.getTracks().forEach(t => t.stop());
        state.stream = null;
        DOM.video.srcObject = null;
    }
}

/* ============================================
   CAPTURE SEQUENCE (3 FOTO)
   ============================================ */
async function startCaptureSequence() {
    if (state.isCapturing) return;
    state.isCapturing = true;
    state.photos = [];
    DOM.captureBtn.disabled = true;
    resetDots();

    for (let i = 0; i < 3; i++) {
        const dots = DOM.photoDots.querySelectorAll('.dot');
        if (dots[i]) dots[i].classList.add('current');

        await runCountdown();

        const dataUrl = captureFrame();
        state.photos.push(dataUrl);

        triggerFlash();
        playShutterSound();

        if (dots[i]) {
            dots[i].classList.remove('current');
            dots[i].classList.add('done');
        }

        showCaptureOk();

        if (i < 2) await delay(800);
    }

    DOM.captureHint.textContent = 'Memproses...';
    state.isCapturing = false;

    await delay(300);
    await generatePhotostrip();
    showScreen('resultScreen');
}

/* ============================================
   COUNTDOWN
   ============================================ */
function runCountdown() {
    return new Promise(resolve => {
        let count = 3;
        DOM.countdownOverlay.classList.add('visible');

        function tick() {
            if (count <= 0) {
                DOM.countdownOverlay.classList.remove('visible');
                resolve();
                return;
            }
            DOM.countdownNum.textContent = count;
            DOM.countdownNum.style.animation = 'none';
            void DOM.countdownNum.offsetWidth;
            DOM.countdownNum.style.animation = 'countPulse 0.85s cubic-bezier(0.22,1,0.36,1) forwards';
            count--;
            setTimeout(tick, 1000);
        }
        tick();
    });
}

/* ============================================
   CAPTURE FRAME
   ============================================ */
function captureFrame() {
    const temp = document.createElement('canvas');
    temp.width = CONFIG.PHOTO_WIDTH;
    temp.height = CONFIG.PHOTO_HEIGHT;
    const ctx = temp.getContext('2d');

    const v = DOM.video;
    const vw = v.videoWidth;
    const vh = v.videoHeight;

    if (!vw || !vh) {
        ctx.fillStyle = '#222';
        ctx.fillRect(0, 0, CONFIG.PHOTO_WIDTH, CONFIG.PHOTO_HEIGHT);
        return temp.toDataURL('image/jpeg', 0.9);
    }

    const ta = CONFIG.PHOTO_WIDTH / CONFIG.PHOTO_HEIGHT;
    const va = vw / vh;
    let sx, sy, sw, sh;
    if (va > ta) {
        sh = vh; sw = vh * ta; sx = (vw - sw) / 2; sy = 0;
    } else {
        sw = vw; sh = vw / ta; sx = 0; sy = (vh - sh) / 2;
    }

    ctx.translate(CONFIG.PHOTO_WIDTH, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, CONFIG.PHOTO_WIDTH, CONFIG.PHOTO_HEIGHT);
    return temp.toDataURL('image/jpeg', 0.92);
}

/* ============================================
   EFEK VISUAL
   ============================================ */
function triggerFlash() {
    DOM.flashOverlay.classList.remove('flash');
    void DOM.flashOverlay.offsetWidth;
    DOM.flashOverlay.classList.add('flash');
}

function showCaptureOk() {
    DOM.captureOk.classList.remove('show');
    void DOM.captureOk.offsetWidth;
    DOM.captureOk.classList.add('show');
}

function playShutterSound() {
    try {
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, ac.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, ac.currentTime + 0.08);
        gain.gain.setValueAtTime(0.12, ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.1);
        osc.start(ac.currentTime);
        osc.stop(ac.currentTime + 0.1);
    } catch (_) {}
}

function resetDots() {
    DOM.photoDots.querySelectorAll('.dot').forEach(d => {
        d.classList.remove('done', 'current');
    });
}

/* ============================================
   GENERATE PHOTOSTRIP
   ============================================ */
async function generatePhotostrip() {
    await document.fonts.ready;

    const canvas = DOM.photostripCanvas;
    canvas.width = CONFIG.CANVAS_WIDTH;
    canvas.height = CONFIG.CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d');

    const images = await Promise.all(state.photos.map(loadImage));

    switch (state.theme) {
        case 'bucin':   drawBucinTheme(ctx, images); break;
        case 'stitch':  drawStitchTheme(ctx, images); break;
        case 'minimal': drawMinimalTheme(ctx, images); break;
    }
}

function loadImage(src) {
    return new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = src;
    });
}

/* ============================================
   THEME: BUCIN
   ============================================ */
function drawBucinTheme(ctx, images) {
    const W = CONFIG.CANVAS_WIDTH, H = CONFIG.CANVAS_HEIGHT;
    const P = CONFIG.PADDING, PW = CONFIG.PHOTO_WIDTH, PH = CONFIG.PHOTO_HEIGHT, G = CONFIG.PHOTO_GAP;

    /* Background gradient */
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#ffe0ec');
    bg.addColorStop(0.5, '#ffd1e3');
    bg.addColorStop(1, '#ffb8d4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* Hati dekoratif */
    ctx.globalAlpha = 0.1;
    for (let i = 0; i < 35; i++) {
        ctx.fillStyle = ['#ff4d6d', '#ff758f', '#c9184a', '#ff85a1'][i % 4];
        drawHeart(ctx, Math.random() * W, Math.random() * H, 5 + Math.random() * 18);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* Frame putih */
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, P - 2, P - 2, PW + 4, PH * 3 + G * 2 + 4, 10);
    ctx.fill();

    /* Header */
    ctx.fillStyle = '#ff4d6d';
    ctx.font = '600 9px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P H O T O B O O T H   B U C I N', W / 2, P + 12);
    ctx.strokeStyle = 'rgba(255,77,109,0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(P + 30, P + 20);
    ctx.lineTo(W - P - 30, P + 20);
    ctx.stroke();

    const texts = THEME_TEXTS.bucin;
    const startY = P + 26;

    images.forEach((img, i) => {
        const x = P, y = startY + i * (PH + G);

        ctx.save();
        roundRect(ctx, x, y, PW, PH, 6);
        ctx.clip();
        ctx.drawImage(img, x, y, PW, PH);

        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = 'rgba(255,130,170,0.13)';
        ctx.fillRect(x, y, PW, PH);
        ctx.globalCompositeOperation = 'source-over';

        const vig = ctx.createRadialGradient(x+PW/2, y+PH/2, PW*0.3, x+PW/2, y+PH/2, PW*0.85);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.18)');
        ctx.fillStyle = vig;
        ctx.fillRect(x, y, PW, PH);
        ctx.restore();

        ctx.strokeStyle = 'rgba(255,77,109,0.2)';
        ctx.lineWidth = 1;
        roundRect(ctx, x, y, PW, PH, 6);
        ctx.stroke();

        ctx.fillStyle = '#ff4d6d';
        ctx.font = '700 22px "Dancing Script", cursive';
        ctx.textAlign = 'center';
        ctx.globalAlpha = 0.85;
        ctx.fillText(texts[i], x + PW / 2, y + PH - 14);
        ctx.globalAlpha = 1;

        if (i < 2) {
            const hy = y + PH + G / 2;
            ctx.fillStyle = '#ff4d6d';
            ctx.globalAlpha = 0.55;
            drawHeart(ctx, W/2 - 14, hy, 7); ctx.fill();
            drawHeart(ctx, W/2, hy, 9); ctx.fill();
            drawHeart(ctx, W/2 + 14, hy, 7); ctx.fill();
            ctx.globalAlpha = 1;
        }
    });

    const fy = startY + PH * 3 + G * 2 - 4;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ff4d6d';
    drawHeart(ctx, W/2 - 18, fy, 6); ctx.fill();
    drawHeart(ctx, W/2, fy, 8); ctx.fill();
    drawHeart(ctx, W/2 + 18, fy, 6); ctx.fill();
    ctx.globalAlpha = 1;
}

/* ============================================
   THEME: CUTE STITCH
   ============================================ */
function drawStitchTheme(ctx, images) {
    const W = CONFIG.CANVAS_WIDTH, H = CONFIG.CANVAS_HEIGHT;
    const P = CONFIG.PADDING, PW = CONFIG.PHOTO_WIDTH, PH = CONFIG.PHOTO_HEIGHT, G = CONFIG.PHOTO_GAP;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#e1f5fe');
    bg.addColorStop(0.5, '#b3e5fc');
    bg.addColorStop(1, '#81d4fa');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 28; i++) {
        ctx.fillStyle = ['#0288d1', '#03a9f4', '#4fc3f7', '#ffffff'][i % 4];
        drawStar(ctx, Math.random() * W, Math.random() * H, 4 + Math.random() * 10);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#ffffff';
    roundRect(ctx, P - 2, P - 2, PW + 4, PH * 3 + G * 2 + 4, 10);
    ctx.fill();

    ctx.fillStyle = '#0277bd';
    ctx.font = '700 9px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('C U T E   S T I T C H', W / 2, P + 12);
    ctx.strokeStyle = 'rgba(2,119,189,0.2)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(P + 40, P + 20);
    ctx.lineTo(W - P - 40, P + 20);
    ctx.stroke();

    const texts = THEME_TEXTS.stitch;
    const startY = P + 26;

    images.forEach((img, i) => {
        const x = P, y = startY + i * (PH + G);

        ctx.save();
        roundRect(ctx, x, y, PW, PH, 6);
        ctx.clip();
        ctx.drawImage(img, x, y, PW, PH);

        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = 'rgba(100,180,240,0.1)';
        ctx.fillRect(x, y, PW, PH);
        ctx.globalCompositeOperation = 'source-over';

        const vig = ctx.createRadialGradient(x+PW/2, y+PH/2, PW*0.3, x+PW/2, y+PH/2, PW*0.85);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.15)');
        ctx.fillStyle = vig;
        ctx.fillRect(x, y, PW, PH);
        ctx.restore();

        ctx.strokeStyle = 'rgba(2,136,209,0.2)';
        ctx.lineWidth = 1;
        roundRect(ctx, x, y, PW, PH, 6);
        ctx.stroke();

        ctx.fillStyle = '#0277bd';
        ctx.font = '700 20px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.globalAlpha = 0.8;
        ctx.fillText(texts[i], x + PW / 2, y + PH - 14);
        ctx.globalAlpha = 1;

        if (i < 2) {
            drawCuteCreature(ctx, W / 2, y + PH + G / 2, 0.5);
        }
    });

    const fy = startY + PH * 3 + G * 2 - 2;
    ctx.globalAlpha = 0.4;
    drawCuteCreature(ctx, W / 2, fy, 0.35);
    ctx.globalAlpha = 1;
}

/* ============================================
   THEME: AESTHETIC MINIMAL
   ============================================ */
function drawMinimalTheme(ctx, images) {
    const W = CONFIG.CANVAS_WIDTH, H = CONFIG.CANVAS_HEIGHT;
    const P = CONFIG.PADDING, PW = CONFIG.PHOTO_WIDTH, PH = CONFIG.PHOTO_HEIGHT, G = CONFIG.PHOTO_GAP;

    ctx.fillStyle = '#faf8f5';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    roundRect(ctx, P - 3, P - 3, PW + 6, PH * 3 + G * 2 + 6, 2);
    ctx.stroke();

    const texts = THEME_TEXTS.minimal;
    const startY = P;

    images.forEach((img, i) => {
        const x = P, y = startY + i * (PH + G);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, PW, PH);
        ctx.clip();
        ctx.drawImage(img, x, y, PW, PH);

        ctx.globalCompositeOperation = 'saturation';
        ctx.fillStyle = 'rgba(128,128,128,0.35)';
        ctx.fillRect(x, y, PW, PH);
        ctx.globalCompositeOperation = 'source-over';

        const vig = ctx.createRadialGradient(x+PW/2, y+PH/2, PW*0.35, x+PW/2, y+PH/2, PW*0.8);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.12)');
        ctx.fillStyle = vig;
        ctx.fillRect(x, y, PW, PH);
        ctx.restore();

        ctx.strokeStyle = 'rgba(26,26,26,0.15)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x, y, PW, PH);

        ctx.fillStyle = 'rgba(26,26,26,0.4)';
        ctx.font = '400 14px "DM Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(texts[i], x + 12, y + PH - 12);

        if (i < 2) {
            ctx.strokeStyle = 'rgba(26,26,26,0.06)';
            ctx.lineWidth = 0.5;
            const ly = y + PH + G / 2;
            ctx.beginPath();
            ctx.moveTo(P + 30, ly);
            ctx.lineTo(P + PW - 30, ly);
            ctx.stroke();
        }
    });

    const now = new Date();
    const ds = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.fillStyle = 'rgba(26,26,26,0.28)';
    ctx.font = '400 9px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ds, W / 2, startY + PH * 3 + G * 2 + 8);
}

/* ============================================
   HELPER: HEART
   ============================================ */
function drawHeart(ctx, cx, cy, size) {
    ctx.beginPath();
    const t = size * 0.3;
    ctx.moveTo(cx, cy + size * 0.35);
    ctx.bezierCurveTo(cx, cy, cx - size, cy - t, cx - size * 0.5, cy - size * 0.55);
    ctx.bezierCurveTo(cx - size * 0.1, cy - size * 0.9, cx, cy - size * 0.45, cx, cy - size * 0.2);
    ctx.bezierCurveTo(cx, cy - size * 0.45, cx + size * 0.1, cy - size * 0.9, cx + size * 0.5, cy - size * 0.55);
    ctx.bezierCurveTo(cx + size, cy - t, cx, cy, cx, cy + size * 0.35);
    ctx.closePath();
}

/* ============================================
   HELPER: STAR 4 POIN
   ============================================ */
function drawStar(ctx, cx, cy, size) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? size : size * 0.3;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const x = cx + r * Math.cos(a);
        const y = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
}

/* ============================================
   HELPER: KARAKTER LUCU (GENERIC)
   ============================================ */
function drawCuteCreature(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);

    /* Telinga kiri */
    ctx.fillStyle = '#81d4fa';
    ctx.beginPath();
    ctx.moveTo(-12*s, -8*s); ctx.lineTo(-18*s, -28*s); ctx.lineTo(-4*s, -12*s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 0.8*s; ctx.stroke();
    ctx.fillStyle = '#b3e5fc';
    ctx.beginPath();
    ctx.moveTo(-11*s, -10*s); ctx.lineTo(-16*s, -24*s); ctx.lineTo(-6*s, -12*s);
    ctx.closePath(); ctx.fill();

    /* Telinga kanan */
    ctx.fillStyle = '#81d4fa';
    ctx.beginPath();
    ctx.moveTo(12*s, -8*s); ctx.lineTo(18*s, -28*s); ctx.lineTo(4*s, -12*s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4fc3f7'; ctx.stroke();
    ctx.fillStyle = '#b3e5fc';
    ctx.beginPath();
    ctx.moveTo(11*s, -10*s); ctx.lineTo(16*s, -24*s); ctx.lineTo(6*s, -12*s);
    ctx.closePath(); ctx.fill();

    /* Kepala */
    ctx.fillStyle = '#81d4fa';
    ctx.beginPath(); ctx.arc(0, 0, 16*s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 0.8*s; ctx.stroke();

    /* Mata */
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.ellipse(-6*s, -2*s, 3.5*s, 4.5*s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-4.5*s, -4*s, 1.5*s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.ellipse(6*s, -2*s, 3.5*s, 4.5*s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(7.5*s, -4*s, 1.5*s, 0, Math.PI * 2); ctx.fill();

    /* Hidung */
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.ellipse(0, 3*s, 2*s, 1.2*s, 0, 0, Math.PI * 2); ctx.fill();

    /* Mulut */
    ctx.strokeStyle = '#1a1a2e'; ctx.lineWidth = 1*s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 5*s, 4*s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    ctx.restore();
}

/* ============================================
   HELPER: ROUNDED RECT
   ============================================ */
function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(Math.max(0, r), w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

/* ============================================
   DOWNLOAD
   ============================================ */
function downloadPhotostrip() {
    try {
        DOM.photostripCanvas.toBlob(blob => {
            if (!blob) { showToast('Gagal membuat file gambar.'); return; }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'photobooth.png';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('Foto berhasil didownload!');
        }, 'image/png');
    } catch (_) {
        const a = document.createElement('a');
        a.href = DOM.photostripCanvas.toDataURL('image/png');
        a.download = 'photobooth.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('Foto berhasil didownload!');
    }
}

/* ============================================
   TOAST
   ============================================ */
let toastTimer = null;
function showToast(msg) {
    clearTimeout(toastTimer);
    DOM.toast.textContent = msg;
    DOM.toast.classList.add('show');
    toastTimer = setTimeout(() => DOM.toast.classList.remove('show'), 3000);
}

/* ============================================
   UTILITAS
   ============================================ */
function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
}