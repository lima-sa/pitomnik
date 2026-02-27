/**
 * JavaScript функции для клиентской части информационной системы "Питомник для животных"
 */

/**
 * Загрузка и отображение данных профиля клиента
 */
function loadClientProfile() {
    apiRequest('/api/client/profile', 'GET', null, function(client) {
        // Заполняем поля формы профиля
        document.getElementById('fullName').value = client.fullName || '';
        document.getElementById('email').value = client.email || '';
        document.getElementById('address').value = client.address || '';
        document.getElementById('phone').value = client.phone || '';
    }, function(error) {
        showError('Ошибка загрузки профиля: ' + error);
    });
}

/**
 * Обновление данных профиля клиента
 */
function updateClientProfile() {
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const address = document.getElementById('address').value;
    const phone = document.getElementById('phone').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    // Проверяем заполнение обязательных полей
    if (!fullName || !address) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    // Если введен пароль, проверяем его совпадение
    if (password && password !== confirmPassword) {
        showError('Пароли не совпадают');
        return;
    }
    
    // Создаем объект с данными
    const profileData = {
        fullName: fullName,
        email: email,
        address: address,
        phone: phone
    };
    
    // Если указан пароль, добавляем его в данные
    if (password) {
        profileData.password = password;
    }
    
    // Отправляем запрос на обновление профиля
    apiRequest('/api/client/profile', 'PUT', profileData, function(response) {
        showSuccess('Профиль успешно обновлен');
        
        // Очищаем поля пароля
        document.getElementById('password').value = '';
        document.getElementById('confirmPassword').value = '';
    }, function(error) {
        showError('Ошибка обновления профиля: ' + error);
    });
}

/**
 * Загрузка и отображение заявок клиента
 */
function loadClientRequests() {
    apiRequest('/api/client/requests', 'GET', null, function(requests) {
        const requestsTable = document.getElementById('requests-table');
        const noRequestsMessage = document.getElementById('no-requests-message');
        
        if (requests && requests.length > 0) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'createdAt', label: 'Дата', formatter: value => formatDate(value) },
                { key: 'breedName', label: 'Порода' },
                { key: 'gender', label: 'Пол', formatter: value => formatGender(value) },
                { key: 'status', label: 'Статус', formatter: value => formatStatus(value) }
            ];
            
            const actions = [
                {
                    label: 'Отменить',
                    buttonClass: 'btn-danger',
                    onClick: function(request) {
                        if (request.status === 'в ожидании') {
                            confirmDeleteRequest(request.id);
                        } else {
                            showError('Можно отменить только заявки в статусе "в ожидании"');
                        }
                    }
                }
            ];
            
            createTable(requests, columns, requestsTable, actions);
            
            requestsTable.style.display = 'table';
            if (noRequestsMessage) noRequestsMessage.style.display = 'none';
        } else {
            if (requestsTable) requestsTable.style.display = 'none';
            if (noRequestsMessage) noRequestsMessage.style.display = 'block';
        }
    }, function(error) {
        showError('Ошибка загрузки заявок: ' + error);
    });
}

/**
 * Отображение модального окна создания заявки
 */
function showCreateRequestModal() {
    // Сброс формы
    document.getElementById('request-breed').value = '';
    document.getElementById('request-gender').value = '';
    document.getElementById('request-notes').value = '';
    
    // Показ модального окна
    showModal('create-request-modal');
}

/**
 * Создание новой заявки
 */
function createRequest() {
    const breedId = document.getElementById('request-breed').value;
    const gender = document.getElementById('request-gender').value;
    const notes = document.getElementById('request-notes').value;
    
    // Проверяем заполнение обязательных полей
    if (!breedId || !gender) {
        showError('Пожалуйста, выберите породу и пол животного');
        return;
    }
    
    // Создаем объект с данными заявки
    const requestData = {
        breedId: breedId,
        gender: gender,
        notes: notes
    };
    
    // Отправляем запрос на создание заявки
    apiRequest('/api/client/requests', 'POST', requestData, function(response) {
        hideModal('create-request-modal');
        showSuccess('Заявка успешно создана');
        
        // Перезагружаем список заявок
        loadClientRequests();
    }, function(error) {
        showError('Ошибка создания заявки: ' + error);
    });
}

/**
 * Удаление (отмена) заявки
 * @param {number} requestId - ID заявки для удаления
 */
function deleteRequest(requestId) {
    apiRequest(`/api/client/requests/${requestId}`, 'DELETE', null, function(response) {
        hideModal('delete-request-modal');
        showSuccess('Заявка успешно отменена');
        
        // Перезагружаем список заявок
        loadClientRequests();
    }, function(error) {
        showError('Ошибка отмены заявки: ' + error);
    });
}

