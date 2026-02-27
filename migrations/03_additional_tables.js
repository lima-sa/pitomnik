/**
 * Миграция 03: Дополнительные таблицы для расширенного функционала
 * 
 * Этот файл содержит SQL-запросы для создания дополнительных таблиц,
 * необходимых для работы функций управления здоровьем и выставками животных.
 */

const { Pool } = require('pg');
const pool = require('../db/pool');

async function runMigration() {
    const client = await pool.connect();
    try {
        console.log('Запуск миграции: 03_additional_tables.js');
        
        await client.query('BEGIN');

        // 1. Создаем таблицу для записей о здоровье животных
        await client.query(`
            CREATE TABLE IF NOT EXISTS health_records (
                id SERIAL PRIMARY KEY,
                animal_id INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
                vet_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
                type VARCHAR(100) NOT NULL,
                status VARCHAR(50) NOT NULL,
                description TEXT NOT NULL,
                prescriptions TEXT,
                date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('Создана таблица health_records (Записи о здоровье)');

        // 2. Добавляем поле health_status в таблицу animals, если оно еще не существует
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'animals' AND column_name = 'health_status'
                ) THEN
                    ALTER TABLE animals ADD COLUMN health_status VARCHAR(50);
                END IF;
            END $$;
        `);
        console.log('Добавлено поле health_status в таблицу animals');

        // 3. Создаем таблицу для осмотров
        await client.query(`
            CREATE TABLE IF NOT EXISTS examinations (
                id SERIAL PRIMARY KEY,
                animal_id INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
                vet_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
                scheduled_date TIMESTAMP NOT NULL,
                completed BOOLEAN NOT NULL DEFAULT false,
                completed_date TIMESTAMP,
                status VARCHAR(50),
                description TEXT,
                prescriptions TEXT,
                notes TEXT
            )
        `);
        console.log('Создана таблица examinations (Осмотры)');

        // 4. Создаем таблицу для выставок
        await client.query(`
            CREATE TABLE IF NOT EXISTS exhibitions (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                date DATE NOT NULL,
                location VARCHAR(255) NOT NULL,
                description TEXT
            )
        `);
        console.log('Создана таблица exhibitions (Выставки)');

        // 5. Создаем таблицу для участников выставок
        await client.query(`
            CREATE TABLE IF NOT EXISTS exhibition_participants (
                id SERIAL PRIMARY KEY,
                exhibition_id INTEGER NOT NULL REFERENCES exhibitions(id) ON DELETE CASCADE,
                animal_id INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
                place VARCHAR(100),
                award VARCHAR(255),
                notes TEXT,
                comments TEXT,
                UNIQUE(exhibition_id, animal_id)
            )
        `);
        console.log('Создана таблица exhibition_participants (Участники выставок)');

        // 6. Добавляем некоторые тестовые данные для выставок
        await client.query(`
            INSERT INTO exhibitions (name, date, location, description)
            VALUES 
                ('Международная выставка собак', '2023-12-15', 'Выставочный центр "Экспо"', 'Крупнейшая выставка года с участием ведущих заводчиков и клубов'),
                ('Весенний фестиваль кошек', '2024-04-22', 'Центральный дом культуры', 'Выставка чистопородных кошек всех пород'),
                ('Выставка экзотических животных', '2024-06-10', 'Городской парк', 'Возможность увидеть редких и необычных животных'),
                ('Чемпионат питомников', '2023-09-05', 'Стадион "Арена"', 'Соревнования между лучшими питомниками страны')
            ON CONFLICT DO NOTHING
        `);
        console.log('Добавлены тестовые данные для выставок');

        await client.query('COMMIT');
        console.log('Миграция успешно выполнена');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Ошибка при выполнении миграции:', err);
        throw err;
    } finally {
        client.release();
    }
}

module.exports = { runMigration };

// Если файл запущен напрямую (не импортирован)
if (require.main === module) {
    runMigration()
        .then(() => {
            console.log('Миграция успешно выполнена!');
            process.exit(0);
        })
        .catch(err => {
            console.error('Ошибка при выполнении миграции:', err);
            process.exit(1);
        });
}