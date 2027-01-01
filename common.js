/* ============================================
    OVAL PALACE RESORT — CENTRAL PERFORMANCE ENGINE
    Shared high-performance logic for all pages
    ============================================ */

// 1. ICON THROTTLING
let lucideThrottleTimer;
let lucideRetries = 0;
function refreshIcons() {
    // Guard: lucide comes from a deferred CDN script. If it is slow,
    // blocked or failed, never throw (resort-overview inline script
    // calls this before common.js even runs) — retry briefly, then
    // give up silently; <i data-lucide> placeholders just stay empty.
    if (typeof lucide === 'undefined' || !lucide.createIcons) {
        if (lucideRetries < 10) {
            lucideRetries++;
            clearTimeout(lucideThrottleTimer);
            lucideThrottleTimer = setTimeout(refreshIcons, 300);
        }
        return;
    }
    lucideRetries = 0;
    clearTimeout(lucideThrottleTimer);
    lucideThrottleTimer = setTimeout(() => {
        try { lucide.createIcons(); } catch (e) { /* icons are decorative */ }
    }, 100);
}
window.refreshIcons = refreshIcons;

// 2. NAVIGATION & NAVBAR
function initNavbar() {
    const navbar = document.getElementById('navbar');
    const hamburger = document.getElementById('navHamburger');
    const mobileMenu = document.getElementById('mobileMenu');
    const overlay = document.getElementById('mobileOverlay');

    if (!navbar || !hamburger) return;

    // Mobile Toggle
    hamburger.onclick = () => {
        const isOpen = !hamburger.classList.contains('active');
        hamburger.classList.toggle('active', isOpen);
        if (mobileMenu) mobileMenu.classList.toggle('active', isOpen);
        if (overlay) overlay.classList.toggle('active', isOpen);
        hamburger.setAttribute('aria-expanded', String(isOpen));
        hamburger.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
        document.body.style.overflow = isOpen ? 'hidden' : '';
    };

    if (overlay) {
        overlay.onclick = () => {
            hamburger.classList.remove('active');
            mobileMenu.classList.remove('active');
            overlay.classList.remove('active');
            hamburger.setAttribute('aria-expanded', 'false');
            hamburger.setAttribute('aria-label', 'Open navigation menu');
            document.body.style.overflow = '';
        };
    }

    // Scroll States (Throttled with rAF)
    let lastScrollY = 0;
    let ticking = false;
    window.addEventListener('scroll', () => {
        lastScrollY = window.scrollY;
        if (!ticking) {
            window.requestAnimationFrame(() => {
                if (lastScrollY > 50) {
                    navbar.classList.add('scrolled');
                } else {
                    navbar.classList.remove('scrolled');
                }
                ticking = false;
            });
            ticking = true;
        }
    }, { passive: true });
}

function closeMobileMenu() {
    const hamburger = document.getElementById('navHamburger');
    const mobileMenu = document.getElementById('mobileMenu');
    const overlay = document.getElementById('mobileOverlay');
    hamburger?.classList.remove('active');
    mobileMenu?.classList.remove('active');
    overlay?.classList.remove('active');
    hamburger?.setAttribute('aria-expanded', 'false');
    hamburger?.setAttribute('aria-label', 'Open navigation menu');
    document.body.style.overflow = '';
}

// 3. UNIVERSAL INTERSECTION OBSERVER (THE BRAIN)
function initUniversalObserver() {
    const observerOptions = {
        threshold: 0.05,
        rootMargin: '0px 0px 400px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            const el = entry.target;

            if (entry.isIntersecting) {
                // A. Reveal Animations
                if (el.classList.contains('reveal')) {
                    el.classList.add('visible');
                    observer.unobserve(el);
                }

                // B. Lazy Loading (Static Assets Only)
                const lazyAsset = el.dataset.src ? el : el.querySelector('[data-src]');
                if (lazyAsset && lazyAsset.dataset.src && lazyAsset.tagName !== 'VIDEO') {
                    lazyAsset.src = lazyAsset.dataset.src;
                    lazyAsset.removeAttribute('data-src');
                    lazyAsset.onload = () => {
                        lazyAsset.classList.add('loaded');
                        if (el.classList.contains('ig-post')) {
                            el.classList.add('img-loaded');
                        }
                    };
                    if (el === lazyAsset) observer.unobserve(el);
                }
            }
        });
    }, observerOptions);

    // Observe reveal components and lazy images
    document.querySelectorAll('.reveal, img[data-src], .ig-post').forEach(el => {
        observer.observe(el);
    });
}

// 3.5 DEDICATED HIGH-PERFORMANCE VIDEO OBSERVER
let videoObserver;
function initVideoObserver() {
    if (!('IntersectionObserver' in window)) return;

    videoObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            const video = entry.target;

            if (entry.isIntersecting) {
                // A. Lazy load video source
                if (video.dataset.src) {
                    const src = video.dataset.src;
                    video.removeAttribute('data-src');
                    video.src = src;
                    video.load();
                    
                    video.addEventListener('canplay', () => {
                        const loader = video.closest('.reel-card, .insight-video-wrap, .ig-post, .gallery-video-card, .site-card')?.querySelector('.video-loader');
                        if (loader) loader.classList.add('hidden');
                        video.classList.add('loaded');
                        document.querySelectorAll('video').forEach(v => { if (v !== video && !v.paused) v.pause(); });
                        video.play().catch(() => {});
                    }, { once: true });

                    video.addEventListener('error', () => {
                        const loader = video.closest('.reel-card, .insight-video-wrap, .ig-post, .gallery-video-card, .site-card')?.querySelector('.video-loader');
                        if (loader) loader.classList.add('hidden');
                        video.classList.add('load-error');
                    }, { once: true });
                } else if (video.hasAttribute('src') || video.querySelector('source[src]')) {
                    // B. Auto-play when visible (only one at a time)
                    document.querySelectorAll('video').forEach(v => { if (v !== video && !v.paused) v.pause(); });
                    video.play().catch(() => {});
                }
            } else {
                // C. Pause when off-screen to save CPU & battery
                if (!video.paused) {
                    video.pause();
                }
            }
        });
    }, {
        threshold: 0.05,
        rootMargin: '100px 0px 100px 0px' // Load/play slightly before/after screen bounds
    });

    // Observe videos (skip modal player + poster-only duplicates); one plays at a time
    document.querySelectorAll('video:not(#modalVideo):not([data-no-autoplay])').forEach(video => {
        videoObserver.observe(video);
    });

    window.videoObserver = videoObserver;
}

