const bcrypt = require('bcrypt');
const { Pool } = require('pg');
require('dotenv').config();

// Создаем подключение к базе данных
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function createTestUser() {
    try {
        // Параметры нового пользователя
        const fullName = 'Тестовый менеджер';
        const login = 'testmanager';
        const password = 'test123';
        const role = 'менеджер';
        const positionId = 1; // ID должности

        // Хешируем пароль
        const passwordHash = await bcrypt.hash(password, 10);
        console.log('Сгенерированный хеш пароля:', passwordHash);

        // Проверяем, существует ли уже пользователь с таким логином
        const checkResult = await pool.query(
            'SELECT id FROM employees WHERE login = $1',
            [login]
        );

        if (checkResult.rows.length > 0) {
            console.log(`Пользователь с логином ${login} уже существует.`);
            return;
        }

        // Создаем нового пользователя
        const result = await pool.query(
            'INSERT INTO employees (full_name, position_id, login, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, full_name, login, role',
            [fullName, positionId, login, passwordHash, role]
        );

        console.log('Пользователь успешно создан:', result.rows[0]);
        console.log('Логин:', login);
        console.log('Пароль:', password);
    } catch (error) {
        console.error('Ошибка при создании пользователя:', error);
    } finally {
        // Закрываем пул соединений
        await pool.end();
    }
}

// Запускаем функцию создания пользователя
createTestUser();