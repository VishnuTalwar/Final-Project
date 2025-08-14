// Fixed performance-optimized main map initialization

// Global variables
window.map = null;
window.streetLayer = null;
window.satelliteLayer = null;
window.isSatellite = false;
window.allMarkers = [];
window.forceLabels = false;
window.currentZoom = 9;
window.isUpdating = false;

// Legacy filter state (for category checkboxes compatibility)
window.activeFilters = {
    categories: Object.keys(window.mapConfig?.categoryColors || {}),
    showComplete: true,
    showIncomplete: true
};

console.log('📊 Fixed Map initialized with data:', window.mapConfig?.markersData?.length || 0);

/**
 * Initialize map with moderate performance optimizations
 */
function initializeEnhancedMap() {
    // Initialize map with balanced settings
    window.map = L.map('map', {
        preferCanvas: true,
        zoomAnimation: true,          // Re-enabled but will be smoother
        fadeAnimation: false,         // Keep disabled for performance
        markerZoomAnimation: false,
        zoomSnap: 1,
        zoomDelta: 1,
        wheelDebounceTime: 60,
        wheelPxPerZoomLevel: 60,
        updateWhenIdle: true,
        updateWhenZooming: false
    }).setView([52.318417, 11.567817], 9);

    // Base layers with performance optimizations
    window.streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 2
    }).addTo(window.map);

    window.satelliteLayer = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        attribution: '© Google',
        maxZoom: 18,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 2
    });

    console.log('🗺️ Map initialized successfully');
}

/**
 * File upload handling
 */
function initializeFileUpload() {
    const fileInput = document.getElementById('excel-file');
    if (fileInput) {
        fileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                uploadFile(file);
            }
        });
    }
}

function uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const statusDiv = document.getElementById('upload-status');
    statusDiv.innerHTML = '<span class="loading"></span>Uploading and processing...';

    console.log('📤 Uploading file:', file.name);

    fetch('/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        console.log('📥 Upload response:', data);

        if (data.success) {
            statusDiv.innerHTML = '<span class="upload-success">✅ ' + data.message + '</span>';
            if (data.debug_info) {
                console.log('🔍 Debug info:', data.debug_info);
            }
            // Reload page to show new data
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } else {
            statusDiv.innerHTML = '<span class="upload-error">❌ ' + data.error + '</span>';
            if (data.debug_info) {
                console.log('🔍 Debug info:', data.debug_info);
            }
        }
    })
    .catch(error => {
        statusDiv.innerHTML = '<span class="upload-error">❌ Upload failed</span>';
        console.error('❌ Upload error:', error);
    });
}

/**
 * Toggle satellite view
 */
function toggleSatellite() {
    if (window.isSatellite) {
        window.map.removeLayer(window.satelliteLayer);
        window.map.addLayer(window.streetLayer);
    } else {
        window.map.removeLayer(window.streetLayer);
        window.map.addLayer(window.satelliteLayer);
    }
    window.isSatellite = !window.isSatellite;
}

/**
 * Create category controls
 */
function createCategoryControls() {
    const container = document.getElementById('category-checkboxes');
    if (!container || !window.mapConfig?.categoryColors) return;

    const fragment = document.createDocumentFragment();
    const categoryColors = window.mapConfig.categoryColors;

    Object.keys(categoryColors).forEach(function(category) {
        const div = document.createElement('div');
        div.className = 'checkbox-item';

        const colorBox = document.createElement('div');
        colorBox.className = 'color-box';
        colorBox.style.backgroundColor = categoryColors[category];

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'cat-' + category;
        checkbox.checked = true;
        checkbox.onchange = function() {
            updateCategoryFilter();
            updateMarkersEnhanced();
        };

        const label = document.createElement('label');
        label.textContent = category;
        label.style.fontSize = '10px';

        div.appendChild(colorBox);
        div.appendChild(checkbox);
        div.appendChild(label);
        fragment.appendChild(div);
    });

    container.appendChild(fragment);
}

/**
 * Update category filter state
 */
function updateCategoryFilter() {
    window.activeFilters.categories = [];
    const categoryColors = window.mapConfig?.categoryColors || {};

    Object.keys(categoryColors).forEach(function(category) {
        const checkbox = document.getElementById('cat-' + category);
        if (checkbox && checkbox.checked) {
            window.activeFilters.categories.push(category);
        }
    });
}

/**
 * Select all categories
 */
