const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// Импорт модулей маршрутов API
const commonRoutes = require('./routes/api/common');
const clientRoutes = require('./routes/api/client');
const adminRoutes = require('./routes/api/admin');
const employeeRoutes = require('./routes/api/employee');
const managerRoutes = require('./routes/api/manager');

// Инициализация Express-приложения
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Подключение маршрутов API
app.use('/api', commonRoutes);
app.use('/api/client', clientRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/manager', managerRoutes);

// Маршруты для отображения страниц
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/admin-login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

// Клиентские маршруты
app.get('/client/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client', 'dashboard.html'));
});

app.get('/client/profile', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client', 'profile.html'));
});

// Маршруты для менеджеров
app.get('/manager/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager', 'dashboard.html'));
});

app.get('/manager/services', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager', 'services.html'));
});

app.get('/client/requests', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client', 'requests.html'));
});

app.get('/client/animals', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client', 'animals.html'));
});

// Маршруты для сотрудников
app.get('/employee/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'dashboard.html'));
});

app.get('/employee/animals', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'animals.html'));
});

app.get('/employee/examinations', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'examinations.html'));
});

app.get('/employee/exhibitions', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'exhibitions.html'));
});

app.get('/employee/examination', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'examination.html'));
});

app.get('/employee/add-animal', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'employee', 'add-animal.html'));
});

// Административные маршруты
app.get('/admin/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
});

app.get('/admin/employees', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'employees.html'));
});

app.get('/admin/clients', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'clients.html'));
});

app.get('/admin/animals', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'animals.html'));
});

app.get('/admin/breeds', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'breeds.html'));
});

app.get('/admin/positions', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'positions.html'));
});

app.get('/admin/requests', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'requests.html'));
});

app.get('/admin/services', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'services.html'));
});

// Маршруты менеджера
app.get('/manager/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager', 'dashboard.html'));
});

app.get('/manager/services', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager', 'services.html'));
});

// Запуск сервера
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});