-- Миграция 002: Дополнительные таблицы для расширенного функционала

-- Таблица записей о здоровье животных
CREATE TABLE IF NOT EXISTS health_records (
    id SERIAL PRIMARY KEY,
    animal_id INTEGER NOT NULL REFERENCES animals(id),
    employee_id INTEGER NOT NULL REFERENCES employees(id),
    examination_date DATE NOT NULL,
    health_status VARCHAR(50) NOT NULL,
    observations TEXT,
    recommendations TEXT,
    next_examination_date DATE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Таблица выставок
CREATE TABLE IF NOT EXISTS exhibitions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    venue VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Таблица участников выставок
CREATE TABLE IF NOT EXISTS exhibition_participants (
    id SERIAL PRIMARY KEY,
    exhibition_id INTEGER NOT NULL REFERENCES exhibitions(id),
    animal_id INTEGER NOT NULL REFERENCES animals(id),
    registration_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category VARCHAR(100),
    result VARCHAR(100),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Таблица услуг питомника
CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    duration INTEGER, -- в минутах
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Запись о выполнении текущей миграции
INSERT INTO schema_migrations (version) VALUES ('002_additional_tables');