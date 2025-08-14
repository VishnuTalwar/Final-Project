// Performance-optimized connected filter management

// Global filter state
window.connectedFilters = {
    customer: [],
    parameter: [],
    category: [],
    frequency: [],
    pntype: []
};

window.allFilterOptions = {
    customer: [],
    parameter: [],
    category: [],
    frequency: [],
    pntype: []
};

// Performance optimization: Cache DOM elements
let filterElements = {};
let isInitialized = false;

/**
 * Initialize connected filters system with performance optimizations
 */
function initializeConnectedFilters() {
    const markersData = window.mapConfig.markersData;

    if (!markersData || markersData.length === 0) {
        console.log('No markers data available for filters');
        return;
    }

    console.log('🔧 Initializing performance-optimized filters');

    // Cache DOM elements for better performance
    cacheFilterElements();

    // Extract all unique values efficiently using Sets and Maps
    window.allFilterOptions = extractFilterOptions(markersData);

    // Initialize dropdowns
    updateAllFilterDropdowns();

    // Add optimized event listeners
    addFilterEventListeners();

    isInitialized = true;
    console.log('✅ Performance-optimized filters initialized');
}

/**
 * Cache DOM elements to avoid repeated queries
 */
function cacheFilterElements() {
    const filterTypes = ['customer', 'parameter', 'category', 'frequency', 'pntype'];

    filterElements = {};
    filterTypes.forEach(type => {
        filterElements[type] = {
            label: document.querySelector(`[data-filter="${type}"]`),
            dropdown: document.getElementById(`${type}-dropdown`),
            count: document.getElementById(`${type}-count`)
        };
    });
}

/**
 * Efficiently extract filter options using optimized data processing
 */
function extractFilterOptions(markersData) {
    const options = {
        customer: new Set(),
        parameter: new Set(),
        category: new Set(),
        frequency: new Set(),
        pntype: new Set()
    };

    // Single pass through data
    markersData.forEach(item => {
        options.customer.add(item.kunde);
        options.parameter.add(item.parameter);
        options.category.add(item.category);
        options.frequency.add(item.häufigkeit);
        options.pntype.add(item.pn_type);
    });

    // Convert sets to sorted arrays
    return {
        customer: [...options.customer].sort(),
        parameter: [...options.parameter].sort(),
        category: [...options.category].sort(),
        frequency: [...options.frequency].sort(),
        pntype: [...options.pntype].sort()
    };
}

/**
 * Add optimized event listeners with debouncing
 */
function addFilterEventListeners() {
    // Add throttled click listeners for filter labels
    Object.keys(filterElements).forEach(filterType => {
        const label = filterElements[filterType].label;
        if (label) {
            label.addEventListener('click', throttle(() => {
                toggleFilterDropdown(filterType);
            }, 100));
        }
    });

    // Optimized outside click handler with event delegation
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.filter-group')) {
            closeAllDropdowns();
        }
    }, { passive: true });
}

/**
 * Toggle filter dropdown with performance optimization
 */
function toggleFilterDropdown(filterType) {
    // Close all other dropdowns first (batch DOM updates)
    const dropdownsToClose = [];
    const labelsToDeactivate = [];

    Object.keys(filterElements).forEach(type => {
        if (type !== filterType) {
            const dropdown = filterElements[type].dropdown;
            const label = filterElements[type].label;

            if (dropdown && dropdown.classList.contains('show')) {
                dropdownsToClose.push(dropdown);
            }
            if (label && label.classList.contains('active')) {
                labelsToDeactivate.push(label);
            }
        }
    });

    // Batch DOM updates
    dropdownsToClose.forEach(dropdown => dropdown.classList.remove('show'));
    labelsToDeactivate.forEach(label => label.classList.remove('active'));

    // Toggle current dropdown
    const dropdown = filterElements[filterType].dropdown;
    const label = filterElements[filterType].label;

    if (dropdown && label) {
        const isShowing = dropdown.classList.contains('show');

        if (isShowing) {
            dropdown.classList.remove('show');
            label.classList.remove('active');
        } else {
            dropdown.classList.add('show');
            label.classList.add('active');
            // Update options only when opening
            updateFilterOptions(filterType);
        }
    }
}

/**
 * Close all dropdowns efficiently
 */
function closeAllDropdowns() {
    const dropdownsToClose = [];
    const labelsToDeactivate = [];

    Object.keys(filterElements).forEach(type => {
        const dropdown = filterElements[type].dropdown;
        const label = filterElements[type].label;

        if (dropdown && dropdown.classList.contains('show')) {
            dropdownsToClose.push(dropdown);
        }
        if (label && label.classList.contains('active')) {
            labelsToDeactivate.push(label);
        }
    });

    // Batch DOM updates
    dropdownsToClose.forEach(dropdown => dropdown.classList.remove('show'));
    labelsToDeactivate.forEach(label => label.classList.remove('active'));
}