// 4. PERFORMANCE HACKS
function initPerformanceHacks() {
    let scrollTimer;
    let isScrolling = false;

    window.addEventListener('scroll', () => {
        if (!isScrolling) {
            isScrolling = true;
            document.body.classList.add('is-scrolling');
        }
        
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            isScrolling = false;
            document.body.classList.remove('is-scrolling');
        }, 150);
    }, { passive: true });

    // Preloader masking
    const preloader = document.getElementById('preloader');
    if (preloader) {
        window.addEventListener('load', () => {
            preloader.classList.add('loaded');
            document.body.classList.remove('loading');
        });
        setTimeout(() => preloader.classList.add('loaded'), 3000); // Safety timeout
    }
}

// 6. VIDEO MODAL ENGINE
function openVideoModal(videoSrc, isPortrait = false) {
    const modal = document.getElementById('videoModal');
    const video = document.getElementById('modalVideo');
    const content = modal ? modal.querySelector('.modal-content') : null;
    if (!modal || !video) return;

    const source = video.querySelector('source');
    source.src = videoSrc;
    video.load();
    
    // Set aspect ratio class
    if (content) {
        if (isPortrait) {
            content.classList.add('portrait');
        } else {
            content.classList.remove('portrait');
        }
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Professional delay for transition sync
    setTimeout(() => {
        video.play().catch(e => console.log("Auto-play blocked:", e));
    }, 100);
}

function closeVideoModal() {
    const modal = document.getElementById('videoModal');
    const video = document.getElementById('modalVideo');
    if (!modal || !video) return;

    modal.classList.remove('active');
    document.body.style.overflow = '';
    
    // Cleanup after transition
    setTimeout(() => {
        video.pause();
        video.currentTime = 0;
    }, 400);
}

// 7. BOOTSTRAP
document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initUniversalObserver();
    initVideoObserver();
    initPerformanceHacks();
    refreshIcons();

    // Mobile: any bare <table> scrolls inside a wrapper instead of
    // widening the page (nri-investment/blog tables already wrapped).
    document.querySelectorAll('table').forEach((table) => {
        const parent = table.parentElement;
        if (!parent || parent.classList.contains('table-wrapper') ||
            parent.classList.contains('blog-table-scroll')) return;
        const wrap = document.createElement('div');
        wrap.className = 'table-wrapper';
        parent.insertBefore(wrap, table);
        wrap.appendChild(table);
    });

    // Portal Logic: Move modal to body root to escape containment
    const videoModal = document.getElementById('videoModal');
    if (videoModal && videoModal.parentElement !== document.body) {
        document.body.appendChild(videoModal);
    }
});

// Helper for page-specific scripts to refresh observers if they inject dynamic content
window.refreshObservers = () => {
    initUniversalObserver();
    if (window.videoObserver) {
        document.querySelectorAll('video').forEach(video => {
            window.videoObserver.observe(video);
        });
    }
};
window.openVideoModal = openVideoModal;
window.closeVideoModal = closeVideoModal;

