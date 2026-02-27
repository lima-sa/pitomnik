/**
 * JavaScript функции для административной части информационной системы "Питомник для животных"
 */

/**
 * Загрузка и отображение таблицы сотрудников
 */
function loadEmployees() {
    // Получаем значения фильтров
    const searchQuery = document.getElementById('employee-search') ? document.getElementById('employee-search').value : '';
    const positionId = document.getElementById('position-filter') ? document.getElementById('position-filter').value : '';
    
    // Формируем URL с параметрами запроса
    let url = '/api/admin/employees';
    const queryParams = [];
    
    if (searchQuery) {
        queryParams.push(`query=${encodeURIComponent(searchQuery)}`);
    }
    
    if (positionId) {
        queryParams.push(`positionId=${encodeURIComponent(positionId)}`);
    }
    
    if (queryParams.length > 0) {
        url += `?${queryParams.join('&')}`;
    }
    
    // Отправляем запрос
    apiRequest(url, 'GET', null, function(employees) {
        const employeesTable = document.getElementById('employees-table');
        
        if (employeesTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'fullName', label: 'ФИО' },
                { key: 'positionName', label: 'Должность' },
                { 
                    key: 'baseSalary', 
                    label: 'Оклад', 
                    formatter: value => value.toLocaleString('ru-RU') + ' руб.' 
                },
                { 
                    key: 'bonus', 
                    label: 'Надбавка', 
                    formatter: value => value.toLocaleString('ru-RU') + ' руб.' 
                },
                { 
                    key: 'totalSalary', 
                    label: 'Итого', 
                    formatter: value => value.toLocaleString('ru-RU') + ' руб.' 
                },
                { key: 'login', label: 'Логин' }
            ];
            
            const actions = [
                {
                    label: 'Редактировать',
                    buttonClass: 'btn-primary',
                    onClick: function(employee) {
                        editEmployee(employee);
                    }
                }
            ];
            
            createTable(employees, columns, employeesTable, actions);
        }
    }, function(error) {
        showError('Ошибка загрузки списка сотрудников: ' + error);
    });
}

/**
 * Отображение модального окна редактирования сотрудника
 * @param {Object} employee - Объект сотрудника для редактирования
 */
function editEmployee(employee) {
    // Заполняем поля формы данными сотрудника
    document.getElementById('edit-employee-id').value = employee.id;
    document.getElementById('edit-employee-fullname').value = employee.fullName;
    document.getElementById('edit-employee-position').value = employee.positionId;
    document.getElementById('edit-employee-bonus').value = employee.bonus;
    document.getElementById('edit-employee-role').value = employee.role;
    document.getElementById('edit-employee-password').value = '';
    
    // Показываем модальное окно
    showModal('edit-employee-modal');
}

/**
 * Сохранение изменений данных сотрудника
 */
function saveEmployeeChanges() {
    const employeeId = document.getElementById('edit-employee-id').value;
    const fullName = document.getElementById('edit-employee-fullname').value;
    const positionId = document.getElementById('edit-employee-position').value;
    const bonus = document.getElementById('edit-employee-bonus').value;
    const role = document.getElementById('edit-employee-role').value;
    const password = document.getElementById('edit-employee-password').value;
    
    // Проверка заполнения обязательных полей
    if (!fullName || !positionId || !role) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    // Создаем объект с данными
    const employeeData = {
        fullName: fullName,
        positionId: positionId,
        bonus: bonus,
        role: role
    };
    
    // Если указан пароль, добавляем его в данные
    if (password) {
        employeeData.password = password;
    }
    
    // Отправляем запрос на обновление
    apiRequest(`/api/admin/employees/${employeeId}`, 'PUT', employeeData, function(response) {
        hideModal('edit-employee-modal');
        showSuccess('Данные сотрудника успешно обновлены');
        
        // Перезагружаем список сотрудников
        loadEmployees();
    }, function(error) {
        showError('Ошибка обновления данных сотрудника: ' + error);
    });
}

/**
 * Отображение модального окна создания сотрудника
 */
