/**
 * Маршруты API для сотрудников (ветеринаров) системы "Питомник для животных"
 */

const express = require('express');
const router = express.Router();
const { Pool } = require('pg');
const auth = require('../../middleware/auth');

// Подключение к базе данных
const pool = require('../../db/pool');

/**
 * @route   GET /api/employee/statistics
 * @desc    Получить статистику для ветеринара
 * @access  Private (только для ветеринара)
 */
router.get('/statistics', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        
        // Получаем количество животных, закрепленных за ветеринаром
        const animalsResult = await pool.query(
            'SELECT COUNT(*) FROM animals WHERE vet_id = $1',
            [employeeId]
        );
        
        // Получаем количество предстоящих осмотров
        const examsResult = await pool.query(
            'SELECT COUNT(*) FROM examinations WHERE vet_id = $1 AND completed = false',
            [employeeId]
        );
        
        // Получаем количество предстоящих выставок
        const exhibitionsResult = await pool.query(
            'SELECT COUNT(*) FROM exhibitions e WHERE e.date >= CURRENT_DATE AND EXISTS (SELECT 1 FROM exhibition_participants ep JOIN animals a ON ep.animal_id = a.id WHERE a.vet_id = $1 AND ep.exhibition_id = e.id)',
            [employeeId]
        );
        
        res.json({
            assignedAnimalsCount: parseInt(animalsResult.rows[0].count),
            upcomingExamsCount: parseInt(examsResult.rows[0].count),
            upcomingExhibitionsCount: parseInt(exhibitionsResult.rows[0].count)
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/animals
 * @desc    Получить список животных, закрепленных за ветеринаром
 * @access  Private (только для ветеринара)
 */
router.get('/animals', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        const { breedId, gender, healthStatus, name } = req.query;
        
        let query = `
            SELECT a.*, b.name as breed_name, 
                c.full_name as owner_name, e.full_name as vet_name
            FROM animals a
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            JOIN employees e ON a.vet_id = e.id
            WHERE a.vet_id = $1
        `;
        
        const params = [employeeId];
        let paramCount = 2;
        
        // Добавляем фильтры, если они указаны
        if (breedId) {
            query += ` AND a.breed_id = $${paramCount++}`;
            params.push(breedId);
        }
        
        if (gender) {
            query += ` AND a.gender = $${paramCount++}`;
            params.push(gender);
        }
        
        if (healthStatus) {
            query += ` AND h.status = $${paramCount++}`;
            params.push(healthStatus);
        }
        
        if (name) {
            query += ` AND a.name ILIKE $${paramCount++}`;
            params.push(`%${name}%`);
        }
        
        query += ' ORDER BY a.name';
        
        const result = await pool.query(query, params);
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/animals/:id
 * @desc    Получить информацию о конкретном животном
 * @access  Private (только для ветеринара)
 */
router.get('/animals/:id', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const animalId = req.params.id;
        const employeeId = req.user.id;
        
        // Проверяем, что животное закреплено за этим ветеринаром
        const animalResult = await pool.query(
            `SELECT a.*, b.name as breed_name, 
            c.full_name as owner_name, e.full_name as vet_name,
            h.status as health_status
            FROM animals a
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            JOIN employees e ON a.vet_id = e.id
            LEFT JOIN (
                SELECT animal_id, status
                FROM health_records
                WHERE (animal_id, date) IN (
                    SELECT animal_id, MAX(date)
                    FROM health_records
                    GROUP BY animal_id
                )
            ) h ON a.id = h.animal_id
            WHERE a.id = $1 AND a.vet_id = $2`,
            [animalId, employeeId]
        );
        
        if (animalResult.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не закреплено за вами' });
        }
        
        res.json(animalResult.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/animals/:id/health-records
 * @desc    Получить записи о здоровье животного
 * @access  Private (только для ветеринара)
 */
router.get('/animals/:id/health-records', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const animalId = req.params.id;
        const employeeId = req.user.id;
        
        // Проверяем, что животное закреплено за этим ветеринаром
        const animalCheck = await pool.query(
            'SELECT id FROM animals WHERE id = $1 AND vet_id = $2',
            [animalId, employeeId]
        );
        
        if (animalCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не закреплено за вами' });
        }
        
        // Получаем все записи о здоровье животного
        const healthRecords = await pool.query(
            `SELECT hr.*, e.full_name as vet_name
            FROM health_records hr
            JOIN employees e ON hr.vet_id = e.id
            WHERE hr.animal_id = $1
            ORDER BY hr.date DESC`,
            [animalId]
        );
        
        res.json(healthRecords.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/animals/:id/health-records
 * @desc    Добавить запись о здоровье животного
 * @access  Private (только для ветеринара)
 */
router.post('/animals/:id/health-records', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const animalId = req.params.id;
        const employeeId = req.user.id;
        const { type, status, description, prescriptions } = req.body;
        
        // Проверяем, что животное закреплено за этим ветеринаром
        const animalCheck = await pool.query(
            'SELECT id FROM animals WHERE id = $1 AND vet_id = $2',
            [animalId, employeeId]
        );
        
        if (animalCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не закреплено за вами' });
        }
        
        // Добавляем запись о здоровье
        const result = await pool.query(
            `INSERT INTO health_records (animal_id, vet_id, type, status, description, prescriptions, date)
            VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
            RETURNING *`,
            [animalId, employeeId, type, status, description, prescriptions]
        );
        
        // Обновляем статус здоровья животного
        await pool.query(
            `UPDATE animals
            SET health_status = $1
            WHERE id = $2`,
            [status, animalId]
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/health-records/recent
 * @desc    Получить последние записи о здоровье животных
 * @access  Private (только для ветеринара)
 */
router.get('/health-records/recent', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        
        // Получаем последние 10 записей о здоровье для животных, закрепленных за ветеринаром
        const result = await pool.query(
            `SELECT hr.*, a.name as animal_name, b.name as breed_name
            FROM health_records hr
            JOIN animals a ON hr.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            WHERE a.vet_id = $1
            ORDER BY hr.date DESC
            LIMIT 10`,
            [employeeId]
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/examinations/upcoming
 * @desc    Получить предстоящие осмотры
 * @access  Private (только для ветеринара)
 */
router.get('/examinations/upcoming', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        
        // Получаем предстоящие осмотры для этого ветеринара
        const result = await pool.query(
            `SELECT e.*, a.name as animal_name, a.age as animal_age, a.gender as animal_gender,
            b.name as breed_name, c.full_name as owner_name
            FROM examinations e
            JOIN animals a ON e.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            WHERE e.vet_id = $1 AND e.completed = false
            ORDER BY e.scheduled_date ASC`,
            [employeeId]
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/examinations/completed
 * @desc    Получить завершенные осмотры
 * @access  Private (только для ветеринара)
 */
router.get('/examinations/completed', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        
        // Получаем завершенные осмотры для этого ветеринара
        const result = await pool.query(
            `SELECT e.*, a.name as animal_name, a.age as animal_age, a.gender as animal_gender,
            b.name as breed_name, c.full_name as owner_name
            FROM examinations e
            JOIN animals a ON e.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            WHERE e.vet_id = $1 AND e.completed = true
            ORDER BY e.completed_date DESC`,
            [employeeId]
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/examinations
 * @desc    Запланировать новый осмотр
 * @access  Private (только для ветеринара)
 */
router.post('/examinations', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const employeeId = req.user.id;
        const { animalId, scheduledDate, notes } = req.body;
        
        // Проверяем, что животное закреплено за этим ветеринаром
        const animalCheck = await pool.query(
            'SELECT id FROM animals WHERE id = $1 AND vet_id = $2',
            [animalId, employeeId]
        );
        
        if (animalCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не закреплено за вами' });
        }
        
        // Добавляем осмотр
        const result = await pool.query(
            `INSERT INTO examinations (animal_id, vet_id, scheduled_date, notes, completed)
            VALUES ($1, $2, $3, $4, false)
            RETURNING *`,
            [animalId, employeeId, scheduledDate, notes]
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/examinations/:id
 * @desc    Получить информацию об осмотре
 * @access  Private (только для ветеринара)
 */
router.get('/examinations/:id', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const examinationId = req.params.id;
        const employeeId = req.user.id;
        
        // Получаем информацию об осмотре
        const result = await pool.query(
            `SELECT e.*, a.name as animal_name, a.age as animal_age, a.gender as animal_gender,
            b.name as breed_name, c.full_name as owner_name
            FROM examinations e
            JOIN animals a ON e.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            WHERE e.id = $1 AND e.vet_id = $2`,
            [examinationId, employeeId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Осмотр не найден или не назначен вам' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/examinations/:id/complete
 * @desc    Завершить осмотр
 * @access  Private (только для ветеринара)
 */
router.post('/examinations/:id/complete', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }

        const examinationId = req.params.id;
        const employeeId = req.user.id;
        const { status, description, prescriptions } = req.body;
        
        // Проверяем, что осмотр назначен этому ветеринару и не завершен
        const examCheck = await pool.query(
            'SELECT e.*, a.id as animal_id FROM examinations e JOIN animals a ON e.animal_id = a.id WHERE e.id = $1 AND e.vet_id = $2 AND e.completed = false',
            [examinationId, employeeId]
        );
        
        if (examCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Осмотр не найден, уже завершен или не назначен вам' });
        }
        
        const animalId = examCheck.rows[0].animal_id;
        
        // Начинаем транзакцию
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Завершаем осмотр
            await client.query(
                `UPDATE examinations
                SET completed = true, completed_date = CURRENT_TIMESTAMP, status = $1, description = $2, prescriptions = $3
                WHERE id = $4`,
                [status, description, prescriptions, examinationId]
            );
            
            // Добавляем запись о здоровье
            await client.query(
                `INSERT INTO health_records (animal_id, vet_id, type, status, description, prescriptions, date)
                VALUES ($1, $2, 'Осмотр', $3, $4, $5, CURRENT_TIMESTAMP)`,
                [animalId, employeeId, status, description, prescriptions]
            );
            
            // Обновляем статус здоровья животного
            await client.query(
                `UPDATE animals
                SET health_status = $1
                WHERE id = $2`,
                [status, animalId]
            );
            
            await client.query('COMMIT');
            
            res.json({ message: 'Осмотр успешно завершен' });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/exhibitions
 * @desc    Получить список всех выставок
 * @access  Private (только для ветеринара)
 */
router.get('/exhibitions', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const result = await pool.query(
            `SELECT e.*, 
            (SELECT COUNT(*) FROM exhibition_participants ep WHERE ep.exhibition_id = e.id) as participants_count
            FROM exhibitions e
            ORDER BY e.date DESC`
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/exhibitions/upcoming
 * @desc    Получить список предстоящих выставок
 * @access  Private (только для ветеринара)
 */
router.get('/exhibitions/upcoming', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const result = await pool.query(
            `SELECT e.*, 
            (SELECT COUNT(*) FROM exhibition_participants ep WHERE ep.exhibition_id = e.id) as participants_count
            FROM exhibitions e
            WHERE e.date >= CURRENT_DATE
            ORDER BY e.date ASC`
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/exhibitions/past
 * @desc    Получить список прошедших выставок
 * @access  Private (только для ветеринара)
 */
router.get('/exhibitions/past', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const result = await pool.query(
            `SELECT e.*, 
            (SELECT COUNT(*) FROM exhibition_participants ep WHERE ep.exhibition_id = e.id) as participants_count
            FROM exhibitions e
            WHERE e.date < CURRENT_DATE
            ORDER BY e.date DESC`
        );
        
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/exhibitions
 * @desc    Создать новую выставку
 * @access  Private (только для ветеринара)
 */
router.post('/exhibitions', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const { name, date, location, description } = req.body;
        
        // Добавляем выставку
        const result = await pool.query(
            `INSERT INTO exhibitions (name, date, location, description)
            VALUES ($1, $2, $3, $4)
            RETURNING *`,
            [name, date, location, description]
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/exhibitions/:id
 * @desc    Получить информацию о конкретной выставке
 * @access  Private (только для ветеринара)
 */
router.get('/exhibitions/:id', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const exhibitionId = req.params.id;
        
        // Получаем информацию о выставке
        const exhibitionResult = await pool.query(
            'SELECT * FROM exhibitions WHERE id = $1',
            [exhibitionId]
        );
        
        if (exhibitionResult.rows.length === 0) {
            return res.status(404).json({ message: 'Выставка не найдена' });
        }
        
        const exhibition = exhibitionResult.rows[0];
        
        // Получаем участников выставки
        const participantsResult = await pool.query(
            `SELECT ep.*, a.name as animal_name, b.name as breed_name, 
            c.full_name as owner_name
            FROM exhibition_participants ep
            JOIN animals a ON ep.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            WHERE ep.exhibition_id = $1
            ORDER BY ep.id`,
            [exhibitionId]
        );
        
        exhibition.participants = participantsResult.rows;
        
        res.json(exhibition);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/exhibitions/participants
 * @desc    Зарегистрировать участника выставки
 * @access  Private (только для ветеринара)
 */
router.post('/exhibitions/participants', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const { exhibitionId, animalId, notes } = req.body;
        const employeeId = req.user.id;
        
        // Проверяем, что животное закреплено за этим ветеринаром
        const animalCheck = await pool.query(
            'SELECT id FROM animals WHERE id = $1 AND vet_id = $2',
            [animalId, employeeId]
        );
        
        if (animalCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Животное не найдено или не закреплено за вами' });
        }
        
        // Проверяем, что животное еще не зарегистрировано на эту выставку
        const participantCheck = await pool.query(
            'SELECT id FROM exhibition_participants WHERE exhibition_id = $1 AND animal_id = $2',
            [exhibitionId, animalId]
        );
        
        if (participantCheck.rows.length > 0) {
            return res.status(400).json({ message: 'Животное уже зарегистрировано на эту выставку' });
        }
        
        // Регистрируем участника
        const result = await pool.query(
            `INSERT INTO exhibition_participants (exhibition_id, animal_id, notes)
            VALUES ($1, $2, $3)
            RETURNING *`,
            [exhibitionId, animalId, notes]
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/employee/exhibitions/participants/:id
 * @desc    Получить информацию о конкретном участнике выставки
 * @access  Private (только для ветеринара)
 */
router.get('/exhibitions/participants/:id', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const participantId = req.params.id;
        
        // Получаем информацию об участнике
        const result = await pool.query(
            `SELECT ep.*, a.name as animal_name, b.name as breed_name, c.full_name as owner_name, e.id as exhibition_id, e.name as exhibition_name
            FROM exhibition_participants ep
            JOIN animals a ON ep.animal_id = a.id
            JOIN breeds b ON a.breed_id = b.id
            LEFT JOIN clients c ON a.owner_id = c.id
            JOIN exhibitions e ON ep.exhibition_id = e.id
            WHERE ep.id = $1`,
            [participantId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Участник не найден' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/exhibitions/participants/:id/results
 * @desc    Добавить результаты участия в выставке
 * @access  Private (только для ветеринара)
 */
router.post('/exhibitions/participants/:id/results', auth, async (req, res) => {
    try {
        // Проверяем, что пользователь - сотрудник
        if (req.user.role !== 'сотрудник') {
            return res.status(403).json({ message: 'Доступ запрещен' });
        }
        
        const participantId = req.params.id;
        const { place, award, comments } = req.body;
        
        // Обновляем информацию об участнике
        const result = await pool.query(
            `UPDATE exhibition_participants
            SET place = $1, award = $2, comments = $3
            WHERE id = $4
            RETURNING *`,
            [place, award, comments, participantId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Участник не найден' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/employee/animals
 * @desc    Добавить новое животное
 * @access  Private (только для ветеринара)
 */
router.post('/animals', auth, async (req, res) => {
    try {
        const { name, breedId, gender, age, appearance, ownerId, healthStatus, ancestry } = req.body;
        const vetId = req.user.id;
        
        // Проверяем обязательные поля
        if (!name || !breedId || !gender || !age || !healthStatus) {
            return res.status(400).json({ message: 'Пожалуйста, заполните все обязательные поля' });
        }
        
        // Подготавливаем запрос на добавление животного
        let query;
        let params;
        
        if (ownerId) {
            // Если владелец указан
            query = `INSERT INTO animals (name, breed_id, gender, age, appearance, health_status, owner_id, vet_id, ancestry, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    RETURNING *`;
            params = [name, breedId, gender, age, appearance, healthStatus, ownerId, vetId, ancestry];
        } else {
            // Если владелец не указан
            query = `INSERT INTO animals (name, breed_id, gender, age, appearance, health_status, vet_id, ancestry, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    RETURNING *`;
            params = [name, breedId, gender, age, appearance, healthStatus, vetId, ancestry];
        }
        
        // Добавляем животное
        const result = await pool.query(query, params);
        
        // Возвращаем созданное животное
        const animal = result.rows[0];
        
        // Добавляем запись о здоровье
        if (healthStatus) {
            await pool.query(
                `INSERT INTO health_records (animal_id, vet_id, type, status, description, date)
                VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)`,
                [animal.id, vetId, 'Первичный осмотр', healthStatus, 'Первичный осмотр при регистрации животного']
            );
        }
        
        res.status(201).json(animal);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

module.exports = router;