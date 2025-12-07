/**
 * Sidebar Collapsible Fix
 * Fixes issue where clicking on collapsible section headers with encoded URLs
 * causes navigation instead of expanding/collapsing.
 * Also preserves collapsed/expanded state in localStorage.
 */
(function () {
    const STORAGE_KEY = 'cm_sidebar_collapsed';

    // Get collapsed sections from localStorage
    function getCollapsedSections() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            return stored ? JSON.parse(stored) : {};
        } catch (e) {
            return {};
        }
    }

    // Save collapsed sections to localStorage
    function saveCollapsedSections(sections) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(sections));
        } catch (e) {
            // Ignore storage errors
        }
    }

    // Get section identifier (workspace + label)
    function getSectionId(sectionItem) {
        const label = sectionItem.querySelector('.sidebar-item-label')?.textContent?.trim();
        const sidebar = sectionItem.closest('.body-sidebar');
        const workspace = sidebar?.querySelector('.workspace-title')?.textContent?.trim() || 'default';
        return `${workspace}:${label}`;
    }

    function handleSidebarClick(e) {
        // Find if we clicked on or inside a section-break item
        const sectionItem = e.target.closest('.section-item');
        if (!sectionItem) return;

        const sidebarItem = sectionItem.querySelector('.standard-sidebar-item');
        const nestedContainer = sectionItem.querySelector('.nested-container');

        // Only handle if there are nested items (it's collapsible)
        if (!nestedContainer || nestedContainer.children.length === 0) return;

        // Check if click was on the sidebar item (not on a child link)
        const clickedElement = e.target.closest('.standard-sidebar-item');
        if (!clickedElement) return;

        // Don't intercept clicks on actual nested links
        if (e.target.closest('.nested-container')) return;

        // Prevent navigation!
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        // Toggle the section
        const dropIcon = sidebarItem.querySelector('.drop-icon use');
        if (dropIcon) {
            const isCollapsed = dropIcon.getAttribute('href') === '#icon-chevron-right';
            const sectionId = getSectionId(sectionItem);
            const collapsedSections = getCollapsedSections();

            if (isCollapsed) {
                dropIcon.setAttribute('href', '#icon-chevron-down');
                nestedContainer.classList.remove('hidden');
                delete collapsedSections[sectionId];
            } else {
                dropIcon.setAttribute('href', '#icon-chevron-right');
                nestedContainer.classList.add('hidden');
                collapsedSections[sectionId] = true;
            }

            saveCollapsedSections(collapsedSections);
        }
    }

    // Restore collapsed state on sidebar render
    function restoreCollapsedState() {
        const collapsedSections = getCollapsedSections();

        document.querySelectorAll('.section-item').forEach(sectionItem => {
            const sectionId = getSectionId(sectionItem);
            const dropIcon = sectionItem.querySelector('.drop-icon use');
            const nestedContainer = sectionItem.querySelector('.nested-container');

            if (collapsedSections[sectionId] && dropIcon && nestedContainer) {
                dropIcon.setAttribute('href', '#icon-chevron-right');
                nestedContainer.classList.add('hidden');
            }
        });
    }

    // Use capturing phase to get the event before anyone else
    document.addEventListener('click', handleSidebarClick, true);

    // Restore state when sidebar is rendered
    if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach(mutation => {
                if (mutation.addedNodes.length) {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === 1 && (node.classList?.contains('body-sidebar') || node.querySelector?.('.body-sidebar'))) {
                            setTimeout(restoreCollapsedState, 100);
                        }
                    });
                }
            });
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    // Also restore on route change
    if (typeof frappe !== 'undefined' && frappe.router) {
        frappe.router.on('change', () => setTimeout(restoreCollapsedState, 500));
    }
})();