function showCreateEmployeeModal() {
    // Сбрасываем форму
    document.getElementById('create-employee-fullname').value = '';
    document.getElementById('create-employee-position').value = '';
    document.getElementById('create-employee-bonus').value = '0';
    document.getElementById('create-employee-login').value = '';
    document.getElementById('create-employee-password').value = '';
    document.getElementById('create-employee-role').value = 'сотрудник';
    
    // Показываем модальное окно
    showModal('create-employee-modal');
}

/**
 * Создание нового сотрудника
 */
function createEmployee() {
    const fullName = document.getElementById('create-employee-fullname').value;
    const positionId = document.getElementById('create-employee-position').value;
    const bonus = document.getElementById('create-employee-bonus').value;
    const login = document.getElementById('create-employee-login').value;
    const password = document.getElementById('create-employee-password').value;
    const role = document.getElementById('create-employee-role').value;
    
    // Проверка заполнения обязательных полей
    if (!fullName || !positionId || !login || !password || !role) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    // Создаем объект с данными
    const employeeData = {
        fullName: fullName,
        positionId: positionId,
        bonus: bonus,
        login: login,
        password: password,
        role: role
    };
    
    // Отправляем запрос на создание
    apiRequest('/api/admin/employees', 'POST', employeeData, function(response) {
        hideModal('create-employee-modal');
        showSuccess('Сотрудник успешно создан');
        
        // Перезагружаем список сотрудников
        loadEmployees();
    }, function(error) {
        showError('Ошибка создания сотрудника: ' + error);
    });
}

/**
 * Загрузка и отображение таблицы клиентов
 */
function loadClients() {
    // Получаем значение фильтра поиска
    const searchQuery = document.getElementById('client-search') ? document.getElementById('client-search').value : '';
    
    // Формируем URL с параметрами запроса
    let url = '/api/admin/clients';
    
    if (searchQuery) {
        url += `?query=${encodeURIComponent(searchQuery)}`;
    }
    
    // Отправляем запрос
    apiRequest(url, 'GET', null, function(clients) {
        const clientsTable = document.getElementById('clients-table');
        
        if (clientsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'fullName', label: 'ФИО' },
                { key: 'address', label: 'Адрес' },
                { key: 'email', label: 'Email', formatter: value => value || '-' },
                { key: 'login', label: 'Логин' },
                { key: 'animalsCount', label: 'Животных', formatter: value => value || 0 },
                { key: 'requestsCount', label: 'Заявок', formatter: value => value || 0 }
            ];
            
            const actions = [
                {
                    label: 'Просмотр',
                    buttonClass: 'btn-primary',
                    onClick: function(client) {
                        viewClient(client);
                    }
                }
            ];
            
            createTable(clients, columns, clientsTable, actions);
        }
    }, function(error) {
        showError('Ошибка загрузки списка клиентов: ' + error);
    });
}

/**
 * Загрузка и отображение списка пород
 */
function loadBreeds() {
    apiRequest('/api/breeds', 'GET', null, function(breeds) {
        const breedsTable = document.getElementById('breeds-table');
        
        if (breedsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Название' },
                { key: 'animalsCount', label: 'Количество животных', formatter: value => value || 0 }
            ];
            
            createTable(breeds, columns, breedsTable);
        }
    }, function(error) {
        showError('Ошибка загрузки списка пород: ' + error);
    });
}

/**
 * Создание новой породы
 */
function createBreed() {
    const breedName = document.getElementById('breed-name').value;
    
    if (!breedName) {
        showError('Пожалуйста, введите название породы');
        return;
    }
    
    apiRequest('/api/breeds', 'POST', { name: breedName }, function(response) {
        showSuccess('Порода успешно добавлена');
        document.getElementById('breed-name').value = '';
        
        // Перезагружаем список пород
        loadBreeds();
    }, function(error) {
        showError('Ошибка создания породы: ' + error);
    });
}

/**
 * Отображение модального окна создания должности
 */
function showCreatePositionModal() {
    // Сбрасываем форму
    document.getElementById('position-name').value = '';
    document.getElementById('position-salary').value = '';
    
    // Показываем модальное окно
    showModal('create-position-modal');
}

