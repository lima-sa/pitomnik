/**
 * Middleware для аутентификации пользователей
 */

const jwt = require('jsonwebtoken');
require('dotenv').config();

module.exports = function(req, res, next) {
    // Временное решение для разработки - пропускаем проверку аутентификации
    // и устанавливаем тестового пользователя
    req.user = {
        id: 1,
        role: 'сотрудник',
        name: 'Тестовый ветеринар'
    };
    return next();
    
    // Реальная проверка аутентификации (закомментирована для тестирования)
    /*
    // Получаем токен из заголовка
    const token = req.header('Authorization')?.replace('Bearer ', '');

    // Проверяем наличие токена
    if (!token) {
        return res.status(401).json({ message: 'Нет токена, авторизация отклонена' });
    }

    try {
        // Верифицируем токен
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key');

        // Добавляем пользователя в запрос
        req.user = decoded.user;
        next();
    } catch (err) {
        console.error('Ошибка аутентификации:', err.message);
        res.status(401).json({ message: 'Токен недействителен' });
    }
    */
};