// ---- WhatsApp lead tracking + page-context prefill (2026-12-18, fixed 2026-12-21) ----
// KPI: quality WhatsApp enquiries. Every wa.me link gets a page-aware
// prefilled message (unless it already carries a specific one) and a
// GA4 whatsapp_click event with page/source parameters.
// Fix 2026-12-21: blog/guide pages previously loaded no gtag.js/GTM head
// snippet, so `typeof gtag` was undefined there and the event never fired.
// Those pages now carry the same GTM + gtag snippet as the root pages.
// The click listener is delegated (covers sticky bar, floating button and
// any dynamically injected link), de-duplicated per link, and falls back
// to a dataLayer push if gtag.js is blocked or has not loaded yet.
(function () {
    if (window.__ovalWaTracking) return;
    window.__ovalWaTracking = true;
    const pageTitle = (document.title || 'Oval Palace Resort').split('|')[0].trim();
    function fire(name, params) {
        // 2026-12-30: fire BOTH paths. gtag event uses beacon transport so
        // the hit survives the wa.me tab switch; the dataLayer push lets
        // GTM (GTM-K2JPSNJF) trigger on the same event independently.
        // Previously only one path fired, and whatsapp_click was absent
        // from page HTML (it lives here), making audits look broken.
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(Object.assign({ event: name }, params));
        if (typeof gtag === 'function') {
            gtag('event', name, Object.assign({ transport_type: 'beacon' }, params));
        }
    }
    function sourceOf(link) {
        if (link.id) return link.id;
        if (link.classList.contains('slb-wa')) return 'sticky_bar';
        if (link.classList.contains('mobile-wa-hero')) return 'hero_whatsapp';
        if (link.classList.contains('mobile-wa-btn')) return 'mobile_cta_block';
        if (link.classList.contains('whatsapp-float')) return 'whatsapp_float';
        if (link.classList.contains('wa-cta-btn')) return 'wa_cta_block';
        if (link.classList.contains('slb-call')) return 'sticky_bar_call';
        return link.className || 'whatsapp_link';
    }
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('a[href*="wa.me/"]').forEach(link => {
            try {
                const url = new URL(link.href);
                const existing = url.searchParams.get('text') || '';
                if (!existing || /interested in (the NRI investment opportunity at )?Oval Palace/.test(existing)) {
                    url.searchParams.set('text',
                        "Hi, I'm interested in Oval Palace Resort partnership plans (units from \u20b95 lakh). Please share plan details and current availability. (Page: " +
                        pageTitle + ' \u2014 ' + window.location.pathname + ')');
                    link.href = url.toString();
                }
            } catch (e) {}
        });
    });
    document.addEventListener('click', (e) => {
        const link = e.target.closest ? e.target.closest('a[href*="wa.me/"], a[href^="tel:"]') : null;
        if (!link) return;
        const now = Date.now();
        if (link.__ovalClickAt && now - link.__ovalClickAt < 1500) return; // no duplicate firing
        link.__ovalClickAt = now;
        const isWa = link.href.indexOf('wa.me/') !== -1;
        if (isWa && link.id === 'calcWhatsApp') {
            const calc = document.getElementById('calcAmount');
            if (calc && calc.value) {
                try {
                    const url = new URL(link.href);
                    url.searchParams.set('text',
                        "Hi, I used the Oval Palace calculator for an investment of \u20b9" +
                        Number(calc.value).toLocaleString('en-IN') +
                        ". Please share the partnership plan details and projected returns.");
                    link.href = url.toString();
                } catch (err) {}
            }
        }
        fire(isWa ? 'whatsapp_click' : 'call_click', {
            page_path: window.location.pathname,
            page_title: pageTitle,
            link_source: sourceOf(link),
            link_text: (link.textContent || '').trim().slice(0, 60),
            link_url: link.href,
            cta_channel: isWa ? 'whatsapp' : 'call',
            value: 1
        });
    });
})();

// ---- Compact enquiry form (blog index / construction / events, 2026-12-18) ----
// Same delivery contract as script.js saveLead(): POST /api/lead first
// (server copy once LEAD_WEBHOOK_URL is set), Web3Forms email fallback,
// GA4 generate_lead exactly once on success. Lives in common.js because
// construction/events do not load script.js.
(function () {
    var WEB3FORMS_KEY = 'b5673e55-45d0-487d-a14a-ea76fb64b770'; // same public key as script.js
    var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];

    function attribution() {
        var stored = {};
        try { stored = JSON.parse(localStorage.getItem('ovalPalace_attribution') || '{}'); } catch (e) {}
        var params = new URLSearchParams(window.location.search);
        var changed = false;
        ATTR_KEYS.forEach(function (k) {
            var v = params.get(k);
            if (v && !stored[k]) { stored[k] = v; changed = true; }
        });
        if (changed) { try { localStorage.setItem('ovalPalace_attribution', JSON.stringify(stored)); } catch (e) {} }
        stored.page_url = window.location.href;
        stored.referrer = document.referrer || '';
        return stored;
    }

    // Fill hidden UTM fields so attribution is visible in the form itself.
    document.addEventListener('DOMContentLoaded', function () {
        var attr = attribution();
        document.querySelectorAll('.enquiry-form').forEach(function (form) {
            ATTR_KEYS.forEach(function (k) {
                var input = form.querySelector('input[name="' + k + '"]');
                if (input && attr[k]) input.value = attr[k];
            });
        });
    });

    function fireLead(source, channel) {
        if (typeof gtag === 'function') {
            gtag('event', 'generate_lead', {
                lead_source: source,
                page_path: window.location.pathname,
                delivery_status: 'success',
                delivery_channel: channel
            });
        }
    }

    window.submitEnquiry = async function (event) {
        event.preventDefault();
        var form = event.target;
        var hp = form.querySelector('input[name="company_website"]');
        if (hp && hp.value.trim() !== '') return; // honeypot: silent drop
        var source = 'enquiry-' + (form.getAttribute('data-source') || 'page');
        var data = {
            name: (form.querySelector('[name="name"]') || {}).value || '',
            phone: (form.querySelector('[name="phone"]') || {}).value || '',
            project: (form.querySelector('[name="project"]') || {}).value || '',
            message: (form.querySelector('[name="message"]') || {}).value || ''
        };
        var status = form.querySelector('.enquiry-status');
        var button = form.querySelector('.enquiry-submit');
        if (button) button.disabled = true;
        if (status) status.textContent = 'Sending…';
        var attr = attribution();
        var extra = { Project: data.project, Message: data.message || 'None' };
        var delivered = false;
        try {
            var controller = new AbortController();
            var timer = setTimeout(function () { controller.abort(); }, 4000);
            var res = await fetch('/api/lead', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify(Object.assign(
                    { name: data.name, email: '', phone: data.phone, source: source, extra: extra }, attr))
            });
            clearTimeout(timer);
            var body = await res.json().catch(function () { return {}; });
            if (res.ok && body.stored) { delivered = true; fireLead(source, 'api_lead'); }
        } catch (e) { /* fall through to Web3Forms */ }
        if (!delivered) {
            try {
                var lines = ['--- NEW ENQUIRY from Oval Palace Resort ---', '',
                    'Source: ' + source, 'Name: ' + data.name, 'Phone: ' + data.phone,
                    'Project: ' + data.project, 'Message: ' + (data.message || 'None')];
                ATTR_KEYS.concat(['page_url', 'referrer']).forEach(function (k) {
                    if (attr[k]) lines.push(k + ': ' + attr[k]);
                });
                var payload = {
                    access_key: WEB3FORMS_KEY,
                    subject: 'New enquiry (' + source + ') — Oval Palace Resort',
                    from_name: 'Oval Palace Resort',
                    name: data.name,
                    phone: data.phone,
                    source: source,
                    message: lines.join('\n')
                };
                var wres = await fetch('https://api.web3forms.com/submit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                var wbody = await wres.json().catch(function () { return {}; });
                if (wbody.success) { delivered = true; fireLead(source, 'web3forms'); }
            } catch (e) { /* handled below */ }
        }
        try {
            var leads = JSON.parse(localStorage.getItem('ovalPalace_leads') || '[]');
            leads.push(Object.assign({ name: data.name, phone: data.phone, source: source, timestamp: new Date().toISOString() }, extra));
            localStorage.setItem('ovalPalace_leads', JSON.stringify(leads));
        } catch (e) {}
        if (status) {
            status.innerHTML = delivered
                ? 'Thank you — your enquiry is with the team. Want the plan faster? <a href="https://wa.me/916238598102?text=Hi%2C%20I%20just%20sent%20an%20enquiry%20on%20the%20Oval%20Palace%20website.%20Please%20share%20the%20%E2%82%B95%20lakh%20plan%20details." target="_blank" rel="noopener noreferrer">Continue on WhatsApp</a> or call <a href="tel:+917994971100">+91 79949 71100</a> (Mon–Sat, 9 AM–6 PM IST).'
                : 'Sorry, that did not go through. Please <a href="https://wa.me/916238598102?text=Hi%2C%20I%27m%20interested%20in%20Oval%20Palace%20Resort%20plans%20from%20%E2%82%B95%20lakh.%20Please%20share%20details." target="_blank" rel="noopener noreferrer">WhatsApp us</a> or call <a href="tel:+917994971100">+91 79949 71100</a> instead.';
        }
        if (delivered) form.reset();
        if (button) button.disabled = false;
    };
})();

