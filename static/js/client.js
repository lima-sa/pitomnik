/**
 * Client-specific JavaScript functions
 */

/**
 * Load and display client profile data
 */
function loadClientProfile() {
    apiRequest('/api/client/profile', 'GET', null, function(clientData) {
        document.getElementById('client-full-name').value = clientData.fullName || '';
        document.getElementById('client-address').value = clientData.address || '';
        document.getElementById('client-email').value = clientData.email || '';
        document.getElementById('client-login').textContent = clientData.login || '';
    }, function(error) {
        showError('Ошибка загрузки профиля: ' + error);
    });
}

/**
 * Update client profile
 */
function updateClientProfile() {
    const profileData = {
        fullName: document.getElementById('client-full-name').value,
        address: document.getElementById('client-address').value,
        email: document.getElementById('client-email').value
    };
    
    apiRequest('/api/client/profile', 'PUT', profileData, function(response) {
        showSuccess('Профиль успешно обновлен');
    }, function(error) {
        showError('Ошибка обновления профиля: ' + error);
    });
}

/**
 * Load and display client's requests
 */
function loadClientRequests() {
    apiRequest('/api/client/requests', 'GET', null, function(requests) {
        const requestsTable = document.getElementById('client-requests-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'breed', label: 'Порода' },
            { key: 'gender', label: 'Пол', formatter: formatGender },
            { key: 'date', label: 'Дата заявки', formatter: formatDate },
            { key: 'status', label: 'Статус', formatter: formatStatus }
        ];
        
        const actions = [
            {
                label: 'Удалить',
                buttonClass: 'btn-danger',
                onClick: function(request) {
                    if (confirm('Вы уверены, что хотите удалить заявку?')) {
                        deleteRequest(request.id);
                    }
                },
                condition: function(request) {
                    return request.status === 'в ожидании';
                }
            }
        ];
        
        createTable(requests, columns, requestsTable, actions);
    }, function(error) {
        showError('Ошибка загрузки заявок: ' + error);
    });
}

/**
 * Show create request modal
 */
function showCreateRequestModal() {
    // Load breeds for dropdown
    apiRequest('/api/breeds', 'GET', null, function(breeds) {
        const breedSelect = document.getElementById('create-request-breed-id');
        
        const breedOptions = breeds.map(breed => {
            return { value: breed.id, text: breed.name };
        });
        
        populateSelect(breedSelect, breedOptions, 'Выберите породу');
        
        // Show modal
        document.getElementById('create-request-modal').style.display = 'block';
    }, function(error) {
        showError('Ошибка загрузки пород: ' + error);
    });
}

/**
 * Create new request
 */
function createRequest() {
    const breedId = document.getElementById('create-request-breed-id').value;
    const gender = document.getElementById('create-request-gender').value;
    
    if (!breedId) {
        showError('Пожалуйста, выберите породу');
        return;
    }
    
    const requestData = {
        breedId: parseInt(breedId),
        gender: gender
    };
    
    apiRequest('/api/client/requests', 'POST', requestData, function(response) {
        showSuccess('Заявка успешно создана');
        document.getElementById('create-request-modal').style.display = 'none';
        loadClientRequests(); // Reload requests table
    }, function(error) {
        showError('Ошибка создания заявки: ' + error);
    });
}

/**
 * Delete a request
 * @param {number} requestId - ID of request to delete
 */
function deleteRequest(requestId) {
    apiRequest(`/api/client/requests/${requestId}`, 'DELETE', null, function(response) {
        showSuccess('Заявка успешно удалена');
        loadClientRequests(); // Reload requests table
    }, function(error) {
        showError('Ошибка удаления заявки: ' + error);
    });
}

/**
 * Load and display client's animals
 */
function loadClientAnimals() {
    apiRequest('/api/client/animals', 'GET', null, function(animals) {
        const animalsTable = document.getElementById('client-animals-table');
        
        const columns = [
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Кличка' },
            { key: 'breed', label: 'Порода' },
            { key: 'age', label: 'Возраст' },
            { key: 'gender', label: 'Пол', formatter: formatGender },
            { key: 'vet', label: 'Ветеринар' }
        ];
        
        const actions = [
            {
                label: 'Просмотр',
                buttonClass: 'btn-primary',
                onClick: function(animal) {
                    viewAnimal(animal.id);
                }
            }
        ];
        
        createTable(animals, columns, animalsTable, actions);
    }, function(error) {
        showError('Ошибка загрузки животных: ' + error);
    });
}

/**
 * View animal details
 * @param {number} animalId - Animal ID to view
 */
