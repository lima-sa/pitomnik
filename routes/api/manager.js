/**
 * Маршруты API для менеджеров информационной системы "Питомник для животных"
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../../db/pool');

// Middleware для проверки JWT токена и роли менеджера
const authenticateManager = async (req, res, next) => {
    try {
        // Получаем токен из заголовка Authorization
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Необходимо авторизоваться' });
        }
        
        const token = authHeader.split(' ')[1];
        
        // Верифицируем токен
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        if (decoded.role !== 'менеджер') {
            return res.status(403).json({ message: 'Доступ запрещен: требуется роль менеджера' });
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
router.use(authenticateManager);

// Маршрут для получения профиля менеджера
router.get('/profile', async (req, res) => {
    try {
        const managerId = req.user.id;
        
        const result = await pool.query(
            'SELECT e.id, e.full_name, e.login, p.name AS position_name FROM employees e ' +
            'JOIN positions p ON e.position_id = p.id ' +
            'WHERE e.id = $1 AND e.role = $2',
            [managerId, 'менеджер']
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Менеджер не найден' });
        }
        
        const manager = result.rows[0];
        
        return res.json({
            id: manager.id,
            fullName: manager.full_name,
            login: manager.login,
            positionName: manager.position_name
        });
    } catch (error) {
        console.error('Ошибка получения профиля:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Маршрут для получения статистики по услугам
router.get('/statistics', async (req, res) => {
    try {
        // Получаем общее количество услуг
        const servicesResult = await pool.query('SELECT COUNT(*) FROM services');
        
        // Получаем количество активных услуг
        const activeServicesResult = await pool.query('SELECT COUNT(*) FROM services WHERE is_active = true');
        
        return res.json({
            totalServices: parseInt(servicesResult.rows[0].count),
            activeServices: parseInt(activeServicesResult.rows[0].count)
        });
    } catch (error) {
        console.error('Ошибка получения статистики:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   GET /api/manager/services/:id
 * @desc    Получить информацию об услуге по ID
 * @access  Private (только для менеджера)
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
 * @route   POST /api/manager/services
 * @desc    Создать новую услугу
 * @access  Private (только для менеджера)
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
 * @route   PUT /api/manager/services/:id
 * @desc    Обновить информацию об услуге
 * @access  Private (только для менеджера)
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
 * @route   DELETE /api/manager/services/:id
 * @desc    Удалить услугу
 * @access  Private (только для менеджера)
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