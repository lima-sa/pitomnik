/**
 * Общие JavaScript функции для информационной системы "Питомник для животных"
 */

/**
 * Отправка API запроса с обработкой ошибок
 * @param {string} url - URL конечной точки API
 * @param {string} method - HTTP метод (GET, POST, PUT, DELETE)
 * @param {Object} data - Данные запроса (для POST/PUT)
 * @param {function} successCallback - Функция обратного вызова при успехе
 * @param {function} errorCallback - Функция обратного вызова при ошибке
 */
async function apiRequest(url, method, data, successCallback, errorCallback) {
    try {
        // Добавляем токен авторизации к запросу, если он есть
        const token = localStorage.getItem('token');
        
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        // Формируем параметры запроса
        const requestOptions = {
            method: method,
            headers: headers
        };
        
        // Добавляем тело запроса для методов POST и PUT
        if (data && (method === 'POST' || method === 'PUT')) {
            requestOptions.body = JSON.stringify(data);
        }
        
        // Выполняем запрос
        const response = await fetch(url, requestOptions);
        
        // Получаем ответ как JSON
        const responseData = await response.json();
        
        // Проверяем статус ответа
        if (!response.ok) {
            throw new Error(responseData.message || `Ошибка запроса: ${response.status}`);
        }
        
        // Вызываем callback при успехе
        if (successCallback) {
            successCallback(responseData);
        }
        
        return responseData;
    } catch (error) {
        console.error('API запрос завершился с ошибкой:', error);
        
        // Вызываем callback при ошибке
        if (errorCallback) {
            errorCallback(error);
        }
        
        // Если ошибка связана с авторизацией, перенаправляем на страницу входа
        if (error.message && error.message.includes('401')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login.html';
        }
        
        throw error;
    }
}

/**
 * Показать сообщение об успехе пользователю
 * @param {string} message - Сообщение для отображения
 */
function showSuccess(message) {
    const alertContainer = document.getElementById('alert-container');
    if (!alertContainer) return;
    
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-success';
    alertDiv.textContent = message;
    
    // Добавляем кнопку закрытия
    const closeButton = document.createElement('button');
    closeButton.className = 'close-alert';
    closeButton.innerHTML = '&times;';
    closeButton.onclick = function() {
        alertContainer.removeChild(alertDiv);
    };
    
    alertDiv.appendChild(closeButton);
    alertContainer.appendChild(alertDiv);
    
    // Автоматически скрываем через 5 секунд
    setTimeout(() => {
        if (alertDiv.parentNode === alertContainer) {
            alertContainer.removeChild(alertDiv);
        }
    }, 5000);
}

/**
 * Показать сообщение об ошибке пользователю
 * @param {string} message - Сообщение для отображения
 */
function showError(message) {
    const alertContainer = document.getElementById('alert-container');
    if (!alertContainer) return;
    
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-danger';
    alertDiv.textContent = message;
    
    // Добавляем кнопку закрытия
    const closeButton = document.createElement('button');
    closeButton.className = 'close-alert';
    closeButton.innerHTML = '&times;';
    closeButton.onclick = function() {
        alertContainer.removeChild(alertDiv);
    };
    
    alertDiv.appendChild(closeButton);
    alertContainer.appendChild(alertDiv);
    
    // Автоматически скрываем через 5 секунд
    setTimeout(() => {
        if (alertDiv.parentNode === alertContainer) {
            alertContainer.removeChild(alertDiv);
        }
    }, 5000);
}

/**
 * Форматирование даты в более читаемый формат
 * @param {string|Date} dateString - Строка с датой или объект Date для форматирования
 * @param {boolean} includeTime - Включать ли время в вывод
 * @returns {string} Отформатированная строка с датой
 */
function formatDate(dateString, includeTime = false) {
    if (!dateString) return 'Н/Д';
    
    const date = new Date(dateString);
    
    if (isNaN(date.getTime())) {
        return 'Неверная дата';
    }
    
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    
    let result = `${day}.${month}.${year}`;
    
    if (includeTime) {
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        result += ` ${hours}:${minutes}`;
    }
    
    return result;
}

/**
 * Создание таблицы из предоставленных данных
 * @param {Array} data - Массив объектов для отображения в таблице
 * @param {Array} columns - Массив определений колонок {key, label, formatter}
 * @param {Element} tableBody - Элемент tbody таблицы для заполнения
 * @param {Array} actions - Опциональный массив определений действий {label, buttonClass, onClick, condition}
 */
function createTable(data, columns, tableBody, actions = []) {
    if (!tableBody) return;
    
    // Очищаем таблицу
    tableBody.innerHTML = '';
    
    // Если данных нет, показываем сообщение
    if (!data || data.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = columns.length + (actions.length > 0 ? 1 : 0);
        cell.textContent = 'Нет данных';
        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }
    
    // Заполняем таблицу данными
    data.forEach(item => {
        const row = document.createElement('tr');
        
        // Добавляем ячейки для каждой колонки
        columns.forEach(column => {
            const cell = document.createElement('td');
            
            // Получаем значение из объекта по ключу
            let value = item[column.key];
            
            // Если есть форматтер, применяем его
            if (column.formatter && typeof column.formatter === 'function') {
                value = column.formatter(value, item);
            }
            
            cell.innerHTML = value !== undefined && value !== null ? value : '';
            row.appendChild(cell);
        });
        
        // Если есть действия, добавляем их
        if (actions && actions.length > 0) {
            const actionsCell = document.createElement('td');
            actionsCell.className = 'actions-cell';
            
            actions.forEach(action => {
                // Проверяем условие отображения кнопки, если оно есть
                if (action.condition && typeof action.condition === 'function' && !action.condition(item)) {
                    return;
                }
                
                const button = document.createElement('button');
                button.className = `btn ${action.buttonClass || 'btn-primary'} btn-sm`;
                button.textContent = action.label;
                button.onclick = () => action.onClick(item);
                
                actionsCell.appendChild(button);
                
                // Добавляем пробел между кнопками
                if (actions.indexOf(action) < actions.length - 1) {
                    actionsCell.appendChild(document.createTextNode(' '));
                }
            });
            
            row.appendChild(actionsCell);
        }
        
        tableBody.appendChild(row);
    });
}

