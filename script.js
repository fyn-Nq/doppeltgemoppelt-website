// ========================================
// DOPPELTGEMOPPELT - Website Scripts
// ========================================

const EPISODES_TO_SHOW = 6;

// Base URLs for platforms
const SPOTIFY_SHOW_URL = 'https://open.spotify.com/show/4ZY12xj8WgAdOBHCcyFTaV';
const H2_RADIO_BASE = 'https://www.h2radio.de';

// 2-Jahre-Jubiläum: läuft nur an diesem Tag (deutsche Zeit), danach automatisch aus
const JUBILAEUM_DATE = '2026-12-02';
let jubilaeumActive = false;

document.addEventListener('DOMContentLoaded', () => {
    // --- Jubiläum (vor den Episoden, damit die Karte deren Zahlen bekommt) ---
    initJubilaeum();

    // --- Load Episodes from RSS ---
    loadEpisodes();

    // --- Navigation Scroll Effect ---
    // Die Leiste sitzt unter dem Startbereich (Hero + Intro) und klebt ab dort oben
    const nav = document.getElementById('nav');
    const stage = document.getElementById('stage');

    const handleScroll = () => {
        const threshold = stage ? Math.max(0, stage.offsetTop + stage.offsetHeight - 40) : 60;
        if (window.scrollY >= threshold) {
            nav.classList.add('scrolled');
            document.body.classList.add('nav-shrink');
        } else {
            nav.classList.remove('scrolled');
            document.body.classList.remove('nav-shrink');
        }
    };

    // Verschmelzen (PC + Handy): Seite 1 klebt, Seite 2 schiebt sich darueber.
    // --hero-stick: ist Seite 1 hoeher als der Bildschirm (kleine Handys), klebt sie erst,
    //   wenn ihr unteres Ende erreicht ist -> nichts von Seite 1 wird verdeckt.
    // --merge: 0 = Seite 1, 1 = Seite 2 komplett oben, Leiste unten im Bild.
    const hero = document.getElementById('hero');
    let mergeFrame = 0;
    const updateMerge = () => {
        mergeFrame = 0;
        if (!stage || !hero) return;
        const viewH = window.innerHeight;
        const heroH = hero.offsetHeight;
        const overflow = Math.max(0, heroH - viewH);
        const progress = Math.min(1, Math.max(0, (window.scrollY - overflow) / Math.max(1, Math.min(heroH, viewH))));
        stage.style.setProperty('--hero-stick', `${-overflow}px`);
        stage.style.setProperty('--merge', progress.toFixed(3));
    };
    const onScroll = () => {
        handleScroll();
        if (!mergeFrame) mergeFrame = requestAnimationFrame(updateMerge);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('load', onScroll);
    handleScroll();
    updateMerge(); // sofort, damit auch ein Neuladen mitten im Scrollen gleich stimmt

    // --- Mobile Menu Toggle ---
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');

    const setMenuOpen = (open) => {
        navToggle.classList.toggle('active', open);
        mobileMenu.classList.toggle('active', open);
        if (open) lockScroll(true); else unlockScroll();
    };

    navToggle.addEventListener('click', () => {
        setMenuOpen(!mobileMenu.classList.contains('active'));
    });

    document.querySelectorAll('.mobile-link').forEach(link => {
        link.addEventListener('click', () => setMenuOpen(false));
    });

    // Menue gibt es nur bis 768px: beim Vergroessern schliessen, sonst bliebe die Sperre aktiv
    window.matchMedia('(min-width: 769px)').addEventListener('change', (e) => {
        if (e.matches && mobileMenu.classList.contains('active')) setMenuOpen(false);
    });

    // --- Modal ---
    initModal();

    // --- Stars click -> review modal ---
    const statStars = document.getElementById('statStars');
    if (statStars) {
        statStars.addEventListener('click', () => openReviewModal());
        statStars.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') openReviewModal();
        });
    }

    // --- Scroll Reveal Animation ---
    initScrollReveal();

    // --- Smooth scroll for anchor links ---
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', (e) => {
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                e.preventDefault();
                const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 80;
                const offset = document.body.classList.contains('nav-shrink') ? 58 : navH;
                const top = target.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top, behavior: 'smooth' });
            }
        });
    });

    // --- Parallax blobs on mouse move ---
    const blobs = document.querySelectorAll('.blob');
    window.addEventListener('mousemove', (e) => {
        const x = (e.clientX / window.innerWidth - 0.5) * 2;
        const y = (e.clientY / window.innerHeight - 0.5) * 2;
        blobs.forEach((blob, i) => {
            const speed = (i + 1) * 8;
            blob.style.transform = `translate(${x * speed}px, ${y * speed}px)`;
        });
    });
});