// ---- Mobile conversion 2026-12-31 ----
// Sticky bar: WhatsApp dominant with a qualified label, Call secondary.
// Relabelled here so every page benefits, not only edited templates.
// Blog articles: early one-tap WhatsApp block (mobile only via CSS),
// instead of the first WhatsApp CTA sitting ~7,000px down the page.
// Speed: lazy-load any image the templates missed (hero/logo excluded).
(function () {
    var WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91C21.96 6.45 17.5 2 12.04 2zm5.83 14.02c-.24.68-1.4 1.3-1.93 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.96-.31-1.65-.6-2.9-1.25-4.8-4.16-4.94-4.35-.14-.19-1.19-1.58-1.19-3.02s.75-2.14 1.02-2.44c.27-.29.58-.36.77-.36.2 0 .39 0 .56.01.18.01.42-.07.65.5.24.58.83 2 .9 2.15.07.14.11.31.02.5-.09.19-.14.31-.27.47-.14.17-.29.37-.41.5-.14.14-.29.29-.12.57.16.29.73 1.2 1.57 1.95 1.08.96 1.99 1.26 2.28 1.4.29.14.46.12.63-.07.17-.19.72-.84.92-1.13.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.68-.16 1.36z"/></svg>';
    document.addEventListener('DOMContentLoaded', function () {
        var wa = document.querySelector('.sticky-lead-bar .slb-wa');
        if (wa) {
            wa.innerHTML = WA_SVG + '<span>WhatsApp — ₹5L details</span>';
            wa.setAttribute('aria-label', 'WhatsApp Oval Palace for ₹5 lakh plan details');
        }
        var call = document.querySelector('.sticky-lead-bar .slb-call');
        if (call) { call.textContent = 'Call now'; call.setAttribute('aria-label', 'Call Oval Palace on +91 79949 71100'); }

        document.querySelectorAll('img:not([loading])').forEach(function (img) {
            if (/logo|hero-1/.test(img.getAttribute('src') || '')) return;
            img.loading = 'lazy'; img.decoding = 'async';
        });

        var path = window.location.pathname;
        var isArticle = /^\/blog\/.+/.test(path) && !document.querySelector('.mobile-cta-block');
        var article = document.querySelector('.article-content, .blog-article');
        if (isArticle && article) {
            var sections = article.querySelectorAll(':scope > .blog-section');
            var paras = article.querySelectorAll(':scope > p');
            var anchor = sections[0] || paras[Math.min(2, paras.length - 1)];
            if (anchor) {
                var block = document.createElement('div');
                block.className = 'mobile-cta-block';
                block.innerHTML = '<h3>Get the ₹5 lakh plan details</h3>' +
                    '<p>Units from ₹5 lakh. 12% targeted yield — a projection, not guaranteed. 4.9/5 from 127 reviews, 100+ investors.</p>' +
                    '<a id="blogEarlyWhatsApp" class="mobile-wa-btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/916238598102?text=Hi%2C%20I%27m%20interested%20in%20Oval%20Palace%20Resort%20partnership%20plans%20(units%20from%20%E2%82%B95%20lakh).%20Please%20share%20plan%20details%2C%20projected%20returns%20and%20current%20availability.">WhatsApp — get plan &amp; projection</a>' +
                    '<a class="mobile-call-btn" href="tel:+917994971100">Call +91 79949 71100</a>';
                anchor.after(block);
            }
        }
    });
})();

