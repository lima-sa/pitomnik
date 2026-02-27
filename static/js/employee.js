/**
 * Employee-specific JavaScript functions
 */

/**
 * Load and display animals assigned to the employee (veterinarian)
 */
function loadAssignedAnimals() {
    apiRequest('/api/employee/animals/veterinarian?id=self', 'GET', null, (data) => {
        const animalsTable = document.getElementById('assigned-animals-table');
        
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
                label: 'Изменить',
                buttonClass: 'btn-outline-secondary',
                onClick: (animal) => editAnimal(animal.id)
            },
            {
                label: 'Выставки',
                buttonClass: 'btn-outline-success',
                onClick: (animal) => manageExhibitions(animal.id)
            }
        ];
        
        createTable(data, columns, animalsTable, actions);
    });
}

/**
 * View animal details
 * @param {number} animalId - Animal ID to view
 */
function viewAnimal(animalId) {
    apiRequest(`/api/animals/${animalId}`, 'GET', null, (animal) => {
        document.getElementById('view-animal-name').textContent = animal.name;
        document.getElementById('view-animal-breed').textContent = animal.breed_name;
        document.getElementById('view-animal-age').textContent = animal.age;
        document.getElementById('view-animal-gender').textContent = formatGender(animal.gender);
        document.getElementById('view-animal-appearance').textContent = animal.appearance || 'Не указано';
        document.getElementById('view-animal-vet').textContent = animal.vet_name;
        
        if (animal.owner_name) {
            document.getElementById('view-animal-owner').textContent = animal.owner_name;
        } else {
            document.getElementById('view-animal-owner').textContent = 'Нет владельца';
        }
        
        // Get exhibitions
        apiRequest(`/api/animals/${animalId}/exhibitions`, 'GET', null, (exhibitions) => {
            const exhibitionsContainer = document.getElementById('view-animal-exhibitions');
            exhibitionsContainer.innerHTML = '';
            
            if (exhibitions.length === 0) {
                exhibitionsContainer.textContent = 'Это животное не участвовало в выставках';
            } else {
                const list = document.createElement('ul');
                
                exhibitions.forEach(exhibition => {
                    const item = document.createElement('li');
                    const awardsText = exhibition.awards && exhibition.awards.length 
                        ? `<br>Награды: ${exhibition.awards.join(', ')}` 
                        : '';
                    
                    item.innerHTML = `<strong>${exhibition.exhibition_name}</strong> (${exhibition.date})<br>
                        Место проведения: ${exhibition.location}
                        ${awardsText}`;
                    
                    list.appendChild(item);
                });
                
                exhibitionsContainer.appendChild(list);
            }
        });
        
        // Display ancestry if available
        const ancestryContainer = document.getElementById('view-animal-ancestry');
        ancestryContainer.innerHTML = '';
        
        if (animal.ancestry) {
            try {
                const ancestry = JSON.parse(animal.ancestry);
                
                if (ancestry.mother || ancestry.father) {
                    const list = document.createElement('ul');
                    
                    if (ancestry.mother) {
                        const motherItem = document.createElement('li');
                        motherItem.innerHTML = `<strong>Мать:</strong> ${ancestry.mother.name} (${ancestry.mother.breed})`;
                        
                        if (ancestry.mother.mother || ancestry.mother.father) {
                            const motherParentsList = document.createElement('ul');
                            
                            if (ancestry.mother.mother) {
                                const grandmotherItem = document.createElement('li');
                                grandmotherItem.innerHTML = `<strong>Бабушка:</strong> ${ancestry.mother.mother.name} (${ancestry.mother.mother.breed})`;
                                motherParentsList.appendChild(grandmotherItem);
                            }
                            
                            if (ancestry.mother.father) {
                                const grandfatherItem = document.createElement('li');
                                grandfatherItem.innerHTML = `<strong>Дедушка:</strong> ${ancestry.mother.father.name} (${ancestry.mother.father.breed})`;
                                motherParentsList.appendChild(grandfatherItem);
                            }
                            
                            motherItem.appendChild(motherParentsList);
                        }
                        
                        list.appendChild(motherItem);
                    }
                    
                    if (ancestry.father) {
                        const fatherItem = document.createElement('li');
                        fatherItem.innerHTML = `<strong>Отец:</strong> ${ancestry.father.name} (${ancestry.father.breed})`;
                        
                        if (ancestry.father.mother || ancestry.father.father) {
                            const fatherParentsList = document.createElement('ul');
                            
                            if (ancestry.father.mother) {
                                const grandmotherItem = document.createElement('li');
                                grandmotherItem.innerHTML = `<strong>Бабушка:</strong> ${ancestry.father.mother.name} (${ancestry.father.mother.breed})`;
                                fatherParentsList.appendChild(grandmotherItem);
                            }
                            
                            if (ancestry.father.father) {
                                const grandfatherItem = document.createElement('li');
                                grandfatherItem.innerHTML = `<strong>Дедушка:</strong> ${ancestry.father.father.name} (${ancestry.father.father.breed})`;
                                fatherParentsList.appendChild(grandfatherItem);
                            }
                            
                            fatherItem.appendChild(fatherParentsList);
                        }
                        
                        list.appendChild(fatherItem);
                    }
                    
                    ancestryContainer.appendChild(list);
                } else {
                    ancestryContainer.textContent = 'Нет данных о родословной';
                }
            } catch (e) {
                console.error('Error parsing ancestry data:', e);
                ancestryContainer.textContent = 'Ошибка при загрузке данных о родословной';
            }
        } else {
            ancestryContainer.textContent = 'Нет данных о родословной';
        }
        
        // Show modal
        document.getElementById('view-animal-modal').style.display = 'block';
    });
}