// --- Modal System ---
// --- Scroll-Sperre fuer Menue und Modal ---
// Die Sperre muss auf <html> sitzen: body allein reicht nicht, weil html overflow-x: clip
// hat und das Scrollen sonst weiterlaeuft (Leiste wanderte im offenen Burger-Menue).
// touchmove wird zusaetzlich geblockt, damit auch aeltere iPhones nicht dahinter scrollen.
const preventTouchScroll = (e) => {
    const modal = e.target.closest ? e.target.closest('.modal') : null;
    if (modal && modal.scrollHeight > modal.clientHeight) return; // langer Modal-Inhalt darf scrollen
    e.preventDefault();
};

function lockScroll(blockTouch) {
    document.documentElement.classList.add('scroll-locked');
    if (blockTouch) document.addEventListener('touchmove', preventTouchScroll, { passive: false });
}

function unlockScroll() {
    document.documentElement.classList.remove('scroll-locked');
    document.removeEventListener('touchmove', preventTouchScroll, { passive: false });
}

function initModal() {
    const modal = document.getElementById('listenModal');
    const closeBtn = document.getElementById('modalClose');

    closeBtn.addEventListener('click', () => closeModal());

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

function openModal(episodeTitle, episodeNum) {
    const modal = document.getElementById('listenModal');
    const titleEl = document.getElementById('modalTitle');
    const subtitleEl = document.querySelector('.modal-subtitle');
    const spotifyLink = document.getElementById('modalSpotify');
    const appleLink = document.getElementById('modalApple');
    const h2Link = document.getElementById('modalH2');
    const listenSection = document.getElementById('modalListenSection');
    const reviewSection = document.getElementById('modalReviewSection');

    // Set modal title
    titleEl.textContent = episodeTitle;
    subtitleEl.textContent = 'Wähle eine Plattform:';

    // Show listen options, hide review options
    listenSection.hidden = false;
    reviewSection.hidden = true;

    // Build links
    spotifyLink.href = SPOTIFY_SHOW_URL;
    appleLink.href = 'https://podcasts.apple.com/us/podcast/doppeltgemoppelt/id1807094864';
    h2Link.href = H2_RADIO_BASE + '/?s=doppelt+gemoppelt+';

    modal.classList.add('active');
    lockScroll(true);
}

window.openReviewModal = function() {
    const modal = document.getElementById('listenModal');
    const titleEl = document.getElementById('modalTitle');
    const subtitleEl = document.querySelector('.modal-subtitle');
    const listenSection = document.getElementById('modalListenSection');
    const reviewSection = document.getElementById('modalReviewSection');

    titleEl.textContent = 'Bewertungen & Rezensionen';
    subtitleEl.textContent = 'W\u00e4hle eine Option:';

    // Hide listen options, show review options
    listenSection.hidden = true;
    reviewSection.hidden = false;

    modal.classList.add('active');
    lockScroll(true);
}

function closeModal() {
    const modal = document.getElementById('listenModal');
    modal.classList.remove('active');
    unlockScroll();
}

// --- Episode Loader ---
// episodes.json wird bei jedem Build aus dem RSS-Feed erzeugt (build.js, Deploy-Hook
// per cron-job.org). Keine Fremd-Proxys mehr: fehlt die Datei, kommt der Spotify-Hinweis.
async function loadEpisodes() {
    const grid = document.getElementById('episodesGrid');
    const countEl = document.getElementById('episodeCount');

    try {
        let episodeData = null;

        const jsonResponse = await fetch('/episodes.json');
        if (jsonResponse.ok) {
            const data = await jsonResponse.json();
            if (data.episodes && data.episodes.length > 0) {
                episodeData = data.episodes;
                const total = data.totalEpisodes || data.episodes.length;
                if (countEl) countEl.textContent = (total - 1) + '+';
                console.log(`Loaded ${data.episodes.length} episodes from cache (fetched: ${data.fetchedAt})`);
                if (jubilaeumActive) fillJubilaeum(data);
            }
        }

        if (!episodeData || episodeData.length === 0) {
            throw new Error('Keine Episoden gefunden');
        }

        // Render episodes
        renderEpisodes(grid, episodeData);

    } catch (error) {
        console.error('Episode Load Error:', error);
        grid.innerHTML = `
            <div class="episodes-error">
                <p>Episoden konnten nicht geladen werden.</p>
                <a href="https://open.spotify.com/show/4ZY12xj8WgAdOBHCcyFTaV" target="_blank" class="btn btn-outline">
                    Direkt auf Spotify anh&ouml;ren
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                </a>
            </div>
        `;
    }
}

// Render episode cards from data array
function renderEpisodes(grid, episodes) {
    const total = episodes.length;
    const toShow = episodes.slice(0, EPISODES_TO_SHOW);
    grid.innerHTML = '';

    toShow.forEach((ep, index) => {
        const title = ep.title || 'Unbekannte Episode';
        const cleanDesc = stripHtml(ep.description || '');
        const shortDesc = cleanDesc.length > 150 ? cleanDesc.substring(0, 150) + '...' : cleanDesc;
        const formattedDate = formatDate(ep.pubDate);
        const tag = detectTag(title, cleanDesc);
        const cleanTitle = title.replace(/\s*\d{2,3}$/, '');

        const numMatch = title.match(/(\d{2,3})$/);
        const displayNum = numMatch ? `#${numMatch[1]}` : `#${String(total - index).padStart(3, '0')}`;
        const numStr = numMatch ? numMatch[1] : String(total - index).padStart(3, '0');

        const card = document.createElement('article');
        card.className = 'episode-card reveal';
        card.style.transitionDelay = `${index * 0.1}s`;

        card.innerHTML = `
            <div class="episode-number">${displayNum}</div>
            <div class="episode-content">
                <div class="episode-meta">
                    <span class="episode-date">${formattedDate}</span>
                    ${tag ? `<span class="episode-tag ${tag.class}">${tag.label}</span>` : ''}
                </div>
                <h3 class="episode-title">${escapeHtml(cleanTitle)}</h3>
                <p class="episode-desc">${escapeHtml(shortDesc)}</p>
                <button class="episode-play" data-title="${escapeAttr(title)}" data-num="${numStr}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    Anh&ouml;ren
                </button>
            </div>
        `;

        grid.appendChild(card);
    });

    // Attach click handlers
    grid.querySelectorAll('.episode-play').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            openModal(btn.dataset.title, btn.dataset.num);
        });
    });

    initScrollReveal();
    initEpisodeTilt();
}