// ---- Oval Palace enquiry CARD 2026-12-31 ----
// Mishel rejected the editorial panel: raised cream card, image header,
// lots of plain text, selectable rows. Same flow as PR#25: amount (instant targeted-
// return illustration, disclaimer adjacent) -> goal + timeline ->
// name + phone last -> POST /api/lead (stored) -> Continue on WhatsApp
// prefilled with the answers, plus site-visit / call options.
// Skip-to-WhatsApp escape always visible. Facts are the Mishel-confirmed
// ones only: 12% TARGETED yield (not guaranteed), 4.9/5 from 127
// reviews, 100+ investors, units from ₹5 lakh, Perinthalmanna near KCA.
(function () {
    var PAGES = { '/': 'home', '/index.html': 'home', '/resort-overview.html': 'resort-overview', '/nri-investment.html': 'nri-investment', '/resort-overview': 'resort-overview', '/nri-investment': 'nri-investment' };
    var page = PAGES[window.location.pathname];
    if (!page) return;
    var WA = 'https://wa.me/916238598102';
    var WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91C21.96 6.45 17.5 2 12.04 2zm5.83 14.02c-.24.68-1.4 1.3-1.93 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.96-.31-1.65-.6-2.9-1.25-4.8-4.16-4.94-4.35-.14-.19-1.19-1.58-1.19-3.02s.75-2.14 1.02-2.44c.27-.29.58-.36.77-.36.2 0 .39 0 .56.01.18.01.42-.07.65.5.24.58.83 2 .9 2.15.07.14.11.31.02.5-.09.19-.14.31-.27.47-.14.17-.29.37-.41.5-.14.14-.29.29-.12.57.16.29.73 1.2 1.57 1.95 1.08.96 1.99 1.26 2.28 1.4.29.14.46.12.63-.07.17-.19.72-.84.92-1.13.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.68-.16 1.36z"/></svg>';
    var AMOUNTS = [
        { id: '5l', label: '₹5 lakh', icon: 'wallet', desc: 'One unit',
          big: '₹60,000 a year',
          body: '≈ ₹5,000/month on paper. Targeted, not guaranteed — depends on resort performance, per the agreement.' },
        { id: '5-10l', label: '₹5–10 lakh', icon: 'chart', desc: '1–2 units',
          big: '₹60,000–₹1,20,000 a year',
          body: '≈ ₹5,000–₹10,000/month on paper. Targeted, not guaranteed — depends on resort performance, per the agreement.' },
        { id: '10l+', label: '₹10 lakh or more', icon: 'shield', desc: '2+ units',
          big: '₹1,20,000+ a year',
          body: '≈ ₹10,000+/month on paper. Targeted, not guaranteed — depends on resort performance, per the agreement.' }
    ];
    var GOALS = [
        { label: 'Monthly income', icon: 'calendar', desc: 'Regular income' },
        { label: 'Long-term growth', icon: 'chart', desc: 'Leave it for years' },
        { label: 'NRI investment', icon: 'globe', desc: 'Investing from abroad' }
    ];
    var TIMES = [
        { label: 'Now', icon: 'clock', desc: 'Funds ready' },
        { label: '1–3 months', icon: 'calendar', desc: 'Comparing first' },
        { label: 'Researching', icon: 'search', desc: 'No rush' }
    ];

    var ICONS = {
        star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.4l-5.8 3-1.1-6.4L.4 9.4l6.5-.9z"/></svg>',
        users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.4c1.8.7 2.9 2.2 3.2 4.6"/></svg>',
        shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 2.5V11c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V5.5z"/><path d="M9 11.5l2.2 2.2L15.5 9.5" stroke-linecap="round"/></svg>',
        doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
        calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
        globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.6 4 5.7 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.7-4-9s1.3-6.4 4-9z"/></svg>',
        wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h12v3"/><path d="M4 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H6a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
        chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v16h16"/><path d="M7 15l4-5 3.5 3L19 7"/><path d="M15.5 7H19v3.5"/></svg>',
        clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
        search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.4"/></svg>',
        phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a2 2 0 0 1-2.2 2A17 17 0 0 1 3 6.2 2 2 0 0 1 5 4z"/></svg>'
    };
    function ico(name, cls) { return '<span class="ovf-ico ' + (cls || '') + '" aria-hidden="true">' + ICONS[name] + '</span>'; }
    var state = { amount: '', amountId: '', goal: '', timeline: '', started: false };

    function fire(name, params) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(Object.assign({ event: name }, params));
        if (typeof gtag === 'function') {
            gtag('event', name, Object.assign({ transport_type: 'beacon' }, params));
        }
    }
    function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function waLink() {
        var msg = 'Hi, I just enquired on the Oval Palace website. Amount I am considering: ' + (state.amount || '₹5 lakh') +
            '. Goal: ' + (state.goal || '—') + '. Timeline: ' + (state.timeline || '—') +
            '. Please send the full plan details (12% targeted, not guaranteed) and tell me how a site visit works.';
        return WA + '?text=' + encodeURIComponent(msg);
    }
    function row(num, title, desc, attr, icon) {
        return '<button type="button" class="ovf-row" ' + attr + '>' +
            '<span class="ovf-radio" aria-hidden="true"></span>' + ico(icon || 'wallet', 'ovf-ico-row') +
            '<span class="ovf-row-text"><span class="ovf-row-title">' + esc(title) + '</span>' +
            '<span class="ovf-row-desc">' + esc(desc) + '</span></span>' +
            '<span class="ovf-arrow" aria-hidden="true">→</span></button>';
    }

    document.addEventListener('DOMContentLoaded', function () {
        if (document.querySelector('.ovf-wrap')) return;
        var anchor = document.querySelector('section.hero, section.page-hero, section.blog-hero');
        if (!anchor) return;
        var wrap = document.createElement('div');
        wrap.className = 'ovf-wrap';
        wrap.innerHTML =
            '<div class="ovf-card" id="ovfCard">' +
            '<div class="ovf-media">' +
            '<img src="images/hero-1.webp" alt="Oval Palace Resort, Perinthalmanna, Kerala" loading="lazy" width="1550" height="1080" decoding="async">' +
            '<p class="ovf-badge">Partnership units</p>' +
            '</div>' +
            '<div class="ovf-body">' +
            '<h2>A share in a Perinthalmanna resort, <em>from ₹5 lakh.</em></h2>' +
            '<p class="ovf-lede"><strong>Nalakath Holdings</strong> resort, near KCA. Read the agreement before any money moves.</p>' +
            '<div class="ovf-trust">' +
            '<div>' + ico('star') + '<strong>4.9/5</strong><span>127 reviews</span></div>' +
            '<div>' + ico('users') + '<strong>100+</strong><span>investors</span></div>' +
            '<div>' + ico('shield') + '<strong>₹5 lakh</strong><span>minimum</span></div>' +
            '</div>' +
            '<div class="ovf-main">' +
            '<div class="ovf-summary" id="ovfSummary"></div>' +
            '<div class="ovf-step" data-step="1">' +
            '<p class="ovf-label">1 · Amount</p>' +
            '<p class="ovf-q">How much were you thinking of putting in?</p>' +
            '<div class="ovf-rows">' + AMOUNTS.map(function (a, i) {
                return row('0' + (i + 1), a.label, a.desc, 'data-amount="' + a.id + '"', a.icon);
            }).join('') + '</div>' +
            '<div class="ovf-math" id="ovfMath" aria-live="polite"></div></div>' +
            '<div class="ovf-step ovf-hidden" data-step="2">' +
            '<p class="ovf-label">2 · Your goal</p>' +
            '<p class="ovf-q">What should this money do for you?</p>' +
            '<div class="ovf-rows">' + GOALS.map(function (g, i) {
                return row('0' + (i + 1), g.label, g.desc, 'data-goal="' + esc(g.label) + '"', g.icon);
            }).join('') + '</div>' +
            '<div id="ovfTimeline" class="ovf-hidden">' +
            '<p class="ovf-label ovf-label-gap">When?</p>' +
            '<p class="ovf-q">When would you decide?</p>' +
            '<div class="ovf-rows">' + TIMES.map(function (t, i) {
                return row('0' + (i + 1), t.label, t.desc, 'data-time="' + esc(t.label) + '"', t.icon);
            }).join('') + '</div></div>' +
            '<p class="ovf-foot"><button type="button" class="ovf-back" data-back="1">← Change amount</button></p></div>' +
            '<div class="ovf-step ovf-hidden" data-step="3">' +
            '<p class="ovf-label">3 · Send details</p>' +
            '<p class="ovf-q">Where should we send the details?</p>' +
            '<p class="ovf-note" id="ovfSendPara">Name + WhatsApp number.</p>' +
            '<div class="ovf-get"><h3>On WhatsApp you get</h3><ul>' +
            '<li>' + ico('chart') + '<span><strong>Your illustration</strong></span></li>' +
            '<li>' + ico('doc') + '<span><strong>Terms, lock-in, exit</strong></span></li>' +
            '<li>' + ico('pin') + '<span><strong>Site visit / call</strong></span></li>' +
            '</ul></div>' +
            '<form class="ovf-form" id="ovfForm" novalidate>' +
            '<label>Your name<input name="name" type="text" autocomplete="name" placeholder="Your full name" required></label>' +
            '<label>WhatsApp number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+91 …" required></label>' +
            '<span class="ovf-hint">Abroad? Add your country code.</span>' +
            '<input class="hp-field" name="company_website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '<button type="submit" class="ovf-btn" id="ovfSubmit">Send the details on WhatsApp <span aria-hidden="true">→</span></button>' +
            '<p class="ovf-micro">No payment here. 12% <strong>targeted, not guaranteed</strong> — per the agreement.</p>' +
            '<p class="ovf-status" id="ovfStatus" aria-live="polite"></p></form>' +
            '<p class="ovf-foot"><button type="button" class="ovf-back" data-back="2">← Change answers</button></p></div>' +
            '<div class="ovf-step ovf-hidden" data-step="done">' +
            '<p class="ovf-label">Received</p>' +
            '<p class="ovf-q" id="ovfDoneTitle">Thank you — your details are with us.</p>' +
            '<p class="ovf-note" id="ovfDoneSub">Your answers are written in.</p>' +
            '<a class="ovf-btn ovf-wa-btn" id="ovfWaBtn" target="_blank" rel="noopener noreferrer" href="' + WA + '">' + WA_SVG + '<span>Continue on WhatsApp</span></a>' +
            '<p class="ovf-wa-num">+91 62385 98102</p>' +
            '<p class="ovf-btn-trust">12% targeted, not guaranteed</p>' +
            '<div class="ovf-secondary">' +
            '<a class="ovf-outline-btn" href="/#appointment">Book a site visit</a>' +
            '<a class="ovf-outline-btn" href="tel:+917994971100">Call +91 79949 71100</a>' +
            '</div></div>' +
            '</div>' +
            '<div class="ovf-reading">' +
            '<p class="ovf-label">Good to know</p>' +
            '<ul class="ovf-know">' +
            '<li>' + ico('wallet') + '<p><strong>₹5 lakh = one unit</strong> · ₹10 lakh = two</p></li>' +
            '<li>' + ico('shield') + '<p><strong>12% targeted, not guaranteed</strong> — ₹5 lakh = ₹60,000/yr on paper; actual depends on resort performance, per the agreement.</p></li>' +
            '</ul>' +
            '<h3>What happens next</h3>' +
            '<ol class="ovf-after">' +
            '<li>' + ico('doc') + '<p><strong>Details on WhatsApp</strong></p></li>' +
            '<li>' + ico('phone') + '<p><strong>Call or site visit</strong></p></li>' +
            '<li>' + ico('shield') + '<p><strong>You decide</strong> — after the agreement</p></li>' +
            '</ol>' +
            '<p class="ovf-trustline">' + ico('pin') + '<span><strong>Nalakath Holdings</strong> · Perinthalmanna, near KCA — come see it.</span></p>' +
            '<p class="ovf-skip" id="ovfSkip">Skip? <a id="ovfSkipWa" target="_blank" rel="noopener noreferrer" href="' + WA + '?text=' + encodeURIComponent('Hi, I\'m interested in Oval Palace Resort partnership plans from ₹5 lakh. Please share the details.') + '">WhatsApp directly →</a> &nbsp;·&nbsp; <a href="tel:+917994971100">Call +91 79949 71100</a></p>' +
            '</div>' +
            '</div></div>';

        anchor.after(wrap);
        // Layering: floating chat / WhatsApp / sticky bar must never cover
        // card text or buttons (they duplicated its CTAs anyway). Hide them
        // while any of the card is on screen; they return past the card.
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (entries) {
                document.body.classList.toggle('ovf-inview', entries[0].isIntersecting);
            }, { rootMargin: '-70px 0px -40px 0px' }).observe(wrap);
        }

        var card = wrap.querySelector('#ovfCard');
        var summary = card.querySelector('#ovfSummary');
        var math = card.querySelector('#ovfMath');

        function renderSummary() {
            var parts = [];
            if (state.amount) parts.push(state.amount);
            if (state.goal) parts.push(state.goal);
            if (state.timeline) parts.push(state.timeline);
            summary.innerHTML = parts.length ? '<span>Your answers</span> ' + esc(parts.join(' · ')) : '';
            summary.classList.toggle('show', parts.length > 0);
        }
        function show(step) {
            card.querySelectorAll('.ovf-step').forEach(function (el) {
                el.classList.toggle('ovf-hidden', el.getAttribute('data-step') !== String(step));
            });
            if (step === 3 && state.amount) {
                card.querySelector('#ovfSendPara').textContent =
                    'Name + WhatsApp number — plan for ' + state.amount + '.';
            }
            renderSummary();
        }
        function startOnce() {
            if (state.started) return;
            state.started = true;
            fire('funnel_start', { page_path: window.location.pathname, funnel_page: page });
        }

        card.querySelectorAll('[data-amount]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                startOnce();
                var a = AMOUNTS.filter(function (x) { return x.id === btn.getAttribute('data-amount'); })[0];
                state.amount = a.label; state.amountId = a.id;
                card.querySelectorAll('[data-amount]').forEach(function (b) { b.classList.toggle('sel', b === btn); });
                math.innerHTML = '<p class="ovf-math-label">' + esc(a.label) + ' at targeted 12%/yr</p>' +
                    '<p class="ovf-math-big">' + esc(a.big) + '</p>' +
                    '<p class="ovf-math-body">' + esc(a.body) + '</p>' +
                    '<button type="button" class="ovf-btn" id="ovfMathContinue">Continue — your goal <span aria-hidden="true">→</span></button>' +
                    '<p class="ovf-btn-trust">12% <strong>targeted, not guaranteed</strong></p>';
                math.classList.add('show');
                card.querySelector('#ovfMathContinue').addEventListener('click', function () { show(2); });
                fire('funnel_step', { page_path: window.location.pathname, funnel_page: page, step: 1, choice: a.label });
                renderSummary();
            });
        });
        card.querySelectorAll('[data-goal]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.goal = btn.getAttribute('data-goal');
                card.querySelectorAll('[data-goal]').forEach(function (b) { b.classList.toggle('sel', b === btn); });
                var tl = card.querySelector('#ovfTimeline');
                tl.classList.remove('ovf-hidden');
                fire('funnel_step', { page_path: window.location.pathname, funnel_page: page, step: 2, choice: state.goal });
                renderSummary();
                setTimeout(function () { tl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
            });
        });
        card.querySelectorAll('[data-time]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.timeline = btn.getAttribute('data-time');
                card.querySelectorAll('[data-time]').forEach(function (b) { b.classList.toggle('sel', b === btn); });
                fire('funnel_step', { page_path: window.location.pathname, funnel_page: page, step: 2, choice: state.timeline });
                renderSummary();
                setTimeout(function () { show(3); }, 550);
            });
        });
        card.querySelectorAll('[data-back]').forEach(function (btn) {
            btn.addEventListener('click', function () { show(Number(btn.getAttribute('data-back'))); });
        });

        card.querySelector('#ovfForm').addEventListener('submit', async function (event) {
            event.preventDefault();
            var form = event.target;
            if (form.querySelector('[name="company_website"]').value.trim() !== '') return;
            var name = form.querySelector('[name="name"]').value.trim();
            var phone = form.querySelector('[name="phone"]').value.trim();
            var status = card.querySelector('#ovfStatus');
            var submit = card.querySelector('#ovfSubmit');
            if (!name || phone.replace(/\D/g, '').length < 7) {
                status.textContent = 'Please add your name and a WhatsApp number we can reach you on.';
                return;
            }
            submit.disabled = true;
            submit.textContent = 'Sending…';
            status.textContent = '';
            var source = 'funnel-' + page;
            var extra = {
                Amount: state.amount, Goal: state.goal, Timeline: state.timeline,
                Message: 'ROI funnel: ' + state.amount + ' / ' + state.goal + ' / ' + state.timeline + ' — wants the full plan details on WhatsApp'
            };
            var attr = {};
            try { attr = JSON.parse(localStorage.getItem('ovalPalace_attribution') || '{}'); } catch (e) {}
            attr.page_url = window.location.href;
            attr.referrer = document.referrer || '';
            var stored = false, leadId = '';
            try {
                var controller = new AbortController();
                var timer = setTimeout(function () { controller.abort(); }, 8000);
                var res = await fetch('/api/lead', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify(Object.assign(
                        { name: name, email: '', phone: phone, source: source, extra: extra }, attr))
                });
                clearTimeout(timer);
                var body = await res.json().catch(function () { return {}; });
                if (res.ok && body.stored) { stored = true; leadId = body.id || body.lead_id || ''; }
            } catch (e) { /* handled below */ }
            if (stored) {
                fire('funnel_complete', { page_path: window.location.pathname, funnel_page: page, amount: state.amount, goal: state.goal, timeline: state.timeline, lead_source: source });
                fire('generate_lead', { lead_source: source, page_path: window.location.pathname, delivery_status: 'success', delivery_channel: 'api_lead' });
                card.querySelector('#ovfDoneTitle').textContent = 'Thank you, ' + name.split(' ')[0] + ' — your details are with us.';
                card.querySelector('#ovfDoneSub').textContent =
                    'For ' + state.amount + ' (' + state.goal.toLowerCase() + ', ' + state.timeline.toLowerCase() + '). Continue on WhatsApp — your answers are already written in.';
                card.querySelector('#ovfWaBtn').href = waLink();
                card.querySelector('#ovfSkip').classList.add('ovf-hidden');
                show('done');
            } else {
                submit.disabled = false;
                submit.innerHTML = 'Send the details on WhatsApp <span aria-hidden="true">→</span>';
                status.innerHTML = 'That did not go through — <a target="_blank" rel="noopener noreferrer" href="' + waLink() + '">send it on WhatsApp instead</a> or call <a href="tel:+917994971100">+91 79949 71100</a>.';
            }
        });
    });
})();