/**
 * Update filter options with cascading performance optimization
 */
function updateFilterOptions(filterType) {
    const markersData = window.mapConfig.markersData;

    // Start with all data
    let filteredData = markersData;

    // Apply current filters efficiently
    for (const [key, selectedValues] of Object.entries(window.connectedFilters)) {
        if (key !== filterType && selectedValues.length > 0) {
            filteredData = filteredData.filter(item => {
                const itemValue = getItemValue(item, key);
                return selectedValues.includes(itemValue);
            });
        }
    }

    // Get available options using Set for uniqueness
    const availableOptionsSet = new Set();
    filteredData.forEach(item => {
        availableOptionsSet.add(getItemValue(item, filterType));
    });

    const availableOptions = [...availableOptionsSet].sort();

    // Populate dropdown efficiently
    populateFilterDropdown(filterType, availableOptions);
}

/**
 * Optimized item value getter with caching
 */
const valueGetters = {
    customer: (item) => item.kunde,
    parameter: (item) => item.parameter,
    category: (item) => item.category,
    frequency: (item) => item.häufigkeit,
    pntype: (item) => item.pn_type
};

function getItemValue(item, filterType) {
    const getter = valueGetters[filterType];
    return getter ? getter(item) : '';
}

/**
 * Efficiently populate filter dropdown using DocumentFragment
 */
function populateFilterDropdown(filterType, options) {
    const dropdown = filterElements[filterType].dropdown;
    if (!dropdown) return;

    // Clear dropdown
    dropdown.innerHTML = '';

    // Create document fragment for batch DOM insertion
    const fragment = document.createDocumentFragment();

    // Add "All" option
    const allOption = createFilterOption(
        `All ${filterType}s (${options.length})`,
        () => selectAllForFilter(filterType)
    );
    fragment.appendChild(allOption);

    // Add individual options efficiently
    options.forEach(option => {
        if (option && option !== 'Unknown') {
            const isSelected = window.connectedFilters[filterType].includes(option);
            const optionElement = createFilterOption(
                option,
                () => toggleFilterOption(filterType, option),
                isSelected,
                filterType
            );
            fragment.appendChild(optionElement);
        }
    });

    // Single DOM insertion
    dropdown.appendChild(fragment);

    // Update count
    updateFilterCount(filterType, window.connectedFilters[filterType].length, options.length);
}

/**
 * Efficiently create filter option element
 */
function createFilterOption(text, clickHandler, isSelected = false, filterType = null) {
    const optionDiv = document.createElement('div');
    optionDiv.className = `filter-option${isSelected ? ' selected' : ''}`;

    // Add special styling for category options
    if (filterType === 'category' && window.mapConfig.categoryColors[text]) {
        const color = window.mapConfig.categoryColors[text];
        const colorSpan = document.createElement('span');
        colorSpan.style.cssText = `
            display: inline-block;
            width: 12px;
            height: 12px;
            background-color: ${color};
            border-radius: 2px;
            margin-right: 8px;
        `;
        optionDiv.appendChild(colorSpan);
        optionDiv.appendChild(document.createTextNode(text));
    } else {
        optionDiv.textContent = text;
    }

    // Use passive event listener for better performance
    optionDiv.addEventListener('click', clickHandler, { passive: true });

    return optionDiv;
}

/**
 * Debounced filter option toggle for better performance
 */
const debouncedUpdateFilters = debounce(() => {
    updateAllFilterDropdowns();
    updateMarkers();
}, 100);

function toggleFilterOption(filterType, option) {
    const index = window.connectedFilters[filterType].indexOf(option);

    if (index > -1) {
        // Remove option
        window.connectedFilters[filterType].splice(index, 1);
    } else {
        // Add option
        window.connectedFilters[filterType].push(option);
    }

    // Update UI with debouncing
    updateFilterOptions(filterType);
    debouncedUpdateFilters();

    console.log('🔄 Filter updated:', filterType, window.connectedFilters[filterType].length, 'selected');
}

/**
 * Efficiently select all options for a filter
 */
function selectAllForFilter(filterType) {
    window.connectedFilters[filterType] = [];
    updateFilterOptions(filterType);
    debouncedUpdateFilters();
}

/**
 * Batch update all filter dropdowns
 */