/**
 * Создание новой должности
 */
function createPosition() {
    const positionName = document.getElementById('position-name').value;
    const baseSalary = document.getElementById('position-salary').value;
    
    if (!positionName || !baseSalary) {
        showError('Пожалуйста, заполните все поля');
        return;
    }
    
    apiRequest('/api/positions', 'POST', {
        name: positionName,
        baseSalary: baseSalary
    }, function(response) {
        hideModal('create-position-modal');
        showSuccess('Должность успешно создана');
        
        // Перезагружаем список должностей
        loadPositions();
    }, function(error) {
        showError('Ошибка создания должности: ' + error);
    });
}

/**
 * Загрузка и отображение списка должностей
 */
function loadPositions() {
    apiRequest('/api/positions', 'GET', null, function(positions) {
        const positionsTable = document.getElementById('positions-table');
        
        if (positionsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Название' },
                { 
                    key: 'baseSalary', 
                    label: 'Оклад', 
                    formatter: value => value.toLocaleString('ru-RU') + ' руб.' 
                },
                { key: 'employeesCount', label: 'Сотрудников', formatter: value => value || 0 }
            ];
            
            createTable(positions, columns, positionsTable);
        }
    }, function(error) {
        showError('Ошибка загрузки списка должностей: ' + error);
    });
}

/**
 * Загрузка и отображение всех заявок
 */
function loadRequests() {
    // Получаем значения фильтров
    const clientId = document.getElementById('request-client-filter') ? document.getElementById('request-client-filter').value : '';
    const breedId = document.getElementById('request-breed-filter') ? document.getElementById('request-breed-filter').value : '';
    const status = document.getElementById('request-status-filter') ? document.getElementById('request-status-filter').value : '';
    
    // Формируем URL с параметрами запроса
    let url = '/api/admin/requests';
    const queryParams = [];
    
    if (clientId) {
        queryParams.push(`clientId=${encodeURIComponent(clientId)}`);
    }
    
    if (breedId) {
        queryParams.push(`breedId=${encodeURIComponent(breedId)}`);
    }
    
    if (status) {
        queryParams.push(`status=${encodeURIComponent(status)}`);
    }
    
    // Проверяем, есть ли ID запроса в URL страницы
    const urlParams = new URLSearchParams(window.location.search);
    const requestIdParam = urlParams.get('id');
    
    if (requestIdParam) {
        queryParams.push(`id=${encodeURIComponent(requestIdParam)}`);
    }
    
    if (queryParams.length > 0) {
        url += `?${queryParams.join('&')}`;
    }
    
    // Отправляем запрос
    apiRequest(url, 'GET', null, function(requests) {
        const requestsTable = document.getElementById('requests-table');
        
        if (requestsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { 
                    key: 'clientName', 
                    label: 'Клиент',
                    formatter: value => `<strong>${value}</strong>`
                },
                { 
                    key: 'breedName', 
                    label: 'Порода',
                    formatter: value => value || 'Не указана'
                },
                { 
                    key: 'gender', 
                    label: 'Пол', 
                    formatter: value => {
                        const genderText = formatGender(value);
                        const genderClass = value === 'мужской' ? 'badge-info' : 'badge-warning';
                        return `<span class="badge ${genderClass}">${genderText}</span>`;
                    }
                },
                { 
                    key: 'createdAt', 
                    label: 'Дата', 
                    formatter: value => formatDate(value, true) 
                },
                { 
                    key: 'status', 
                    label: 'Статус', 
                    formatter: function(value) {
                        let statusClass;
                        switch (value) {
                            case 'в ожидании':
                                statusClass = 'badge-warning';
                                break;
                            case 'удовлетворена':
                                statusClass = 'badge-success';
                                break;
                            case 'отклонена':
                                statusClass = 'badge-danger';
                                break;
                            default:
                                statusClass = 'badge-secondary';
                        }
                        return `<span class="badge ${statusClass}">${value}</span>`;
                    }
                }
            ];
            
            const actions = [
                {
                    label: 'Изменить статус',
                    buttonClass: 'btn-primary',
                    onClick: function(request) {
                        editRequest(request);
                    }
                },
                {
                    label: 'Просмотр клиента',
                    buttonClass: 'btn-info',
                    onClick: function(request) {
                        window.location.href = `/admin/clients?query=${encodeURIComponent(request.clientName)}`;
                    }
                }
            ];
            
            createTable(requests, columns, requestsTable, actions);
            
            // Если в URL был указан ID запроса, открываем модальное окно редактирования
            if (requestIdParam) {
                const request = requests.find(r => r.id == requestIdParam);
                if (request) {
                    editRequest(request);
                }
            }
        }
    }, function(error) {
        showError('Ошибка загрузки списка заявок: ' + error);
    });
}

