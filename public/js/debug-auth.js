/**
 * Утилита для отладки проблем с авторизацией в системе
 */

function setupAdminAccount() {
    // Задаем данные администратора
    const adminData = {
        id: 1,
        fullName: "Администратор Системы",
        login: "admin",
        role: "администратор"
    };
    
    // Создаем тестовый токен (для отладки)
    const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwibG9naW4iOiJhZG1pbiIsImZ1bGxOYW1lIjoi0JDQtNC80LjQvdC40YHRgtGA0LDRgtC-0YAg0KHQuNGB0YLQtdC80YsiLCJyb2xlIjoi0LDQtNC80LjQvdC40YHRgtGA0LDRgtC-0YAiLCJpYXQiOjE2MTk5ODI0ODcsImV4cCI6MTYxOTk4NjA4N30.example-debug-token";
    
    // Сохраняем в localStorage
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(adminData));
    
    console.log('Тестовая авторизация настроена');
    return { token, user: adminData };
}

function clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    console.log('Авторизация сброшена');
}

// Экспортируем функции
window.debugAuth = {
    setupAdmin: setupAdminAccount,
    clear: clearAuth
};