// --- 2-Jahre-Jubiläum ---
// Datum immer in deutscher Zeit prüfen, egal wo der Besucher ist oder wie seine Uhr steht
function isJubilaeumToday() {
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(new Date());
        const get = (type) => parts.find(p => p.type === type).value;
        return `${get('year')}-${get('month')}-${get('day')}` === JUBILAEUM_DATE;
    } catch (e) {
        return false;
    }
}

// Setzt "2 Jahre"-Schild + Tröten (Startseite) und die Jubiläums-Karte (vor den Hosts) ein
function initJubilaeum() {
    if (!isJubilaeumToday()) return;
    const signTpl = document.getElementById('jubilaeumSign');
    const cardTpl = document.getElementById('jubilaeumCard');
    const heroGroup = document.querySelector('.hero-left-bottom');
    const hosts = document.getElementById('hosts');
    if (!signTpl || !cardTpl || !heroGroup || !hosts) return;

    jubilaeumActive = true;
    heroGroup.prepend(signTpl.content.cloneNode(true));
    hosts.before(cardTpl.content.cloneNode(true));
    document.title = '\u{1F389} 2 Jahre! ' + document.title;
    setTimeout(launchConfetti, 500);

    // "Danke": Schwung malt sich, sobald die Zeile ins Bild kommt, danach schimmert der Text
    const card = document.getElementById('jubilaeum');
    const thanks = card && card.querySelector('.jubi-thanks');
    if (!thanks) return;
    if (!('IntersectionObserver' in window)) {
        card.classList.add('is-drawn');
        return;
    }
    const io = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
            card.classList.add('is-drawn');
            io.disconnect();
        }
    }, { threshold: 0.9, rootMargin: '0px 0px -8% 0px' });
    io.observe(thanks);
}

