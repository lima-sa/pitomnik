/**
 * Общие маршруты API для информационной системы "Питомник для животных"
 */
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const pool = require('../../db/pool');

/**
 * @route   POST /api/auth/login
 * @desc    Авторизация пользователя
 * @access  Public
 */
router.post('/auth/login', async (req, res) => {
    try {
        const { login, password } = req.body;
        
        if (!login || !password) {
            return res.status(400).json({ message: 'Логин и пароль обязательны' });
        }
        
        // Сначала ищем в таблице сотрудников
        let userResult = await pool.query(
            'SELECT e.id, e.full_name, e.login, e.password_hash, e.role, p.name AS position_name ' +
            'FROM employees e ' +
            'JOIN positions p ON e.position_id = p.id ' +
            'WHERE e.login = $1',
            [login]
        );
        
        let user = null;
        let userType = '';
        
        if (userResult.rows.length > 0) {
            user = userResult.rows[0];
            userType = 'employee';
        } else {
            // Если не нашли в сотрудниках, ищем в таблице клиентов
            userResult = await pool.query(
                'SELECT id, full_name, login, password_hash FROM clients WHERE login = $1',
                [login]
            );
            
            if (userResult.rows.length > 0) {
                user = userResult.rows[0];
                userType = 'client';
            }
        }
        
        if (!user) {
            return res.status(401).json({ message: 'Неверный логин или пароль' });
        }
        
        // Проверяем пароль
        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Неверный логин или пароль' });
        }
        
        // Определяем роль пользователя
        let role = '';
        if (userType === 'employee') {
            role = user.role;
        } else {
            role = 'клиент';
        }
        
        // Создаем JWT токен
        const token = jwt.sign(
            { 
                id: user.id, 
                login: user.login,
                fullName: user.full_name,
                role: role
            },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '24h' }
        );
        
        // Логируем активность входа в систему
        await pool.query(
            'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
            [user.id, userType, 'Выполнен вход в систему']
        );
        
        // Отправляем токен и информацию о пользователе
        return res.json({
            token,
            user: {
                id: user.id,
                login: user.login,
                fullName: user.full_name,
                role: role,
                positionName: userType === 'employee' ? user.position_name : null
            }
        });
    } catch (error) {
        console.error('Ошибка авторизации:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   POST /api/auth/register
 * @desc    Регистрация нового клиента
 * @access  Public
 */
router.post('/auth/register', async (req, res) => {
    try {
        const { fullName, login, password, email, address, phone } = req.body;
        
        // Проверяем обязательные поля
        if (!fullName || !login || !password || !address) {
            return res.status(400).json({ message: 'Не все обязательные поля заполнены' });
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
        
        // Начинаем транзакцию
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Создаем нового клиента
            const result = await client.query(
                'INSERT INTO clients (full_name, login, password_hash, email, address, phone) ' +
                'VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
                [fullName, login, passwordHash, email, address, phone]
            );
            
            const clientId = result.rows[0].id;
            
            // Логируем активность
            await client.query(
                'INSERT INTO activities (user_id, user_type, description) VALUES ($1, $2, $3)',
                [clientId, 'client', 'Создан новый аккаунт клиента']
            );
            
            await client.query('COMMIT');
            
            // Создаем JWT токен
            const token = jwt.sign(
                { 
                    id: clientId, 
                    login: login,
                    fullName: fullName,
                    role: 'клиент'
                },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '24h' }
            );
            
            return res.status(201).json({
                message: 'Регистрация успешно завершена',
                token,
                user: {
                    id: clientId,
                    login: login,
                    fullName: fullName,
                    role: 'клиент'
                }
            });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   GET /api/breeds
 * @desc    Получить список всех пород
 * @access  Public
 */
router.get('/breeds', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM breeds ORDER BY name');
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   GET /api/clients
 * @desc    Получить список всех клиентов
 * @access  Public (для тестирования)
 */
router.get('/clients', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, full_name FROM clients ORDER BY full_name');
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/breeds
 * @desc    Создать новую породу
 * @access  Private
 */
router.post('/breeds', async (req, res) => {
    try {
        const { name } = req.body;
        
        // Проверяем обязательные поля
        if (!name) {
            return res.status(400).json({ message: 'Название породы обязательно' });
        }
        
        // Проверяем уникальность названия породы
        const existingBreedResult = await pool.query(
            'SELECT id FROM breeds WHERE name = $1',
            [name]
        );
        
        if (existingBreedResult.rows.length > 0) {
            return res.status(400).json({ message: 'Порода с таким названием уже существует' });
        }
        
        // Создаем новую породу
        const result = await pool.query(
            'INSERT INTO breeds (name) VALUES ($1) RETURNING id, name',
            [name]
        );
        
        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка создания породы:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   GET /api/positions
 * @desc    Получить список должностей
 * @access  Public
 */
router.get('/positions', async (req, res) => {
    try {
        // Добавляем именование полей для корректного маппинга в JS
        const result = await pool.query(`
            SELECT 
                id, 
                name, 
                base_salary AS "baseSalary",
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            FROM positions 
            ORDER BY name
        `);
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

/**
 * @route   POST /api/positions
 * @desc    Создать новую должность
 * @access  Private
 */
router.post('/positions', async (req, res) => {
    try {
        const { name, baseSalary } = req.body;
        
        // Проверяем обязательные поля
        if (!name || baseSalary === undefined) {
            return res.status(400).json({ message: 'Название и базовая зарплата обязательны' });
        }
        
        // Проверяем уникальность названия должности
        const existingPositionResult = await pool.query(
            'SELECT id FROM positions WHERE name = $1',
            [name]
        );
        
        if (existingPositionResult.rows.length > 0) {
            return res.status(400).json({ message: 'Должность с таким названием уже существует' });
        }
        
        // Создаем новую должность
        const result = await pool.query(
            'INSERT INTO positions (name, base_salary) VALUES ($1, $2) RETURNING id, name, base_salary AS "baseSalary"',
            [name, baseSalary]
        );
        
        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка создания должности:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

/**
 * @route   GET /api/certificate/:id
 * @desc    Получить сертификат на животное
 * @access  Public (для простоты реализации)
 */
router.get('/certificate/:id', async (req, res) => {
    try {
        const animalId = req.params.id;
        
        // Получаем информацию о животном
        const animalResult = await pool.query(
            'SELECT a.id, a.name, a.age, a.gender, a.appearance, a.ancestry, a.created_at, ' +
            'b.name AS breed_name, ' +
            'e.full_name AS vet_name, ' +
            'c.full_name AS owner_name ' +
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
        
        // Получаем записи о здоровье животного
        const healthRecordsResult = await pool.query(
            'SELECT hr.id, hr.type, hr.status, hr.description, hr.date, ' +
            'e.full_name AS vet_name ' +
            'FROM health_records hr ' +
            'JOIN employees e ON hr.vet_id = e.id ' +
            'WHERE hr.animal_id = $1 ' +
            'ORDER BY hr.date DESC',
            [animalId]
        );
        
        // Получаем информацию о выставках животного
        const exhibitionsResult = await pool.query(
            'SELECT id, name, date, location, award ' +
            'FROM exhibitions ' +
            'WHERE animal_id = $1 ' +
            'ORDER BY date DESC',
            [animalId]
        );
        
        // Генерация уникального ID сертификата
        const certId = `CERT-${animalId}-${Date.now().toString().slice(-6)}`;
        
        // Формирование HTML-страницы сертификата
        const certificateHtml = `
        <!DOCTYPE html>
        <html lang="ru">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Сертификат на животное</title>
            <style>
                body {
                    font-family: 'Times New Roman', Times, serif;
                    background-color: #f9f9f9;
                    margin: 0;
                    padding: 20px;
                }
                .certificate {
                    width: 100%;
                    max-width: 800px;
                    margin: 0 auto;
                    background-color: #fff;
                    border: 10px solid #4caf50;
                    padding: 40px;
                    box-sizing: border-box;
                    position: relative;
                    color: #333;
                }
                .certificate:before {
                    content: '';
                    position: absolute;
                    top: 0;
                    right: 0;
                    bottom: 0;
                    left: 0;
                    border: 2px solid #4caf50;
                    margin: 10px;
                    pointer-events: none;
                }
                .certificate-header {
                    text-align: center;
                    margin-bottom: 30px;
                }
                .certificate-title {
                    font-size: 36px;
                    color: #4caf50;
                    margin-bottom: 10px;
                    text-transform: uppercase;
                    font-weight: bold;
                }
                .certificate-subtitle {
                    font-size: 24px;
                    color: #ff9800;
                    margin-bottom: 20px;
                }
                .certificate-number {
                    font-size: 14px;
                    margin-bottom: 20px;
                }
                .certificate-body {
                    margin-bottom: 30px;
                }
                .animal-info {
                    margin-bottom: 30px;
                }
                .animal-info h2 {
                    color: #4caf50;
                    border-bottom: 1px solid #4caf50;
                    padding-bottom: 5px;
                    margin-bottom: 15px;
                }
                .info-row {
                    display: flex;
                    margin-bottom: 10px;
                }
                .info-label {
                    flex: 0 0 200px;
                    font-weight: bold;
                }
                .info-value {
                    flex: 1;
                }
                .ancestry {
                    margin-bottom: 30px;
                }
                .ancestry h2 {
                    color: #4caf50;
                    border-bottom: 1px solid #4caf50;
                    padding-bottom: 5px;
                    margin-bottom: 15px;
                }
                .ancestry ul {
                    padding-left: 20px;
                }
                .health-records {
                    margin-bottom: 30px;
                }
                .health-records h2 {
                    color: #4caf50;
                    border-bottom: 1px solid #4caf50;
                    padding-bottom: 5px;
                    margin-bottom: 15px;
                }
                .health-record-item {
                    margin-bottom: 10px;
                    padding: 10px;
                    border: 1px solid #ddd;
                    border-radius: 5px;
                }
                .exhibitions {
                    margin-bottom: 30px;
                }
                .exhibitions h2 {
                    color: #4caf50;
                    border-bottom: 1px solid #4caf50;
                    padding-bottom: 5px;
                    margin-bottom: 15px;
                }
                .exhibition-item {
                    margin-bottom: 10px;
                    padding: 10px;
                    border: 1px solid #ddd;
                    border-radius: 5px;
                }
                .exhibition-awards {
                    margin-top: 5px;
                    font-style: italic;
                    color: #ff9800;
                }
                .certificate-footer {
                    display: flex;
                    justify-content: space-between;
                    margin-top: 50px;
                    padding-top: 20px;
                    border-top: 1px solid #ccc;
                }
                .signature-box {
                    text-align: center;
                    flex: 0 0 45%;
                }
                .signature-line {
                    width: 100%;
                    border-bottom: 1px solid #333;
                    margin-bottom: 5px;
                }
                .print-btn {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    padding: 10px 20px;
                    background-color: #4caf50;
                    color: white;
                    border: none;
                    border-radius: 5px;
                    cursor: pointer;
                    font-size: 16px;
                }
                @media print {
                    .print-btn {
                        display: none;
                    }
                    body {
                        background-color: #fff;
                    }
                    .certificate {
                        border: none;
                        padding: 0;
                    }
                    .certificate:before {
                        display: none;
                    }
                }
            </style>
        </head>
        <body>
            <button class="print-btn" onclick="window.print()">Печать</button>
            
            <div class="certificate">
                <div class="certificate-header">
                    <div class="certificate-title">Сертификат</div>
                    <div class="certificate-subtitle">на животное из питомника</div>
                    <div class="certificate-number">№ ${certId}</div>
                </div>
                
                <div class="certificate-body">
                    <div class="animal-info">
                        <h2>Информация о животном</h2>
                        <div class="info-row">
                            <div class="info-label">Кличка:</div>
                            <div class="info-value">${animal.name}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Порода:</div>
                            <div class="info-value">${animal.breed_name}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Возраст:</div>
                            <div class="info-value">${animal.age} лет</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Пол:</div>
                            <div class="info-value">${animal.gender === 'мужской' ? 'Мужской' : 'Женский'}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Внешний вид:</div>
                            <div class="info-value">${animal.appearance || 'Не указано'}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Дата регистрации:</div>
                            <div class="info-value">${new Date(animal.created_at).toLocaleDateString()}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Ветеринар:</div>
                            <div class="info-value">${animal.vet_name}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Владелец:</div>
                            <div class="info-value">${animal.owner_name || 'Питомник'}</div>
                        </div>
                    </div>
                    
                    ${animal.ancestry ? `
                    <div class="ancestry">
                        <h2>Родословная</h2>
                        ${renderAncestry(animal.ancestry)}
                    </div>
                    ` : ''}
                    
                    ${healthRecordsResult.rows.length > 0 ? `
                    <div class="health-records">
                        <h2>Записи о здоровье</h2>
                        ${healthRecordsResult.rows.map(record => `
                            <div class="health-record-item">
                                <div><strong>Дата:</strong> ${new Date(record.date).toLocaleDateString()}</div>
                                <div><strong>Тип:</strong> ${record.type}</div>
                                <div><strong>Статус:</strong> ${record.status}</div>
                                <div><strong>Описание:</strong> ${record.description}</div>
                                <div><strong>Ветеринар:</strong> ${record.vet_name}</div>
                            </div>
                        `).join('')}
                    </div>
                    ` : ''}
                    
                    ${exhibitionsResult.rows.length > 0 ? `
                    <div class="exhibitions">
                        <h2>Участие в выставках</h2>
                        ${exhibitionsResult.rows.map(exhibition => `
                            <div class="exhibition-item">
                                <div><strong>Название:</strong> ${exhibition.name}</div>
                                <div><strong>Дата:</strong> ${new Date(exhibition.date).toLocaleDateString()}</div>
                                <div><strong>Место проведения:</strong> ${exhibition.location}</div>
                                ${exhibition.award ? `<div class="exhibition-awards"><strong>Награда:</strong> ${exhibition.award}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                    ` : ''}
                </div>
                
                <div class="certificate-footer">
                    <div class="signature-box">
                        <div class="signature-line"></div>
                        <div>Директор питомника</div>
                    </div>
                    <div class="signature-box">
                        <div class="signature-line"></div>
                        <div>Ветеринарный врач</div>
                    </div>
                </div>
            </div>
            
            <script>
                // Автоматическое открытие диалога печати при загрузке страницы
                // window.onload = function() {
                //     setTimeout(function() {
                //         window.print();
                //     }, 1000);
                // };
            </script>
        </body>
        </html>
        `;
        
        // Отправляем HTML-страницу сертификата
        res.send(certificateHtml);
        
    } catch (error) {
        console.error('Ошибка генерации сертификата:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

// Функция для преобразования данных родословной в HTML
function renderAncestry(ancestry) {
    if (!ancestry) {
        return '<p>Информация о родословной отсутствует</p>';
    }
    
    let html = '<ul>';
    
    if (ancestry.mother) {
        html += `<li><strong>Мать:</strong> ${ancestry.mother.name || 'Не указано'} (${ancestry.mother.breed || 'Не указано'})`;
        if (ancestry.mother.mother || ancestry.mother.father) {
            html += '<ul>';
            if (ancestry.mother.mother) {
                html += `<li><strong>Бабушка (по материнской линии):</strong> ${ancestry.mother.mother.name || 'Не указано'} (${ancestry.mother.mother.breed || 'Не указано'})</li>`;
            }
            if (ancestry.mother.father) {
                html += `<li><strong>Дедушка (по материнской линии):</strong> ${ancestry.mother.father.name || 'Не указано'} (${ancestry.mother.father.breed || 'Не указано'})</li>`;
            }
            html += '</ul>';
        }
        html += '</li>';
    }
    
    if (ancestry.father) {
        html += `<li><strong>Отец:</strong> ${ancestry.father.name || 'Не указано'} (${ancestry.father.breed || 'Не указано'})`;
        if (ancestry.father.mother || ancestry.father.father) {
            html += '<ul>';
            if (ancestry.father.mother) {
                html += `<li><strong>Бабушка (по отцовской линии):</strong> ${ancestry.father.mother.name || 'Не указано'} (${ancestry.father.mother.breed || 'Не указано'})</li>`;
            }
            if (ancestry.father.father) {
                html += `<li><strong>Дедушка (по отцовской линии):</strong> ${ancestry.father.father.name || 'Не указано'} (${ancestry.father.father.breed || 'Не указано'})</li>`;
            }
            html += '</ul>';
        }
        html += '</li>';
    }
    
    html += '</ul>';
    
    return html;
}

/**
 * @route   GET /api/services
 * @desc    Получить список услуг для отображения на главной странице
 * @access  Public
 */
router.get('/services', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, title, description, price, is_active FROM services ORDER BY id'
        );
        return res.json(result.rows);
    } catch (error) {
        console.error('Ошибка получения списка услуг:', error);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;