/**
 * Отображение модального окна редактирования заявки
 * @param {Object} request - Объект заявки для редактирования
 */
function editRequest(request) {
    // Заполняем данные модального окна
    document.getElementById('edit-request-id').value = request.id;
    document.getElementById('edit-request-client').textContent = request.clientName;
    document.getElementById('edit-request-breed').textContent = request.breedName;
    document.getElementById('edit-request-gender').textContent = request.gender;
    document.getElementById('edit-request-date').textContent = formatDate(request.createdAt);
    document.getElementById('edit-request-status').value = request.status;
    
    // Показываем модальное окно
    showModal('edit-request-modal');
}

/**
 * Сохранение изменений статуса заявки
 */
function saveRequestStatus() {
    const requestId = document.getElementById('edit-request-id').value;
    const status = document.getElementById('edit-request-status').value;
    
    apiRequest(`/api/admin/requests/${requestId}`, 'PUT', {
        status: status
    }, function(response) {
        hideModal('edit-request-modal');
        showSuccess('Статус заявки успешно обновлен');
        
        // Перезагружаем список заявок
        loadRequests();
    }, function(error) {
        showError('Ошибка обновления статуса заявки: ' + error);
    });
}

/**
 * Загрузка и отображение животных
 */
function loadAnimals() {
    // Получаем значения фильтров
    const searchQuery = document.getElementById('animal-search') ? document.getElementById('animal-search').value : '';
    const breedId = document.getElementById('breed-filter') ? document.getElementById('breed-filter').value : '';
    const gender = document.getElementById('gender-filter') ? document.getElementById('gender-filter').value : '';
    const vetId = document.getElementById('vet-filter') ? document.getElementById('vet-filter').value : '';
    
    // Формируем URL с параметрами запроса
    let url = '/api/admin/animals';
    const queryParams = [];
    
    if (searchQuery) {
        queryParams.push(`query=${encodeURIComponent(searchQuery)}`);
    }
    
    if (breedId) {
        queryParams.push(`breedId=${encodeURIComponent(breedId)}`);
    }
    
    if (gender) {
        queryParams.push(`gender=${encodeURIComponent(gender)}`);
    }
    
    if (vetId) {
        queryParams.push(`vetId=${encodeURIComponent(vetId)}`);
    }
    
    // Проверяем, есть ли ID клиента в URL страницы
    const urlParams = new URLSearchParams(window.location.search);
    const clientIdParam = urlParams.get('client');
    
    if (clientIdParam) {
        queryParams.push(`clientId=${encodeURIComponent(clientIdParam)}`);
    }
    
    if (queryParams.length > 0) {
        url += `?${queryParams.join('&')}`;
    }
    
    // Отправляем запрос
    apiRequest(url, 'GET', null, function(animals) {
        const animalsTable = document.getElementById('animals-table');
        
        if (animalsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Кличка' },
                { key: 'breedName', label: 'Порода' },
                { key: 'age', label: 'Возраст', formatter: value => `${value} лет` },
                { key: 'gender', label: 'Пол', formatter: value => formatGender(value) },
                { key: 'vetName', label: 'Ветеринар' },
                { key: 'ownerName', label: 'Владелец', formatter: value => value || '-' }
            ];
            
            const actions = [
                {
                    label: 'Подробнее',
                    buttonClass: 'btn-primary',
                    onClick: function(animal) {
                        viewAnimal(animal.id);
                    }
                }
            ];
            
            createTable(animals, columns, animalsTable, actions);
        }
    }, function(error) {
        showError('Ошибка загрузки списка животных: ' + error);
    });
}

