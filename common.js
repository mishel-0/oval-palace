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
                        video.play().catch(() => {});
                    }, { once: true });

                    video.addEventListener('error', () => {
                        const loader = video.closest('.reel-card, .insight-video-wrap, .ig-post, .gallery-video-card, .site-card')?.querySelector('.video-loader');
                        if (loader) loader.classList.add('hidden');
                        video.classList.add('load-error');
                    }, { once: true });
                } else {
                    // B. Auto-play when visible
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

    // Observe all videos on the page
    document.querySelectorAll('video').forEach(video => {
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
        { id: '5l', label: '₹5 lakh', desc: 'One partnership unit — the entry point, and where most people start. Tap it and we will show you, right here, what this amount works out to at the targeted rate.',
          big: '₹60,000 a year',
          body: 'That is ₹5,00,000 at the targeted 12% a year — roughly ₹5,000 a month on paper. Targeted means it is the figure the project is aiming for, not a guaranteed payment: what partners actually receive depends on how the resort performs, under the terms in the partnership agreement.' },
        { id: '5-10l', label: '₹5–10 lakh', desc: 'One to two units, for a larger share in the partnership from the start. The illustration below shows the range, and we will work out your exact figure on WhatsApp.',
          big: '₹60,000–₹1,20,000 a year',
          body: 'That is the range at the targeted 12% a year — roughly ₹5,000–₹10,000 a month on paper, depending on the exact amount. Targeted means it is the figure the project is aiming for, not a guaranteed payment: what partners actually receive depends on how the resort performs, under the terms in the partnership agreement.' },
        { id: '10l+', label: '₹10 lakh or more', desc: 'Two units and above. Tell us the figure you have in mind and we will work it out with you properly — amount, terms and what it means for you, in writing.',
          big: '₹1,20,000+ a year',
          body: 'That is ₹10,00,000 and above at the targeted 12% a year — roughly ₹10,000 or more a month on paper. Targeted means it is the figure the project is aiming for, not a guaranteed payment: what partners actually receive depends on how the resort performs, under the terms in the partnership agreement.' }
    ];
    var GOALS = [
        { label: 'Monthly income', desc: 'A regular income from your contribution matters more to you than waiting for one payout at the end. We will explain how returns are calculated and paid under the agreement.' },
        { label: 'Long-term growth', desc: 'You are comfortable leaving the money in for a few years while the resort business builds, and you want the lock-in and exit terms explained clearly before you decide.' },
        { label: 'NRI investment', desc: 'You earn outside India and want a documented investment back home in Kerala — one you can follow from abroad on WhatsApp and calls, and visit when you are next home.' }
    ];
    var TIMES = [
        { label: 'Now', desc: 'The funds are ready. Send the full details for my amount and I will read them properly, then talk it through with you before anything is signed.' },
        { label: '1–3 months', desc: 'I am planning this in the coming weeks. Send the details now so I can compare properly and ask my questions before I decide.' },
        { label: 'Researching', desc: 'I am still reading and checking. Send the details anyway — there is no rush from my side, and I would rather understand it fully first.' }
    ];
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
    function row(num, title, desc, attr) {
        return '<button type="button" class="ovf-row" ' + attr + '>' +
            '<span class="ovf-radio" aria-hidden="true"></span>' +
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
            '<p class="ovf-badge">Partnership units · from ₹5 lakh</p>' +
            '<p class="ovf-media-cap"><strong>Oval Palace Resort</strong> &nbsp;·&nbsp; Perinthalmanna, near KCA &nbsp;·&nbsp; a Nalakath Holdings project</p>' +
            '</div>' +
            '<div class="ovf-body">' +
            '<p class="ovf-eyebrow">Oval Palace Resort · Perinthalmanna, near KCA</p>' +
            '<h2>A share in a Perinthalmanna resort, <em>from ₹5 lakh.</em></h2>' +
            '<p class="ovf-lede">Oval Palace Resort is a <strong>Nalakath Holdings</strong> hospitality project in Perinthalmanna, near the KCA cricket stadium. Partners here do not buy a room and run it themselves. They take <strong>units in the partnership</strong> — one unit starts at ₹5 lakh — and everything that matters is written down before any money moves: your contribution, how the targeted return is worked out, the lock-in, and how you exit. You read the partnership agreement in full, ask every question you have, and only then decide.</p>' +
            '<p class="ovf-lede">This short enquiry does one thing: it tells us the amount you are considering and what you want from it, so the details we send you on WhatsApp are for <strong>your</strong> figure — not a generic brochure. No payment is taken on this page, and nothing is decided here. If you would rather see the place first, you can book a site visit in Perinthalmanna or simply call us.</p>' +
            '<div class="ovf-trust">' +
            '<div><strong>4.9/5</strong><span>from 127 reviews</span></div>' +
            '<div><strong>100+</strong><span>investors</span></div>' +
            '<div><strong>₹5 lakh</strong><span>minimum · one unit</span></div>' +
            '</div>' +
            '<div class="ovf-main">' +
            '<div class="ovf-summary" id="ovfSummary"></div>' +
            '<div class="ovf-step" data-step="1">' +
            '<p class="ovf-label">First — the amount</p>' +
            '<p class="ovf-q">How much were you thinking of putting in?</p>' +
            '<p class="ovf-note">Choose the closest figure. We will immediately show you what it works out to at the targeted 12% a year — with the honest explanation right next to it — and then send the full plan for that amount on WhatsApp. You are not committing to anything by tapping an amount.</p>' +
            '<div class="ovf-rows">' + AMOUNTS.map(function (a, i) {
                return row('0' + (i + 1), a.label, a.desc, 'data-amount="' + a.id + '"');
            }).join('') + '</div>' +
            '<div class="ovf-math" id="ovfMath" aria-live="polite"></div></div>' +
            '<div class="ovf-step ovf-hidden" data-step="2">' +
            '<p class="ovf-label">Then — what you want from it</p>' +
            '<p class="ovf-q">What are you hoping this money does for you?</p>' +
            '<p class="ovf-note">This changes what we send you and what we talk through first. There is no wrong answer — pick the one closest to your thinking today, and tell us the rest on WhatsApp.</p>' +
            '<div class="ovf-rows">' + GOALS.map(function (g, i) {
                return row('0' + (i + 1), g.label, g.desc, 'data-goal="' + esc(g.label) + '"');
            }).join('') + '</div>' +
            '<div id="ovfTimeline" class="ovf-hidden">' +
            '<p class="ovf-label ovf-label-gap">And when?</p>' +
            '<p class="ovf-q">When were you thinking of deciding?</p>' +
            '<p class="ovf-note">Honestly is fine. If you are only researching, say so — we will send the details and leave the pace to you.</p>' +
            '<div class="ovf-rows">' + TIMES.map(function (t, i) {
                return row('0' + (i + 1), t.label, t.desc, 'data-time="' + esc(t.label) + '"');
            }).join('') + '</div></div>' +
            '<p class="ovf-foot"><button type="button" class="ovf-back" data-back="1">← Change the amount</button></p></div>' +
            '<div class="ovf-step ovf-hidden" data-step="3">' +
            '<p class="ovf-label">Finally — where to send it</p>' +
            '<p class="ovf-q">Where should we send the details?</p>' +
            '<p class="ovf-note" id="ovfSendPara">Leave your name and WhatsApp number and we will send the full plan — the contribution, the targeted-return terms, the lock-in and exit, and how a site visit works. If you are outside India, the same details come to you on WhatsApp and we can talk it through on a call.</p>' +
            '<div class="ovf-get"><h3>What you will get on WhatsApp</h3><ul>' +
            '<li><strong>Your personalised illustration</strong> — what your amount works out to at the targeted 12% a year, explained in plain words, with what “targeted” really means.</li>' +
            '<li><strong>The full partnership details</strong> — contribution, return terms, lock-in and exit, so you can read everything before any decision.</li>' +
            '<li><strong>Site-visit and call options</strong> — come and see the resort in Perinthalmanna, near KCA, or talk it through on a call first. Your choice.</li>' +
            '<li><strong>Answers if you are abroad</strong> — how the process works from where you live, handled on WhatsApp and calls, step by step.</li>' +
            '</ul></div>' +
            '<form class="ovf-form" id="ovfForm" novalidate>' +
            '<label>Your name<input name="name" type="text" autocomplete="name" placeholder="Your full name" required></label>' +
            '<label>WhatsApp number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+91 …" required></label>' +
            '<span class="ovf-hint">Add your country code if you are writing from abroad — we reply on WhatsApp.</span>' +
            '<input class="hp-field" name="company_website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '<button type="submit" class="ovf-btn" id="ovfSubmit">Send the details on WhatsApp <span aria-hidden="true">→</span></button>' +
            '<p class="ovf-micro">No payment is taken here, and nothing is decided on this page. The 12% a year is <strong>targeted, not guaranteed</strong> — what partners receive depends on how the resort performs, under the partnership agreement. <strong>4.9/5</strong> from 127 reviews · <strong>100+ investors</strong> · from <strong>₹5 lakh</strong>. Read the agreement and take your time before you decide.</p>' +
            '<p class="ovf-status" id="ovfStatus" aria-live="polite"></p></form>' +
            '<p class="ovf-foot"><button type="button" class="ovf-back" data-back="2">← Change your answers</button></p></div>' +
            '<div class="ovf-step ovf-hidden" data-step="done">' +
            '<p class="ovf-label">Received</p>' +
            '<p class="ovf-q" id="ovfDoneTitle">Thank you — your details are with us.</p>' +
            '<p class="ovf-note" id="ovfDoneSub">Tap below and the conversation continues on WhatsApp, with your amount and goal already written in. We will reply there with the full plan. If you would rather see the place first, book a site visit in Perinthalmanna — or call us and ask whatever you need to ask.</p>' +
            '<a class="ovf-btn ovf-wa-btn" id="ovfWaBtn" target="_blank" rel="noopener noreferrer" href="' + WA + '">' + WA_SVG + '<span>Continue on WhatsApp</span></a>' +
            '<p class="ovf-wa-num">+91 62385 98102 · we reply on WhatsApp</p>' +
            '<p class="ovf-btn-trust"><strong>4.9/5</strong> from 127 reviews · <strong>100+ investors</strong> · 12% targeted, not guaranteed</p>' +
            '<div class="ovf-secondary">' +
            '<a class="ovf-outline-btn" href="/#appointment">Book a site visit</a>' +
            '<a class="ovf-outline-btn" href="tel:+917994971100">Call +91 79949 71100</a>' +
            '</div></div>' +
            '</div>' +
            '<div class="ovf-reading">' +
            '<p class="ovf-label">Before you decide — read this first</p>' +
            '<h3>What ₹5 lakh actually means here</h3>' +
            '<p>One unit is the entry point. It does not buy you a room with your name on the door, and you are not expected to run anything. It makes you a <strong>partner in the resort project</strong>, on the terms written in the partnership agreement. Larger contributions take more units — ₹10 lakh is two units — and the illustration simply scales with the amount you put in. Whatever amount you choose above, the full terms for that amount are what we send you, in writing, before you decide anything.</p>' +
            '<h3>About that 12%</h3>' +
            '<p>The 12% a year is the <strong>targeted</strong> return. On ₹5 lakh that is ₹60,000 a year on paper — roughly ₹5,000 a month. Targeted is not the same as guaranteed, and anyone who promises you a guaranteed return from a resort is not being straight with you. What partners actually receive depends on how the resort performs, and the agreement governs how returns are calculated and paid. So ask us to walk you through that part slowly, read it yourself, and take independent advice if you wish. We would rather you understood it fully than signed quickly.</p>' +
            '<h3>If you are abroad</h3>' +
            '<p>A good share of enquiries come from Malayalis in the Gulf and further away, who want something documented back home in Kerala. Details, documents and questions can all be handled on WhatsApp and calls from where you live — you do not need to fly down to understand the plan. And when you are next in Kerala, come and see the site in Perinthalmanna, near the KCA cricket stadium, and meet the team in person before you decide.</p>' +
            '<h3>What happens after you enquire</h3>' +
            '<ol class="ovf-after">' +
            '<li><span>1</span><p><strong>We send your plan details on WhatsApp</strong> — the illustration for your amount, the contribution, the targeted-return terms, the lock-in and the exit. Read it at your own pace.</p></li>' +
            '<li><span>2</span><p><strong>We talk it through</strong> — on a call, or in person on a site visit in Perinthalmanna if you want to see the place and ask your questions face to face.</p></li>' +
            '<li><span>3</span><p><strong>You decide, in your own time.</strong> Read the partnership agreement, take independent advice if you wish, and then decide. No payment is taken on this website.</p></li>' +
            '</ol>' +
            '<div class="ovf-dev">' +
            '<p class="ovf-label">The people behind it</p>' +
            '<h3>Nalakath Holdings, Perinthalmanna</h3>' +
            '<p>Oval Palace Resort is a Nalakath Holdings project in Perinthalmanna, near the KCA cricket stadium — a real place you can visit, run by a team you can meet and call. If anything in the plan is unclear, ask us directly on WhatsApp or on a call; a straight answer before you invest is worth more than a polished page.</p>' +
            '<div class="ovf-dev-stats"><span><strong>4.9/5</strong> · 127 reviews</span><span><strong>100+</strong> investors</span><span>Units from <strong>₹5 lakh</strong></span><span>Perinthalmanna, near KCA</span></div>' +
            '</div>' +
            '<p class="ovf-skip" id="ovfSkip">Would you rather skip the questions and just talk to us? <a id="ovfSkipWa" target="_blank" rel="noopener noreferrer" href="' + WA + '?text=' + encodeURIComponent('Hi, I\'m interested in Oval Palace Resort partnership plans from ₹5 lakh. Please share the details.') + '">Chat on WhatsApp directly →</a> &nbsp;·&nbsp; <a href="tel:+917994971100">Call +91 79949 71100</a></p>' +
            '</div>' +
            '</div></div>';

        anchor.after(wrap);

        var card = wrap.querySelector('#ovfCard');
        var summary = card.querySelector('#ovfSummary');
        var math = card.querySelector('#ovfMath');

        function renderSummary() {
            var parts = [];
            if (state.amount) parts.push(state.amount);
            if (state.goal) parts.push(state.goal);
            if (state.timeline) parts.push(state.timeline);
            summary.innerHTML = parts.length ? '<span>Your answers so far</span> ' + esc(parts.join(' · ')) : '';
            summary.classList.toggle('show', parts.length > 0);
        }
        function show(step) {
            card.querySelectorAll('.ovf-step').forEach(function (el) {
                el.classList.toggle('ovf-hidden', el.getAttribute('data-step') !== String(step));
            });
            if (step === 3 && state.amount) {
                card.querySelector('#ovfSendPara').textContent =
                    'Leave your name and WhatsApp number and we will send the full plan for ' + state.amount +
                    ' — the contribution, the targeted-return terms, the lock-in and exit, and how a site visit works. ' +
                    'If you are outside India, the same details come to you on WhatsApp and we can talk it through on a call.';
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
                math.innerHTML = '<p class="ovf-math-label">At the targeted rate, ' + esc(a.label) + ' works out to</p>' +
                    '<p class="ovf-math-big">' + esc(a.big) + '</p>' +
                    '<p class="ovf-math-body">' + esc(a.body) + '</p>' +
                    '<button type="button" class="ovf-btn" id="ovfMathContinue">Continue — your goal <span aria-hidden="true">→</span></button>' +
                    '<p class="ovf-btn-trust">12% is <strong>targeted, not guaranteed</strong> · <strong>4.9/5</strong> from 127 reviews · <strong>100+ investors</strong></p>';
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
                    'For ' + state.amount + ' (' + state.goal.toLowerCase() + ', ' + state.timeline.toLowerCase() + '): ' +
                    'tap below and the conversation continues on WhatsApp, with your answers already written in. ' +
                    'We will reply there with the full plan. If you would rather see the place first, book a site visit ' +
                    'in Perinthalmanna — or call us and ask whatever you need to ask.';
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
