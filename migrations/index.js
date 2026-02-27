/**
 * Система управления миграциями базы данных
 * 
 * Этот файл содержит логику для запуска всех миграций
 * в нужном порядке или выборочного запуска конкретных миграций
 */

const pool = require('../db/pool');
const migration01 = require('./01_initial_schema');
const migration02 = require('./02_seed_data');

// Проверяет, выполнена ли уже миграция
async function isMigrationExecuted(pool, migrationName) {
    try {
        // Создаем таблицу для отслеживания миграций, если она еще не существует
        await pool.query(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                executed_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        // Проверяем, есть ли запись о выполнении миграции
        const result = await pool.query(
            'SELECT id FROM migrations WHERE name = $1',
            [migrationName]
        );
        
        return result.rows.length > 0;
    } catch (error) {
        console.error('Ошибка при проверке статуса миграции:', error);
        throw error;
    }
}

// Запускает все миграции последовательно
async function runAllMigrations() {
    console.log('Запуск всех миграций...');
    
    try {
        // Проверяем и выполняем миграцию 01
        const migration01Executed = await isMigrationExecuted(pool, '01_initial_schema');
        
        if (!migration01Executed) {
            await migration01.runMigration();
            await pool.query(
                'INSERT INTO migrations (name) VALUES ($1)',
                ['01_initial_schema']
            );
        } else {
            console.log('Миграция 01 уже выполнена, пропускаем');
        }
        
        // Проверяем и выполняем миграцию 02
        const migration02Executed = await isMigrationExecuted(pool, '02_seed_data');
        
        if (!migration02Executed) {
            await migration02.runMigration();
            await pool.query(
                'INSERT INTO migrations (name) VALUES ($1)',
                ['02_seed_data']
            );
        } else {
            console.log('Миграция 02 уже выполнена, пропускаем');
        }
        
        console.log('Все миграции успешно выполнены!');
    } catch (error) {
        console.error('Ошибка при выполнении миграций:', error);
        process.exit(1);
    }
}

// Запускает конкретную миграцию по номеру
async function runSpecificMigration(migrationNumber) {
    console.log(`Запуск миграции ${migrationNumber}...`);
    
    try {
        // Создаем таблицу для отслеживания миграций, если она еще не существует
        await pool.query(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                executed_at TIMESTAMP NOT NULL DEFAULT NOW()
            )
        `);
        
        if (migrationNumber === '01') {
            await migration01.runMigration();
            
            // Добавляем запись о выполнении миграции
            await pool.query(
                'INSERT INTO migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
                ['01_initial_schema']
            );
        } else if (migrationNumber === '02') {
            await migration02.runMigration();
            
            // Добавляем запись о выполнении миграции
            await pool.query(
                'INSERT INTO migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
                ['02_seed_data']
            );
        } else {
            console.error(`Неизвестный номер миграции: ${migrationNumber}`);
            process.exit(1);
        }
        
        console.log(`Миграция ${migrationNumber} успешно выполнена!`);
    } catch (error) {
        console.error(`Ошибка при выполнении миграции ${migrationNumber}:`, error);
        process.exit(1);
    }
}

// Функция для разбора аргументов командной строки
function parseArgs() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        // Если аргументы не указаны, запускаем все миграции
        return { all: true };
    } else if (args.length === 1 && args[0] === 'all') {
        // Если указан аргумент 'all', запускаем все миграции
        return { all: true };
    } else if (args.length === 1 && ['01', '02'].includes(args[0])) {
        // Если указан номер миграции, запускаем только эту миграцию
        return { migrationNumber: args[0] };
    } else {
        console.error('Неверные аргументы. Использование: node migrations/index.js [all|01|02]');
        process.exit(1);
    }
}

// Главная функция
async function main() {
    const args = parseArgs();
    
    if (args.all) {
        await runAllMigrations();
    } else if (args.migrationNumber) {
        await runSpecificMigration(args.migrationNumber);
    }
    
    process.exit(0);
}

// Запускаем основную функцию, если файл запущен напрямую (не импортирован)
if (require.main === module) {
    main();
}

module.exports = {
    runAllMigrations,
    runSpecificMigration
};