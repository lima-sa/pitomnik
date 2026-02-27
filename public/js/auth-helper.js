/**
 * Вспомогательные функции для работы с авторизацией
 */

// Функция для выполнения входа администратора
async function loginAsAdmin() {
    try {
        // Данные администратора
        const loginData = {
            login: 'admin',
            password: 'admin123'
        };
        
        // Отправляем запрос на вход
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            console.error('Ошибка входа:', data.message);
            return false;
        }
        
        // Сохраняем токен и данные пользователя
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        console.log('Успешный вход как администратор');
        return true;
    } catch (error) {
        console.error('Ошибка входа:', error);
        return false;
    }
}

// Проверяем наличие токена и его валидность
async function checkAdminToken() {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (!token || !userStr) {
        console.log('Нет токена или данных пользователя, выполняем вход');
        return await loginAsAdmin();
    }
    
    try {
        // Проверяем токен через простой запрос к API
        const response = await fetch('/api/admin/profile', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            console.log('Токен валиден');
            return true;
        } else {
            console.log('Токен недействителен, выполняем новый вход');
            return await loginAsAdmin();
        }
    } catch (error) {
        console.error('Ошибка проверки токена:', error);
        return await loginAsAdmin();
    }
}

// Экспортируем функции
window.authHelper = {
    login: loginAsAdmin,
    checkToken: checkAdminToken
};