// Zahlen der Karte aus episodes.json (die Startwerte im Template bleiben, falls etwas fehlt)
function fillJubilaeum(data) {
    const card = document.getElementById('jubilaeum');
    if (!card || !Array.isArray(data.episodes)) return;
    const set = (key, text) => {
        const el = card.querySelector(`[data-jubi="${key}"]`);
        if (el && text) el.textContent = text;
    };

    set('count', String(data.totalEpisodes || data.episodes.length));

    const first = data.episodes
        .filter(ep => !isNaN(new Date(ep.pubDate)))
        .sort((a, b) => new Date(a.pubDate) - new Date(b.pubDate))[0];
    if (!first) return;
    const date = new Date(first.pubDate);
    set('since', `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`);
}

// Einmal Konfetti in den Farben der Seite; räumt sich selbst wieder weg
function launchConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#640D0D', '#B0524A', '#E6BFB7', '#C4972E', '#FCFFA1', '#E8333B'];
    const box = document.createElement('div');
    box.className = 'jubi-confetti';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 90; i++) {
        const piece = document.createElement('i');
        piece.style.setProperty('--x', `${Math.random() * 100}vw`);
        piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 30}vw`);
        piece.style.setProperty('--spin', `${Math.round((Math.random() * 2 - 1) * 720)}deg`);
        piece.style.setProperty('--dur', `${(2.4 + Math.random() * 1.8).toFixed(2)}s`);
        piece.style.setProperty('--delay', `${(Math.random() * 0.8).toFixed(2)}s`);
        piece.style.background = colors[i % colors.length];
        box.appendChild(piece);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 5500);
}

// --- Helper Functions ---

function stripHtml(html) {
    // DOMParser erzeugt ein inaktives Dokument: eingeschleuster Code (z.B. <img onerror>)
    // läuft dort nicht, anders als bei innerHTML auf einem Element der Seite
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || '';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeAttr(text) {
    return text.replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const months = ['Januar', 'Februar', 'M\u00e4rz', 'April', 'Mai', 'Juni',
        'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    return `${String(date.getDate()).padStart(2, '0')}. ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// 7 Kategorien mit Scoring-System
