// Working utility functions for map functionality with Messstelle support

/**
 * Create marker icon with caching for performance
 */
const iconCache = new Map();

function createMarkerIcon(color, isComplete, clusterInfo) {
    const cacheKey = `${color}-${isComplete}-${clusterInfo ? clusterInfo.cluster_size : 0}`;

    if (iconCache.has(cacheKey)) {
        return iconCache.get(cacheKey);
    }

    const symbol = isComplete ? '✓' : '✗';
    const symbolColor = '#000000';

    // Add cluster indicator if needed
    let clusterText = '';
    if (clusterInfo && clusterInfo.is_clustered && clusterInfo.cluster_size > 1) {
        clusterText = `<text x='24' y='8' text-anchor='middle' fill='white' font-size='8' font-weight='bold'>${clusterInfo.cluster_size}</text>`;
    }

    const iconSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="45" viewBox="0 0 32 45">
            <ellipse cx="16" cy="42" rx="8" ry="3" fill="rgba(0,0,0,0.2)"/>
            <path d="M16 2 C8 2, 2 8, 2 16 C2 24, 16 42, 16 42 S30 24, 30 16 C30 8, 24 2, 16 2 Z"
                  fill="${color}" stroke="#ffffff" stroke-width="2"/>
            <circle cx="16" cy="16" r="9" fill="#ffffff" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
            <text x="16" y="21" text-anchor="middle"
                  fill="${symbolColor}" font-size="14" font-weight="bold" font-family="Arial">${symbol}</text>
            ${clusterText}
        </svg>
    `;

    const icon = L.divIcon({
        html: iconSvg,
        iconSize: [32, 45],
        iconAnchor: [16, 45],
        popupAnchor: [0, -45],
        className: 'custom-marker-icon'
    });

    iconCache.set(cacheKey, icon);
    return icon;
}

/**
 * Create popup content with caching for performance and Messstelle support
 */
const popupCache = new Map();

function createPopupContent(data) {
    const cacheKey = `${data.label}-${data.complete}-${data.completion_rate}`;

    if (popupCache.has(cacheKey)) {
        return popupCache.get(cacheKey);
    }

    const statusIcon = data.complete ? '✅' : '❌';
    const statusColor = data.complete ? '#28a745' : '#dc3545';

    // Get Messstelle value from various possible column names
    let messstelleValue = '';
    if (data.messstelle) {
        messstelleValue = data.messstelle;
    } else if (data.Messstelle) {
        messstelleValue = data.Messstelle;
    } else if (data.MESSSTELLE) {
        messstelleValue = data.MESSSTELLE;
    } else {
        // Fallback to extracting from label
        const parts = data.label.split(' - ');
        if (parts.length >= 3) {
            messstelleValue = parts[parts.length - 1].trim();
        } else {
            messstelleValue = 'N/A';
        }
    }

    let clusterInfo = '';
    if (data.is_clustered && data.cluster_size > 1) {
        clusterInfo = `<div style="background: #17a2b8; color: white; padding: 5px; margin: -9px -15px 10px -15px; border-radius: 4px 4px 0 0; font-size: 11px;">
            📍 Location has ${data.cluster_size} measurement points
        </div>`;
    }

    let detailsHtml = '';
    if (data.details && data.details.length > 0) {
        detailsHtml = '<div style="margin-top: 10px; border-top: 1px solid #eee; padding-top: 8px;">';
        detailsHtml += '<strong>Sample Details:</strong><br>';
        data.details.slice(0, 3).forEach(function(detail) {
            detailsHtml += `<small>${detail.zapfstelle}: ${detail.parameter} (${detail.current}/${detail.total})</small><br>`;
        });
        if (data.details.length > 3) {
            detailsHtml += `<small><em>... and ${data.details.length - 3} more</em></small>`;
        }
        detailsHtml += '</div>';
    }

    const categoryColors = window.mapConfig?.categoryColors || {};
    const categoryColor = categoryColors[data.category] || '#007bff';

    const content = `
        <div style="min-width: 280px; font-family: Arial, sans-serif;">
            ${clusterInfo}
            <div style="background: linear-gradient(135deg, ${categoryColor} 0%, #495057 100%);
                        color: white; padding: 10px; margin: -9px -15px 10px -15px; border-radius: 4px 4px 0 0;">
                <h4 style="margin: 0; font-size: 16px;">${statusIcon} ${data.label}</h4>
                <small>Customer: ${data.kunde}</small>
            </div>

            <div style="padding: 5px 0;">
                <strong>Messstelle:</strong> ${messstelleValue}<br>
                <strong>Status:</strong> <span style="color: ${statusColor}">${data.complete ? 'Complete' : 'Incomplete'}</span><br>
                <strong>Progress:</strong> ${data.completed_samples}/${data.total_samples} (${data.completion_rate.toFixed(1)}%)<br>
                <strong>Category:</strong> ${data.category}<br>
                <strong>Parameter:</strong> ${data.parameter}<br>
                <strong>Frequency:</strong> ${data.häufigkeit}<br>
                <strong>Type:</strong> ${data.pn_type}
            </div>

            ${detailsHtml}
        </div>
    `;

    popupCache.set(cacheKey, content);
    return content;
}

/**
 * Get Messstelle value from data object - handles various column name cases
 */
function getMessstelleValue(data) {
    // Try different possible column names for Messstelle
    if (data.messstelle) {
        return data.messstelle;
    } else if (data.Messstelle) {
        return data.Messstelle;
    } else if (data.MESSSTELLE) {
        return data.MESSSTELLE;
    } else if (data['Messstelle']) {
        return data['Messstelle'];
    } else {
        // Log available keys for debugging
        console.log('Available data keys:', Object.keys(data));

        // Fallback to extracting from label
        const parts = data.label.split(' - ');
        if (parts.length >= 3) {
            return parts[parts.length - 1].trim();
        } else {
            return data.label;
        }
    }
}

/**
 * Update statistics display
 */
function updateStatistics(filteredData) {
    const total = filteredData.length;
    const complete = filteredData.filter(item => item.complete).length;
    const incomplete = total - complete;
    const totalSamples = filteredData.reduce((sum, item) => sum + item.total_samples, 0);
    const completedSamples = filteredData.reduce((sum, item) => sum + item.completed_samples, 0);
    const uniqueCustomers = new Set(filteredData.map(item => item.kunde)).size;
    const uniqueParameters = new Set(filteredData.map(item => item.parameter)).size;
    const internal = filteredData.filter(item => item.pn_type === 'I').length;
    const external = filteredData.filter(item => item.pn_type === 'E').length;

    const stats = [
        {icon: "📊", value: total, label: "Total Points", color: "#007bff"},
        {icon: "✅", value: complete, label: "Complete", color: "#28a745"},
        {icon: "❌", value: incomplete, label: "Incomplete", color: "#dc3545"},
        {icon: "📈", value: total > 0 ? (complete/total*100).toFixed(1) + '%' : '0%', label: "Success Rate", color: "#17a2b8"},
        {icon: "🔢", value: `${completedSamples}/${totalSamples}`, label: "Samples", color: "#6c757d"},
        {icon: "👥", value: uniqueCustomers, label: "Customers", color: "#fd7e14"},
        {icon: "🧪", value: uniqueParameters, label: "Parameters", color: "#6f42c1"},
        {icon: "🏢", value: internal, label: "Internal", color: "#007bff"},
        {icon: "🌍", value: external, label: "External", color: "#dc3545"}
    ];

    let statsHtml = '<h4 style="margin: 0 0 10px 0; color: #2c3e50; font-size: 14px; border-bottom: 2px solid #17a2b8; padding-bottom: 5px;">📊 Statistics</h4>';

    stats.forEach(function(stat) {
        statsHtml += `
            <div style="text-align: center; padding: 8px; background: #f8f9fa; border-radius: 6px; border: 1px solid #e9ecef; margin-bottom: 6px;">
                <div style="font-size: 16px; margin-bottom: 3px;">${stat.icon}</div>
                <div style="font-size: 14px; font-weight: bold; color: ${stat.color}; margin-bottom: 2px;">${stat.value}</div>
                <div style="font-size: 9px; color: #6c757d; font-weight: 500; text-transform: uppercase;">${stat.label}</div>
            </div>
        `;
    });

    const statsContainer = document.getElementById('stats-container');
    if (statsContainer) {
        statsContainer.innerHTML = statsHtml;
    }
}

/**
 * Throttle function to limit execution frequency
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
 * Debounce function to delay execution
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Check if a data item passes current filters (if connected filters exist)
 */
function passesConnectedFilters(data) {
    // This function will be used if connected filters are available
    // For now, return true as a fallback
    return true;
}