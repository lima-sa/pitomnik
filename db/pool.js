const { Pool } = require('pg');

const pool = new Pool({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'pitomnik',
    ssl: false // <---- отключаем SSL
});

pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('Ошибка подключения к базе данных:', err);
    } else {
        console.log('База данных успешно подключена:', res.rows[0]);
    }
});

module.exports = pool;