function selectAllCategories() {
    const categoryColors = window.mapConfig?.categoryColors || {};
    Object.keys(categoryColors).forEach(function(category) {
        const checkbox = document.getElementById('cat-' + category);
        if (checkbox) checkbox.checked = true;
    });
    updateCategoryFilter();
    updateMarkersEnhanced();
}

/**
 * Clear all categories
 */
function clearAllCategories() {
    const categoryColors = window.mapConfig?.categoryColors || {};
    Object.keys(categoryColors).forEach(function(category) {
        const checkbox = document.getElementById('cat-' + category);
        if (checkbox) checkbox.checked = false;
    });
    updateCategoryFilter();
    updateMarkersEnhanced();
}

/**
 * Fixed toggle labels function - now works properly
 */
function toggleLabels() {
    console.log('🏷️ Toggle labels called');

    const forceLabelsEl = document.getElementById('force-labels');
    if (forceLabelsEl) {
        console.log('Force labels checkbox state:', forceLabelsEl.checked);

        // Call the enhanced toggle function
        if (typeof toggleLabelsEnhanced === 'function') {
            toggleLabelsEnhanced();
        } else {
            // Fallback - directly update zoom labels
            updateZoomLabels();
        }
    } else {
        console.error('Force labels checkbox not found');
    }
}

/**
 * Enhanced initialization function
 */
function initializeEnhanced() {
    console.log('🚀 Starting enhanced map initialization...');

    // Check if we have the required data
    if (!window.mapConfig) {
        console.error('❌ window.mapConfig is not defined');
        return;
    }

    const markersData = window.mapConfig.markersData;
    console.log('🔍 Markers data:', markersData?.length || 0, 'items');

    // Always initialize the map
    initializeEnhancedMap();
    initializeFileUpload();

    // Initialize connected filters if the function exists
    if (typeof initializeConnectedFilters === 'function') {
        try {
            initializeConnectedFilters();
        } catch (error) {
            console.warn('⚠️ Connected filters initialization failed:', error);
        }
    }

    // Create category controls
    createCategoryControls();

    // Add markers if we have data
    if (markersData && markersData.length > 0) {
        console.log('🔍 Adding markers...');

        try {
            addMarkersEnhanced();
            updateMarkersEnhanced();

            // Initialize marker events if the function exists
            if (typeof initializeEnhancedMarkerEvents === 'function') {
                initializeEnhancedMarkerEvents();
            }

            // Auto-zoom to show all markers (for reasonable number of markers)
            if (window.allMarkers.length > 0 && window.allMarkers.length < 1000) {
                setTimeout(() => {
                    fitMapToVisibleMarkers();
                }, 500);
            }
        } catch (error) {
            console.error('❌ Error adding markers:', error);
        }
    } else {
        console.log('⚠️ No markers data to display');
    }

    // Update zoom labels if the function exists
    if (typeof updateZoomLabels === 'function') {
        try {
            updateZoomLabels();
        } catch (error) {
            console.warn('⚠️ Zoom labels update failed:', error);
        }
    }

    console.log('🎉 Enhanced Map initialization complete');
}

/**
 * Basic marker addition fallback
 */
function addMarkersEnhanced() {
    const markersData = window.mapConfig.markersData;
    if (!markersData || markersData.length === 0) {
        console.log('No markers to add');
        return;
    }

    console.log('🔍 Adding markers to map:', markersData.length);
    window.allMarkers = [];

    markersData.forEach(function(data, index) {
        try {
            const categoryColors = window.mapConfig.categoryColors || {};
            const color = categoryColors[data.category] || '#0000FF';
            const clusterInfo = {
                is_clustered: data.is_clustered || false,
                cluster_size: data.cluster_size || 1
            };

            // Create icon using the utility function if available, or basic marker
            let icon;
            if (typeof createMarkerIcon === 'function') {
                icon = createMarkerIcon(color, data.complete, clusterInfo);
            } else {
                // Fallback to basic marker
                icon = L.icon({
                    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
                    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                    iconSize: [25, 41],
                    iconAnchor: [12, 41],
                    popupAnchor: [1, -34],
                    shadowSize: [41, 41]
                });
            }

            // Create marker
            const marker = L.marker(data.coordinates, { icon: icon });

            // Add popup
            const popupContent = typeof createPopupContent === 'function'
                ? createPopupContent(data)
                : `<strong>${data.label}</strong><br>Status: ${data.complete ? 'Complete' : 'Incomplete'}`;

            marker.bindPopup(popupContent, {
                maxWidth: 350,
                className: 'custom-popup'
            });

            // Add tooltip
            marker.bindTooltip(data.label, {
                permanent: false,
                direction: 'top',
                offset: [0, -25],
                className: 'hover-tooltip'
            });

            // Store marker data
            const markerData = {
                marker: marker,
                data: data,
                isVisible: true,
                hasZoomLabel: false,
                zoomLabel: null
            };

            window.allMarkers.push(markerData);
            window.map.addLayer(marker);
        } catch (error) {
            console.error('Error adding marker', index, ':', error);
        }
    });

    console.log('✅ Markers added:', window.allMarkers.length);
}