function viewAnimal(animalId) {
    apiRequest(`/api/animals/${animalId}`, 'GET', null, function(animal) {
        document.getElementById('view-animal-name').textContent = animal.name;
        document.getElementById('view-animal-name').setAttribute('data-id', animal.id);
        document.getElementById('view-animal-breed').textContent = animal.breed;
        document.getElementById('view-animal-age').textContent = animal.age;
        document.getElementById('view-animal-gender').textContent = formatGender(animal.gender);
        document.getElementById('view-animal-appearance').textContent = animal.appearance || 'Нет описания';
        document.getElementById('view-animal-vet').textContent = animal.vet || 'Не назначен';
        
        // Display ancestry if available
        const ancestryContainer = document.getElementById('view-animal-ancestry');
        if (animal.ancestry && Object.keys(animal.ancestry).length > 0) {
            let ancestryHtml = '<ul>';
            
            if (animal.ancestry.mother) {
                ancestryHtml += `<li><strong>Мать:</strong> ${animal.ancestry.mother.name} (${animal.ancestry.mother.breed})`;
                
                if (animal.ancestry.mother.mother || animal.ancestry.mother.father) {
                    ancestryHtml += '<ul>';
                    
                    if (animal.ancestry.mother.mother) {
                        ancestryHtml += `<li><strong>Бабушка (по матери):</strong> ${animal.ancestry.mother.mother.name} (${animal.ancestry.mother.mother.breed})</li>`;
                    }
                    
                    if (animal.ancestry.mother.father) {
                        ancestryHtml += `<li><strong>Дедушка (по матери):</strong> ${animal.ancestry.mother.father.name} (${animal.ancestry.mother.father.breed})</li>`;
                    }
                    
                    ancestryHtml += '</ul>';
                }
                
                ancestryHtml += '</li>';
            }
            
            if (animal.ancestry.father) {
                ancestryHtml += `<li><strong>Отец:</strong> ${animal.ancestry.father.name} (${animal.ancestry.father.breed})`;
                
                if (animal.ancestry.father.mother || animal.ancestry.father.father) {
                    ancestryHtml += '<ul>';
                    
                    if (animal.ancestry.father.mother) {
                        ancestryHtml += `<li><strong>Бабушка (по отцу):</strong> ${animal.ancestry.father.mother.name} (${animal.ancestry.father.mother.breed})</li>`;
                    }
                    
                    if (animal.ancestry.father.father) {
                        ancestryHtml += `<li><strong>Дедушка (по отцу):</strong> ${animal.ancestry.father.father.name} (${animal.ancestry.father.father.breed})</li>`;
                    }
                    
                    ancestryHtml += '</ul>';
                }
                
                ancestryHtml += '</li>';
            }
            
            ancestryHtml += '</ul>';
            ancestryContainer.innerHTML = ancestryHtml;
        } else {
            ancestryContainer.innerHTML = '<p>Нет данных о родословной</p>';
        }
        
        // Display exhibitions if available
        const exhibitionsContainer = document.getElementById('view-animal-exhibitions');
        if (animal.exhibitions && animal.exhibitions.length > 0) {
            let exhibitionsHtml = '<ul>';
            
            animal.exhibitions.forEach(exhibition => {
                exhibitionsHtml += `<li><strong>${exhibition.name}</strong> (${formatDate(exhibition.date)})<br>`;
                exhibitionsHtml += `Место проведения: ${exhibition.location}`;
                
                if (exhibition.awards && exhibition.awards.length > 0) {
                    exhibitionsHtml += `<div class="exhibition-awards">Награды: ${exhibition.awards.join(', ')}</div>`;
                }
                
                exhibitionsHtml += '</li>';
            });
            
            exhibitionsHtml += '</ul>';
            exhibitionsContainer.innerHTML = exhibitionsHtml;
        } else {
            exhibitionsContainer.innerHTML = '<p>Животное не участвовало в выставках</p>';
        }
        
        // Show modal
        document.getElementById('view-animal-modal').style.display = 'block';
    }, function(error) {
        showError('Ошибка загрузки данных о животном: ' + error);
    });
}

/**
 * Initialize client page functionality
 */
document.addEventListener('DOMContentLoaded', function() {
    // Handle profile page
    const updateProfileBtn = document.getElementById('update-profile-btn');
    if (updateProfileBtn) {
        loadClientProfile();
        
        updateProfileBtn.addEventListener('click', function() {
            updateClientProfile();
        });
    }
    
    // Handle requests page
    const clientRequestsTable = document.getElementById('client-requests-table');
    if (clientRequestsTable) {
        loadClientRequests();
        
        const createRequestBtn = document.getElementById('create-request-btn');
        if (createRequestBtn) {
            createRequestBtn.addEventListener('click', function() {
                showCreateRequestModal();
            });
        }
        
        const createRequestSaveBtn = document.getElementById('create-request-save-btn');
        if (createRequestSaveBtn) {
            createRequestSaveBtn.addEventListener('click', function() {
                createRequest();
            });
        }
    }
    
    // Handle animals page
    const clientAnimalsTable = document.getElementById('client-animals-table');
    if (clientAnimalsTable) {
        loadClientAnimals();
    }
});