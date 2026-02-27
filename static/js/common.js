/**
 * Common JavaScript functions used across the application
 */

/**
 * Send API request with proper error handling
 * @param {string} url - API endpoint URL
 * @param {string} method - HTTP method (GET, POST, PUT, DELETE)
 * @param {Object} data - Request payload (for POST/PUT)
 * @param {function} successCallback - Function to call on success
 * @param {function} errorCallback - Function to call on error
 */
async function apiRequest(url, method, data, successCallback, errorCallback) {
    try {
        const headers = {
            'Content-Type': 'application/json'
        };

        const options = {
            method: method,
            headers: headers
        };

        if (data && (method === 'POST' || method === 'PUT')) {
            options.body = JSON.stringify(data);
        }

        const response = await fetch(url, options);
        const responseData = await response.json();

        if (!response.ok) {
            throw new Error(responseData.message || 'An error occurred');
        }

        if (typeof successCallback === 'function') {
            successCallback(responseData.data || responseData);
        }
    } catch (error) {
        console.error('API request error:', error);
        if (typeof errorCallback === 'function') {
            errorCallback(error.message);
        } else {
            showError(error.message);
        }
    }
}

/**
 * Show success message to the user
 * @param {string} message - Success message to display
 */
function showSuccess(message) {
    const alertContainer = document.getElementById('alert-container');
    if (!alertContainer) return;

    const alert = document.createElement('div');
    alert.className = 'alert alert-success';
    alert.textContent = message;
    
    // Add close button
    const closeButton = document.createElement('span');
    closeButton.innerHTML = '&times;';
    closeButton.style.float = 'right';
    closeButton.style.cursor = 'pointer';
    closeButton.onclick = function() {
        alertContainer.removeChild(alert);
    };
    alert.appendChild(closeButton);
    
    alertContainer.appendChild(alert);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (alert.parentNode === alertContainer) {
            alertContainer.removeChild(alert);
        }
    }, 5000);
}

/**
 * Show error message to the user
 * @param {string} message - Error message to display
 */
function showError(message) {
    const alertContainer = document.getElementById('alert-container');
    if (!alertContainer) return;

    const alert = document.createElement('div');
    alert.className = 'alert alert-danger';
    alert.textContent = message;
    
    // Add close button
    const closeButton = document.createElement('span');
    closeButton.innerHTML = '&times;';
    closeButton.style.float = 'right';
    closeButton.style.cursor = 'pointer';
    closeButton.onclick = function() {
        alertContainer.removeChild(alert);
    };
    alert.appendChild(closeButton);
    
    alertContainer.appendChild(alert);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (alert.parentNode === alertContainer) {
            alertContainer.removeChild(alert);
        }
    }, 5000);
}

/**
 * Format a date string to a more readable format
 * @param {string} dateString - Date string to format
 * @param {boolean} includeTime - Whether to include time in output
 * @returns {string} Formatted date string
 */
function formatDate(dateString, includeTime = false) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    };
    
    if (includeTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
    }
    
    return date.toLocaleDateString('ru-RU', options);
}

/**
 * Create a table from provided data
 * @param {Array} data - Array of objects to display in table
 * @param {Array} columns - Array of column definitions {key, label, formatter}
 * @param {Element} tableElement - Table element to populate
 * @param {Array} actions - Optional array of action definitions {label, buttonClass, onClick}
 */
function createTable(data, columns, tableElement, actions = []) {
    if (!data || !Array.isArray(data) || !tableElement) return;
    
    const tbody = tableElement.querySelector('tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (data.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = columns.length + (actions.length > 0 ? 1 : 0);
        td.textContent = 'Нет данных для отображения';
        td.className = 'text-center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    data.forEach(item => {
        const tr = document.createElement('tr');
        
        columns.forEach(column => {
            const td = document.createElement('td');
            const value = item[column.key];
            
            if (column.formatter && typeof column.formatter === 'function') {
                td.innerHTML = column.formatter(value, item);
            } else {
                td.textContent = value !== undefined && value !== null ? value : '';
            }
            
            tr.appendChild(td);
        });
        
        if (actions.length > 0) {
            const actionsTd = document.createElement('td');
            
            actions.forEach(action => {
                if (action.condition && !action.condition(item)) {
                    return;
                }
                
                const button = document.createElement('button');
                button.className = `btn ${action.buttonClass || 'btn-secondary'} btn-sm mr-1`;
                button.textContent = action.label;
                button.onclick = () => action.onClick(item);
                actionsTd.appendChild(button);
                
                if (action !== actions[actions.length - 1]) {
                    actionsTd.appendChild(document.createTextNode(' '));
                }
            });
            
            tr.appendChild(actionsTd);
        }
        
        tbody.appendChild(tr);
    });
}

/**
 * Populate a select element with options
 * @param {Element} selectElement - Select element to populate
 * @param {Array} options - Array of option objects {value, text}
 * @param {string} defaultText - Optional default option text
 * @param {string|number} selectedValue - Optional value to select
 */
function populateSelect(selectElement, options, defaultText = null, selectedValue = null) {
    if (!selectElement || !options) return;
    
    selectElement.innerHTML = '';
    
    if (defaultText) {
        const defaultOption = document.createElement('option');
        defaultOption.value = '';
        defaultOption.textContent = defaultText;
        selectElement.appendChild(defaultOption);
    }
    
    options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option.value;
        optionElement.textContent = option.text;
        
        if (selectedValue !== null && option.value == selectedValue) {
            optionElement.selected = true;
        }
        
        selectElement.appendChild(optionElement);
    });
}

/**
 * Handle user logout
 */
function logout() {
    apiRequest('/api/logout', 'POST', null, 
        () => {
            window.location.href = '/login';
        },
        (error) => {
            console.error('Logout failed:', error);
            window.location.href = '/login';
        }
    );
}

/**
 * Format gender display
 * @param {string} gender - Gender value 
 */
function formatGender(gender) {
    if (gender === 'мужской') {
        return 'Мужской';
    } else if (gender === 'женский') {
        return 'Женский';
    }
    return gender;
}

/**
 * Format status display with appropriate badge
 * @param {string} status - Status value
 */
function formatStatus(status) {
    let badgeClass = '';
    
    switch(status) {
        case 'в ожидании':
            badgeClass = 'badge-warning';
            break;
        case 'удовлетворена':
            badgeClass = 'badge-success';
            break;
        case 'отклонена':
            badgeClass = 'badge-danger';
            break;
        case 'работает':
            badgeClass = 'badge-success';
            break;
        case 'уволен':
            badgeClass = 'badge-danger';
            break;
        case 'на больничном':
            badgeClass = 'badge-warning';
            break;
        case 'в отпуске':
            badgeClass = 'badge-info';
            break;
        default:
            badgeClass = 'badge-secondary';
    }
    
    return `<span class="badge ${badgeClass}">${status}</span>`;
}

// Initialize event handlers for common elements
document.addEventListener('DOMContentLoaded', function() {
    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    }
    
    // Close modal buttons
    const closeModalButtons = document.querySelectorAll('.close-modal');
    closeModalButtons.forEach(button => {
        button.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
        });
    });
});