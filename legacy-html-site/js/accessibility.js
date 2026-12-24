// Accessibility Widget - UserWay Integration
// This script adds a free accessibility widget that complies with Israeli standards

// Load UserWay widget after DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadUserWayWidget);
} else {
    loadUserWayWidget();
}

function loadUserWayWidget() {
    var s = document.createElement('script');
    s.setAttribute('data-account', 'xGkYfHyDiG');
    s.setAttribute('src', 'https://cdn.userway.org/widget.js');
    s.async = true;
    if (document.body) {
        document.body.appendChild(s);
        
        // Force position to bottom after widget loads
        s.onload = function() {
            setTimeout(forceUserWayPosition, 500);
            setTimeout(forceUserWayPosition, 1000);
            setTimeout(forceUserWayPosition, 2000);
        };
    } else {
        console.warn('UserWay: document.body not available yet');
    }
}

// Function to force UserWay widget to bottom right position
function forceUserWayPosition() {
    var userwayElements = [
        document.getElementById('userway-s1'),
        document.querySelector('[id^="userway"]'),
        document.querySelector('.userway_buttons_wrapper'),
        document.querySelector('[class*="userway"]')
    ];
    
    userwayElements.forEach(function(element) {
        if (element) {
            element.style.setProperty('position', 'fixed', 'important');
            element.style.setProperty('top', 'auto', 'important');
            element.style.setProperty('left', 'auto', 'important');
            
            if (window.innerWidth < 768) {
                element.style.setProperty('bottom', '80px', 'important');
                element.style.setProperty('right', '10px', 'important');
            } else {
                element.style.setProperty('bottom', '90px', 'important');
                element.style.setProperty('right', '20px', 'important');
            }
        }
    });
}

// Additional accessibility enhancements
document.addEventListener('DOMContentLoaded', function() {
    // Keep forcing UserWay position
    setInterval(forceUserWayPosition, 3000);
    
    // Also force on window resize
    window.addEventListener('resize', forceUserWayPosition);
    
    // Watch for UserWay widget being added to DOM
    var observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            mutation.addedNodes.forEach(function(node) {
                if (node.id && (node.id.includes('userway') || node.className && node.className.includes('userway'))) {
                    setTimeout(forceUserWayPosition, 100);
                }
            });
        });
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    
    // Add skip to main content link
    const skipLink = document.createElement('a');
    skipLink.href = '#main';
    skipLink.className = 'skip-link';
    skipLink.textContent = 'דלג לתוכן הראשי';
    skipLink.setAttribute('aria-label', 'דלג לתוכן הראשי');
    document.body.insertBefore(skipLink, document.body.firstChild);
    
    // Add main landmark if not exists
    const main = document.querySelector('main');
    if (main && !main.id) {
        main.id = 'main';
    }
    
    // Ensure all images have alt text
    const images = document.querySelectorAll('img:not([alt])');
    images.forEach(img => {
        img.setAttribute('alt', 'תמונה דקורטיבית');
    });
    
    // Add aria-labels to icon-only buttons
    const iconButtons = document.querySelectorAll('button:not([aria-label])');
    iconButtons.forEach(btn => {
        if (btn.querySelector('svg') && !btn.textContent.trim()) {
            btn.setAttribute('aria-label', 'כפתור');
        }
    });
    
    // Keyboard navigation enhancement
    document.addEventListener('keydown', function(e) {
        // ESC to close mobile menu
        if (e.key === 'Escape') {
            const mobileMenuBtn = document.getElementById('mobileMenuBtn');
            const navLinks = document.getElementById('navLinks');
            if (mobileMenuBtn && navLinks && navLinks.classList.contains('active')) {
                mobileMenuBtn.classList.remove('active');
                navLinks.classList.remove('active');
            }
        }
    });
    
    // Focus management for modals and dialogs
    const focusableElements = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    
    // Trap focus in login screen when visible
    const loginScreen = document.getElementById('loginScreen');
    if (loginScreen) {
        loginScreen.addEventListener('keydown', function(e) {
            if (e.key === 'Tab' && loginScreen.style.display !== 'none') {
                const focusable = loginScreen.querySelectorAll(focusableElements);
                const firstFocusable = focusable[0];
                const lastFocusable = focusable[focusable.length - 1];
                
                if (e.shiftKey) {
                    if (document.activeElement === firstFocusable) {
                        lastFocusable.focus();
                        e.preventDefault();
                    }
                } else {
                    if (document.activeElement === lastFocusable) {
                        firstFocusable.focus();
                        e.preventDefault();
                    }
                }
            }
        });
    }
    
    // Announce page changes for screen readers
    const announcer = document.createElement('div');
    announcer.setAttribute('role', 'status');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcer.className = 'sr-only';
    document.body.appendChild(announcer);
    
    // Function to announce messages
    window.announceToScreenReader = function(message) {
        announcer.textContent = message;
        setTimeout(() => {
            announcer.textContent = '';
        }, 1000);
    };
});
