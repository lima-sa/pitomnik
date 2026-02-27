/**
 * Admin-specific JavaScript functions
 */

/**
 * Load and display employees table
 */
function loadEmployees() {
    apiRequest('/api/admin/employees', 'GET', null, (data) => {
        const employeesTable = document.getElementById('employees-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'full_name', label: 'ФИО' },
            { key: 'position_name', label: 'Должность' },
            { key: 'role', label: 'Роль' },
            { 
                key: 'status', 
                label: 'Статус',
                formatter: formatStatus
            },
            { 
                key: 'salary', 
                label: 'Зарплата',
                formatter: (value) => `${value.toFixed(2)} руб.`
            }
        ];
        
        const actions = [
            {
                label: 'Изменить',
                buttonClass: 'btn-outline-primary',
                onClick: (employee) => editEmployee(employee)
            }
        ];
        
        createTable(data, columns, employeesTable, actions);
    });
}

/**
 * Show employee edit modal with employee data
 * @param {Object} employee - Employee object to edit
 */
function editEmployee(employee) {
    // Set form values
    document.getElementById('edit-employee-id').value = employee.id;
    document.getElementById('edit-employee-full-name').value = employee.full_name;
    document.getElementById('edit-employee-address').value = employee.address;
    
    // Load positions and select current one
    apiRequest('/api/admin/positions', 'GET', null, (positions) => {
        const positionOptions = positions.map(position => ({ 
            value: position.id, 
            text: `${position.name} (${position.salary} руб.)` 
        }));
        
        populateSelect(
            document.getElementById('edit-employee-position-id'),
            positionOptions,
            'Выберите должность',
            employee.position_id
        );
    });
    
    document.getElementById('edit-employee-bonus').value = employee.bonus;
    document.getElementById('edit-employee-status').value = employee.status;
    
    // Show modal
    document.getElementById('edit-employee-modal-title').textContent = 'Изменение сотрудника';
    document.getElementById('edit-employee-modal').style.display = 'block';
}

/**
 * Save employee changes
 */
function saveEmployeeChanges() {
    const employeeId = document.getElementById('edit-employee-id').value;
    const data = {
        full_name: document.getElementById('edit-employee-full-name').value,
        address: document.getElementById('edit-employee-address').value,
        position_id: parseInt(document.getElementById('edit-employee-position-id').value),
        bonus: parseFloat(document.getElementById('edit-employee-bonus').value),
        status: document.getElementById('edit-employee-status').value
    };
    
    apiRequest(`/api/admin/employees/${employeeId}`, 'PUT', data, () => {
        // Close modal and reload employees
        document.getElementById('edit-employee-modal').style.display = 'none';
        showSuccess('Сотрудник успешно обновлен');
        loadEmployees();
    });
}

/**
 * Show employee create modal
 */
function showCreateEmployeeModal() {
    // Clear form
    document.getElementById('create-employee-form').reset();
    
    // Load positions
    apiRequest('/api/admin/positions', 'GET', null, (positions) => {
        const positionOptions = positions.map(position => ({ 
            value: position.id, 
            text: `${position.name} (${position.salary} руб.)` 
        }));
        
        populateSelect(
            document.getElementById('create-employee-position-id'),
            positionOptions,
            'Выберите должность'
        );
    });
    
    // Show modal
    document.getElementById('create-employee-modal').style.display = 'block';
}

/**
 * Create new employee
 */
function createEmployee() {
    const data = {
        full_name: document.getElementById('create-employee-full-name').value,
        address: document.getElementById('create-employee-address').value,
        position_id: parseInt(document.getElementById('create-employee-position-id').value),
        bonus: parseFloat(document.getElementById('create-employee-bonus').value || 0),
        role: document.getElementById('create-employee-role').value,
        login: document.getElementById('create-employee-login').value,
        password: document.getElementById('create-employee-password').value
    };
    
    apiRequest('/api/admin/employees', 'POST', data, () => {
        // Close modal and reload employees
        document.getElementById('create-employee-modal').style.display = 'none';
        showSuccess('Сотрудник успешно создан');
        loadEmployees();
    });
}