/**
 * Basic marker update fallback
 */
function updateMarkersEnhanced() {
    if (window.isUpdating) return;
    window.isUpdating = true;

    console.log('🔄 Updating markers...');

    // Get status filter values
    const showCompleteEl = document.getElementById('show-complete');
    const showIncompleteEl = document.getElementById('show-incomplete');

    const showComplete = showCompleteEl ? showCompleteEl.checked : true;
    const showIncomplete = showIncompleteEl ? showIncompleteEl.checked : true;

    let visibleCount = 0;
    const filteredData = [];

    window.allMarkers.forEach(function(markerData) {
        const data = markerData.data;
        let shouldShow = true;

        // Apply connected filters if the function exists
        if (typeof passesConnectedFilters === 'function') {
            if (!passesConnectedFilters(data)) {
                shouldShow = false;
            }
        }

        // Apply status filters
        if (!showComplete && data.complete) {
            shouldShow = false;
        }
        if (!showIncomplete && !data.complete) {
            shouldShow = false;
        }

        // Apply category filters
        if (!window.activeFilters.categories.includes(data.category)) {
            shouldShow = false;
        }

        // Update marker visibility
        if (shouldShow) {
            if (!markerData.isVisible) {
                window.map.addLayer(markerData.marker);
                markerData.isVisible = true;
            }
            visibleCount++;
            filteredData.push(data);
        } else {
            if (markerData.isVisible) {
                window.map.removeLayer(markerData.marker);
                markerData.isVisible = false;
            }
        }
    });

    console.log(`👁️ Showing ${visibleCount} of ${window.allMarkers.length} markers`);

    // Update UI
    const visibleCountEl = document.getElementById('visible-count');
    if (visibleCountEl) {
        visibleCountEl.textContent = visibleCount;
    }

    // Update statistics if the function exists
    if (typeof updateStatistics === 'function') {
        try {
            updateStatistics(filteredData);
        } catch (error) {
            console.warn('Statistics update failed:', error);
        }
    }

    window.isUpdating = false;
}

/**
 * Basic zoom labels update fallback
 */
function updateZoomLabels() {
    if (!window.map) return;

    const currentZoom = window.map.getZoom();
    const forceLabelsEl = document.getElementById('force-labels');
    const forceLabels = forceLabelsEl ? forceLabelsEl.checked : false;
    const showLabels = currentZoom >= 12 || forceLabels;

    // Update UI
    const zoomLevelEl = document.getElementById('zoom-level');
    const labelInfoEl = document.getElementById('label-info');

    if (zoomLevelEl) zoomLevelEl.textContent = currentZoom;
    if (labelInfoEl) {
        labelInfoEl.textContent = showLabels ? 'Visible' : 'Hidden (zoom to 12+)';
    }

    console.log(`🔍 Zoom: ${currentZoom}, Labels: ${showLabels ? 'ON' : 'OFF'}`);
}

/**
 * Basic marker events initialization
 */
function initializeEnhancedMarkerEvents() {
    if (!window.map) return;

    // Throttled zoom event
    window.map.on('zoomend', function() {
        setTimeout(updateZoomLabels, 100);
    });

    console.log('🎯 Marker events initialized');
}

/**
 * Basic map fitting function
 */
function fitMapToVisibleMarkers() {
    const visibleMarkers = window.allMarkers
        .filter(markerData => markerData.isVisible)
        .map(markerData => markerData.marker);

    if (visibleMarkers.length > 0) {
        const group = new L.featureGroup(visibleMarkers);
        window.map.fitBounds(group.getBounds().pad(0.1));
        console.log(`🎯 Map fitted to ${visibleMarkers.length} visible markers`);
    }
}

/**
 * Compatibility functions
 */
function updateMarkers() {
    updateMarkersEnhanced();
}

// Basic throttle function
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

// Start initialization when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeEnhanced);
} else {
    initializeEnhanced();
}