/**
 * Show form to edit animal details
 * @param {number} animalId - Animal ID to edit
 */
function editAnimal(animalId) {
    apiRequest(`/api/animals/${animalId}`, 'GET', null, (animal) => {
        document.getElementById('edit-animal-id').value = animal.id;
        document.getElementById('edit-animal-name').value = animal.name;
        document.getElementById('edit-animal-age').value = animal.age;
        document.getElementById('edit-animal-gender').value = animal.gender;
        document.getElementById('edit-animal-appearance').value = animal.appearance || '';
        
        // Load breeds and select current one
        apiRequest('/api/admin/breeds', 'GET', null, (breeds) => {
            const breedOptions = breeds.map(breed => ({ 
                value: breed.id, 
                text: breed.name 
            }));
            
            populateSelect(
                document.getElementById('edit-animal-breed-id'),
                breedOptions,
                null,
                animal.breed_id
            );
        });
        
        // Load veterinarians and select current one
        apiRequest('/api/employee/veterinarians', 'GET', null, (vets) => {
            const vetOptions = vets.map(vet => ({ 
                value: vet.id, 
                text: vet.full_name 
            }));
            
            populateSelect(
                document.getElementById('edit-animal-vet-id'),
                vetOptions,
                null,
                animal.veterinarian_id
            );
        });
        
        // Load clients and select current owner if any
        apiRequest('/api/admin/clients', 'GET', null, (clients) => {
            const clientOptions = clients.map(client => ({ 
                value: client.id, 
                text: client.full_name 
            }));
            
            populateSelect(
                document.getElementById('edit-animal-owner-id'),
                clientOptions,
                'Без владельца (питомник)',
                animal.owner_id
            );
        });
        
        // Show modal
        document.getElementById('edit-animal-modal').style.display = 'block';
    });
}

/**
 * Save animal changes
 */
function saveAnimalChanges() {
    const animalId = document.getElementById('edit-animal-id').value;
    const ownerId = document.getElementById('edit-animal-owner-id').value;
    
    const data = {
        name: document.getElementById('edit-animal-name').value,
        age: parseInt(document.getElementById('edit-animal-age').value),
        gender: document.getElementById('edit-animal-gender').value,
        breed_id: parseInt(document.getElementById('edit-animal-breed-id').value),
        appearance: document.getElementById('edit-animal-appearance').value,
        veterinarian_id: parseInt(document.getElementById('edit-animal-vet-id').value),
        owner_id: ownerId ? parseInt(ownerId) : null
    };
    
    apiRequest(`/api/animals/${animalId}`, 'PUT', data, () => {
        // Close modal and reload animals
        document.getElementById('edit-animal-modal').style.display = 'none';
        showSuccess('Данные животного успешно обновлены');
        loadAssignedAnimals();
    });
}

/**
 * Show form to manage animal's exhibition participation
 * @param {number} animalId - Animal ID to manage exhibitions for
 */
function manageExhibitions(animalId) {
    document.getElementById('exhibition-animal-id').value = animalId;
    
    // Load animal info
    apiRequest(`/api/animals/${animalId}`, 'GET', null, (animal) => {
        document.getElementById('exhibition-animal-name').textContent = animal.name;
        document.getElementById('exhibition-animal-breed').textContent = animal.breed_name;
    });
    
    // Load exhibitions
    apiRequest(`/api/animals/${animalId}/exhibitions`, 'GET', null, (exhibitions) => {
        const exhibitionsTable = document.getElementById('animal-exhibitions-table');
        
        const columns = [
            { key: 'exhibition_name', label: 'Название выставки' },
            { key: 'location', label: 'Место проведения' },
            { 
                key: 'date', 
                label: 'Дата',
                formatter: (value) => formatDate(value)
            },
            { 
                key: 'awards', 
                label: 'Награды',
                formatter: (value) => value && value.length ? value.join(', ') : 'Нет наград'
            }
        ];
        
        createTable(exhibitions, columns, exhibitionsTable);
    });
    
    // Load available exhibitions for dropdown
    apiRequest('/api/employee/exhibitions', 'GET', null, (exhibitions) => {
        const exhibitionOptions = exhibitions.map(exhibition => ({ 
            value: exhibition.id, 
            text: `${exhibition.name} (${formatDate(exhibition.date)})` 
        }));
        
        populateSelect(
            document.getElementById('new-exhibition-id'),
            exhibitionOptions,
            'Выберите выставку'
        );
    });
    
    // Show modal
    document.getElementById('manage-exhibitions-modal').style.display = 'block';
}