/**
 * Load and display clients table
 */
function loadClients() {
    apiRequest('/api/admin/clients', 'GET', null, (data) => {
        const clientsTable = document.getElementById('clients-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'full_name', label: 'ФИО' },
            { key: 'address', label: 'Адрес' },
            { key: 'email', label: 'Email' },
            { key: 'login', label: 'Логин' }
        ];
        
        createTable(data, columns, clientsTable);
    });
}

/**
 * Load and display breeds
 */
function loadBreeds() {
    apiRequest('/api/admin/breeds', 'GET', null, (data) => {
        const breedsTable = document.getElementById('breeds-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Название породы' }
        ];
        
        createTable(data, columns, breedsTable);
    });
}

/**
 * Create new breed
 */
function createBreed() {
    const breedName = document.getElementById('new-breed-name').value;
    
    if (!breedName) {
        showError('Название породы не может быть пустым');
        return;
    }
    
    apiRequest('/api/admin/breeds', 'POST', { name: breedName }, () => {
        showSuccess('Порода успешно добавлена');
        document.getElementById('new-breed-name').value = '';
        loadBreeds();
    });
}

/**
 * Show position create modal
 */
function showCreatePositionModal() {
    // Clear form
    document.getElementById('create-position-form').reset();
    
    // Show modal
    document.getElementById('create-position-modal').style.display = 'block';
}

/**
 * Create new position
 */
function createPosition() {
    const data = {
        name: document.getElementById('create-position-name').value,
        salary: parseFloat(document.getElementById('create-position-salary').value)
    };
    
    apiRequest('/api/admin/positions', 'POST', data, () => {
        // Close modal
        document.getElementById('create-position-modal').style.display = 'none';
        showSuccess('Должность успешно создана');
        
        // Reload positions if on employee page
        if (document.getElementById('positions-table')) {
            loadPositions();
        }
    });
}

/**
 * Load and display positions
 */
function loadPositions() {
    apiRequest('/api/admin/positions', 'GET', null, (data) => {
        const positionsTable = document.getElementById('positions-table');
        
        if (positionsTable) {
            const columns = [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Название должности' },
                { 
                    key: 'salary', 
                    label: 'Оклад',
                    formatter: (value) => `${value.toFixed(2)} руб.`
                }
            ];
            
            createTable(data, columns, positionsTable);
        }
    });
}

/**
 * Load and display all requests
 */
function loadRequests() {
    apiRequest('/api/admin/requests', 'GET', null, (data) => {
        const requestsTable = document.getElementById('requests-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'client_name', label: 'Клиент' },
            { key: 'breed_name', label: 'Порода' },
            { 
                key: 'gender', 
                label: 'Пол', 
                formatter: formatGender
            },
            { 
                key: 'date', 
                label: 'Дата заявки',
                formatter: (value) => formatDate(value)
            },
            { 
                key: 'status', 
                label: 'Статус',
                formatter: formatStatus
            }
        ];
        
        const actions = [
            {
                label: 'Изменить',
                buttonClass: 'btn-outline-primary',
                onClick: (request) => editRequest(request)
            }
        ];
        
        createTable(data, columns, requestsTable, actions);
    });
}

/**
 * Show request edit modal
 * @param {Object} request - Request to edit
 */
function editRequest(request) {
    document.getElementById('edit-request-id').value = request.id;
    document.getElementById('edit-request-client').textContent = request.client_name;
    document.getElementById('edit-request-breed').textContent = request.breed_name;
    document.getElementById('edit-request-gender').textContent = formatGender(request.gender);
    document.getElementById('edit-request-date').textContent = formatDate(request.date);
    document.getElementById('edit-request-status').value = request.status;
    
    // Show modal
    document.getElementById('edit-request-modal').style.display = 'block';
}

