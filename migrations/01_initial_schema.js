/**
 * Миграция 01: Начальная схема базы данных
 * 
 * Этот файл содержит SQL-запросы для создания начальной схемы базы данных
 * животноводческого питомника.
 */

const pool = require('../db/pool');

async function runMigration() {
    const client = await pool.connect();
    
    try {
        console.log('Начало миграции 01: Создание начальной схемы базы данных');
        
        await client.query('BEGIN');
        
        // Таблица пород животных
        await client.query(`
            CREATE TABLE IF NOT EXISTS breeds (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL UNIQUE,
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица должностей
        await client.query(`
            CREATE TABLE IF NOT EXISTS positions (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL UNIQUE,
                base_salary INTEGER NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица сотрудников
        await client.query(`
            CREATE TABLE IF NOT EXISTS employees (
                id SERIAL PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                position_id INTEGER NOT NULL REFERENCES positions(id),
                bonus INTEGER NOT NULL DEFAULT 0,
                login VARCHAR(50) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(50) NOT NULL DEFAULT 'сотрудник',
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица клиентов
        await client.query(`
            CREATE TABLE IF NOT EXISTS clients (
                id SERIAL PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                address VARCHAR(255) NOT NULL,
                phone VARCHAR(20),
                email VARCHAR(100),
                login VARCHAR(50) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица животных
        await client.query(`
            CREATE TABLE IF NOT EXISTS animals (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                breed_id INTEGER NOT NULL REFERENCES breeds(id),
                age INTEGER NOT NULL,
                gender VARCHAR(20) NOT NULL,
                appearance TEXT,
                ancestry JSONB,
                vet_id INTEGER NOT NULL REFERENCES employees(id),
                owner_id INTEGER REFERENCES clients(id),
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица заявок на животных
        await client.query(`
            CREATE TABLE IF NOT EXISTS requests (
                id SERIAL PRIMARY KEY,
                client_id INTEGER NOT NULL REFERENCES clients(id),
                breed_id INTEGER NOT NULL REFERENCES breeds(id),
                gender VARCHAR(20) NOT NULL,
                notes TEXT,
                status VARCHAR(20) NOT NULL DEFAULT 'в ожидании',
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица выставок
        await client.query(`
            CREATE TABLE IF NOT EXISTS exhibitions (
                id SERIAL PRIMARY KEY,
                animal_id INTEGER NOT NULL REFERENCES animals(id),
                name VARCHAR(255) NOT NULL,
                date DATE NOT NULL,
                location VARCHAR(255) NOT NULL,
                award VARCHAR(255),
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Таблица активностей для логирования действий
        await client.query(`
            CREATE TABLE IF NOT EXISTS activities (
                id SERIAL PRIMARY KEY,
                user_id INTEGER,
                user_type VARCHAR(20) NOT NULL,
                description TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        await client.query('COMMIT');
        
        console.log('Миграция 01 успешно выполнена');
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Ошибка при выполнении миграции 01:', error);
        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    runMigration
};