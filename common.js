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
