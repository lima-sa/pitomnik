/**
 * Маршруты API для администратора информационной системы "Питомник для животных"
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const pool = require('../../db/pool');

// Middleware для проверки JWT токена и роли администратора
const authenticateAdmin = async (req, res, next) => {
    try {
        // Получаем токен из заголовка Authorization
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Необходимо авторизоваться' });
        }
        
        const token = authHeader.split(' ')[1];
        
        // Верифицируем токен
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        if (decoded.role !== 'администратор') {
            return res.status(403).json({ message: 'Доступ запрещен: требуется роль администратора' });
        }
        
        // Добавляем информацию о пользователе в объект запроса
        req.user = decoded;
        next();
    } catch (error) {
        console.error('Ошибка аутентификации:', error);
        return res.status(401).json({ message: 'Неверный или просроченный токен' });
    }
};

// Применяем middleware для всех маршрутов
router.use(authenticateAdmin);

// Маршрут для получения профиля администратора
router.get('/profile', async (req, res) => {
    try {
        const adminId = req.user.id;
        
        const result = await pool.query(
            'SELECT e.id, e.full_name, e.login, p.name AS position_name FROM employees e ' +
            'JOIN positions p ON e.position_id = p.id ' +
            'WHERE e.id = $1 AND e.role = $2',
            [adminId, 'администратор']
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Администратор не найден' });
        }
        
        const admin = result.rows[0];
        
        return res.json({
            id: admin.id,
            fullName: admin.full_name,
            login: admin.login,
            positionName: admin.position_name
        });
    } catch (error) {
        console.error('Ошибка получения профиля:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения статистических данных
router.get('/statistics', async (req, res) => {
    try {
        // Получаем количество сотрудников
        const employeesResult = await pool.query('SELECT COUNT(*) FROM employees');
        
        // Получаем количество клиентов
        const clientsResult = await pool.query('SELECT COUNT(*) FROM clients');
        
        // Получаем количество животных
        const animalsResult = await pool.query('SELECT COUNT(*) FROM animals');
        
        // Получаем количество заявок в статусе "в ожидании"
        const pendingRequestsResult = await pool.query('SELECT COUNT(*) FROM requests WHERE status = $1', ['в ожидании']);
        
        // Получаем статистику по породам
        const breedStatsResult = await pool.query(
            'SELECT b.id, b.name, ' +
            '(SELECT COUNT(*) FROM animals WHERE breed_id = b.id) AS animals_count, ' +
            '(SELECT COUNT(*) FROM requests WHERE breed_id = b.id) AS requests_count ' +
            'FROM breeds b ' +
            'ORDER BY b.name'
        );
        
        return res.json({
            employeesCount: parseInt(employeesResult.rows[0].count),
            clientsCount: parseInt(clientsResult.rows[0].count),
            animalsCount: parseInt(animalsResult.rows[0].count),
            pendingRequestsCount: parseInt(pendingRequestsResult.rows[0].count),
            breedStats: breedStatsResult.rows.map(breed => ({
                id: breed.id,
                name: breed.name,
                animalsCount: parseInt(breed.animals_count),
                requestsCount: parseInt(breed.requests_count)
            }))
        });
    } catch (error) {
        console.error('Ошибка получения статистики:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения списка сотрудников
router.get('/employees', async (req, res) => {
    try {
        const { query, positionId } = req.query;
        
        let sql = 'SELECT e.id, e.full_name, e.login, e.bonus, e.role, e.status, e.termination_date, ' +
                 'p.id AS position_id, p.name AS position_name, p.base_salary ' +
                 'FROM employees e ' +
                 'JOIN positions p ON e.position_id = p.id ';
        
        const params = [];
        const conditions = [];
        
        // Добавляем условие поиска по ФИО
        if (query) {
            conditions.push('e.full_name ILIKE $' + (params.length + 1));
            params.push(`%${query}%`);
        }
        
        // Добавляем условие фильтрации по должности
        if (positionId) {
            conditions.push('e.position_id = $' + (params.length + 1));
            params.push(positionId);
        }
        
        // Добавляем условия в запрос, если они есть
        if (conditions.length > 0) {
            sql += 'WHERE ' + conditions.join(' AND ');
        }
        
        // Добавляем сортировку по ФИО
        sql += ' ORDER BY e.full_name';
        
        const result = await pool.query(sql, params);
        
        return res.json(result.rows.map(employee => ({
            id: employee.id,
            fullName: employee.full_name,
            login: employee.login,
            positionId: employee.position_id,
            positionName: employee.position_name,
            baseSalary: parseInt(employee.base_salary),
            bonus: parseInt(employee.bonus || 0),
            totalSalary: parseInt(employee.base_salary) + parseInt(employee.bonus || 0),
            role: employee.role,
            status: employee.status,
            terminationDate: employee.termination_date
        })));
    } catch (error) {
        console.error('Ошибка получения списка сотрудников:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения информации об одном сотруднике
router.get('/employees/:id', async (req, res) => {
    try {
        const employeeId = req.params.id;
        
        const result = await pool.query(
            'SELECT e.id, e.full_name, e.login, e.bonus, e.role, e.status, e.termination_date, ' +
            'p.id AS position_id, p.name AS position_name, p.base_salary ' +
            'FROM employees e ' +
            'JOIN positions p ON e.position_id = p.id ' +
            'WHERE e.id = $1',
            [employeeId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Сотрудник не найден' });
        }
        
        const employee = result.rows[0];
        
        return res.json({
            id: employee.id,
            fullName: employee.full_name,
            login: employee.login,
            positionId: employee.position_id,
            positionName: employee.position_name,
            baseSalary: parseInt(employee.base_salary),
            bonus: parseInt(employee.bonus || 0),
            totalSalary: parseInt(employee.base_salary) + parseInt(employee.bonus || 0),
            role: employee.role,
            status: employee.status,
            terminationDate: employee.termination_date
        });
    } catch (error) {
        console.error('Ошибка получения данных сотрудника:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для создания нового сотрудника
router.post('/employees', async (req, res) => {
    try {
        const { fullName, positionId, bonus, login, password, role } = req.body;
        
        // Проверяем обязательные поля
        if (!fullName || !positionId || !login || !password || !role) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
        }
        
        // Проверяем, что указанная должность существует
        const positionResult = await pool.query('SELECT id FROM positions WHERE id = $1', [positionId]);
        
        if (positionResult.rows.length === 0) {
            return res.status(400).json({ message: 'Указанная должность не существует' });
        }
        
        // Проверяем уникальность логина
        const existingUserResult = await pool.query(
            'SELECT id FROM employees WHERE login = $1 ' +
            'UNION ' +
            'SELECT id FROM clients WHERE login = $1',
            [login]
        );
        
        if (existingUserResult.rows.length > 0) {
            return res.status(400).json({ message: 'Пользователь с таким логином уже существует' });
        }
        
        // Хешируем пароль
        const passwordHash = await bcrypt.hash(password, 10);
        
        // Создаем нового сотрудника
        const result = await pool.query(
            'INSERT INTO employees (full_name, position_id, bonus, login, password_hash, role) ' +
            'VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
            [fullName, positionId, bonus || 0, login, passwordHash, role]
        );
        
        // Логируем активность
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [req.user.id, 'employee', `Создан новый сотрудник: ${fullName}`]
        );
        
        return res.status(201).json({
            message: 'Сотрудник успешно создан',
            employeeId: result.rows[0].id
        });
    } catch (error) {
        console.error('Ошибка создания сотрудника:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для обновления данных сотрудника
router.put('/employees/:id', async (req, res) => {
    try {
        const employeeId = req.params.id;
        const { fullName, positionId, bonus, role, password, status, terminationDate } = req.body;
        
        // Проверяем обязательные поля
        if (!fullName || !positionId || !role) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
        }
        
        // Проверяем, что сотрудник существует
        const employeeResult = await pool.query('SELECT id FROM employees WHERE id = $1', [employeeId]);
        
        if (employeeResult.rows.length === 0) {
            return res.status(404).json({ message: 'Сотрудник не найден' });
        }
        
        // Проверяем, что указанная должность существует
        const positionResult = await pool.query('SELECT id FROM positions WHERE id = $1', [positionId]);
        
        if (positionResult.rows.length === 0) {
            return res.status(400).json({ message: 'Указанная должность не существует' });
        }
        
        // Начинаем транзакцию
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            let query = 'UPDATE employees SET full_name = $1, position_id = $2, bonus = $3, role = $4';
            let params = [fullName, positionId, bonus || 0, role];
            let paramIndex = 5;
            
            // Если указан новый пароль, хешируем его и обновляем
            if (password) {
                const passwordHash = await bcrypt.hash(password, 10);
                query += `, password_hash = $${paramIndex}`;
                params.push(passwordHash);
                paramIndex++;
            }
            
            // Если указан статус сотрудника
            if (status) {
                query += `, status = $${paramIndex}`;
                params.push(status);
                paramIndex++;
            }
            
            // Если указана дата увольнения
            if (terminationDate) {
                query += `, termination_date = $${paramIndex}`;
                params.push(terminationDate);
                paramIndex++;
            } else if (status === 'уволен' && !terminationDate) {
                // Если сотрудник уволен, но дата не указана, устанавливаем текущую дату
                query += `, termination_date = $${paramIndex}`;
                params.push(new Date());
                paramIndex++;
            } else if (status !== 'уволен') {
                // Если сотрудник не уволен, убираем дату увольнения
                query += `, termination_date = NULL`;
            }
            
            query += ` WHERE id = $${paramIndex}`;
            params.push(employeeId);
            
            await client.query(query, params);
            
            // Логируем активность
            let activityDescription = `Обновлены данные сотрудника #${employeeId}: ${fullName}`;
            if (status === 'уволен') {
                activityDescription += ' (сотрудник уволен)';
            } else if (status) {
                activityDescription += ` (статус изменен на "${status}")`;
            }
            
            await client.query(
                'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
                [req.user.id, 'employee', activityDescription]
            );
            
            await client.query('COMMIT');
            
            return res.json({ message: 'Данные сотрудника успешно обновлены' });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Ошибка обновления данных сотрудника:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения списка клиентов
router.get('/clients', async (req, res) => {
    try {
        const { query } = req.query;
        
        let sql = 'SELECT c.id, c.full_name, c.login, c.email, c.address, c.phone, ' +
                 '(SELECT COUNT(*) FROM animals WHERE owner_id = c.id) AS animals_count, ' +
                 '(SELECT COUNT(*) FROM requests WHERE client_id = c.id) AS requests_count ' +
                 'FROM clients c ';
        
        const params = [];
        
        // Добавляем условие поиска по ФИО
        if (query) {
            sql += 'WHERE c.full_name ILIKE $1 ';
            params.push(`%${query}%`);
        }
        
        // Добавляем сортировку по ФИО
        sql += 'ORDER BY c.full_name';
        
        const result = await pool.query(sql, params);
        
        return res.json(result.rows.map(client => ({
            id: client.id,
            fullName: client.full_name,
            login: client.login,
            email: client.email,
            address: client.address,
            phone: client.phone,
            animalsCount: parseInt(client.animals_count),
            requestsCount: parseInt(client.requests_count)
        })));
    } catch (error) {
        console.error('Ошибка получения списка клиентов:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения списка заявок
router.get('/requests', async (req, res) => {
    try {
        const { clientId, breedId, status, id } = req.query;
        
        let sql = 'SELECT r.id, r.client_id, c.full_name AS client_name, ' +
                 'r.breed_id, b.name AS breed_name, ' +
                 'r.gender, r.notes, r.status, r.created_at, r.updated_at ' +
                 'FROM requests r ' +
                 'JOIN clients c ON r.client_id = c.id ' +
                 'JOIN breeds b ON r.breed_id = b.id ';
        
        const params = [];
        const conditions = [];
        
        // Добавляем условие фильтрации по клиенту
        if (clientId) {
            conditions.push('r.client_id = $' + (params.length + 1));
            params.push(clientId);
        }
        
        // Добавляем условие фильтрации по породе
        if (breedId) {
            conditions.push('r.breed_id = $' + (params.length + 1));
            params.push(breedId);
        }
        
        // Добавляем условие фильтрации по статусу
        if (status) {
            conditions.push('r.status = $' + (params.length + 1));
            params.push(status);
        }
        
        // Добавляем условие фильтрации по ID
        if (id) {
            conditions.push('r.id = $' + (params.length + 1));
            params.push(id);
        }
        
        // Добавляем условия в запрос, если они есть
        if (conditions.length > 0) {
            sql += 'WHERE ' + conditions.join(' AND ');
        }
        
        // Добавляем сортировку по дате создания (сначала новые)
        sql += ' ORDER BY r.created_at DESC';
        
        const result = await pool.query(sql, params);
        
        return res.json(result.rows.map(request => ({
            id: request.id,
            clientId: request.client_id,
            clientName: request.client_name,
            breedId: request.breed_id,
            breedName: request.breed_name,
            gender: request.gender,
            notes: request.notes,
            status: request.status,
            createdAt: request.created_at,
            updatedAt: request.updated_at
        })));
    } catch (error) {
        console.error('Ошибка получения списка заявок:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения последних заявок
router.get('/requests/recent', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT r.id, r.client_id, c.full_name AS client_name, ' +
            'r.breed_id, b.name AS breed_name, ' +
            'r.gender, r.status, r.created_at ' +
            'FROM requests r ' +
            'JOIN clients c ON r.client_id = c.id ' +
            'JOIN breeds b ON r.breed_id = b.id ' +
            'WHERE r.status = $1 ' +
            'ORDER BY r.created_at DESC ' +
            'LIMIT 10',
            ['в ожидании']
        );
        
        return res.json(result.rows.map(request => ({
            id: request.id,
            clientId: request.client_id,
            clientName: request.client_name,
            breedId: request.breed_id,
            breedName: request.breed_name,
            gender: request.gender,
            status: request.status,
            createdAt: request.created_at
        })));
    } catch (error) {
        console.error('Ошибка получения последних заявок:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для обновления статуса заявки
router.put('/requests/:id', async (req, res) => {
    try {
        const requestId = req.params.id;
        const { status } = req.body;
        
        // Проверяем обязательные поля
        if (!status) {
            return res.status(400).json({ message: 'Статус не указан' });
        }
        
        // Начинаем транзакцию для обеспечения атомарности операций
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Проверяем, что заявка существует и получаем информацию о ней
            const requestResult = await client.query(
                'SELECT r.id, r.status, r.client_id, r.breed_id, r.gender, r.notes, ' +
                'c.full_name AS client_name, b.name AS breed_name ' +
                'FROM requests r ' +
                'JOIN clients c ON r.client_id = c.id ' +
                'JOIN breeds b ON r.breed_id = b.id ' +
                'WHERE r.id = $1',
                [requestId]
            );
            
            if (requestResult.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({ message: 'Заявка не найдена' });
            }
            
            const request = requestResult.rows[0];
            
            // Обновляем статус заявки
            await client.query(
                'UPDATE requests SET status = $1, updated_at = NOW() WHERE id = $2',
                [status, requestId]
            );
            
            // Если заявка одобрена (статус "удовлетворена"), создаем животное для клиента
            if (status === 'удовлетворена') {
                // Получаем ID ветеринара (назначаем первого ветеринара в системе)
                const vetResult = await client.query(
                    "SELECT id FROM employees WHERE role = 'сотрудник' LIMIT 1"
                );
                
                if (vetResult.rows.length === 0) {
                    await client.query('ROLLBACK');
                    return res.status(500).json({ message: 'Не найден ветеринар для назначения животному' });
                }
                
                const vetId = vetResult.rows[0].id;
                
                // Генерируем имя для животного, если не указано
                const animalName = `Питомец_${Date.now().toString().slice(-4)}`;
                
                // Возраст по умолчанию - щенок/котенок
                const age = 1;
                
                // Создаем запись о новом животном
                const animalResult = await client.query(
                    `INSERT INTO animals (name, breed_id, age, gender, appearance, vet_id, owner_id, created_at, updated_at, health_status)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), 'здоров')
                    RETURNING id`,
                    [animalName, request.breed_id, age, request.gender, request.notes || null, vetId, request.client_id]
                );
                
                const animalId = animalResult.rows[0].id;
                
                // Добавляем запись о первичном здоровье животного
                await client.query(
                    `INSERT INTO health_records (animal_id, vet_id, type, status, description, date)
                    VALUES ($1, $2, $3, $4, $5, NOW())`,
                    [animalId, vetId, 'Первичный осмотр', 'здоров', 'Первичный осмотр при регистрации животного']
                );
                
                // Добавим запись в активности о создании животного
                await client.query(
                    'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
                    [req.user.id, 'employee', `Автоматически создано животное #${animalId} (${animalName}) для клиента ${request.client_name} в результате одобрения заявки #${requestId}`]
                );
            }
            
            // Логируем активность
            await client.query(
                'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
                [req.user.id, 'employee', `Изменен статус заявки #${requestId} на "${status}". Клиент: ${request.client_name}, порода: ${request.breed_name}`]
            );
            
            await client.query('COMMIT');
            
            return res.json({ 
                message: 'Статус заявки успешно обновлен',
                animalCreated: (status === 'удовлетворена')
            });
            
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Ошибка обновления статуса заявки:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения списка животных
router.get('/animals', async (req, res) => {
    try {
        const { query, breedId, gender, vetId, clientId } = req.query;
        
        let sql = 'SELECT a.id, a.name, a.age, a.gender, a.appearance, ' +
                 'b.id AS breed_id, b.name AS breed_name, ' +
                 'e.id AS vet_id, e.full_name AS vet_name, ' +
                 'c.id AS owner_id, c.full_name AS owner_name ' +
                 'FROM animals a ' +
                 'JOIN breeds b ON a.breed_id = b.id ' +
                 'JOIN employees e ON a.vet_id = e.id ' +
                 'LEFT JOIN clients c ON a.owner_id = c.id ';
        
        const params = [];
        const conditions = [];
        
        // Добавляем условие поиска по кличке или породе
        if (query) {
            conditions.push('(a.name ILIKE $' + (params.length + 1) + ' OR b.name ILIKE $' + (params.length + 1) + ')');
            params.push(`%${query}%`);
        }
        
        // Добавляем условие фильтрации по породе
        if (breedId) {
            conditions.push('a.breed_id = $' + (params.length + 1));
            params.push(breedId);
        }
        
        // Добавляем условие фильтрации по полу
        if (gender) {
            conditions.push('a.gender = $' + (params.length + 1));
            params.push(gender);
        }
        
        // Добавляем условие фильтрации по ветеринару
        if (vetId) {
            conditions.push('a.vet_id = $' + (params.length + 1));
            params.push(vetId);
        }
        
        // Добавляем условие фильтрации по владельцу
        if (clientId) {
            conditions.push('a.owner_id = $' + (params.length + 1));
            params.push(clientId);
        }
        
        // Добавляем условия в запрос, если они есть
        if (conditions.length > 0) {
            sql += 'WHERE ' + conditions.join(' AND ');
        }
        
        // Добавляем сортировку по кличке
        sql += ' ORDER BY a.name';
        
        const result = await pool.query(sql, params);
        
        return res.json(result.rows.map(animal => ({
            id: animal.id,
            name: animal.name,
            breedId: animal.breed_id,
            breedName: animal.breed_name,
            age: animal.age,
            gender: animal.gender,
            appearance: animal.appearance,
            vetId: animal.vet_id,
            vetName: animal.vet_name,
            ownerId: animal.owner_id,
            ownerName: animal.owner_name
        })));
    } catch (error) {
        console.error('Ошибка получения списка животных:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения информации о конкретном животном
router.get('/animals/:id', async (req, res) => {
    try {
        const animalId = req.params.id;
        
        // Получаем информацию о животном
        const animalResult = await pool.query(
            'SELECT a.id, a.name, a.age, a.gender, a.appearance, a.ancestry, ' +
            'b.id AS breed_id, b.name AS breed_name, ' +
            'e.id AS vet_id, e.full_name AS vet_name, ' +
            'c.id AS owner_id, c.full_name AS owner_name ' +
            'FROM animals a ' +
            'JOIN breeds b ON a.breed_id = b.id ' +
            'JOIN employees e ON a.vet_id = e.id ' +
            'LEFT JOIN clients c ON a.owner_id = c.id ' +
            'WHERE a.id = $1',
            [animalId]
        );
        
        if (animalResult.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено' });
        }
        
        const animal = animalResult.rows[0];
        
        // Получаем информацию о выставках
        const exhibitionsResult = await pool.query(
            'SELECT id, name, date, location, award FROM exhibitions WHERE animal_id = $1 ORDER BY date DESC',
            [animalId]
        );
        
        // Формируем ответ
        const response = {
            id: animal.id,
            name: animal.name,
            breedId: animal.breed_id,
            breedName: animal.breed_name,
            age: animal.age,
            gender: animal.gender,
            appearance: animal.appearance,
            ancestry: animal.ancestry,
            vetId: animal.vet_id,
            vetName: animal.vet_name,
            ownerId: animal.owner_id,
            ownerName: animal.owner_name,
            exhibitions: exhibitionsResult.rows.map(exhibition => ({
                id: exhibition.id,
                name: exhibition.name,
                date: exhibition.date,
                location: exhibition.location,
                award: exhibition.award
            }))
        };
        
        return res.json(response);
    } catch (error) {
        console.error('Ошибка получения информации о животном:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для создания нового животного
router.post('/animals', async (req, res) => {
    try {
        const { name, breedId, age, gender, appearance, vetId, ownerId, ancestry } = req.body;
        
        // Проверяем обязательные поля
        if (!name || !breedId || age === undefined || !gender || !vetId) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
        }
        
        // Проверяем существование породы
        const breedResult = await pool.query('SELECT id FROM breeds WHERE id = $1', [breedId]);
        
        if (breedResult.rows.length === 0) {
            return res.status(400).json({ message: 'Указанная порода не найдена' });
        }
        
        // Проверяем существование ветеринара
        const vetResult = await pool.query('SELECT id FROM employees WHERE id = $1', [vetId]);
        
        if (vetResult.rows.length === 0) {
            return res.status(400).json({ message: 'Указанный ветеринар не найден' });
        }
        
        // Если указан владелец, проверяем его существование
        if (ownerId) {
            const ownerResult = await pool.query('SELECT id FROM clients WHERE id = $1', [ownerId]);
            
            if (ownerResult.rows.length === 0) {
                return res.status(400).json({ message: 'Указанный владелец не найден' });
            }
        }
        
        // Начинаем транзакцию
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Создаем новое животное
            const animalResult = await client.query(
                'INSERT INTO animals (name, breed_id, age, gender, appearance, vet_id, owner_id, ancestry) ' +
                'VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
                [name, breedId, age, gender, appearance, vetId, ownerId || null, ancestry ? JSON.stringify(ancestry) : null]
            );
            
            const animalId = animalResult.rows[0].id;
            
            // Логируем активность
            await client.query(
                'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
                [req.user.id, 'employee', `Создано новое животное: ${name} (ID: ${animalId})`]
            );
            
            await client.query('COMMIT');
            
            return res.status(201).json({
                message: 'Животное успешно создано',
                animalId: animalId
            });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Ошибка создания животного:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения списка ветеринаров
router.get('/vets', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT e.id, e.full_name FROM employees e ' +
            'JOIN positions p ON e.position_id = p.id ' +
            'WHERE p.name LIKE $1 ' +
            'ORDER BY e.full_name',
            ['%ветеринар%']
        );
        
        return res.json(result.rows.map(vet => ({
            id: vet.id,
            fullName: vet.full_name
        })));
    } catch (error) {
        console.error('Ошибка получения списка ветеринаров:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения активностей в системе
router.get('/activities', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT a.id, a.user_id, a.user_type, a.description, a.created_at, ' +
            'CASE ' +
            '  WHEN a.user_type = \'employee\' THEN (SELECT e.full_name FROM employees e WHERE e.id = a.user_id) ' +
            '  WHEN a.user_type = \'client\' THEN (SELECT c.full_name FROM clients c WHERE c.id = a.user_id) ' +
            '  ELSE \'Система\' ' +
            'END AS user_name ' +
            'FROM activities a ' +
            'ORDER BY a.created_at DESC ' +
            'LIMIT 20'
        );
        
        return res.json(result.rows.map(activity => ({
            id: activity.id,
            userId: activity.user_id,
            userType: activity.user_type,
            userName: activity.user_name,
            description: activity.description,
            createdAt: activity.created_at
        })));
    } catch (error) {
        console.error('Ошибка получения активностей:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршруты для управления услугами

/**
 * @route   GET /api/admin/services/:id
 * @desc    Получить информацию об услуге по ID
 * @access  Private (только для администратора)
 */