// Title-Match = 10 Punkte, Description-Match = 3 Punkte
// Hoechste Punktzahl gewinnt, bei Gleichstand entscheidet Reihenfolge
// Fallback "Lifestyle" wenn nichts matcht (sehr unwahrscheinlich)
function detectTag(title, description) {
    const titleLower = title.toLowerCase();
    const descLower = (description || '').toLowerCase();

    const CATEGORIES = [
        {
            label: 'True Crime', class: 'tag-crime',
            keys: [
                // Direkte Crime-Begriffe
                'truecrime', 'true crime', 'mord', 'kriminal', 'tatwort', 'verbrechen',
                'tatort', 'krimi', 'cold case', 'serienkiller', 'serienmord',
                'entf\u00fchr', 'vermisst', 'mysterium', 'mystery', 'unaufgekl\u00e4rt',
                // Justiz
                'polizei', 'gericht', 'justiz', 'zeugenschutz', 'schuldig', 'unschuldig',
                'urteil', 'verd\u00e4chtig', 'angeklagt', 'gefangen', 'gef\u00e4ngnis',
                'inhaft', 'verurteilt', 'freispruch', 'plaedoyer', 'staatsanwalt',
                'verteidiger', 'forensi', 'spurensicherung', 'dna-spur', 'fingerabdruck',
                'profile', 'zeuge', 'verbrecher', 't\u00e4ter', 'opfer',
                // Spezifische Verbrechen
                '\u00fcberfall', 'raub', 'betrug', 'stalking', 'erpress', 'entf\u00fchrung',
                'vergewaltig', 'gewalt', 'verschollen', 'leiche', 'tot aufgefunden',
                'amoklauf', 'attentat', 'anschlag', 'massaker', 'familientrag\u00f6die',
                'kindesmissbrauch', 'femizid', 'totschlag', 'h\u00e4usliche gewalt',
                'organisierte kriminalit\u00e4t', 'mafia', 'drogenkartell',
                // Investigative
                'ermittl', 'investigativ', 'aufkl\u00e4rung', 'fall ungel\u00f6st',
                'akte x', 'verschw\u00f6rung', 'cover up', 'vertuschung',
                // Bekannte Faelle
                'jack the ripper', 'ted bundy', 'zodiac', 'ng-fall'
            ]
        },
        {
            label: 'Psychologie', class: 'tag-psychology',
            keys: [
                // Mental Health
                'psycholog', 'mental health', 'mentale gesundheit', 'mindset',
                'depression', 'angstst\u00f6rung', 'angst', 'panikattack', 'panik',
                'trauma', 'ptbs', 'burnout', 'stress', 'erschoepf',
                'adhs', 'autismus', 'asperger', 'neurodivergen', 'hochsensibel',
                'borderline', 'narzissmus', 'narzisst', 'soziopath', 'psychopath',
                'phobi', 'zwangsst\u00f6rung', 'ocd', 'essst\u00f6rung', 'bipolar',
                'sucht', 'abh\u00e4ngigkeit', 'co-abh\u00e4ngig',
                // Psyche & Verhalten
                'verhalten', 'verhaltensmuster', 'gedanken', 'gef\u00fchle', 'emotion',
                'pers\u00f6nlichkeit', 'pers\u00f6nlichkeitstyp', 'pers\u00f6nlichkeitsst\u00f6rung',
                'selbstwert', 'selbstvertrauen', 'selbstliebe', 'selbstreflexion',
                'selbstsabotage', 'selbstzweifel', 'unbewusst', 'unterbewusst',
                'manipulation', 'gaslighting', 'love bombing', 'toxisch',
                'beziehungsmuster', 'attachment', 'bindungstyp', 'bindungsangst',
                'verlustangst', 'kindheitstrauma', 'innere kind', 'inneres kind',
                // Kognition
                'gehirn', 'neuro', 'nervensystem', 'gedaechtnis', 'ged\u00e4chtnis',
                'wahrnehmung', 'kognitive', 'kognition', 'intelligenz', 'iq', 'eq',
                'aufmerksamkeit', 'fokus', 'konzentration', 'achtsamkeit', 'mindful',
                'meditation', 'embodiment', 'k\u00f6rpergef\u00fchl',
                // Therapie
                'therapie', 'psychotherapie', 'verhaltenstherapie', 'systemische',
                'gespraech', 'coaching', 'hypnose', 'emdr',
                // Reaktion & Theorien
                'reaktanz', 'kognitive dissonanz', 'placebo', 'nocebo', 'effekt',
                'maslow', 'big five', 'mbti', 'enneagramm',
                // Beziehung & Soziales (psychologische Aspekte)
                'red flag', 'green flag', 'grenzen setzen', 'overthink', 'overthinking',
                'people pleas', 'ghosting', 'breadcrumbing', 'situationship',
                'introvert', 'extrovert', 'ambivert', 'empath', 'narzisst',
                // Hormonen
                'dopamin', 'serotonin', 'cortisol', 'oxytocin', 'adrenalin', 'endorphin'
            ]
        },
        {
            label: 'Wissenschaft', class: 'tag-science',
            keys: [
                // Natur-Wissenschaften
                'wissenschaft', 'forschung', 'studie', 'experiment', 'labor',
                'hypothese', 'theorie', 'erkenntnis', 'beweis', 'evidenz',
                'biolog', 'chemie', 'physik', 'mathematik', 'statistik',
                'astronom', 'astrophysik', 'quantenphysik', 'teilchen',
                'evolution', 'darwin', 'gen', 'genetik', 'dna', 'erbgut',
                'zelle', 'mikrobiom', 'bakterie', 'virus', 'pilze',
                // Medizin & Koerper
                'medizin', 'medizinisch', 'arzt', 'pharma', 'medikament', 'wirkstoff',
                'k\u00f6rper', 'koerper', 'organ', 'gehirn', 'herz', 'leber', 'niere',
                'krankheit', 'krebs', 'tumor', 'diabetes', 'alzheimer', 'parkinson',
                'symptom', 'diagnose', 'syndrom', 'epidemie', 'pandemie',
                'impf', 'antikörper', 'immunsystem', 'allergie', 'autoimmun',
                'hormon', 'stoffwechsel', 'vitamin', 'mineralstoff',
                'anatomie', 'physiologie', 'sinne', 'sehen', 'h\u00f6ren', 'schmerz',
                'phaenomen', 'ph\u00e4nomen', 'k\u00f6rperph\u00e4nomen',
                // Tiere & Pflanzen
                'tier', 'tierwelt', 'tierreich', 'pflanze', 'natur', 'biom',
                // Universum & Erde
                'universum', 'planet', 'erde', 'mond', 'sonne', 'weltall',
                'klima', 'klimawandel', 'umwelt', 'oekolog', 'wetter',
                'vulkan', 'erdbeben', 'meer', 'ozean', 'arktis',
                // Drogen & Stoffe
                'drogen', 'alkohol', 'koffein', 'nikotin', 'cannabis'
            ]
        },
        {
            label: 'Digital', class: 'tag-digital',
            keys: [
                // Tech & Internet
                'internet', 'digital', 'online', 'cyber', 'cybersecurity', 'tech',
                'technologie', 'smartphone', 'handy', 'computer', 'laptop',
                'app ', ' app', 'application', 'software', 'hardware', 'algorithmus',
                'algorithmen', 'data', 'daten', 'datenschutz', 'big data',
                // KI & Robotik
                ' ki ', 'ki?', 'k\u00fcnstliche intelligenz', 'chatgpt', 'chatbot',
                'machine learning', 'ai ', ' ai', 'roboter', 'automatisierung',
                'deep fake', 'deepfake', 'fake news',
                // Social Media
                'social media', 'instagram', 'tiktok', 'youtube', 'twitter', 'x ',
                'facebook', 'snapchat', 'whatsapp', 'telegram', 'reddit', 'twitch',
                'influencer', 'creator', 'follower', 'reichweite', 'viral',
                'hashtag', 'trend ', 'algorithmus', 'fyp', 'reel', 'shorts',
                // Gaming & Streaming
                'gaming', 'gamer', 'video game', 'esport', 'streaming', 'streamer',
                'netflix', 'amazon prime', 'disney plus',
                // Sicherheit & Crypto
                'hacker', 'hacking', 'phishing', 'spam', 'passwort', 'sicherheit',
                'darknet', 'dark web', 'tor browser',
                'bitcoin', 'krypto', 'kryptowährung', 'nft', 'blockchain',
                // Cybercrime
                'grooming', 'cybermobbing', 'cybergrooming', 'cyberstalking',
                'sexting', 'doxing', 'troll', 'shitstorm',
                // VR/AR
                'virtual reality', 'vr ', 'augmented reality', 'ar ', 'metaverse',
                'screen', 'bildschirm', 'screen time'
            ]
        },
        {
            label: 'Kultur', class: 'tag-culture',
            keys: [
                // Allgemein Gesellschaft
                'kultur', 'subkultur', 'gegenkultur', 'gesellschaft', 'gesellschaftlich',
                'generation', 'generation z', 'millennials', 'gen z', 'boomer',
                'tradition', 'brauchtum', 'sitte', 'norm', 'gesellschaftsnorm',
                'unspoken', 'small talk', 'etikette', 'h\u00f6flichkeit',
                'vielfalt', 'diversit\u00e4t', 'identit\u00e4t', 'integration',
                // Kunst & Medien
                'kunst', 'k\u00fcnstler', 'gemaelde', 'museum', 'galerie',
                'film', 'kino', 'serie', 'theater', 'oper', 'ballett',
                'literatur', 'buch', 'roman', 'dichter', 'autor',
                'musik', 'song', 'band', 'konzert', 'festival', 'album',
                'pop', 'hiphop', 'rap', 'punk', 'rock', 'klassik', 'jazz',
                'indie', 'metal', 'techno', 'k-pop',
                // Mode & Style
                'mode', 'fashion', 'trend', 'beauty', 'lippenstift', 'makeup',
                'kosmetik', 'parfum', 'parfuem', 'duft', 'styling',
                'streetwear', 'haute couture', 'designer', 'tattoo', 'piercing',
                'retro', 'vintage', 'aesthetic', 'vibe',
                // Sprache
                'sprache', 'dialekt', 'akzent', 'jugendsprache', 'umgangssprache',
                'wortschatz', 'grammatik', 'redensart', 'sprichwort',
                // Religion & Politik
                'religion', 'kirche', 'glaube', 'gott', 'spirituell', 'esoterik',
                'christentum', 'islam', 'judentum', 'buddhismus', 'hinduismus',
                'feiertag', 'weihnacht', 'ostern', 'ramadan',
                'politik', 'wahl', 'demokratie', 'demonstration', 'demo',
                'protest', 'aktivismus', 'feminismus', 'gleichberechtigung',
                'rassismus', 'sexismus', 'lgbtq', 'queer', 'pride',
                'vorurteil', 'tabu', 'kontrovers', 'meinung', 'debatte',
                // Reality / Pop Culture
                'reality tv', 'trash tv', 'gntm', 'sommerhaus', 'bachelor',
                'bachelorette', 'tv-show', 'show', 'casting',
                // Gegenkultur
                'szene', 'subkulturen', 'goth', 'emo', 'hippie', 'punk',
                'mainstream', 'bewegung', 'underground'
            ]
        },
        {
            label: 'Lifestyle', class: 'tag-life',
            keys: [
                // Beziehungen
                'liebe', 'beziehung', 'partner', 'freund', 'partnerin', 'freundin',
                'date ', 'dating', 'angeldate', 'kennenlern', 'flirt', 'verliebt',
                'hochzeit', 'heirat', 'verlobung', 'ehe', 'trennung', 'scheidung',
                'singleleben', 'single', 'beziehung', 'fernbeziehung',
                'freundschaft', 'beste freund', 'familie', 'eltern', 'kinder',
                'mutterschaft', 'vaterschaft', 'schwester', 'bruder', 'oma', 'opa',
                // Reise
                'reise', 'travel', 'urlaub', 'fernweh', 'roadtrip', 'backpack',
                'wandern', 'camping', 'all inclusive', 'au\u00dferhalb',
                // Essen & Trinken
                'kochen', 'rezept', 'essen', 'food', 'foodie', 'gourmet',
                'restaurant', 'caf\u00e9', 'cafe', 'kaffee', 'tee', 'wein',
                'vegan', 'vegetarisch', 'fleisch', 'sn\u00fcll', 'gem\u00fcsechip',
                'fr\u00fchst\u00fcck', 'mittag', 'abend', 'snack',
                // Sport & Fitness
                'fitness', 'sport', 'yoga', 'pilates', 'workout', 'training',
                'lauf', 'joggen', 'gym', 'crossfit', 'kraftsport',
                // Routinen & Selbstoptimierung
                'routine', 'morgenroutine', 'abendroutine', 'produktiv', 'produktivit\u00e4t',
                'motivation', 'ziele', 'goal', 'neujahrsvors\u00e4tze', 'vorsatz',
                'gewohnheit', 'habit', 'discipline', 'disziplin',
                'gl\u00fcck', 'happiness', 'zufriedenheit', 'dankbarkeit', 'gratitude',
                'journal', 'tagebuch', 'manifestation', 'manifest',
                // Wohnen
                'wohnung', 'umzug', 'einrichtung', 'interior', 'deko', 'haus',
                'ordnung', 'aufr\u00e4umen', 'minimalism', 'cleancore',
                'traumhaus', 'eigenheim',
                // Nachhaltigkeit
                'nachhaltigkeit', 'sustainable', 'zero waste', 'secondhand',
                'second hand', 'thrift', 'fair fashion',
                // Geld & Karriere
                'geld', 'finanzen', 'sparen', 'investier', 'aktien', 'etf',
                'job', 'karriere', 'beruf', 'bewerbung', 'studium', 'uni',
                'ausbildung', 'praktikum', 'work-life',
                // Selbstentwicklung
                'selbst', 'selfcare', 'self care', 'selbstliebe', 'selbstfindung',
                'erwachsen', 'adulting', 'quarter life', 'quarterlife',
                // Frauenleben
                'weiblich', 'feminin', 'periode', 'menstruation', 'schwanger',
                'mutterschaft', 'wechseljahre', 'pms',
                // Sonstiges Lifestyle
                'sternzeichen', 'horoskop', 'astrologie', 'tarot',
                'longevity', 'jung bleiben', 'anti aging',
                'halbwahrheit', 'l\u00fcge', 'ehrlichkeit',
                'sommer', 'winter', 'fr\u00fchling', 'herbst', 'jahreszeit',
                'silvester', 'geburtstag', 'geschenk', 'jubiläum',
                'alltag', 'feierabend', 'me time'
            ]
        },
        {
            label: 'Kurioses', class: 'tag-curious',
            keys: [
                // Sekten & Verschwoerung
                'sekte', 'sekten', 'kult', 'cult', 'verschw\u00f6rung',
                'verschw\u00f6rungstheorie', 'illuminati', 'reichsb\u00fcrger',
                'flat earth', 'flacherde',
                // Wettbewerbe & Skurriles
                'wettbewerb', 'wettkampf', 'meisterschaft', 'weltrekord',
                'guinness', 'kastanienkrieg', 'kastanien', 'wife carrying',
                'olympia', 'sonderling', 'skurril', 'verr\u00fcckt',
                'bizarr', 'merkwuerdig', 'merkw\u00fcrdig', 'absurd',
                // Phaenomene
                'mysteri\u00f6s', 'unerklaerlich', 'unerkl\u00e4rlich', 'geheimnisvoll',
                'paranormal', 'geist', 'spuk', 'haunted', 'gespenst',
                'ufo', 'au\u00dferirdisch', 'alien', 'extraterrestrisch',
                // Subkulturen / Randgruppen (kurios)
                'subkultur', 'randgruppe', 'au\u00dfenseiter', 'hobby',
                'sammler', 'sammelleidenschaft',
                // Geschichte & Kuriositaeten
                'historisch', 'geschichte', 'mittelalter', 'antike',
                'r\u00f6mer', 'ritter', 'pirat', 'wikinger', 'ausgestorben',
                'archaeolog', 'arch\u00e4olog', 'fossil', 'mumie', 'pyramide',
                // Mystik
                'magie', 'hexe', 'fluch', 'aberglaube', 'voodoo',
                'ritual', 'rituale',
                // Tiere kurios
                'kurios', 'kuriosit\u00e4t', 'unique', 'einzigartig',
                'bizarre fakten', 'fun fact', 'gewusst',
                // Lebensmittel kurios
                'gem\u00fcsechip', 'gemuesechip', 'kuriose', 'exotisch',
                // Listen
                'top 10', 'top ten', 'die schlimmsten', 'die seltsamsten',
                'die verr\u00fccktesten', 'world record',
                // Specific recurring topics
                'lola', 'haustier-stori', 'dog stuff'
            ]
        }
    ];

    // Scoring: Title-Match = 10 Punkte, Description-Match = 3 Punkte
    const scores = CATEGORIES.map(cat => {
        let score = 0;
        for (const k of cat.keys) {
            if (titleLower.includes(k)) score += 10;
            if (descLower.includes(k)) score += 3;
        }
        return { cat, score };
    });

    // Hoechste Punktzahl finden
    scores.sort((a, b) => b.score - a.score);
    const winner = scores[0];

    if (winner.score > 0) {
        return { label: winner.cat.label, class: winner.cat.class };
    }

    // Fallback: Lifestyle (sehr unwahrscheinlich, da fast alles matcht)
    return { label: 'Lifestyle', class: 'tag-life' };
}

function initScrollReveal() {
    const revealElements = document.querySelectorAll(
        '.intro-content, .episode-card, .host-card, .listen-card, .section-header'
    );

    revealElements.forEach(el => el.classList.add('reveal'));

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    revealElements.forEach(el => {
        if (!el.classList.contains('visible')) {
            observer.observe(el);
        }
    });
}

function initEpisodeTilt() {
    document.querySelectorAll('.episode-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform = `translateX(4px) perspective(800px) rotateX(${-y * 3}deg)`;
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
}
