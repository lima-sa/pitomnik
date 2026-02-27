/**
 * Миграция 02: Заполнение базы тестовыми данными
 * 
 * Этот файл содержит скрипты для заполнения базы данных
 * начальными тестовыми данными для системы животноводческого питомника.
 */

const pool = require('../db/pool');
const bcrypt = require('bcrypt');

async function runMigration() {
    const client = await pool.connect();
    
    try {
        console.log('Начало миграции 02: Заполнение начальных данных');
        
        await client.query('BEGIN');
        
        // Добавление пород животных
        const breeds = [
            'Лабрадор',
            'Немецкая овчарка',
            'Хаски',
            'Мейн-кун',
            'Персидская',
            'Британская короткошерстная',
            'Корги',
            'Такса',
            'Бигль',
            'Сиамская'
        ];
        
        for (const breed of breeds) {
            await client.query(
                'INSERT INTO breeds (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
                [breed]
            );
        }
        
        console.log('Породы животных добавлены');
        
        // Добавление должностей
        const positions = [
            { name: 'Директор', salary: 100000 },
            { name: 'Администратор', salary: 70000 },
            { name: 'Старший ветеринар', salary: 85000 },
            { name: 'Ветеринар', salary: 65000 },
            { name: 'Кинолог', salary: 60000 },
            { name: 'Фелинолог', salary: 60000 },
            { name: 'Зоотехник', salary: 55000 }
        ];
        
        for (const position of positions) {
            await client.query(
                'INSERT INTO positions (name, base_salary) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
                [position.name, position.salary]
            );
        }
        
        console.log('Должности добавлены');
        
        // Проверяем, есть ли уже админ в системе
        const adminCheck = await client.query(
            'SELECT id FROM employees WHERE role = $1 LIMIT 1',
            ['администратор']
        );
        
        if (adminCheck.rows.length === 0) {
            // Получаем ID должности администратора
            const adminPositionResult = await client.query(
                'SELECT id FROM positions WHERE name = $1',
                ['Администратор']
            );
            
            if (adminPositionResult.rows.length > 0) {
                const adminPositionId = adminPositionResult.rows[0].id;
                
                // Хешируем пароль для администратора
                const passwordHash = await bcrypt.hash('admin123', 10);
                
                // Создаем учетную запись администратора
                await client.query(
                    'INSERT INTO employees (full_name, position_id, login, password_hash, role) ' +
                    'VALUES ($1, $2, $3, $4, $5)',
                    ['Администратор Системы', adminPositionId, 'admin', passwordHash, 'администратор']
                );
                
                console.log('Учетная запись администратора создана');
            }
        }
        
        // Проверяем, есть ли уже ветеринары в системе
        const vetsCheck = await client.query(
            'SELECT COUNT(*) FROM employees WHERE role = $1',
            ['сотрудник']
        );
        
        if (parseInt(vetsCheck.rows[0].count) < 2) {
            // Получаем ID должностей ветеринаров
            const vetPositionsResult = await client.query(
                'SELECT id FROM positions WHERE name IN ($1, $2)',
                ['Ветеринар', 'Старший ветеринар']
            );
            
            if (vetPositionsResult.rows.length > 0) {
                const vetPositionId = vetPositionsResult.rows[0].id;
                
                // Хешируем пароль для ветеринаров
                const passwordHash1 = await bcrypt.hash('vet123', 10);
                const passwordHash2 = await bcrypt.hash('vet456', 10);
                
                // Создаем учетные записи ветеринаров
                await client.query(
                    'INSERT INTO employees (full_name, position_id, login, password_hash, role) ' +
                    'VALUES ($1, $2, $3, $4, $5) ON CONFLICT (login) DO NOTHING',
                    ['Иванов Иван Иванович', vetPositionId, 'vet1', passwordHash1, 'сотрудник']
                );
                
                await client.query(
                    'INSERT INTO employees (full_name, position_id, login, password_hash, role) ' +
                    'VALUES ($1, $2, $3, $4, $5) ON CONFLICT (login) DO NOTHING',
                    ['Петрова Анна Сергеевна', vetPositionId, 'vet2', passwordHash2, 'сотрудник']
                );
                
                console.log('Учетные записи ветеринаров созданы');
            }
        }
        
        // Проверяем, есть ли уже клиенты в системе
        const clientsCheck = await client.query('SELECT COUNT(*) FROM clients');
        
        if (parseInt(clientsCheck.rows[0].count) < 2) {
            // Хешируем пароли для клиентов
            const passwordHash1 = await bcrypt.hash('client123', 10);
            const passwordHash2 = await bcrypt.hash('client456', 10);
            
            // Создаем учетные записи клиентов
            await client.query(
                'INSERT INTO clients (full_name, address, phone, email, login, password_hash) ' +
                'VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (login) DO NOTHING',
                [
                    'Сидоров Павел Николаевич',
                    'г. Москва, ул. Тверская, д. 1, кв. 1',
                    '+7(900)123-45-67',
                    'sidorov@example.com',
                    'client1',
                    passwordHash1
                ]
            );
            
            await client.query(
                'INSERT INTO clients (full_name, address, phone, email, login, password_hash) ' +
                'VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (login) DO NOTHING',
                [
                    'Козлова Мария Александровна',
                    'г. Санкт-Петербург, Невский пр., д. 100, кв. 50',
                    '+7(900)987-65-43',
                    'kozlova@example.com',
                    'client2',
                    passwordHash2
                ]
            );
            
            console.log('Учетные записи клиентов созданы');
        }
        
        // Проверяем, есть ли уже животные в системе
        const animalsCheck = await client.query('SELECT COUNT(*) FROM animals');
        
        if (parseInt(animalsCheck.rows[0].count) < 3) {
            // Получаем ID первой породы (лабрадор)
            const breedResult = await client.query(
                'SELECT id FROM breeds WHERE name = $1',
                ['Лабрадор']
            );
            
            // Получаем ID первого ветеринара
            const vetResult = await client.query(
                'SELECT id FROM employees WHERE login = $1',
                ['vet1']
            );
            
            // Получаем ID первого клиента
            const clientResult = await client.query(
                'SELECT id FROM clients WHERE login = $1',
                ['client1']
            );
            
            if (breedResult.rows.length > 0 && vetResult.rows.length > 0 && clientResult.rows.length > 0) {
                const breedId = breedResult.rows[0].id;
                const vetId = vetResult.rows[0].id;
                const clientId = clientResult.rows[0].id;
                
                // Создаем тестовое животное с родословной
                const ancestry = {
                    mother: {
                        name: "Белла",
                        breed: "Лабрадор"
                    },
                    father: {
                        name: "Рекс",
                        breed: "Лабрадор"
                    }
                };
                
                await client.query(
                    'INSERT INTO animals (name, breed_id, age, gender, appearance, ancestry, vet_id, owner_id) ' +
                    'VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
                    [
                        'Макс',
                        breedId,
                        3,
                        'мужской',
                        'Золотистый окрас, дружелюбный характер',
                        JSON.stringify(ancestry),
                        vetId,
                        clientId
                    ]
                );
                
                console.log('Тестовое животное создано');
                
                // Получаем ID созданного животного
                const animalResult = await client.query(
                    'SELECT id FROM animals WHERE name = $1 AND owner_id = $2',
                    ['Макс', clientId]
                );
                
                if (animalResult.rows.length > 0) {
                    const animalId = animalResult.rows[0].id;
                    
                    // Добавляем информацию о выставке
                    await client.query(
                        'INSERT INTO exhibitions (animal_id, name, date, location, award) ' +
                        'VALUES ($1, $2, $3, $4, $5)',
                        [
                            animalId,
                            'Золотой ошейник 2023',
                            '2023-05-15',
                            'Москва, ВВЦ',
                            'Серебряная медаль'
                        ]
                    );
                    
                    console.log('Добавлена информация о выставке');
                }
            }
        }
        
        // Проверяем, есть ли уже заявки в системе
        const requestsCheck = await client.query('SELECT COUNT(*) FROM requests');
        
        if (parseInt(requestsCheck.rows[0].count) < 2) {
            // Получаем ID породы (хаски)
            const breedResult = await client.query(
                'SELECT id FROM breeds WHERE name = $1',
                ['Хаски']
            );
            
            // Получаем ID клиента
            const clientResult = await client.query(
                'SELECT id FROM clients WHERE login = $1',
                ['client2']
            );
            
            if (breedResult.rows.length > 0 && clientResult.rows.length > 0) {
                const breedId = breedResult.rows[0].id;
                const clientId = clientResult.rows[0].id;
                
                // Создаем тестовую заявку
                await client.query(
                    'INSERT INTO requests (client_id, breed_id, gender, notes, status) ' +
                    'VALUES ($1, $2, $3, $4, $5)',
                    [
                        clientId,
                        breedId,
                        'женский',
                        'Хотелось бы получить щенка с голубыми глазами',
                        'в ожидании'
                    ]
                );
                
                console.log('Тестовая заявка создана');
            }
        }
        
        await client.query('COMMIT');
        
        console.log('Миграция 02 успешно выполнена');
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Ошибка при выполнении миграции 02:', error);
        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    runMigration
};