/**
 * Add exhibition participation
 */
function addExhibitionParticipation() {
    const animalId = document.getElementById('exhibition-animal-id').value;
    const exhibitionId = document.getElementById('new-exhibition-id').value;
    const awardInput = document.getElementById('new-exhibition-awards');
    
    // Validate input
    if (!exhibitionId) {
        showError('Необходимо выбрать выставку');
        return;
    }
    
    // Parse awards input (comma-separated)
    const awards = awardInput.value
        ? awardInput.value.split(',').map(award => award.trim()).filter(award => award)
        : [];
    
    const data = {
        exhibition_id: parseInt(exhibitionId),
        awards: awards
    };
    
    apiRequest(`/api/animals/${animalId}/exhibitions`, 'POST', data, () => {
        // Clear form values
        document.getElementById('new-exhibition-id').value = '';
        document.getElementById('new-exhibition-awards').value = '';
        
        // Reload exhibitions
        apiRequest(`/api/animals/${animalId}/exhibitions`, 'GET', null, (exhibitions) => {
            const exhibitionsTable = document.getElementById('animal-exhibitions-table');
            
            const columns = [
                { key: 'exhibition_name', label: 'Название выставки' },
                { key: 'location', label: 'Место проведения' },
                { 
                    key: 'date', 
                    label: 'Дата',
                    formatter: (value) => formatDate(value)
                },
                { 
                    key: 'awards', 
                    label: 'Награды',
                    formatter: (value) => value && value.length ? value.join(', ') : 'Нет наград'
                }
            ];
            
            createTable(exhibitions, columns, exhibitionsTable);
        });
        
        showSuccess('Участие в выставке успешно добавлено');
    });
}

/**
 * Show form to add a new animal
 */
function showAddAnimalModal() {
    // Clear form
    document.getElementById('add-animal-form').reset();
    
    // Load breeds
    apiRequest('/api/admin/breeds', 'GET', null, (breeds) => {
        const breedOptions = breeds.map(breed => ({ 
            value: breed.id, 
            text: breed.name 
        }));
        
        populateSelect(
            document.getElementById('add-animal-breed-id'),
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
            document.getElementById('add-animal-vet-id'),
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
            document.getElementById('add-animal-owner-id'),
            clientOptions,
            'Без владельца (питомник)'
        );
    });
    
    // Show modal
    document.getElementById('add-animal-modal').style.display = 'block';
}

/**
 * Add a new animal
 */
function addAnimal() {
    const ownerId = document.getElementById('add-animal-owner-id').value;
    
    const data = {
        name: document.getElementById('add-animal-name').value,
        age: parseInt(document.getElementById('add-animal-age').value),
        gender: document.getElementById('add-animal-gender').value,
        breed_id: parseInt(document.getElementById('add-animal-breed-id').value),
        appearance: document.getElementById('add-animal-appearance').value,
        veterinarian_id: parseInt(document.getElementById('add-animal-vet-id').value),
        owner_id: ownerId ? parseInt(ownerId) : null,
        ancestry: document.getElementById('add-animal-ancestry').value || null
    };
    
    apiRequest('/api/animals', 'POST', data, () => {
        // Close modal and reload animals
        document.getElementById('add-animal-modal').style.display = 'none';
        showSuccess('Животное успешно добавлено');
        loadAssignedAnimals();
    });
}

/**
 * Initialize employee page functionality
 */
document.addEventListener('DOMContentLoaded', function() {
    // Check which employee page we're on and initialize accordingly
    if (document.getElementById('assigned-animals-table')) {
        loadAssignedAnimals();
        
        // Set up event listeners
        document.getElementById('edit-animal-save-btn').addEventListener('click', saveAnimalChanges);
        document.getElementById('add-exhibition-btn').addEventListener('click', addExhibitionParticipation);
        document.getElementById('add-animal-btn').addEventListener('click', showAddAnimalModal);
        document.getElementById('save-animal-btn').addEventListener('click', addAnimal);
        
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