/**
 * Заполнение элемента select опциями
 * @param {Element} selectElement - Элемент select для заполнения
 * @param {Array} options - Массив объектов опций с ключами value и name/text
 * @param {string} defaultText - Опциональный текст опции по умолчанию
 * @param {string|number} selectedValue - Опциональное значение для выбора
 */
function populateSelect(selectElement, options, defaultText = null, selectedValue = null) {
    if (!selectElement) return;
    
    // Очищаем select
    selectElement.innerHTML = '';
    
    // Добавляем опцию по умолчанию, если она указана
    if (defaultText) {
        const defaultOption = document.createElement('option');
        defaultOption.value = '';
        defaultOption.textContent = defaultText;
        selectElement.appendChild(defaultOption);
    }
    
    // Добавляем опции из массива
    if (options && options.length > 0) {
        options.forEach(option => {
            const optionElement = document.createElement('option');
            optionElement.value = option.id || option.value;
            optionElement.textContent = option.name || option.text;
            
            // Выбираем опцию, если она соответствует selectedValue
            if (selectedValue !== null && selectedValue !== undefined) {
                if (optionElement.value == selectedValue) {
                    optionElement.selected = true;
                }
            }
            
            selectElement.appendChild(optionElement);
        });
    }
}

/**
 * Обработка выхода пользователя
 */
function logout() {
    // Очищаем данные авторизации из localStorage
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    // Перенаправляем на страницу логина
    window.location.href = '/login.html';
}

/**
 * Форматирование отображения пола
 * @param {string} gender - Значение пола 
 */
function formatGender(gender) {
    if (!gender) return 'Н/Д';
    
    switch (gender.toLowerCase()) {
        case 'мужской':
            return 'Мужской';
        case 'женский':
            return 'Женский';
        default:
            return gender;
    }
}

/**
 * Форматирование отображения статуса с соответствующим бейджем
 * @param {string} status - Значение статуса
 */
function formatStatus(status) {
    if (!status) return 'Н/Д';
    
    let badgeClass = '';
    let statusText = status;
    
    switch (status.toLowerCase()) {
        case 'в ожидании':
            badgeClass = 'badge-warning';
            statusText = 'В ожидании';
            break;
        case 'в обработке':
            badgeClass = 'badge-info';
            statusText = 'В обработке';
            break;
        case 'выполнена':
            badgeClass = 'badge-success';
            statusText = 'Выполнена';
            break;
        case 'отклонена':
            badgeClass = 'badge-danger';
            statusText = 'Отклонена';
            break;
    }
    
    return `<span class="badge ${badgeClass}">${statusText}</span>`;
}

/**
 * Проверка аутентификации пользователя и перенаправление, если не аутентифицирован
 * @param {string} requiredRole - Опциональная роль, необходимая для доступа к странице
 */
function checkAuth(requiredRole = null) {
    // Получаем токен и данные пользователя из localStorage
    const token = localStorage.getItem('token');
    const userJson = localStorage.getItem('user');
    
    // Если нет токена или данных пользователя, перенаправляем на страницу входа
    if (!token || !userJson) {
        window.location.href = '/login.html';
        return;
    }
    
    // Парсим JSON с данными пользователя
    let user;
    try {
        user = JSON.parse(userJson);
    } catch (e) {
        // Если данные пользователя не валидны, очищаем localStorage и перенаправляем
        console.error('Ошибка при чтении данных пользователя:', e);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
        return;
    }
    
    // Если требуется определенная роль, проверяем её
    if (requiredRole) {
        // Приводим к нижнему регистру для сравнения
        const userRole = (user.role || '').toLowerCase();
        const required = requiredRole.toLowerCase();
        
        // Если роль не соответствует, перенаправляем в соответствии с ролью пользователя
        if (userRole !== required) {
            if (userRole === 'администратор') {
                window.location.href = '/admin/dashboard';
            } else if (userRole === 'сотрудник') {
                window.location.href = '/employee/dashboard';
            } else if (userRole === 'клиент') {
                window.location.href = '/client/dashboard';
            } else if (userRole === 'менеджер') {
                window.location.href = '/manager/dashboard';
            } else {
                // Если роль неизвестна, отправляем на страницу входа
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login.html';
            }
            return;
        }
    }
}

/**
 * Показать модальное окно
 * @param {string} modalId - ID модального окна для показа
 */
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
    }
}

/**
 * Скрыть модальное окно
 * @param {string} modalId - ID модального окна для скрытия
 */
function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
    }
}