/**
 * Save request status changes
 */
function saveRequestStatus() {
    const requestId = document.getElementById('edit-request-id').value;
    const status = document.getElementById('edit-request-status').value;
    
    apiRequest(`/api/admin/requests/${requestId}`, 'PUT', { status }, () => {
        // Close modal and reload requests
        document.getElementById('edit-request-modal').style.display = 'none';
        showSuccess('Статус заявки успешно обновлен');
        loadRequests();
    });
}

/**
 * Load and display animals
 */
function loadAnimals() {
    // Get filter values if present
    let url = '/api/animals';
    const breedFilter = document.getElementById('filter-breed');
    const vetFilter = document.getElementById('filter-veterinarian');
    
    if (breedFilter && breedFilter.value) {
        url += `${url.includes('?') ? '&' : '?'}breed_id=${breedFilter.value}`;
    }
    
    if (vetFilter && vetFilter.value) {
        url += `${url.includes('?') ? '&' : '?'}vet_id=${vetFilter.value}`;
    }
    
    apiRequest(url, 'GET', null, (data) => {
        const animalsTable = document.getElementById('animals-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Кличка' },
            { key: 'breed_name', label: 'Порода' },
            { key: 'age', label: 'Возраст' },
            { 
                key: 'gender', 
                label: 'Пол',
                formatter: formatGender
            },
            { key: 'vet_name', label: 'Ветеринар' },
            { 
                key: 'owner_name', 
                label: 'Владелец',
                formatter: (value) => value || 'Нет владельца'
            }
        ];
        
        const actions = [
            {
                label: 'Подробнее',
                buttonClass: 'btn-outline-primary',
                onClick: (animal) => viewAnimal(animal.id)
            },
            {
                label: 'Сертификат',
                buttonClass: 'btn-outline-success',
                onClick: (animal) => window.open(`/api/certificate/${animal.id}`, '_blank')
            }
        ];
        
        createTable(data, columns, animalsTable, actions);
    });
    
    // Load filter options
    if (breedFilter) {
        apiRequest('/api/admin/breeds', 'GET', null, (breeds) => {
            const breedOptions = breeds.map(breed => ({ 
                value: breed.id, 
                text: breed.name 
            }));
            
            populateSelect(breedFilter, breedOptions, 'Все породы');
        });
    }
    
    if (vetFilter) {
        apiRequest('/api/employee/veterinarians', 'GET', null, (vets) => {
            const vetOptions = vets.map(vet => ({ 
                value: vet.id, 
                text: vet.full_name 
            }));
            
            populateSelect(vetFilter, vetOptions, 'Все ветеринары');
        });
    }
}

/**
 * View animal details
 * @param {number} animalId - Animal ID to view
 */
function viewAnimal(animalId) {
    window.location.href = `/admin/animals/${animalId}`;
}

/**
 * Show animal create modal
 */
function showCreateAnimalModal() {
    // Clear form
    document.getElementById('create-animal-form').reset();
    
    // Load breeds
    apiRequest('/api/admin/breeds', 'GET', null, (breeds) => {
        const breedOptions = breeds.map(breed => ({ 
            value: breed.id, 
            text: breed.name 
        }));
        
        populateSelect(
            document.getElementById('create-animal-breed-id'),
            breedOptions,
            'Выберите породу'
        );
    });
    
    // Load veterinarians
    apiRequest('/api/employee/veterinarians', 'GET', null, (vets) => {
        const vetOptions = vets.map(vet => ({ 
            value: vet.id, 
            text: vet.full_name 
        }));
        
        populateSelect(
            document.getElementById('create-animal-vet-id'),
            vetOptions,
            'Выберите ветеринара'
        );
    });
    
    // Load clients
    apiRequest('/api/admin/clients', 'GET', null, (clients) => {
        const clientOptions = clients.map(client => ({ 
            value: client.id, 
            text: client.full_name 
        }));
        
        populateSelect(
            document.getElementById('create-animal-owner-id'),
            clientOptions,
            'Без владельца (питомник)'
        );
    });
    
    // Show modal
    document.getElementById('create-animal-modal').style.display = 'block';
}

