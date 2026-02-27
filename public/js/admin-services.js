/**
 * JavaScript функции для управления услугами в админ-панели
 */

/**
 * Загрузка и отображение списка услуг
 */
function loadServices() {
    apiRequest('/api/services', 'GET', null, function(services) {
        const servicesTable = document.getElementById('services-table');
        if (!servicesTable) return;
        
        const tbody = servicesTable.querySelector('tbody');
        
        if (services.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6">Нет добавленных услуг</td></tr>';
            return;
        }
        
        tbody.innerHTML = '';
        
        services.forEach(service => {
            const row = document.createElement('tr');
            
            // Форматируем описание, чтобы оно не было слишком длинным в таблице
            const shortDescription = service.description.length > 100 
                ? service.description.substring(0, 97) + '...' 
                : service.description;
            
            row.innerHTML = `
                <td>${service.id}</td>
                <td>${service.title}</td>
                <td title="${service.description}">${shortDescription}</td>
                <td>${formatPrice(service.price)}</td>
                <td>${formatServiceStatus(service.is_active)}</td>
                <td>
                    <button class="btn btn-primary btn-sm" onclick="editService(${service.id})">Редактировать</button>
                    <button class="btn btn-danger btn-sm" onclick="showDeleteServiceModal(${service.id}, '${service.title}')">Удалить</button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }, function(error) {
        showError('Ошибка загрузки услуг: ' + error);
    });
}

/**
 * Создание новой услуги
 */
function createService() {
    const title = document.getElementById('service-title').value;
    const description = document.getElementById('service-description').value;
    const price = document.getElementById('service-price').value;
    const isActive = document.getElementById('service-active').checked;
    
    if (!title || !description || !price) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    const serviceData = {
        title: title,
        description: description,
        price: parseFloat(price),
        isActive: isActive
    };
    
    apiRequest('/api/admin/services', 'POST', serviceData, function(response) {
        hideModal('add-service-modal');
        showSuccess('Услуга успешно добавлена');
        
        // Очищаем форму
        document.getElementById('add-service-form').reset();
        
        // Перезагружаем список услуг
        loadServices();
    }, function(error) {
        showError('Ошибка создания услуги: ' + error);
    });
}

/**
 * Отображение модального окна редактирования услуги
 * @param {number} serviceId - ID услуги для редактирования
 */
function editService(serviceId) {
    apiRequest(`/api/admin/services/${serviceId}`, 'GET', null, function(service) {
        document.getElementById('edit-service-id').value = service.id;
        document.getElementById('edit-service-title').value = service.title;
        document.getElementById('edit-service-description').value = service.description;
        document.getElementById('edit-service-price').value = service.price;
        document.getElementById('edit-service-active').checked = service.is_active;
        
        showModal('edit-service-modal');
    }, function(error) {
        showError('Ошибка получения информации об услуге: ' + error);
    });
}

/**
 * Обновление информации об услуге
 */
function updateService() {
    const serviceId = document.getElementById('edit-service-id').value;
    const title = document.getElementById('edit-service-title').value;
    const description = document.getElementById('edit-service-description').value;
    const price = document.getElementById('edit-service-price').value;
    const isActive = document.getElementById('edit-service-active').checked;
    
    if (!title || !description || !price) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    const serviceData = {
        title: title,
        description: description,
        price: parseFloat(price),
        isActive: isActive
    };
    
    apiRequest(`/api/admin/services/${serviceId}`, 'PUT', serviceData, function(response) {
        hideModal('edit-service-modal');
        showSuccess('Услуга успешно обновлена');
        
        // Перезагружаем список услуг
        loadServices();
    }, function(error) {
        showError('Ошибка обновления услуги: ' + error);
    });
}

/**
 * Отображение модального окна подтверждения удаления услуги
 * @param {number} serviceId - ID услуги для удаления
 * @param {string} serviceName - Название услуги для отображения
 */
function showDeleteServiceModal(serviceId, serviceName) {
    document.getElementById('delete-service-id').value = serviceId;
    document.getElementById('delete-service-name').textContent = serviceName;
    
    showModal('delete-service-modal');
}

/**
 * Удаление услуги
 */
function deleteService() {
    const serviceId = document.getElementById('delete-service-id').value;
    
    apiRequest(`/api/admin/services/${serviceId}`, 'DELETE', null, function(response) {
        hideModal('delete-service-modal');
        showSuccess('Услуга успешно удалена');
        
        // Перезагружаем список услуг
        loadServices();
    }, function(error) {
        showError('Ошибка удаления услуги: ' + error);
    });
}

/**
 * Форматирование цены услуги
 * @param {number} price - Цена для форматирования
 */
function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0
    }).format(price);
}

/**
 * Форматирование статуса услуги
 * @param {boolean} isActive - Статус активности
 */
function formatServiceStatus(isActive) {
    return isActive
        ? '<span class="badge badge-success">Активна</span>'
        : '<span class="badge badge-secondary">Неактивна</span>';
}