function updateAllFilterDropdowns() {
    // Don't update if a dropdown is currently open (performance optimization)
    const openDropdown = document.querySelector('.filter-dropdown.show');
    if (openDropdown) return;

    // Batch count updates
    const countUpdates = [];
    Object.keys(window.connectedFilters).forEach(filterType => {
        const counts = calculateFilterCounts(filterType);
        countUpdates.push({ filterType, counts });
    });

    // Apply all count updates at once
    countUpdates.forEach(({ filterType, counts }) => {
        updateFilterCount(filterType, counts.selected, counts.total);
    });
}

/**
 * Calculate filter counts efficiently
 */
function calculateFilterCounts(filterType) {
    const markersData = window.mapConfig.markersData;
    let filteredData = markersData;

    // Apply other filters efficiently
    for (const [key, selectedValues] of Object.entries(window.connectedFilters)) {
        if (key !== filterType && selectedValues.length > 0) {
            filteredData = filteredData.filter(item => {
                const itemValue = getItemValue(item, key);
                return selectedValues.includes(itemValue);
            });
        }
    }

    const availableOptionsSet = new Set();
    filteredData.forEach(item => {
        availableOptionsSet.add(getItemValue(item, filterType));
    });

    return {
        selected: window.connectedFilters[filterType].length,
        total: availableOptionsSet.size
    };
}

/**
 * Efficiently update filter count display
 */
function updateFilterCount(filterType, selected, total) {
    const countElement = filterElements[filterType]?.count;
    if (countElement) {
        countElement.textContent = selected === 0 ? `(${total})` : `(${selected}/${total})`;
    }
}

/**
 * Clear all filters with batch updates
 */
function clearAllFilters() {
    // Clear all filter arrays
    Object.keys(window.connectedFilters).forEach(key => {
        window.connectedFilters[key] = [];
    });

    // Close dropdowns and update UI in batches
    closeAllDropdowns();

    // Use requestAnimationFrame for smooth UI updates
    requestAnimationFrame(() => {
        updateAllFilterDropdowns();
        updateMarkers();
    });

    console.log('🗑️ All filters cleared');
}

/**
 * Optimized filter checking function
 */
function passesConnectedFilters(data) {
    // Early return for empty filters
    const hasActiveFilters = Object.values(window.connectedFilters).some(arr => arr.length > 0);
    if (!hasActiveFilters) return true;

    // Check each filter type efficiently
    for (const [filterType, selectedValues] of Object.entries(window.connectedFilters)) {
        if (selectedValues.length > 0) {
            const itemValue = getItemValue(data, filterType);
            if (!selectedValues.includes(itemValue)) {
                return false;
            }
        }
    }
    return true;
}

/**
 * Get filtered data with performance optimization
 */
function getFilteredData() {
    const markersData = window.mapConfig.markersData;

    // Early return if no filters are active
    const hasActiveFilters = Object.values(window.connectedFilters).some(arr => arr.length > 0);
    if (!hasActiveFilters) return markersData;

    return markersData.filter(item => passesConnectedFilters(item));
}

/**
 * Enhanced throttle function for better performance
 */
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    }
}

/**
 * Enhanced debounce function with immediate execution option
 */
function debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func.apply(this, args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(this, args);
    };
}

/**
 * Performance monitoring for filters
 */
function logFilterPerformance() {
    const activeFilterCount = Object.values(window.connectedFilters)
        .reduce((sum, arr) => sum + arr.length, 0);

    console.log(`🔍 Active filters: ${activeFilterCount},
                 Data points: ${window.mapConfig.markersData?.length || 0}`);
}

/**
 * Batch DOM operations for better performance
 */
function batchDOMUpdates(updates) {
    // Use requestAnimationFrame for optimal timing
    requestAnimationFrame(() => {
        updates.forEach(update => {
            try {
                update();
            } catch (error) {
                console.warn('DOM update failed:', error);
            }
        });
    });
}

/**
 * Initialize performance optimizations for filters
 */
function optimizeFilterPerformance() {
    // Add performance monitoring
    if (window.mapConfig.markersData?.length > 500) {
        console.log('📊 Large dataset detected - enabling filter performance monitoring');

        // Monitor filter performance periodically
        setInterval(logFilterPerformance, 10000); // Every 10 seconds
    }

    // Optimize dropdown scrolling
    Object.values(filterElements).forEach(elements => {
        const dropdown = elements.dropdown;
        if (dropdown) {
            // Enable hardware acceleration for smooth scrolling
            dropdown.style.willChange = 'scroll-position';
            dropdown.style.contain = 'layout style paint';
        }
    });
}

/**
 * Cleanup function for memory management
 */
function cleanupFilters() {
    // Clear cached elements
    filterElements = {};

    // Remove event listeners if needed
    // This would be called when the map is destroyed
    console.log('🧹 Filter cleanup completed');
}

// Initialize performance optimizations when filters are ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', optimizeFilterPerformance);
} else {
    optimizeFilterPerformance();
}