// ---- Grouped nav 2026-12-31: 11 top items -> Resort / Investment / Blog /
// Contact + call + CTA. All pages stay reachable (dropdown + grouped
// mobile menu); original HTML links remain for no-JS/SEO. ----
(function () {
    document.addEventListener('DOMContentLoaded', function () {
        var links = document.querySelector('.navbar .nav-links');
        if (!links || links.dataset.grouped) return;
        links.dataset.grouped = '1';
        var here = window.location.pathname.replace(/\/$/, '') || '/';
        function item(href, label) {
            var active = (href === here) ? ' class="active"' : '';
            return '<li><a href="' + href + '"' + active + '>' + label + '</a></li>';
        }
        function drop(label, items) {
            var open = items.some(function (i) { return i[0] === here; });
            return '<li class="nav-drop' + (open ? ' has-active' : '') + '">' +
                '<button type="button" class="nav-drop-btn" aria-haspopup="true" aria-expanded="false">' + label +
                ' <span aria-hidden="true">▾</span></button>' +
                '<ul class="nav-drop-menu">' + items.map(function (i) { return item(i[0], i[1]); }).join('') + '</ul></li>';
        }
        links.innerHTML =
            drop('Resort', [['/resort-overview', 'Overview'], ['/construction', 'Construction'], ['/about', 'About'], ['/events', 'Events']]) +
            drop('Investment', [['/#investment', 'Plans from ₹5 lakh'], ['/nri-investment', 'NRI guide'], ['/testimonials', 'Reviews']]) +
            item('/blog', 'Blog') + item('/#contact', 'Contact') +
            '<li><a href="tel:+917994971100" class="nav-phone">+91 79949 71100</a></li>' +
            '<li><a href="https://wa.me/916238598102?text=' + encodeURIComponent('Hi, I\'m interested in Oval Palace Resort partnership plans from ₹5 lakh. Please share the details.') + '" target="_blank" rel="noopener noreferrer" class="nav-cta">WhatsApp</a></li>';
        var drops = links.querySelectorAll('.nav-drop');
        function closeAll(except) {
            drops.forEach(function (d) {
                if (d !== except) { d.classList.remove('open'); d.querySelector('.nav-drop-btn').setAttribute('aria-expanded', 'false'); }
            });
        }
        drops.forEach(function (d) {
            var btn = d.querySelector('.nav-drop-btn');
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var willOpen = !d.classList.contains('open');
                closeAll(d);
                d.classList.toggle('open', willOpen);
                btn.setAttribute('aria-expanded', String(willOpen));
            });
            d.addEventListener('mouseenter', function () { closeAll(d); d.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); });
            d.addEventListener('mouseleave', function () { d.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });
        });
        document.addEventListener('click', function () { closeAll(null); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(null); });

        var menu = document.querySelector('.mobile-menu');
        if (menu && !menu.dataset.grouped) {
            menu.dataset.grouped = '1';
            function mItem(href, label) {
                return '<li><a href="' + href + '" onclick="closeMobileMenu()">' + label + '</a></li>';
            }
            menu.innerHTML =
                '<p class="mm-head">Resort</p><ul>' +
                mItem('/', 'Home') + mItem('/resort-overview', 'Overview') + mItem('/construction', 'Construction') +
                mItem('/about', 'About') + mItem('/events', 'Events') + '</ul>' +
                '<p class="mm-head">Investment</p><ul>' +
                mItem('/#investment', 'Plans from ₹5 lakh') + mItem('/nri-investment', 'NRI guide') +
                mItem('/testimonials', 'Reviews') + mItem('/blog', 'Blog') + mItem('/#contact', 'Contact') + '</ul>' +
                '<div class="mm-actions">' +
                '<a class="mm-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/916238598102?text=' + encodeURIComponent('Hi, I\'m interested in Oval Palace Resort partnership plans from ₹5 lakh. Please share the details.') + '">WhatsApp</a>' +
                '<a class="mm-call" href="tel:+917994971100">Call +91 79949 71100</a></div>';
        }
    });
})();