router.get('/services/:id', async (req, res) => {
    try {
        const serviceId = req.params.id;
        
        const result = await pool.query(
            'SELECT id, title, description, price, is_active, created_at, updated_at FROM services WHERE id = $1',
            [serviceId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Услуга не найдена' });
        }
        
        return res.json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка при получении информации об услуге:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   POST /api/admin/services
 * @desc    Создать новую услугу
 * @access  Private (только для администратора)
 */
router.post('/services', async (req, res) => {
    try {
        const { title, description, price, isActive } = req.body;
        
        // Проверяем обязательные поля
        if (!title || !description || !price) {
            return res.status(400).json({ message: 'Необходимо указать название, описание и цену услуги' });
        }
        
        const result = await pool.query(
            'INSERT INTO services (title, description, price, is_active, created_at, updated_at) VALUES ($1, $2, $3, $4, NOW(), NOW()) RETURNING *',
            [title, description, price, isActive !== undefined ? isActive : true]
        );
        
        // Логируем активность
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [req.user.id, 'employee', `Создана новая услуга: "${title}"`]
        );
        
        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка при создании услуги:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   PUT /api/admin/services/:id
 * @desc    Обновить информацию об услуге
 * @access  Private (только для администратора)
 */
router.put('/services/:id', async (req, res) => {
    try {
        const serviceId = req.params.id;
        const { title, description, price, isActive } = req.body;
        
        // Проверяем, что хотя бы одно поле для обновления указано
        if (!title && !description && price === undefined && isActive === undefined) {
            return res.status(400).json({ message: 'Необходимо указать хотя бы одно поле для обновления' });
        }
        
        // Проверяем существование услуги
        const checkResult = await pool.query('SELECT title FROM services WHERE id = $1', [serviceId]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({ message: 'Услуга не найдена' });
        }
        
        const oldTitle = checkResult.rows[0].title;
        
        // Формируем запрос на обновление
        let updateQuery = 'UPDATE services SET updated_at = NOW()';
        const queryParams = [];
        let paramIndex = 1;
        
        if (title) {
            updateQuery += `, title = $${paramIndex}`;
            queryParams.push(title);
            paramIndex++;
        }
        
        if (description) {
            updateQuery += `, description = $${paramIndex}`;
            queryParams.push(description);
            paramIndex++;
        }
        
        if (price !== undefined) {
            updateQuery += `, price = $${paramIndex}`;
            queryParams.push(price);
            paramIndex++;
        }
        
        if (isActive !== undefined) {
            updateQuery += `, is_active = $${paramIndex}`;
            queryParams.push(isActive);
            paramIndex++;
        }
        
        updateQuery += ` WHERE id = $${paramIndex} RETURNING *`;
        queryParams.push(serviceId);
        
        const result = await pool.query(updateQuery, queryParams);
        
        // Логируем активность
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [req.user.id, 'employee', `Обновлена услуга: "${oldTitle}"`]
        );
        
        return res.json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка при обновлении услуги:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   DELETE /api/admin/services/:id
 * @desc    Удалить услугу
 * @access  Private (только для администратора)
 */
router.delete('/services/:id', async (req, res) => {
    try {
        const serviceId = req.params.id;
        
        // Получаем информацию об услуге для лога
        const serviceResult = await pool.query('SELECT title FROM services WHERE id = $1', [serviceId]);
        
        if (serviceResult.rows.length === 0) {
            return res.status(404).json({ message: 'Услуга не найдена' });
        }
        
        const serviceTitle = serviceResult.rows[0].title;
        
        // Удаляем услугу
        await pool.query('DELETE FROM services WHERE id = $1', [serviceId]);
        
        // Логируем активность
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [req.user.id, 'employee', `Удалена услуга: "${serviceTitle}"`]
        );
        
        return res.json({ message: 'Услуга успешно удалена' });
    } catch (error) {
        console.error('Ошибка при удалении услуги:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;