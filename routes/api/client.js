/**
 * Маршруты API для клиентов информационной системы "Питомник для животных"
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const pool = require('../../db/pool');

// Middleware для проверки JWT токена и роли клиента
const authenticateClient = async (req, res, next) => {
    try {
        // Получаем токен из заголовка Authorization
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Необходимо авторизоваться' });
        }
        
        const token = authHeader.split(' ')[1];
        
        // Верифицируем токен
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        if (decoded.role !== 'клиент') {
            return res.status(403).json({ message: 'Доступ запрещен: требуется роль клиента' });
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
router.use(authenticateClient);

// Маршрут для получения профиля клиента
router.get('/profile', async (req, res) => {
    try {
        const clientId = req.user.id;
        
        const result = await pool.query(
            'SELECT id, full_name, login, email, address, phone FROM clients WHERE id = $1',
            [clientId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Клиент не найден' });
        }
        
        const client = result.rows[0];
        
        return res.json({
            id: client.id,
            fullName: client.full_name,
            login: client.login,
            email: client.email,
            address: client.address,
            phone: client.phone
        });
    } catch (error) {
        console.error('Ошибка получения профиля:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для обновления профиля клиента
router.put('/profile', async (req, res) => {
    try {
        const clientId = req.user.id;
        const { fullName, email, address, phone, password } = req.body;
        
        // Проверяем обязательные поля
        if (!fullName || !address) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
        }
        
        // Начинаем транзакцию
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            let query = 'UPDATE clients SET full_name = $1, email = $2, address = $3, phone = $4';
            let params = [fullName, email, address, phone];
            
            // Если указан новый пароль, хешируем его и обновляем
            if (password) {
                const passwordHash = await bcrypt.hash(password, 10);
                query += ', password_hash = $5';
                params.push(passwordHash);
            }
            
            query += ' WHERE id = $' + (params.length + 1);
            params.push(clientId);
            
            await client.query(query, params);
            
            await client.query('COMMIT');
            
            return res.json({ message: 'Профиль успешно обновлен' });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения заявок клиента
router.get('/requests', async (req, res) => {
    try {
        const clientId = req.user.id;
        
        const result = await pool.query(
            'SELECT r.id, r.client_id, r.breed_id, b.name AS breed_name, r.gender, r.notes, ' +
            'r.status, r.created_at, r.updated_at ' +
            'FROM requests r ' +
            'JOIN breeds b ON r.breed_id = b.id ' +
            'WHERE r.client_id = $1 ' +
            'ORDER BY r.created_at DESC',
            [clientId]
        );
        
        return res.json(result.rows.map(request => ({
            id: request.id,
            clientId: request.client_id,
            breedId: request.breed_id,
            breedName: request.breed_name,
            gender: request.gender,
            notes: request.notes,
            status: request.status,
            createdAt: request.created_at,
            updatedAt: request.updated_at
        })));
    } catch (error) {
        console.error('Ошибка получения заявок:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для создания новой заявки
router.post('/requests', async (req, res) => {
    try {
        const clientId = req.user.id;
        const { breedId, gender, notes } = req.body;
        
        // Проверяем обязательные поля
        if (!breedId || !gender) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
        }
        
        // Проверяем существование породы
        const breedResult = await pool.query('SELECT id FROM breeds WHERE id = $1', [breedId]);
        
        if (breedResult.rows.length === 0) {
            return res.status(400).json({ message: 'Указанная порода не найдена' });
        }
        
        // Создаем новую заявку
        const result = await pool.query(
            'INSERT INTO requests (client_id, breed_id, gender, notes, status) ' +
            'VALUES ($1, $2, $3, $4, $5) RETURNING id',
            [clientId, breedId, gender, notes, 'в ожидании']
        );
        
        // Логируем активность создания заявки
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [clientId, 'client', 'Создана новая заявка на животное']
        );
        
        return res.status(201).json({
            message: 'Заявка успешно создана',
            requestId: result.rows[0].id
        });
    } catch (error) {
        console.error('Ошибка создания заявки:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для удаления (отмены) заявки
router.delete('/requests/:id', async (req, res) => {
    try {
        const clientId = req.user.id;
        const requestId = req.params.id;
        
        // Проверяем существование заявки и её принадлежность клиенту
        const requestResult = await pool.query(
            'SELECT id, status FROM requests WHERE id = $1 AND client_id = $2',
            [requestId, clientId]
        );
        
        if (requestResult.rows.length === 0) {
            return res.status(404).json({ message: 'Заявка не найдена или не принадлежит вам' });
        }
        
        // Проверяем, что заявка находится в статусе "в ожидании"
        if (requestResult.rows[0].status !== 'в ожидании') {
            return res.status(400).json({ message: 'Можно отменить только заявки в статусе "в ожидании"' });
        }
        
        // Удаляем заявку
        await pool.query('DELETE FROM requests WHERE id = $1', [requestId]);
        
        // Логируем активность отмены заявки
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [clientId, 'client', `Отменена заявка №${requestId}`]
        );
        
        return res.json({ message: 'Заявка успешно отменена' });
    } catch (error) {
        console.error('Ошибка удаления заявки:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения животных клиента
router.get('/animals', async (req, res) => {
    try {
        const clientId = req.user.id;
        
        const result = await pool.query(
            'SELECT a.id, a.name, a.age, a.gender, a.appearance, a.ancestry, ' +
            'b.name AS breed_name, ' +
            'e.id AS vet_id, e.full_name AS vet_name ' +
            'FROM animals a ' +
            'JOIN breeds b ON a.breed_id = b.id ' +
            'JOIN employees e ON a.vet_id = e.id ' +
            'WHERE a.owner_id = $1',
            [clientId]
        );
        
        return res.json(result.rows.map(animal => ({
            id: animal.id,
            name: animal.name,
            breedName: animal.breed_name,
            age: animal.age,
            gender: animal.gender,
            appearance: animal.appearance,
            ancestry: animal.ancestry,
            vetId: animal.vet_id,
            vetName: animal.vet_name
        })));
    } catch (error) {
        console.error('Ошибка получения животных:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения информации о конкретном животном
router.get('/animals/:id', async (req, res) => {
    try {
        const clientId = req.user.id;
        const animalId = req.params.id;
        
        // Проверяем существование животного и его принадлежность клиенту
        const animalResult = await pool.query(
            'SELECT a.id, a.name, a.age, a.gender, a.appearance, a.ancestry, ' +
            'b.id AS breed_id, b.name AS breed_name, ' +
            'e.id AS vet_id, e.full_name AS vet_name ' +
            'FROM animals a ' +
            'JOIN breeds b ON a.breed_id = b.id ' +
            'JOIN employees e ON a.vet_id = e.id ' +
            'WHERE a.id = $1 AND a.owner_id = $2',
            [animalId, clientId]
        );
        
        if (animalResult.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не принадлежит вам' });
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

// Маршрут для получения активностей клиента
router.get('/activities', async (req, res) => {
    try {
        const clientId = req.user.id;
        
        const result = await pool.query(
            'SELECT id, description, created_at FROM activities ' +
            'WHERE user_id = $1 AND user_type = $2 ' +
            'ORDER BY created_at DESC LIMIT 20',
            [clientId, 'client']
        );
        
        return res.json(result.rows.map(activity => ({
            id: activity.id,
            description: activity.description,
            date: activity.created_at
        })));
    } catch (error) {
        console.error('Ошибка получения активностей:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;