/**
 * Create new animal
 */
function createAnimal() {
    // Get form values
    const ownerId = document.getElementById('create-animal-owner-id').value;
    
    const data = {
        name: document.getElementById('create-animal-name').value,
        age: parseInt(document.getElementById('create-animal-age').value),
        gender: document.getElementById('create-animal-gender').value,
        breed_id: parseInt(document.getElementById('create-animal-breed-id').value),
        appearance: document.getElementById('create-animal-appearance').value,
        veterinarian_id: parseInt(document.getElementById('create-animal-vet-id').value),
        owner_id: ownerId ? parseInt(ownerId) : null,
        ancestry: document.getElementById('create-animal-ancestry').value || null
    };
    
    apiRequest('/api/animals', 'POST', data, () => {
        // Close modal and reload animals
        document.getElementById('create-animal-modal').style.display = 'none';
        showSuccess('Животное успешно добавлено');
        loadAnimals();
    });
}

/**
 * Apply filters to animals list
 */
function applyAnimalFilters() {
    loadAnimals();
}

/**
 * Reset animals filters
 */
function resetAnimalFilters() {
    const breedFilter = document.getElementById('filter-breed');
    const vetFilter = document.getElementById('filter-veterinarian');
    
    if (breedFilter) breedFilter.value = '';
    if (vetFilter) vetFilter.value = '';
    
    loadAnimals();
}

/**
 * Initialize admin page functionality
 */
document.addEventListener('DOMContentLoaded', function() {
    // Check which admin page we're on and initialize accordingly
    if (document.getElementById('employees-table')) {
        loadEmployees();
        
        // Set up event listeners
        document.getElementById('create-employee-btn').addEventListener('click', showCreateEmployeeModal);
        document.getElementById('create-employee-save-btn').addEventListener('click', createEmployee);
        document.getElementById('edit-employee-save-btn').addEventListener('click', saveEmployeeChanges);
        
        // Modal close buttons
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.modal').forEach(modal => {
                    modal.style.display = 'none';
                });
            });
        });
    }
    
    if (document.getElementById('clients-table')) {
        loadClients();
    }
    
    if (document.getElementById('breeds-table')) {
        loadBreeds();
        
        // Set up event listeners
        document.getElementById('create-breed-btn').addEventListener('click', createBreed);
    }
    
    if (document.getElementById('positions-table')) {
        loadPositions();
        
        // Set up event listeners
        document.getElementById('create-position-btn').addEventListener('click', showCreatePositionModal);
        document.getElementById('create-position-save-btn').addEventListener('click', createPosition);
        
        // Modal close buttons
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.modal').forEach(modal => {
                    modal.style.display = 'none';
                });
            });
        });
    }
    
    if (document.getElementById('requests-table')) {
        loadRequests();
        
        // Set up event listeners
        document.getElementById('edit-request-save-btn').addEventListener('click', saveRequestStatus);
        
        // Modal close buttons
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.modal').forEach(modal => {
                    modal.style.display = 'none';
                });
            });
        });
    }
    
    if (document.getElementById('animals-table')) {
        loadAnimals();
        
        // Set up event listeners
        document.getElementById('create-animal-btn').addEventListener('click', showCreateAnimalModal);
        document.getElementById('create-animal-save-btn').addEventListener('click', createAnimal);
        document.getElementById('apply-filters-btn').addEventListener('click', applyAnimalFilters);
        document.getElementById('reset-filters-btn').addEventListener('click', resetAnimalFilters);
        
        // Modal close buttons
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.modal').forEach(modal => {
                    modal.style.display = 'none';
                });
            });
        });
    }
});