/**
 * Загрузка и отображение животных клиента
 */
function loadClientAnimals() {
    apiRequest('/api/client/animals', 'GET', null, function(animals) {
        const animalsTable = document.getElementById('animals-table');
        const noAnimalsMessage = document.getElementById('no-animals-message');
        
        if (animals && animals.length > 0) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Кличка' },
                { key: 'breedName', label: 'Порода' },
                { key: 'age', label: 'Возраст', formatter: value => `${value} лет` },
                { key: 'gender', label: 'Пол', formatter: value => formatGender(value) },
                { key: 'vetName', label: 'Ветеринар' }
            ];
            
            const actions = [
                {
                    label: 'Информация',
                    buttonClass: 'btn-primary',
                    onClick: function(animal) {
                        viewAnimal(animal.id);
                    }
                },
                {
                    label: 'Сертификат',
                    buttonClass: 'btn-secondary',
                    onClick: function(animal) {
                        window.open(`/api/certificate/${animal.id}`, '_blank');
                    }
                }
            ];
            
            createTable(animals, columns, animalsTable, actions);
            
            animalsTable.style.display = 'table';
            if (noAnimalsMessage) noAnimalsMessage.style.display = 'none';
        } else {
            if (animalsTable) animalsTable.style.display = 'none';
            if (noAnimalsMessage) noAnimalsMessage.style.display = 'block';
        }
    }, function(error) {
        showError('Ошибка загрузки животных: ' + error);
    });
}

/**
 * Просмотр информации о животном
 * @param {number} animalId - ID животного для просмотра
 */
function viewAnimal(animalId) {
    apiRequest(`/api/client/animals/${animalId}`, 'GET', null, function(animal) {
        // Заполняем данные в модальном окне
        document.getElementById('view-animal-name').textContent = animal.name;
        document.getElementById('view-animal-name').setAttribute('data-id', animal.id);
        document.getElementById('view-animal-breed').textContent = animal.breedName;
        document.getElementById('view-animal-age').textContent = `${animal.age} лет`;
        document.getElementById('view-animal-gender').textContent = animal.gender;
        document.getElementById('view-animal-appearance').textContent = animal.appearance || 'Не указано';
        document.getElementById('view-animal-vet').textContent = animal.vetName;
        
        // Отображаем родословную
        const ancestryElement = document.getElementById('view-animal-ancestry');
        if (animal.ancestry && typeof animal.ancestry === 'object') {
            let ancestryHtml = '<ul>';
            
            if (animal.ancestry.mother) {
                ancestryHtml += `<li><strong>Мать:</strong> ${animal.ancestry.mother.name} (${animal.ancestry.mother.breed})</li>`;
            }
            
            if (animal.ancestry.father) {
                ancestryHtml += `<li><strong>Отец:</strong> ${animal.ancestry.father.name} (${animal.ancestry.father.breed})</li>`;
            }
            
            ancestryHtml += '</ul>';
            ancestryElement.innerHTML = ancestryHtml;
        } else {
            ancestryElement.innerHTML = '<p>Нет данных о родословной</p>';
        }
        
        // Отображаем участие в выставках
        const exhibitionsElement = document.getElementById('view-animal-exhibitions');
        if (animal.exhibitions && animal.exhibitions.length > 0) {
            let exhibitionsHtml = '<table class="table">';
            exhibitionsHtml += '<thead><tr><th>Дата</th><th>Название</th><th>Место</th><th>Награда</th></tr></thead>';
            exhibitionsHtml += '<tbody>';
            
            animal.exhibitions.forEach(exhibition => {
                exhibitionsHtml += '<tr>';
                exhibitionsHtml += `<td>${formatDate(exhibition.date)}</td>`;
                exhibitionsHtml += `<td>${exhibition.name}</td>`;
                exhibitionsHtml += `<td>${exhibition.location}</td>`;
                exhibitionsHtml += `<td>${exhibition.award || '-'}</td>`;
                exhibitionsHtml += '</tr>';
            });
            
            exhibitionsHtml += '</tbody></table>';
            exhibitionsElement.innerHTML = exhibitionsHtml;
        } else {
            exhibitionsElement.innerHTML = '<p>Нет данных об участии в выставках</p>';
        }
        
        // Показываем модальное окно
        showModal('view-animal-modal');
    }, function(error) {
        showError('Ошибка загрузки информации о животном: ' + error);
    });
}