/**
 * Просмотр информации о животном
 * @param {number} animalId - ID животного для просмотра
 */
function viewAnimal(animalId) {
    apiRequest(`/api/admin/animals/${animalId}`, 'GET', null, function(animal) {
        // Заполняем данные в модальном окне
        document.getElementById('view-animal-name').textContent = animal.name;
        document.getElementById('view-animal-name').setAttribute('data-id', animal.id);
        document.getElementById('view-animal-breed').textContent = animal.breedName;
        document.getElementById('view-animal-age').textContent = `${animal.age} лет`;
        document.getElementById('view-animal-gender').textContent = animal.gender;
        document.getElementById('view-animal-appearance').textContent = animal.appearance || 'Не указано';
        document.getElementById('view-animal-vet').textContent = animal.vetName;
        document.getElementById('view-animal-owner').textContent = animal.ownerName || 'Нет владельца';
        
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

/**
 * Отображение модального окна создания животного
 */
function showCreateAnimalModal() {
    // Сбрасываем форму
    document.getElementById('create-animal-name').value = '';
    document.getElementById('create-animal-breed-id').value = '';
    document.getElementById('create-animal-age').value = '';
    document.getElementById('create-animal-gender').value = 'мужской';
    document.getElementById('create-animal-appearance').value = '';
    document.getElementById('create-animal-vet-id').value = '';
    document.getElementById('create-animal-owner-id').value = '';
    document.getElementById('create-animal-ancestry').value = '';
    
    // Показываем модальное окно
    showModal('create-animal-modal');
}

/**
 * Создание нового животного
 */
function createAnimal() {
    const name = document.getElementById('create-animal-name').value;
    const breedId = document.getElementById('create-animal-breed-id').value;
    const age = document.getElementById('create-animal-age').value;
    const gender = document.getElementById('create-animal-gender').value;
    const appearance = document.getElementById('create-animal-appearance').value;
    const vetId = document.getElementById('create-animal-vet-id').value;
    const ownerId = document.getElementById('create-animal-owner-id').value;
    const ancestryStr = document.getElementById('create-animal-ancestry').value;
    
    // Проверяем заполнение обязательных полей
    if (!name || !breedId || !age || !gender || !vetId) {
        showError('Пожалуйста, заполните все обязательные поля');
        return;
    }
    
    // Создаем объект с данными
    const animalData = {
        name: name,
        breedId: breedId,
        age: parseInt(age),
        gender: gender,
        appearance: appearance,
        vetId: vetId
    };
    
    // Добавляем владельца, если он указан
    if (ownerId) {
        animalData.ownerId = ownerId;
    }
    
    // Пробуем распарсить родословную, если она указана
    if (ancestryStr) {
        try {
            const ancestry = JSON.parse(ancestryStr);
            animalData.ancestry = ancestry;
        } catch (error) {
            showError('Ошибка в формате родословной. Проверьте формат JSON');
            return;
        }
    }
    
    // Отправляем запрос на создание
    apiRequest('/api/admin/animals', 'POST', animalData, function(response) {
        hideModal('create-animal-modal');
        showSuccess('Животное успешно создано');
        
        // Перезагружаем список животных
        loadAnimals();
    }, function(error) {
        showError('Ошибка создания животного: ' + error);
    });
}

/**
 * Применение фильтров к списку животных
 */
function applyAnimalFilters() {
    loadAnimals();
}

/**
 * Сброс фильтров списка животных
 */
function resetAnimalFilters() {
    if (document.getElementById('animal-search')) document.getElementById('animal-search').value = '';
    if (document.getElementById('breed-filter')) document.getElementById('breed-filter').value = '';
    if (document.getElementById('gender-filter')) document.getElementById('gender-filter').value = '';
    if (document.getElementById('vet-filter')) document.getElementById('vet-filter').value = '';
    
    loadAnimals();
}